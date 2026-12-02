import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { createApi } from "./api.mjs";
import { r2Config } from "./r2.mjs";

let handler;

function studio() {
  if (!handler) {
    handler = createApi({
      production: true,
      worker: false,
      directory: resolve(tmpdir(), "rms"),
      r2: r2Config(),
      supabase: {
        url: process.env.SUPABASE_URL,
        secret: process.env.SUPABASE_SECRET_KEY,
      },
    });
  }
  return handler;
}

export function requestPath(url = "/") {
  const current = new URL(url, "http://localhost");
  const forward = current.searchParams.get("forward");
  if (
    forward &&
    forward.startsWith("/") &&
    !forward.includes("..") &&
    /^\/(api|media|uploads)\//.test(forward)
  ) {
    current.searchParams.delete("forward");
    const rest = current.searchParams.toString();
    current.pathname = forward;
    current.search = rest ? `?${rest}` : "";
  }
  if (current.pathname.startsWith("/api/media/") || current.pathname.startsWith("/api/uploads/"))
    current.pathname = current.pathname.slice(4);
  return current.pathname + current.search;
}

function reply(res, status, error) {
  if (res.headersSent) return res.destroy();
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify({ error }));
}

export async function runStudio(req, res) {
  try {
    req.url = requestPath(req.url);
    return await studio()(req, res, () => reply(res, 404, "We couldn’t find that."));
  } catch (error) {
    console.error("RMS studio could not answer.", error?.stack || error);
    reply(res, 503, "The studio is unavailable just now. Please try again shortly.");
  }
}
