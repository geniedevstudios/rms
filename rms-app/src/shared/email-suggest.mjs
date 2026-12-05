// "Did you mean …?" for mistyped email domains (name@gamil.com → name@gmail.com).
// Keep this file identical in rms-app/src/shared, rms-admin/shared and
// rms-unreleased/src/shared (there named .js). It only suggests; the person decides.

export const commonDomains = [
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "ymail.com", "rocketmail.com",
  "hotmail.com", "hotmail.co.uk", "outlook.com", "live.com", "msn.com", "icloud.com", "me.com",
  "mac.com", "aol.com", "proton.me", "protonmail.com", "zoho.com", "gmx.com", "mail.com", "email.com",
];

// Endings people type for ".com" by accident.
const comTypos = new Set(["con", "cpm", "cmo", "ocm", "vom", "xom", "comm", "coom", "cim", "clm", "co,", "om", "c0m"]);

/** Edit distance where swapping two neighbouring letters counts as one change. */
function distance(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
    }
  return rows[a.length][b.length];
}

/** The corrected address, or "" when it looks right. */
export function suggestEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  const at = email.lastIndexOf("@");
  if (at < 1 || at === email.length - 1) return "";
  const local = email.slice(0, at);
  let domain = email.slice(at + 1).replace(/\.+$/, "");
  if (!domain.includes(".")) {
    // "gmail" or "gmailcom" with the dot missing.
    const joined = commonDomains.find((known) => known.replace(/\./g, "") === domain.replace(/\./g, ""));
    if (joined) return `${local}@${joined}`;
    if (commonDomains.some((known) => known.startsWith(`${domain}.`))) return `${local}@${domain}.com`;
    return "";
  }
  if (commonDomains.includes(domain)) return "";
  const parts = domain.split(".");
  const ending = parts[parts.length - 1];
  if (comTypos.has(ending)) domain = [...parts.slice(0, -1), "com"].join(".");
  if (commonDomains.includes(domain)) return `${local}@${domain}`;
  let best = "";
  let bestScore = Infinity;
  for (const known of commonDomains) {
    const score = distance(domain, known);
    if (score < bestScore) {
      best = known;
      bestScore = score;
    }
  }
  // Short domains need a closer match so "me.com" doesn't swallow real addresses.
  const allowed = best.length <= 6 ? 1 : 2;
  if (bestScore <= allowed) return `${local}@${best}`;
  return domain !== email.slice(at + 1) ? `${local}@${domain}` : "";
}
