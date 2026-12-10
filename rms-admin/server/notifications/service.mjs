import { writeFile, rename, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { HttpError } from "../content-store.mjs";
import { serialTask } from "../serial-task.mjs";
import { buildNotificationMessage } from "./message.mjs";
import { quoteCheckout, personalCodePattern } from "../promotions.mjs";
import { countryCode, countryName } from "../countries.mjs";
import { consultationFee } from "../consultations.mjs";
import { readJsonIfPresent } from "../studio-db.mjs";
import { giftCardExpired, giftCardExpiry, newGiftCode, normalizeGiftCode } from "../gift-cards.mjs";
const HOUR = 3600000;
const TOKEN = /^[a-f0-9]{64}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/**
 * The studio address(es) from RMS_NOTIFICATION_EMAIL / RMS_ADMIN_EMAIL. Accepts one address or
 * several separated by commas, semicolons or spaces, and ignores stray quotes or "Name <a@b>"
 * wrappers, so a value pasted into Vercel can't silently stop studio emails.
 */
export function studioRecipients(value) {
  const found = String(value || "")
    .split(/[,;\s]+/)
    .map((part) => part.replace(/^[<"']+|[>"']+$/g, "").trim().toLowerCase())
    .filter((part) => emailPattern.test(part));
  return [...new Set(found)];
}
function publicUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}
export function notificationConfig(env = process.env) {
  return {
    senders: {
      order:
        env.RESEND_ORDERS_FROM ||
        "RIVERMINDSTYLE <orders@rivermindstyle.com>",
      consultation:
        env.RESEND_CONSULTATION_FROM ||
        "RIVERMINDSTYLE <consultation@rivermindstyle.com>",
      "consultation-confirmed":
        env.RESEND_CONSULTATION_FROM ||
        "RIVERMINDSTYLE <consultation@rivermindstyle.com>",
      "consultation-rescheduled":
        env.RESEND_CONSULTATION_FROM ||
        "RIVERMINDSTYLE <consultation@rivermindstyle.com>",
      "order-on-the-way":
        env.RESEND_ORDERS_FROM ||
        "RIVERMINDSTYLE <orders@rivermindstyle.com>",
      "order-delivered":
        env.RESEND_ORDERS_FROM ||
        "RIVERMINDSTYLE <orders@rivermindstyle.com>",
      "gift-card":
        env.RESEND_ORDERS_FROM ||
        "RIVERMINDSTYLE <orders@rivermindstyle.com>",
      "gift-card-bought":
        env.RESEND_ORDERS_FROM ||
        "RIVERMINDSTYLE <orders@rivermindstyle.com>",
      failed:
        env.RESEND_PAYMENTS_FROM ||
        "RIVERMINDSTYLE <payments@rivermindstyle.com>",
      interrupted:
        env.RESEND_PAYMENTS_FROM ||
        "RIVERMINDSTYLE <payments@rivermindstyle.com>",
      abandoned:
        env.RESEND_CARE_FROM || "RIVERMINDSTYLE <care@rivermindstyle.com>",
      verification:
        env.RESEND_VERIFICATION_FROM ||
        "RIVERMINDSTYLE <verification@rivermindstyle.com>",
    },
    apiKey: env.RESEND_API_KEY,
    from: env.RESEND_FROM,
    adminEmail: env.RMS_NOTIFICATION_EMAIL || env.RMS_ADMIN_EMAIL,
    storefrontUrl: env.RMS_STOREFRONT_URL || "http://127.0.0.1:5173",
    adminUrl: env.RMS_ADMIN_URL || "http://127.0.0.1:5175",
    linksReady:
      publicUrl(env.RMS_STOREFRONT_URL) && publicUrl(env.RMS_ADMIN_URL),
    paystackSecret: env.PAYSTACK_SECRET_KEY,
    enabled: env.RMS_EMAIL_AUTOMATION_ENABLED !== "false",
    // Courier-on-the-way and delivered emails stay off until this is set to "true".
    orderStepEmails: env.RMS_ORDER_STATUS_EMAILS === "true",
  };
}
function emptyNotifications() {
  return { jobs: [], checkouts: [], optedOut: [] };
}
export function createNotifications({
  directory,
  config,
  contentStore,
  orderBook,
  remote = null,
  fetchImpl = fetch,
  now = () => Date.now(),
  offers = null,
  giftCards = null,
}) {
  const file = resolve(directory, "notifications.json");
  const serial = serialTask();
  let running = false;
  // The background worker only reads the database when something is due or has changed.
  let wakeAt = 0;
  let generation = 0;
  const touch = () => { generation++; wakeAt = 0; };
  const livePublished = () =>
    typeof contentStore.readPublishedState === "function"
      ? contentStore.readPublishedState()
      : contentStore.read();
  function nextWake(data, ready) {
    const t = now();
    let next = t + 5 * 60000;
    if (ready) for (const job of data.jobs) if (job.state === "pending") next = Math.min(next, job.next);
    for (const c of data.checkouts) {
      if (c.completed || c.cancelled || t - c.created > 30 * 24 * HOUR) continue;
      for (const a of c.references || []) next = Math.min(next, a.nextCheck || t);
      if (!c.reminded && !c.failed) next = Math.min(next, c.updated + 24 * HOUR);
    }
    return Math.max(next, t + 10000);
  }
  // Looks up a personal waitlist code (RMS25-…) before pricing; published codes need no lookup.
  async function price(published, body, email) {
    const code = String(body?.promoCode || "").trim().toUpperCase();
    const personal = personalCodePattern.test(code) && offers ? await offers.find(code) : null;
    // Codes with a use limit are counted against paid orders.
    const promo = !personal && code ? published.promotions?.codes?.find((p) => p.code === code && p.active) : null;
    const uses = promo && (promo.maxUses || promo.maxPerCustomer) && typeof orderBook.codeUses === "function"
      ? await orderBook.codeUses(code, email)
      : null;
    return withGiftCard(quoteCheckout(published, body, now(), { personal, email, uses }), body?.giftCard);
  }
  const dayOf = (iso) => new Intl.DateTimeFormat("en-GH", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Accra" }).format(new Date(iso));
  // A gift card pays what it can of the total after offers; the rest goes through Paystack.
  async function withGiftCard(quote, value) {
    if (!value) return quote;
    const code = normalizeGiftCode(value);
    const card = code && giftCards ? await giftCards.find(code) : null;
    if (!card || card.status !== "active")
      throw new HttpError(400, "We couldn’t find that gift card. Check the code and try again.");
    if (!(card.balance > 0)) throw new HttpError(400, "This gift card has been used up.");
    if (giftCardExpired(card, now())) throw new HttpError(400, `This gift card expired on ${dayOf(giftCardExpiry(card))}.`);
    const giftAmount = Math.round(Math.min(card.balance, quote.total) * 100) / 100;
    return { ...quote, giftCard: code, giftAmount, total: Math.round((quote.total - giftAmount) * 100) / 100 };
  }
  // Takes the gift card's share once payment is confirmed. Returns true when it could not.
  async function takeGiftCard(order) {
    if (!order.giftCard || !(order.giftAmount > 0)) return false;
    try {
      if (giftCards && (await giftCards.redeem(order.giftCard, order.id, order.giftAmount))) return false;
      console.error(`RMS order ${order.id} is paid, but gift card ${order.giftCard} no longer covered ${order.giftAmount}.`);
    } catch (error) {
      console.error(`RMS order ${order.id} is paid, but gift card ${order.giftCard} could not be charged.`, error?.message || error);
    }
    return true;
  }
  const giftPaymentMatches = (payment, card) =>
    payment.currency === "GHS" &&
    Number(payment.amount) === Math.round(card.amount * 100) &&
    String(payment.customer?.email || "").toLowerCase() === card.purchaserEmail;
  // The card goes to the person it's for (on the chosen day, 08:00 Ghana time); the buyer and studio get a note now.
  function enqueueGiftCard(data, card) {
    const at = card.deliverOn ? Math.max(now(), Date.parse(`${card.deliverOn}T08:00:00Z`)) : now();
    const base = {
      id: card.reference, code: card.code, expiresAt: giftCardExpiry(card), amount: card.amount, forSelf: card.forSelf, message: card.message, design: card.design,
      deliverOn: card.deliverOn, purchaserName: card.purchaserName, purchaserEmail: card.purchaserEmail,
      recipientName: card.recipientName, recipientEmail: card.recipientEmail,
    };
    enqueue(data, "gift-card", { ...base, email: card.recipientEmail, name: card.recipientName }, at);
    enqueue(data, "gift-card-bought", { ...base, email: card.purchaserEmail, name: card.purchaserName });
  }
  // A paid order uses up its personal code. Payment already succeeded, so failures are only logged.
  async function redeemCode(order) {
    if (!offers || !personalCodePattern.test(order.promoCode || "")) return;
    try {
      if (!(await offers.redeem(order.promoCode, order.id)))
        console.error(`RMS order ${order.id} used personal code ${order.promoCode} after it was already redeemed.`);
    } catch (error) {
      console.error(`RMS order ${order.id} is paid, but code ${order.promoCode} could not be marked used.`, error?.message || error);
    }
  }
  async function read() {
    if (remote) {
      const saved = await remote.load();
      if (saved && typeof saved === "object" && !Array.isArray(saved)) return saved;
      return emptyNotifications();
    }
    return (await readJsonIfPresent(file)) || emptyNotifications();
  }
  async function write(data) {
    if (remote) return remote.save(data);
    await mkdir(directory, { recursive: true });
    const temp = `${file}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(data), { mode: 0o600 });
    await rename(temp, file);
  }
  function enqueue(data, kind, record, at = now()) {
    for (const audience of ["customer", "admin"]) {
      if (kind === "gift-card" && audience === "admin") continue;
      // Someone buying for themselves only needs the card itself.
      if (kind === "gift-card-bought" && audience === "customer" && record.forSelf) continue;
      if (
        kind === "abandoned" &&
        audience === "customer" &&
        (!record.reminderConsent || data.optedOut.includes(record.email))
      )
        continue;
      if (
        audience === "admin" &&
        (kind === "consultation-confirmed" || kind === "consultation-rescheduled" || kind === "order-on-the-way" || kind === "order-delivered")
      )
        continue;
      const to = audience === "admin" ? studioRecipients(config.adminEmail).join(",") : record.email;
      if (!to || !to.split(",").every((address) => emailPattern.test(address))) continue;
      const stamp =
        kind === "consultation-confirmed" || kind === "consultation-rescheduled"
          ? `:${record.scheduledAt || ""}`
          : "";
      const id = `${kind}:${record.id || record.token}${stamp}:${audience}`;
      if (data.jobs.some((job) => job.id === id)) continue;
      if (["failed", "interrupted"].includes(kind) && data.jobs.some(job => ["failed", "interrupted"].includes(job.kind) && job.record?.id === record.id && job.audience === audience)) continue;
      data.jobs.push({
        id,
        kind,
        audience,
        record,
        token: record.token,
        email: record.email,
        to,
        state: "pending",
        attempts: 0,
        created: now(),
        next: at,
      });
    }
  }
  async function verify(reference) {
    if (!config.paystackSecret)
      throw new HttpError(
        503,
        "Payment verification is not configured. Please contact the studio.",
      );
    const response = await fetchImpl(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${config.paystackSecret}` },
        signal: AbortSignal.timeout(15000),
      },
    );
    const result = await response.json();
    if (!response.ok || !result.status || !result.data)
      throw new HttpError(
        503,
        "Payment status could not be checked. Please try again.",
      );
    return result.data;
  }
  function matches(payment, order) {
    return (
      payment.currency === "GHS" &&
      Number(payment.amount) === Math.round(order.total * 100) &&
      String(payment.customer?.email || "").toLowerCase() ===
        order.email.toLowerCase()
    );
  }
  function suppress(data, email) {
    data.checkouts
      .filter((c) => c.email === email)
      .forEach((c) => {
        c.completed = true;
      });
    data.jobs
      .filter(
        (j) =>
          j.email === email &&
          ["abandoned", "failed", "interrupted"].includes(j.kind) &&
          j.state === "pending",
      )
      .forEach((j) => {
        j.state = "cancelled";
      });
  }
  async function persistOrder(data, order) {
    const recorded = await orderBook.record(order);
    if (
      (recorded.created || recorded.order.stockTaken === false) &&
      typeof contentStore.takeStock === "function"
    ) {
      await contentStore.takeStock(recorded.order.id, recorded.order.items);
      await orderBook.markStockTaken(recorded.order.id);
    }
    const saved = { ...recorded.order };
    delete saved.stockTaken;
    suppress(data, saved.email);
    enqueue(data, "order", saved);
    await write(data);
    return saved;
  }
  const service = {
    async quote(body) {
      const { published } = await livePublished();
      const { items, ...totals } = await price(published, body, body?.email);
      return totals;
    },
    initialize(token, reference) {
      touch();
      return serial(async () => {
        if (!config.paystackSecret) throw new HttpError(503, "Payment is not configured.");
        const data = await read();
        const checkout = data.checkouts.find(c => c.token === token && !c.completed && !c.cancelled);
        const attempt = checkout?.references?.find(a => a.reference === reference);
        if (!attempt) throw new HttpError(400, "Start checkout again.");
        if (attempt.accessCode) return { accessCode: attempt.accessCode, reference };
        const order = attempt.order;
        // Recheck offers before starting payment; initiated payments keep their quoted amount.
        const { published } = await livePublished();
        const current = await price(published, order, order.email);
        const total = current.total;
        if (total !== order.total || now() - order.updated > 15 * 60000)
          throw new HttpError(400, "Your checkout has changed. Review your bag and try again.");
        if (order.total <= 0) throw new HttpError(400, "Add pieces to your bag.");
        const response = await fetchImpl("https://api.paystack.co/transaction/initialize", {
          method: "POST",
          headers: { Authorization: `Bearer ${config.paystackSecret}`, "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ email: order.email, amount: String(Math.round(order.total * 100)), currency: "GHS", reference,
            metadata: { custom_fields: [
              { display_name: "Customer", variable_name: "customer", value: order.name },
              { display_name: "Promo code", variable_name: "promo_code", value: order.promoCode || "" },
            ] } }),
        });
        const result = await response.json();
        if (!response.ok || !result.status || !result.data?.access_code)
          throw new HttpError(502, "Payment could not be started. Please try again.");
        attempt.accessCode = result.data.access_code;
        await write(data);
        return { accessCode: attempt.accessCode, reference };
      });
    },
    async complete(token, reference) {
      const snapshot = await serial(
        async () =>
          (await read()).checkouts
            .find((c) => c.token === token)
            ?.references?.find((a) => a.reference === reference)?.order,
      );
      if (!snapshot)
        throw new HttpError(
          400,
          "This payment does not belong to this checkout.",
        );
      return this.order({
        ...snapshot,
        id: reference,
        date: new Date(now()).toISOString(),
      });
    },
    async order(order) {
      touch();
      const savedCheckout = await serial(
        async () =>
          (await read()).checkouts
            .flatMap((c) => c.references || [])
            .find((attempt) => attempt.reference === order.id)?.order,
      );
      if (!savedCheckout || savedCheckout.email !== order.email.toLowerCase())
        throw new HttpError(
          400,
          "Start checkout again so the studio can safely record this order.",
        );
      order = {
        ...order,
        ...savedCheckout,
        id: order.id,
        paid: true,
        status: "confirmed",
      };
      const payment = await verify(order.id);
      if (payment.status !== "success" || !matches(payment, order))
        throw new HttpError(
          402,
          "Payment has not been confirmed for this order.",
        );
      if (await takeGiftCard(order)) order.giftCardShort = true;
      const saved = await serial(async () => persistOrder(await read(), order));
      await redeemCode(order);
      void service.tick({ deliverOnly: true }).catch(() => {});
      return saved;
    },
    /** An order the gift card covers in full: no Paystack payment, the card pays. */
    async giftComplete(token, reference) {
      touch();
      const snapshot = await serial(async () =>
        (await read()).checkouts.find((c) => c.token === token)?.references?.find((a) => a.reference === reference)?.order);
      if (!snapshot) throw new HttpError(400, "Start checkout again so the studio can safely record this order.");
      if (snapshot.total !== 0 || !(snapshot.giftAmount > 0)) throw new HttpError(400, "This order still needs payment.");
      if (now() - snapshot.updated > 30 * 60000) throw new HttpError(400, "Your checkout has changed. Review your bag and try again.");
      const order = { ...snapshot, id: reference, date: new Date(now()).toISOString(), paid: true, status: "confirmed" };
      if (!giftCards || !(await giftCards.redeem(order.giftCard, order.id, order.giftAmount)))
        throw new HttpError(400, "Your gift card balance has changed. Check it and try again.");
      const saved = await serial(async () => persistOrder(await read(), order));
      await redeemCode(order);
      void service.tick({ deliverOnly: true }).catch(() => {});
      return saved;
    },
    async giftCardBalance(value) {
      const code = normalizeGiftCode(value);
      const card = code && giftCards ? await giftCards.find(code) : null;
      if (!card || card.status !== "active")
        throw new HttpError(404, "We couldn’t find that gift card. Check the code and try again.");
      return { code, balance: card.balance, amount: card.amount, expiresAt: giftCardExpiry(card), expired: giftCardExpired(card, now()) };
    },
    /** Saves an unpaid gift card and opens its Paystack payment. */
    async buyGiftCard(body) {
      touch();
      if (!config.paystackSecret) throw new HttpError(503, "Payment is not configured.");
      if (!giftCards) throw new HttpError(503, "Gift cards are not available just now.");
      const { published } = await livePublished();
      const settings = published.giftCards;
      if (!settings?.enabled) throw new HttpError(400, "Gift cards are not available just now.");
      const amount = Number(body?.amount);
      if (!settings.amounts.includes(amount)) throw new HttpError(400, "Choose one of the gift card amounts.");
      const forSelf = body?.forSelf === true;
      const clean = (value) => String(value || "").trim().toLowerCase();
      const purchaserEmail = clean(body?.purchaserEmail);
      const recipientEmail = forSelf ? purchaserEmail : clean(body?.recipientEmail);
      for (const email of [purchaserEmail, recipientEmail])
        if (!emailPattern.test(email) || email.length > 254) throw new HttpError(400, "Enter a valid email.");
      const purchaserName = String(body?.purchaserName || "").trim().slice(0, 80);
      const recipientName = forSelf ? purchaserName : String(body?.recipientName || "").trim().slice(0, 80);
      if (!purchaserName || !recipientName) throw new HttpError(400, "Add both names.");
      const message = String(body?.message || "").trim();
      if (message.length > 400) throw new HttpError(400, "Keep the message to 400 characters.");
      const deliverOn = forSelf ? "" : String(body?.deliverOn || "");
      if (deliverOn) {
        const today = new Date(now()).toISOString().slice(0, 10);
        const latest = new Date(now() + 366 * 24 * HOUR).toISOString().slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(deliverOn) || !Number.isFinite(Date.parse(deliverOn)) || deliverOn <= today || deliverOn > latest)
          throw new HttpError(400, "Choose a sending day from tomorrow to a year from now.");
      }
      const design = body?.design === "pearl" ? "pearl" : "burgundy";
      const reference = `GIFT-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
      const card = await giftCards.create({
        code: newGiftCode(), reference, status: "pending", amount, balance: amount,
        purchaserName, purchaserEmail, recipientName, recipientEmail, forSelf, message, deliverOn, design,
        createdAt: new Date(now()).toISOString(), checkAfter: new Date(now() + 10 * 60000).toISOString(),
      });
      const response = await fetchImpl("https://api.paystack.co/transaction/initialize", {
        method: "POST",
        headers: { Authorization: `Bearer ${config.paystackSecret}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ email: purchaserEmail, amount: String(Math.round(card.amount * 100)), currency: "GHS", reference,
          metadata: { custom_fields: [
            { display_name: "Gift card for", variable_name: "gift_for", value: forSelf ? "Themself" : recipientName },
          ] } }),
      });
      const result = await response.json();
      if (!response.ok || !result.status || !result.data?.access_code)
        throw new HttpError(502, "Payment could not be started. Please try again.");
      return { accessCode: result.data.access_code, reference };
    },
    /** Checks a gift card payment with Paystack and issues the card. Safe to call again. */
    async confirmGiftCard(reference) {
      if (!/^GIFT-[A-Z0-9]{12}$/.test(String(reference || ""))) throw new HttpError(400, "Invalid payment reference.");
      touch();
      let card = giftCards ? await giftCards.byReference(reference) : null;
      if (!card) throw new HttpError(404, "We couldn’t find this gift card purchase.");
      if (card.status !== "active") {
        const payment = await verify(reference);
        if (payment.status !== "success" || !giftPaymentMatches(payment, card))
          throw new HttpError(402, "Payment has not been confirmed for this gift card.");
        card = (await giftCards.activate(reference, new Date(now()).toISOString())).card;
      }
      // Queueing is keyed by reference, so a repeat call never sends twice.
      if (now() - (Date.parse(card.paidAt || "") || 0) < HOUR)
        await serial(async () => { const data = await read(); enqueueGiftCard(data, card); await write(data); });
      void service.tick({ deliverOnly: true }).catch(() => {});
      // A gift for someone else stays a surprise: only they get the code.
      return { code: card.forSelf ? card.code : "", amount: card.amount, forSelf: card.forSelf, recipientName: card.recipientName,
        recipientEmail: card.recipientEmail, deliverOn: card.deliverOn, purchaserName: card.purchaserName,
        message: card.message, design: card.design || "burgundy" };
    },
    async giftCards() {
      if (!giftCards) return [];
      return (await giftCards.list()).map((card) => ({ ...card, expiresAt: giftCardExpiry(card), expired: giftCardExpired(card, now()) }));
    },
    async startConsultation(booking) {
      if (!config.paystackSecret) throw new HttpError(503, "Payment is not configured.");
      const response = await fetchImpl("https://api.paystack.co/transaction/initialize", {
        method: "POST",
        headers: { Authorization: `Bearer ${config.paystackSecret}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          email: booking.email,
          amount: String(consultationFee * 100),
          currency: "GHS",
          reference: booking.id,
          metadata: { consultation_id: booking.id },
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.status || !result.data?.access_code)
        throw new HttpError(502, "Payment could not be started. Please try again.");
      return { accessCode: result.data.access_code, reference: booking.id };
    },
    async confirmConsultationPayment(reference, booking) {
      const payment = await verify(reference);
      const paid =
        payment.status === "success" &&
        payment.currency === "GHS" &&
        Number(payment.amount) === (booking.fee || consultationFee) * 100 &&
        String(payment.customer?.email || "").toLowerCase() === booking.email;
      if (!paid)
        throw new HttpError(402, "Payment has not been confirmed for this appointment.");
      return payment;
    },
    async event(kind, record) {
      touch();
      await serial(async () => {
        const data = await read();
        enqueue(data, kind, record);
        await write(data);
      });
      void service.tick({ deliverOnly: true }).catch(() => {});
    },
    async issue(token, reference, reason) {
      touch();
      await serial(async () => {
        const data = await read();
        const c = data.checkouts.find((c) => c.token === token && !c.completed);
        const attempt = c?.references?.find((a) => a.reference === reference);
        if (!attempt) throw new HttpError(400, "Checkout session not found.");
        attempt.issue = reason === "cancelled" ? "cancelled" : "interrupted";
        attempt.nextCheck = 0;
        await write(data);
      });
      void service.tick().catch(() => {});
      return { recorded: true };
    },
    checkout(body) {
      touch();
      return serial(async () => {
        if (!TOKEN.test(body?.token || ""))
          throw new HttpError(400, "Invalid checkout session.");
        const data = await read();
        let current = data.checkouts.find((c) => c.token === body.token);
        if (current?.completed) return { completed: true };
        if (body.cancel) {
          if (current) {
            current.cancelled = true;
            current.updated = now();
            await write(data);
          }
          return { saved: true };
        }
        const email = String(body.email || "")
          .trim()
          .toLowerCase();
        if (!emailPattern.test(email) || email.length > 254)
          throw new HttpError(400, "Enter a valid email.");
        const { published } = await livePublished();
        const quote = await price(published, body, email);
        const destination = body.address || {};
        const code = countryCode(destination.country);
        if (body.reference && !code) throw new HttpError(400, "Choose a delivery country.");
        // Our team arranges every delivery after the order, so the total is the pieces alone.
        const total = quote.total;
        if (body.reference && !/^RMS-[A-Z0-9]{8,24}$/.test(body.reference))
          throw new HttpError(400, "Invalid payment reference.");
        if (body.reference && data.checkouts.some(c => c.references?.some(a => a.reference === body.reference)))
          throw new HttpError(400, "Start a new payment attempt.");
        if (current && current.email !== email) {
          current.cancelled = true;
          data.jobs
            .filter((j) => j.token === current.token && j.state === "pending")
            .forEach((j) => (j.state = "cancelled"));
        }
        const snapshot = {
          token: body.token,
          email,
          name: String(body.name || current?.name || "").slice(0, 80),
          phone: String(body.phone ?? current?.phone ?? "").slice(0, 30),
          address: {
            street: String(
              body.address?.street ?? current?.address?.street ?? "",
            ).slice(0, 120),
            city: String(
              body.address?.city ?? current?.address?.city ?? "",
            ).slice(0, 80),
            state: String(
              body.address?.state ?? current?.address?.state ?? "",
            ).slice(0, 80),
            zip: String(
              body.address?.zip ?? current?.address?.zip ?? "",
            ).slice(0, 20),
            country: countryName(code) || String(
              body.address?.country ?? current?.address?.country ?? "Ghana",
            ).slice(0, 80),
          },
          note: String(body.note ?? current?.note ?? "").slice(0, 500),
          reminderConsent: body.reminderConsent === true,
          ...quote,
          total,
          updated: now(),
          cancelled: false,
        };
        if (!current) {
          current = { created: now(), references: [] };
          data.checkouts.push(current);
        }
        Object.assign(current, snapshot);
        if (
          body.reference &&
          !current.references.some(
            (attempt) => attempt.reference === body.reference,
          )
        )
          current.references.push({
            reference: body.reference,
            order: { ...snapshot },
          });
        data.jobs
          .filter(
            (j) =>
              j.token === body.token &&
              j.kind === "abandoned" &&
              j.state === "pending",
          )
          .forEach((j) => (j.next = now() + 24 * HOUR));
        await write(data);
        return { saved: true, subtotal: quote.subtotal, discount: quote.discount, total, promoCode: quote.promoCode, giftCard: quote.giftCard, giftAmount: quote.giftAmount };
      });
    },
    recover(token) {
      return serial(async () => {
        const data = await read();
        const c = data.checkouts.find(
          (c) =>
            c.token === token &&
            !c.completed &&
            now() - c.created < 30 * 24 * HOUR,
        );
        if (!c)
          throw new HttpError(404, "This saved bag is no longer available.");
        return {
          items: c.items.map(({ productId, size, quantity }) => ({
            productId,
            size,
            quantity,
          })),
        };
      });
    },
    optOut(token) {
      touch();
      return serial(async () => {
        const data = await read();
        const c = data.checkouts.find((c) => c.token === token);
        if (!c)
          throw new HttpError(
            404,
            "This reminder link is no longer available.",
          );
        if (!data.optedOut.includes(c.email)) data.optedOut.push(c.email);
        data.jobs
          .filter(
            (j) =>
              j.kind === "abandoned" &&
              j.to === c.email &&
              j.state === "pending",
          )
          .forEach((j) => (j.state = "cancelled"));
        await write(data);
        return { stopped: true };
      });
    },
    async tick({ deliverOnly = false, auto = false } = {}) {
      if (running) return;
      if (auto && now() < wakeAt) return;
      running = true;
      try {
        await serial(async () => {
          const gen = generation;
          const data = await read();
          const before = JSON.stringify(data);
          // Persisted sessions let payment reconciliation and reminders survive closed tabs/restarts.
          for (const c of deliverOnly ? [] : data.checkouts) {
            if (
              c.completed ||
              c.cancelled ||
              now() - c.created > 30 * 24 * HOUR
            )
              continue;
            let uncertain = false;
            const sendingReminder =
              (!c.reminded && !c.failed && now() - c.updated >= 24 * HOUR) ||
              data.jobs.some(
                (j) =>
                  j.token === c.token &&
                  ["abandoned", "failed", "interrupted"].includes(j.kind) &&
                  j.state === "pending" &&
                  j.next <= now(),
              );
            for (const attempt of c.references || []) {
              const { reference, order: snapshot } = attempt;
              if (attempt.nextCheck > now() && !sendingReminder) {
                if (!["failed", "abandoned"].includes(attempt.status))
                  uncertain = true;
                continue;
              }
              attempt.checks = (attempt.checks || 0) + 1;
              attempt.nextCheck =
                now() +
                Math.min(
                  15 * 60000,
                  60000 * 2 ** Math.min(attempt.checks - 1, 4),
                );
              try {
                const payment = await verify(reference);
                attempt.status = payment.status;
                if (
                  payment.status === "success" &&
                  matches(payment, snapshot)
                ) {
                  if (
                    snapshot.name &&
                    snapshot.phone &&
                    snapshot.address.street &&
                    snapshot.address.city
                  ) {
                    await persistOrder(data, {
                      ...snapshot,
                      id: reference,
                      date: payment.paid_at || new Date(now()).toISOString(),
                      paid: true,
                      status: "confirmed",
                    });
                    await redeemCode({ ...snapshot, id: reference });
                  } else suppress(data, c.email);
                  break;
                }
                if (payment.status === "failed" && matches(payment, snapshot)) {
                  enqueue(data, "failed", { ...snapshot, id: reference });
                  c.failed = true;
                } else if (
                  attempt.issue &&
                  matches(payment, snapshot) &&
                  ["abandoned", "pending", "ongoing"].includes(payment.status)
                ) {
                  enqueue(data, "interrupted", { ...snapshot, id: reference });
                  c.failed = true;
                }
                if (!["failed", "abandoned"].includes(payment.status))
                  uncertain = true;
              } catch {
                uncertain = true;
                if (attempt.issue) {
                  enqueue(data, "interrupted", { ...snapshot, id: reference });
                  c.failed = true;
                }
              }
            }
            if (
              !c.completed &&
              !c.failed &&
              !uncertain &&
              !c.reminded &&
              now() - c.updated >= 24 * HOUR
            ) {
              enqueue(data, "abandoned", c);
              c.reminded = true;
            }
          }
          // Gift card payments whose tab closed before the shop could confirm them.
          if (!deliverOnly && giftCards && config.paystackSecret) {
            for (const card of await giftCards.unsettled(now()).catch(() => [])) {
              try {
                const payment = await verify(card.reference);
                if (payment.status === "success" && giftPaymentMatches(payment, card)) {
                  const { card: active, activated } = await giftCards.activate(card.reference, new Date(now()).toISOString());
                  if (activated) enqueueGiftCard(data, active);
                  continue;
                }
              } catch { /* Not started or not found yet: ask again later. */ }
              await giftCards.recheck(card.reference, new Date(now() + 2 * HOUR).toISOString()).catch(() => {});
            }
          }
          if (JSON.stringify(data) !== before) await write(data);
          const ready = Boolean(
            config.enabled &&
              config.linksReady !== false &&
              config.apiKey &&
              config.from &&
              studioRecipients(config.adminEmail).length,
          );
          if (gen === generation) wakeAt = nextWake(data, ready);
          if (!ready) return;
          for (const job of data.jobs
            .filter((j) => j.state === "pending" && j.next <= now())
            .slice(0, 20)) {
            // Never repeat an ambiguous send after Resend's 24-hour idempotency window.
            if (job.firstAttempt && now() - job.firstAttempt >= 23 * HOUR) {
              job.state = "review";
              await write(data);
              continue;
            }
            const c =
              job.token && data.checkouts.find((c) => c.token === job.token);
            if (
              (["abandoned", "failed", "interrupted"].includes(job.kind) &&
                c?.completed) ||
              (job.kind === "abandoned" &&
                (c?.cancelled ||
                  (job.to === job.email &&
                    (!c?.reminderConsent ||
                      data.optedOut.includes(job.email)))))
            ) {
              job.state = "cancelled";
              await write(data);
              continue;
            }
            try {
              job.message ||= await buildNotificationMessage(
                job.kind,
                job.record,
                job.audience,
                config,
                directory,
              );
              if (job.firstAttempt && !job.from) {
                job.from = config.from;
                job.replyTo = studioRecipients(config.adminEmail)[0];
              }
              job.from ||= config.senders?.[job.kind] || config.from;
              job.replyTo ||=
                job.audience === "admin"
                  ? job.record.email
                  : job.from.match(/<([^>]+)>/)?.[1] || job.from;
              job.firstAttempt ||= now();
              job.attempts++;
              await write(data);
              const attachments =
                job.message.attachments ||
                (await buildNotificationMessage(job.kind, job.record, job.audience, config, directory)).attachments;
              const response = await fetchImpl(
                "https://api.resend.com/emails",
                {
                  method: "POST",
                  signal: AbortSignal.timeout(15000),
                  headers: {
                    Authorization: `Bearer ${config.apiKey}`,
                    "Content-Type": "application/json",
                    "Idempotency-Key": createHash("sha256")
                      .update(job.id)
                      .digest("hex"),
                  },
                  body: JSON.stringify({
                    from: job.from,
                    to: String(job.to).split(","),
                    reply_to: job.replyTo,
                    subject: job.message.subject,
                    html: job.message.html,
                    text: job.message.text,
                    attachments,
                  }),
                },
              );
              if (!response.ok) {
                const error = new Error("Email provider rejected the request.");
                error.status = response.status;
                error.retryAfter =
                  Number(response.headers?.get("retry-after")) || 0;
                throw error;
              }
              job.providerId = (await response.json()).id;
              job.state = "sent";
              job.sent = now();
              delete job.message;
              delete job.error;
            } catch (error) {
              job.error = error.status
                ? `Email provider returned HTTP ${error.status}.`
                : `Email delivery could not finish (${error.name || "Error"}).`;
              job.next =
                now() +
                Math.max(
                  (error.retryAfter || 0) * 1000,
                  Math.min(HOUR, 5000 * 2 ** Math.min(job.attempts, 9)),
                );
            }
            // Pace requests conservatively and honour Retry-After rather than bursting through the provider limit.
            if (fetchImpl === fetch)
              await new Promise((resolve) => setTimeout(resolve, 650));
            await write(data);
          }
          if (gen === generation) wakeAt = nextWake(data, ready);
        });
      } finally {
        running = false;
      }
    },
    settled() {
      return serial(async () => {});
    },
    status() {
      return serial(async () => {
        const counts = remote?.counts ? await remote.counts() : null;
        const data = counts ? null : await read();
        const count = (state) => counts ? counts[state] : data.jobs.filter((j) => j.state === state).length;
        return {
          configured: Boolean(
            config.apiKey && config.from && studioRecipients(config.adminEmail).length,
          ),
          enabled: config.enabled,
          linksReady: config.linksReady !== false,
          paymentsReady: Boolean(config.paystackSecret),
          pending: count("pending"),
          review: count("review"),
          sent: count("sent"),
        };
      });
    },
  };
  return service;
}
