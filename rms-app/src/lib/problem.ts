export const offlineMessage = "You seem to be offline. Check your connection and try again.";
export const unreachableMessage = "We couldn’t connect just now. Check your connection and try again.";

/**
 * The words to show for a failure. Our own messages are plain `Error`s; anything the browser
 * or a library raises (TypeError, SyntaxError, DOMException…) is replaced, never shown.
 */
export function problemMessage(reason: unknown, fallback = "Something went wrong. Please try again.") {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return offlineMessage;
  if (!(reason instanceof Error)) return fallback;
  if (reason.name === "TimeoutError") return "That took too long. Please try again.";
  if (reason.name === "TypeError" && /fetch|network|load failed/i.test(reason.message)) return unreachableMessage;
  return reason.name === "Error" && reason.message ? reason.message : fallback;
}

/** Reads a JSON reply. Host error pages and malformed replies become `fallback`. */
export async function readReply<T>(response: Response, fallback: string): Promise<T> {
  const body: unknown = await response.json().catch(() => null);
  const data = body && typeof body === "object" ? (body as { error?: unknown; verify?: unknown }) : null;
  if (response.ok && data) return data as T;
  const message = data && typeof data.error === "string" && data.error ? data.error : fallback;
  throw Object.assign(new Error(message), { verify: Boolean(data?.verify) });
}
