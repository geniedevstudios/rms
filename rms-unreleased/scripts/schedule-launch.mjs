// Schedules the launch emails for everyone on the waitlist (Ghana time = GMT):
//   open      "The shop is open"         00:00 on 10 December 2026
//   reminder  "In case you missed it"    09:00 on 10 December 2026
// Each person gets their own email so code holders see their personal code.
//
// Run from rms-unreleased with the studio's server keys (they can read the waitlist):
//   node --env-file=../rms-admin/.env.local scripts/schedule-launch.mjs --preview
//   node --env-file=../rms-admin/.env.local scripts/schedule-launch.mjs --dry-run [--wave reminder]
//   node --env-file=../rms-admin/.env.local scripts/schedule-launch.mjs --test you@example.com
//   node --env-file=../rms-admin/.env.local scripts/schedule-launch.mjs --schedule --confirm [--wave reminder]
//   node --env-file=../rms-admin/.env.local scripts/schedule-launch.mjs --cancel --confirm [--wave reminder]
//   node --env-file=../rms-admin/.env.local scripts/schedule-launch.mjs --skip-buyers --confirm
//
// --wave defaults to "open". New sign-ups are booked by the waitlist itself as they join
// (server/waitlist.mjs). --schedule can be run again later: anyone with a launch email already
// booked in Resend (by this script or by the waitlist) is skipped, so only people missed are added. Run after midnight, "open" sends to new sign-ups
// straight away; "reminder" is never sent after 9am.
// --skip-buyers (any time before 9am on the 10th) cancels the reminder for anyone who has
// already placed a paid order.
import { mkdir, readFile, writeFile } from "node:fs/promises";

import { launchAt, launchAttachments, launchMessage, launchWaves as waves } from "../server/launch-mail.mjs";
const campaignId = "waitlist-25";
const previewDir = new URL("../data/launch-previews/", import.meta.url);

const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const option = (flag) => (has(flag) ? args[args.indexOf(flag) + 1] : undefined);
const waveName = has("--skip-buyers") ? "reminder" : option("--wave") || "open";
if (!waves[waveName]) throw new Error(`--wave must be one of: ${Object.keys(waves).join(", ")}`);
const wave = waves[waveName];
const ledgerFile = new URL(`../data/launch-schedule-${waveName}.json`, import.meta.url);
const env = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} (run with --env-file=../rms-admin/.env.local).`);
  return value;
};

const sampleOffer = { code: "RMS25-SAMPLE0000", percent: 25, validFrom: "2026-12-10T00:00:00Z", validUntil: "2026-12-13T23:59:59.999Z" };

async function supabase(path) {
  const key = env("SUPABASE_SECRET_KEY");
  const response = await fetch(`${env("SUPABASE_URL").replace(/\/$/, "")}/rest/v1/${path}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!response.ok) throw new Error(`Supabase ${path.split("?")[0]}: ${response.status} ${await response.text()}`);
  return response.json();
}

/** Everyone on the waitlist, with their unused personal code if they have one. */
async function recipients() {
  const [members, codes, campaigns] = await Promise.all([
    supabase("waitlist?select=id,name,email&order=created_at.asc"),
    supabase(`offer_codes?select=code,waitlist_id,redeemed_at&campaign_id=eq.${campaignId}`),
    supabase(`offer_campaigns?select=percent,valid_from,valid_until&id=eq.${campaignId}`),
  ]);
  const campaign = campaigns[0];
  const byMember = new Map(codes.filter((code) => !code.redeemed_at).map((code) => [code.waitlist_id, code.code]));
  return members.map((member) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    offer:
      campaign && byMember.has(member.id)
        ? { code: byMember.get(member.id), percent: campaign.percent, validFrom: campaign.valid_from, validUntil: campaign.valid_until }
        : null,
  }));
}

