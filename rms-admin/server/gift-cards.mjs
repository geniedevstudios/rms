import { writeFile, rename, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { randomInt, randomUUID } from "node:crypto";
import { serialTask } from "./serial-task.mjs";
import { readJsonIfPresent } from "./studio-db.mjs";

// No 0/O, 1/I/L: codes are read off an email and typed at checkout.
const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const block = () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");
export const newGiftCode = () => `RMS-GIFT-${block()}-${block()}`;
export const giftCodePattern = /^RMS-GIFT-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
/** Accepts the code with or without dashes, in any case. */
export function normalizeGiftCode(value) {
  const raw = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = raw.startsWith("RMSGIFT") ? raw.slice(7) : raw;
  return body.length === 8 ? `RMS-GIFT-${body.slice(0, 4)}-${body.slice(4)}` : "";
}
const cents = (value) => Math.round(Number(value) * 100) / 100;

export const giftCardDays = 90;
/** A card lasts 90 days from reaching its recipient: 08:00 Ghana time on a chosen day, otherwise the moment it was paid. */
export function giftCardExpiry(card) {
  const paid = Date.parse(card?.paidAt || card?.createdAt || "");
  const delivered = card?.deliverOn ? Date.parse(`${card.deliverOn}T08:00:00Z`) : NaN;
  const start = Math.max(Number.isFinite(paid) ? paid : 0, Number.isFinite(delivered) ? delivered : 0);
  return start ? new Date(start + giftCardDays * 86400000).toISOString() : null;
}
export function giftCardExpired(card, now = Date.now()) {
  const expiry = giftCardExpiry(card);
  return !!expiry && now >= Date.parse(expiry);
}

/** Gift cards kept in a JSON file, for local work without Supabase. */
export function createGiftCardStore(directory) {
  const file = resolve(directory, "gift-cards.json");
  const mutate = serialTask();
  async function read() {
    const data = await readJsonIfPresent(file);
    return data && Array.isArray(data.cards) ? data : { cards: [], redemptions: [] };
  }
  async function write(data) {
    await mkdir(directory, { recursive: true });
    const temp = `${file}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(data, null, 2), { mode: 0o600 });
    await rename(temp, file);
  }
  return {
    create(card) { return mutate(async () => {
      const data = await read();
      const existing = data.cards.find((c) => c.reference === card.reference);
      if (existing) return existing;
      data.cards.unshift(card);
      await write(data);
      return card;
    }); },
    async find(code) { return (await read()).cards.find((c) => c.code === code) ?? null; },
    async byReference(reference) { return (await read()).cards.find((c) => c.reference === reference) ?? null; },
    activate(reference, paidAt) { return mutate(async () => {
      const data = await read();
      const card = data.cards.find((c) => c.reference === reference);
      if (!card) return { card: null, activated: false };
      if (card.status === "active") return { card, activated: false };
      Object.assign(card, { status: "active", paidAt, checkAfter: null });
      await write(data);
      return { card, activated: true };
    }); },
    recheck(reference, at) { return mutate(async () => {
      const data = await read();
      const card = data.cards.find((c) => c.reference === reference);
      if (card) { card.checkAfter = at; await write(data); }
    }); },
    async unsettled(now) {
      return (await read()).cards.filter((c) => c.status === "pending" &&
        now - Date.parse(c.createdAt) < 48 * 3600000 && (Date.parse(c.checkAfter || "") || 0) <= now).slice(0, 10);
    },
    redeem(code, orderId, amount) { return mutate(async () => {
      const data = await read();
      if (data.redemptions.some((r) => r.code === code && r.orderId === orderId)) return true;
      const card = data.cards.find((c) => c.code === code && c.status === "active");
      if (!card || card.balance < amount) return false;
      card.balance = cents(card.balance - amount);
      data.redemptions.push({ code, orderId, amount, at: new Date().toISOString() });
      await write(data);
      return true;
    }); },
    async list() { return (await read()).cards; },
  };
}

function cardRow(card) {
  return {
    code: card.code,
    reference: card.reference,
    status: card.status,
    amount: card.amount,
    balance: card.balance,
    purchaser_email: card.purchaserEmail,
    recipient_email: card.recipientEmail,
    deliver_on: card.deliverOn || null,
    check_after: card.checkAfter || null,
    record: card,
    created_at: card.createdAt,
    paid_at: card.paidAt || null,
  };
}
function cardFrom(row) {
  if (!row) return null;
  return {
    ...(row.record || {}),
    code: row.code,
    reference: row.reference,
    status: row.status,
    amount: Number(row.amount),
    balance: Number(row.balance),
    checkAfter: row.check_after,
    paidAt: row.paid_at,
  };
}

/** Gift cards in Supabase (supabase/gift-cards.sql). */
export function createRemoteGiftCards(client, unavailable) {
  const one = async (column, value) => {
    const { data, error } = await client.from("gift_cards").select("*").eq(column, value).maybeSingle();
    if (error) throw unavailable(error);
    return cardFrom(data);
  };
  return {
    async create(card) {
      const { error } = await client.from("gift_cards").insert(cardRow(card));
      if (error && error.code !== "23505") throw unavailable(error);
      const saved = await one("reference", card.reference);
      if (!saved) throw unavailable(error || new Error("Gift card was not saved."));
      return saved;
    },
    find: (code) => one("code", code),
    byReference: (reference) => one("reference", reference),
    async activate(reference, paidAt) {
      const current = await one("reference", reference);
      if (!current) return { card: null, activated: false };
      const record = { ...current, status: "active", paidAt, checkAfter: null };
      const { data, error } = await client.from("gift_cards")
        .update({ status: "active", paid_at: paidAt, check_after: null, record })
        .eq("reference", reference).eq("status", "pending").select("*");
      if (error) throw unavailable(error);
      if (data?.length) return { card: cardFrom(data[0]), activated: true };
      return { card: await one("reference", reference), activated: false };
    },
    async recheck(reference, at) {
      const { error } = await client.from("gift_cards").update({ check_after: at }).eq("reference", reference);
      if (error) throw unavailable(error);
    },
    async unsettled(now) {
      const { data, error } = await client.from("gift_cards").select("*")
        .eq("status", "pending")
        .gt("created_at", new Date(now - 48 * 3600000).toISOString())
        .or(`check_after.is.null,check_after.lte.${new Date(now).toISOString()}`)
        .limit(10);
      if (error) throw unavailable(error);
      return (data || []).map(cardFrom);
    },
    async redeem(code, orderId, amount) {
      const { data, error } = await client.rpc("redeem_gift_card", { p_code: code, p_order: orderId, p_amount: amount });
      if (error) throw unavailable(error);
      return data === true;
    },
    async list() {
      const { data, error } = await client.from("gift_cards").select("*").order("created_at", { ascending: false }).limit(500);
      if (error) throw unavailable(error);
      return (data || []).map(cardFrom);
    },
  };
}
