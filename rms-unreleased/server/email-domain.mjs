// Whether an email's domain can receive mail at all (it publishes a mail server).
// Catches made-up and misspelt domains such as "gmial.com". It can't tell whether the
// mailbox itself exists. Keep identical in rms-admin/server and rms-unreleased/server.
import { resolveMx } from "node:dns/promises";

const cache = new Map();
const hour = 3_600_000;
// Answers that mean the domain has no mail server. Anything else (timeouts, DNS trouble)
// lets the address through, so a slow lookup never blocks a real customer.
const missing = new Set(["ENOTFOUND", "ENODATA", "NXDOMAIN"]);

export const mailboxMessage = "This email address can't receive mail. Please check it and try again.";

export async function domainReceivesMail(email, { lookup = resolveMx, timeoutMs = 2500, now = Date.now } = {}) {
  const domain = String(email || "").trim().toLowerCase().split("@").pop();
  if (!domain || !domain.includes(".")) return false;
  const known = cache.get(domain);
  if (known && now() - known.at < 6 * hour) return known.ok;
  let ok;
  try {
    const records = await Promise.race([
      lookup(domain),
      new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), timeoutMs)),
    ]);
    // A lone record pointing at "." (null MX) means the domain refuses all mail.
    ok = records.some((record) => record.exchange && record.exchange !== ".");
  } catch (error) {
    if (!missing.has(error?.code)) return true;
    ok = false;
  }
  cache.set(domain, { ok, at: now() });
  return ok;
}
