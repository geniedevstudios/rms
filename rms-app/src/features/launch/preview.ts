import { launched, previewHeader } from "../../shared/launch.mjs";

const storageKey = "rms-preview";

function savedKey() {
  try {
    return localStorage.getItem(storageKey) || "";
  } catch {
    return "";
  }
}

function saveKey(key: string) {
  try {
    if (key) localStorage.setItem(storageKey, key);
    else localStorage.removeItem(storageKey);
  } catch {
    /* private mode: preview lasts this visit only */
  }
}

/** Takes ?preview=… off the address and keeps it in this browser. */
function claimKeyFromAddress() {
  const url = new URL(window.location.href);
  const key = url.searchParams.get("preview");
  if (key === null) return;
  saveKey(key.trim());
  url.searchParams.delete("preview");
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
}

/** Sends the preview key with the shop's own API requests, so the studio lets the team pay. */
function sendKeyWithRequests(key: string) {
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!new URL(url, window.location.href).pathname.startsWith("/api/cms/")) return original(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set(previewHeader, key);
    return original(input, { ...init, headers });
  };
}

/** Whether this browser holds a preview key the studio accepts. */
async function checkKey(key: string) {
  try {
    const response = await fetch("/api/cms/preview", { headers: { [previewHeader]: key }, cache: "no-store" });
    return response.ok;
  } catch {
    return false;
  }
}

let offset = 0;

/** Difference between the server clock and this device, so a wrong phone clock can't open early or late. */
async function measureClock() {
  try {
    const sent = Date.now();
    const response = await fetch("/", { method: "HEAD", cache: "no-store" });
    const server = Date.parse(response.headers.get("date") || "");
    if (Number.isFinite(server)) offset = server + (Date.now() - sent) / 2 - Date.now();
  } catch {
    offset = 0;
  }
}

/** The time by the server's clock. The gate and the countdown both read this, so they always agree. */
export const serverNow = () => Date.now() + offset;

/** True when the shop should open now: after launch, or before it with a valid preview key. */
export async function shopOpen() {
  claimKeyFromAddress();
  const key = savedKey();
  // Until a day after launch, trust the server clock over the phone.
  if (!launched(Date.now() - 86_400_000)) await measureClock();
  if (launched(serverNow())) {
    if (key) saveKey("");
    return true;
  }
  if (!key || !(await checkKey(key))) {
    if (key) saveKey("");
    return false;
  }
  sendKeyWithRequests(key);
  document.documentElement.dataset.preview = "";
  return true;
}
