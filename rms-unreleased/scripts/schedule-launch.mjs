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
// --wave defaults to "open". --schedule can be run again later: people already scheduled are
// skipped, so only new sign-ups are added. Run after midnight, "open" sends to new sign-ups
// straight away; "reminder" is never sent after 9am.
// --skip-buyers (any time before 9am on the 10th) cancels the reminder for anyone who has
// already placed a paid order.
import { mkdir, readFile, writeFile } from "node:fs/promises";

import { launchAttachments, launchMessage } from "../server/launch-mail.mjs";

const launchAt = "2026-12-10T00:00:00.000Z"; // matches rms-app/src/shared/launch.mjs
const waves = {
  open: { at: launchAt, lateSend: true },
  reminder: { at: "2026-12-10T09:00:00.000Z", lateSend: false },
};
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
    let skipped = 0;
    for (const [memberId, entry] of Object.entries(ledger)) {
      if (entry.cancelled || !buyers.has(entry.email.toLowerCase())) continue;
      try {
        await resend(`/emails/${entry.emailId}/cancel`);
        ledger[memberId] = { ...entry, cancelled: true, reason: "ordered" };
        skipped += 1;
        console.log(`Skipped ${mask(entry.email)} (already ordered)`);
      } catch (error) {
        console.log(`Could not cancel ${mask(entry.email)}: ${error.message}`);
      }
      await saveLedger(ledger);
      await wait(700);
    }
    console.log(`${skipped} reminder${skipped === 1 ? "" : "s"} cancelled for people who have ordered.`);
    return;
  }

  if (has("--cancel")) {
    if (!has("--confirm")) throw new Error("Cancelling stops every scheduled launch email. Add --confirm to do it.");
    const ledger = await readLedger();
    for (const [memberId, entry] of Object.entries(ledger)) {
      if (entry.cancelled) continue;
      try {
        await resend(`/emails/${entry.emailId}/cancel`);
        ledger[memberId] = { ...entry, cancelled: true };
        console.log(`Cancelled ${mask(entry.email)}`);
      } catch (error) {
        console.log(`Could not cancel ${mask(entry.email)}: ${error.message}`);
      }
      await saveLedger(ledger);
      await wait(700);
    }
    return;
  }

  const people = await recipients();
  const ledger = await readLedger();
  // Someone cancelled for having ordered is never re-added.
  const fresh = people.filter((person) => !ledger[person.id] || (ledger[person.id].cancelled && ledger[person.id].reason !== "ordered"));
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
