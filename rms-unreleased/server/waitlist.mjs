import { mkdir, readFile, appendFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { sendInvitation } from "./invitation-mail.mjs";
import { bookLaunchEmails } from "./launch-mail.mjs";
export function validateEntry(input) {
  if (
    !input ||
    typeof input !== "object" ||
    typeof input.name !== "string" ||
    typeof input.email !== "string"
  )
    return null;
  const name = input.name.trim().replace(/\s+/g, " ");
  const email = input.email.trim().toLowerCase();
  if (
    !name ||
    name.length > 80 ||
    /[\x00-\x1f]/.test(name) ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    input.website
  )
    return null;
  return {
    name,
    email,
    finish: input.finish === "pearl" ? "pearl" : "obsidian",
  };
}
export function createWaitlistStore(file) {
  let queue = Promise.resolve();
  return function reserve(entry) {
    const operation = queue.then(async () => {
      let content = "";
      try {
        content = await readFile(file, "utf8");
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
      const records = content.trim()
        ? content
            .trim()
            .split("\n")
            .map((line) => JSON.parse(line))
        : [];
      // Report an existing membership without returning stored names or references.
      if (records.some((record) => record.email === entry.email))
        return { status: "already_registered" };
      const reference = `RMS-${randomUUID().slice(0, 8).toUpperCase()}`;
      await mkdir(dirname(file), { recursive: true, mode: 0o700 });
      await appendFile(
        file,
        JSON.stringify({
          ...entry,
          reference,
          createdAt: new Date().toISOString(),
          consent: "RMS launch updates",
          consentVersion: "2026-11-02",
        }) + "\n",
        { mode: 0o600 },
      );
      return { status: "reserved", reference };
    });
    queue = operation.catch(() => {});
    return operation;
  };
}
async function errorCode(response) {
  try {
    return (await response.json()).code || "";
  } catch {
    return "";
  }
}
function unavailable(code) {
  const error = new Error(
    code === "PGRST205"
      ? "The invitation list isn't ready yet. Please try again shortly."
      : "Your invitation couldn’t be saved right now. Please try again shortly.",
  );
  error.status = 503;
  return error;
}
// Only a code with the expected shape and dates is ever emailed.
function readOffer(offer) {
  if (!offer || typeof offer.code !== "string" || !/^RMS25-[A-Z0-9]{10}$/.test(offer.code)) return null;
  const percent = Number(offer.percent);
  const validFrom = Date.parse(offer.validFrom);
  const validUntil = Date.parse(offer.validUntil);
  if (!Number.isInteger(percent) || !Number.isFinite(validFrom) || !Number.isFinite(validUntil)) return null;
  return { code: offer.code, percent, validFrom: new Date(validFrom).toISOString(), validUntil: new Date(validUntil).toISOString() };
}
export function createSupabaseWaitlist({
  url,
  apiKey,
  resendKey,
  from,
  fetchImpl = fetch,
  now = () => Date.now(),
}) {
  const headers = { apikey: apiKey, "Content-Type": "application/json" };
  const row = (entry, reference) => ({
    name: entry.name,
    email: entry.email,
    reference,
    finish: entry.finish,
    consent: "RMS launch updates",
    consent_version: "2026-11-02",
  });
  // Before supabase/waitlist-offer.sql is run, join_waitlist doesn't exist; signups still save.
  async function insertOnly(entry, reference) {
    const response = await fetchImpl(`${url}/rest/v1/waitlist`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify(row(entry, reference)),
    });
    if (response.status === 409) return { status: "already_registered" };
    if (!response.ok) {
      const code = await errorCode(response);
      if (code === "23505") return { status: "already_registered" };
      throw unavailable(code);
    }
    return { status: "reserved", offer: null };
  }
  async function join(entry, reference) {
    const fields = row(entry, reference);
    const response = await fetchImpl(`${url}/rest/v1/rpc/join_waitlist`, {
      method: "POST",
      headers,
      body: JSON.stringify(Object.fromEntries(Object.entries(fields).map(([key, value]) => [`p_${key}`, value]))),
    });
    if (!response.ok) {
      const code = await errorCode(response);
      if (response.status === 404 || code === "PGRST202") return insertOnly(entry, reference);
      if (code === "23505") return { status: "already_registered" };
      throw unavailable(code);
    }
    const result = await response.json();
    if (result?.status === "already_registered") return { status: "already_registered" };
    return { status: "reserved", offer: readOffer(result?.offer) };
  }
  return async function reserve(entry) {
    const reference = `RMS-${randomUUID().slice(0, 8).toUpperCase()}`;
    const saved = await join(entry, reference);
    if (saved.status !== "reserved") return saved;
    const emailed = await sendInvitation({
      fetchImpl,
      apiKey: resendKey,
      from,
      to: entry.email,
      name: entry.name,
      reference,
      finish: entry.finish,
      offer: saved.offer,
    }).catch((error) => {
      // They are already on the list, so a failed email must not read as a failed signup.
      console.error("The invitation email could not be sent.", error?.message || error);
      return false;
    });
    // Everyone who joins before launch also gets the "shop is open" email at midnight
    // and the 9am reminder, booked now so nothing has to be re-run later.
    await bookLaunchEmails({
      fetchImpl,
      apiKey: resendKey,
      from,
      to: entry.email,
      name: entry.name,
      offer: saved.offer,
      now: now(),
    });
    // Normally the code only travels by email; the page just learns that one is on its way.
    return {
      status: "reserved",
      reference,
      emailed,
      offer: Boolean(saved.offer),
      // If the email didn't go out, show the code on the page so it isn't lost.
      ...(saved.offer && emailed === false ? { offerCode: saved.offer.code } : {}),
    };
  };
}