async function readLedger() {
  try {
    return JSON.parse(await readFile(ledgerFile, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}

async function saveLedger(ledger) {
  await mkdir(new URL("./", ledgerFile), { recursive: true });
  await writeFile(ledgerFile, JSON.stringify(ledger, null, 2));
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function resend(path, body, idempotencyKey) {
  const response = await fetch(`https://api.resend.com${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Resend ${path}: ${response.status} ${reply.message || JSON.stringify(reply)}`);
  return reply;
}

async function resendGet(path) {
  const response = await fetch(`https://api.resend.com${path}`, { headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}` } });
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Resend ${path.split("?")[0]}: ${response.status} ${reply.message || JSON.stringify(reply)}`);
  return reply;
}

// Resend gives times like "2026-12-10 09:00:00.000000+00".
const resendTime = (value) => (value ? Date.parse(String(value).replace(" ", "T").replace(/\.(\d{3})\d*/, ".$1").replace(/\+00$/, "Z")) : NaN);
const live = new Set(["scheduled", "queued", "sent", "delivered", "delivery_delayed", "opened", "clicked"]);
const isOpenSubject = (subject) => /^The shop is open\b/.test(subject) || subject === "RIVERMINDSTYLE is open";

/**
 * Launch emails for this wave that Resend already holds, whoever booked them (this script or
 * the waitlist at sign-up): address -> [{ id, scheduled }]. Cancelled and suppressed ones don't count.
 */
async function bookedInResend() {
  const at = Date.parse(wave.at);
  const booked = new Map();
  let after;
  for (let page = 0; page < 50; page += 1) {
    const reply = await resendGet(`/emails?limit=100${after ? `&after=${after}` : ""}`);
    for (const sent of reply.data || []) {
      if (!live.has(sent.last_event)) continue;
      const scheduledFor = resendTime(sent.scheduled_at);
      // "open" sent straight away to a late sign-up has no scheduled time.
      const lateOpen = waveName === "open" && !sent.scheduled_at && resendTime(sent.created_at) >= at - 120_000 && isOpenSubject(sent.subject || "");
      if (scheduledFor !== at && !lateOpen) continue;
      for (const address of [].concat(sent.to || [])) {
        const key = String(address).trim().toLowerCase();
        booked.set(key, [...(booked.get(key) || []), { id: sent.id, scheduled: sent.last_event === "scheduled" }]);
      }
    }
    if (!reply.has_more || !reply.data?.length) break;
    after = reply.data[reply.data.length - 1].id;
    await wait(300);
  }
  return booked;
}

/** Every still-scheduled email for this wave, from Resend and the ledger: [{ id, email, memberId? }]. */
async function scheduledEmails(ledger) {
  const found = new Map();
  for (const [memberId, entry] of Object.entries(ledger))
    if (!entry.cancelled && entry.scheduledAt !== "sent now") found.set(entry.emailId, { id: entry.emailId, email: entry.email, memberId });
  for (const [address, emails] of await bookedInResend())
    for (const sent of emails) if (sent.scheduled && !found.has(sent.id)) found.set(sent.id, { id: sent.id, email: address });
  return [...found.values()];
}

async function cancelEmails(list, ledger, reason) {
  let cancelled = 0;
  for (const item of list) {
    try {
      await resend(`/emails/${item.id}/cancel`);
      if (item.memberId) ledger[item.memberId] = { ...ledger[item.memberId], cancelled: true, ...(reason ? { reason } : {}) };
      cancelled += 1;
      console.log(`Cancelled ${mask(item.email)}${reason === "ordered" ? " (already ordered)" : ""}`);
    } catch (error) {
      console.log(`Could not cancel ${mask(item.email)}: ${error.message}`);
    }
    await saveLedger(ledger);
    await wait(700);
  }
  return cancelled;
}

async function email({ to, name, offer, scheduledAt, idempotencyKey, subjectPrefix = "", kind = waveName }) {
  const message = launchMessage({ name, offer, wave: kind });
  return resend(
    "/emails",
    {
      from: env("RESEND_FROM"),
      to: [to],
      subject: subjectPrefix + message.subject,
      html: message.html,
      text: message.text,
      attachments: await launchAttachments(),
      ...(scheduledAt ? { scheduled_at: scheduledAt } : {}),
    },
    idempotencyKey,
  );
}

const mask = (address) => address.replace(/^(.).*?(@.*)$/, "$1•••$2");

async function main() {
  if (has("--preview")) {
    await mkdir(previewDir, { recursive: true });
    for (const kind of Object.keys(waves))
      for (const [label, offer] of [["with-code", sampleOffer], ["without-code", null]])
        await writeFile(
          new URL(`${kind}-${label}.html`, previewDir),
          launchMessage({ name: "Ama Mensah", offer, wave: kind }).html.replaceAll("cid:invitation-hero", "../../public/invitation-hero.jpg"),
        );
    console.log("Previews written to rms-unreleased/data/launch-previews/");
    return;
  }

  if (has("--test")) {
    const to = args[args.indexOf("--test") + 1];
    if (!to || !to.includes("@")) throw new Error("Give an address: --test you@example.com");
    const kinds = has("--wave") ? [waveName] : Object.keys(waves);
    for (const kind of kinds)
      for (const offer of [sampleOffer, null]) {
        const sent = await email({ to, name: "Ama Mensah", offer, kind, subjectPrefix: `[TEST ${kind}] ` });
        console.log(`Sent ${kind} test ${offer ? "with" : "without"} a code to ${to}: ${sent.id}`);
        await wait(700);
      }
    return;
  }

  if (has("--skip-buyers")) {
    if (!has("--confirm")) throw new Error("This cancels the 9am reminder for people who have ordered. Add --confirm to do it.");
    if (Date.now() >= Date.parse(wave.at)) throw new Error("The reminder has already gone out.");
    const orders = await supabase(`orders?select=email&paid=eq.true&placed_at=gte.${launchAt}`);
    const buyers = new Set(orders.map((order) => String(order.email || "").trim().toLowerCase()));
    const ledger = await readLedger();
    const toCancel = (await scheduledEmails(ledger)).filter((item) => buyers.has(item.email.toLowerCase()));
    const skipped = await cancelEmails(toCancel, ledger, "ordered");
    console.log(`${skipped} reminder${skipped === 1 ? "" : "s"} cancelled for people who have ordered.`);
    return;
  }

  if (has("--cancel")) {
    if (!has("--confirm")) throw new Error("Cancelling stops every scheduled launch email. Add --confirm to do it.");
    const ledger = await readLedger();
    const cancelled = await cancelEmails(await scheduledEmails(ledger), ledger);
    console.log(`${cancelled} "${waveName}" email${cancelled === 1 ? "" : "s"} cancelled.`);
    return;
  }

  const people = await recipients();
  const ledger = await readLedger();
  const inResend = await bookedInResend();
  // Skip anyone already booked in Resend (by this script or the waitlist). Someone cancelled
  // for having ordered is never re-added.
  const fresh = people.filter(
    (person) =>
      !inResend.has(person.email.trim().toLowerCase()) &&
      (!ledger[person.id] || (ledger[person.id].cancelled && ledger[person.id].reason !== "ordered")),
  );
  const withCodes = people.filter((person) => person.offer).length;
  console.log(`"${waveName}" email at ${wave.at} · ${people.length} on the waitlist · ${withCodes} with an unused code · ${people.length - fresh.length} already scheduled · ${fresh.length} to schedule`);

  if (has("--dry-run") || !has("--schedule")) {
    for (const person of fresh) console.log(`  ${mask(person.email)}${person.offer ? " · with code" : ""}`);
    console.log(has("--schedule") ? "" : "Dry run only. Nothing was sent. Use --schedule --confirm to schedule.");
    return;
  }
  if (!has("--confirm")) throw new Error("This schedules real emails to real people. Add --confirm to do it.");

  // Before its time: queue it. After: "open" goes to late sign-ups now, "reminder" not at all.
  const early = Date.now() < Date.parse(wave.at) - 120_000;
  if (!early && !wave.lateSend) throw new Error(`It is past ${wave.at}; the ${waveName} email is no longer sent.`);
  const scheduledAt = early ? wave.at : undefined;
  for (const person of fresh) {
    try {
      const sent = await email({
        to: person.email,
        name: person.name,
        offer: person.offer,
        scheduledAt,
        // A fresh key after a cancel, so Resend treats the new send as new.
        idempotencyKey: `rms-launch-2026-${waveName}-${person.id}${ledger[person.id]?.cancelled ? `-${Date.now()}` : ""}`,
      });
      ledger[person.id] = { email: person.email, emailId: sent.id, scheduledAt: scheduledAt || "sent now", withCode: !!person.offer };
      await saveLedger(ledger);
      console.log(`${scheduledAt ? "Scheduled" : "Sent"} ${mask(person.email)}${person.offer ? " · with code" : ""}`);
    } catch (error) {
      console.log(`Failed ${mask(person.email)}: ${error.message}`);
    }
    await wait(700);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
