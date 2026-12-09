const requestHop = new Set([
  "accept-encoding",
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "transfer-encoding",
]);
const responseHop = new Set([
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "transfer-encoding",
]);

function targetPath(url) {
  const current = new URL(url || "/", "http://localhost");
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

async function bodyOf(req) {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function unavailable(res, status) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify({ error: "We can’t reach RIVERMINDSTYLE just now. Please try again shortly." }));
}

export default async function proxyToStudio(req, res) {
  const origin = (
    process.env.RMS_CONTENT_ORIGIN || "https://admin.rivermindstyle.com"
  ).replace(/\/$/, "");
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (requestHop.has(key) || value == null) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  const path = targetPath(req.url);
  let response;
  let bytes;
  try {
    response = await fetch(origin + path, {
      method: req.method,
      headers,
      body: await bodyOf(req),
      redirect: "manual",
    });
    if (req.method !== "HEAD" && response.body) bytes = Buffer.from(await response.arrayBuffer());
  } catch (error) {
    console.error("RMS studio could not be reached.", error?.stack || error);
    return unavailable(res, 502);
  }
  // A crashed or missing studio answers with a host error page; shoppers never see it.
  const json = /\bjson\b/.test(response.headers.get("content-type") || "");
  if (path.startsWith("/api/") && response.status >= 400 && !json) {
    console.error("RMS studio sent an unexpected reply.", response.status);
    return unavailable(res, response.status >= 500 ? response.status : 502);
  }
  const outgoing = {};
  response.headers.forEach((value, key) => {
    if (key === "set-cookie" || responseHop.has(key)) return;
    outgoing[key] = value;
  });
  const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  if (cookies.length) outgoing["set-cookie"] = cookies;
  // Published content is the same for everyone: let the shop's edge keep it for a minute too.
  if (path === "/api/cms/published" && response.status === 200 && !cookies.length) {
    outgoing["cache-control"] = "public, max-age=0, must-revalidate";
    outgoing["vercel-cdn-cache-control"] = "max-age=60, stale-while-revalidate=300";
  }
  res.writeHead(response.status, outgoing);
  res.end(bytes);
}
