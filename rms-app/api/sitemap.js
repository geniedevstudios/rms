// /sitemap.xml: every public page of the shop, built from the published catalogue
// so new pieces, collections and journal stories appear without a redeploy.

const staticPages = [
  ["/", "daily", "1.0"],
  ["/shop", "daily", "0.9"],
  ["/custom", "weekly", "0.9"],
  ["/collection", "weekly", "0.8"],
  ["/gift-cards", "monthly", "0.6"],
  ["/about", "monthly", "0.6"],
  ["/journal", "weekly", "0.6"],
  ["/faq", "monthly", "0.4"],
  ["/contact", "monthly", "0.4"],
  ["/delivery", "monthly", "0.3"],
  ["/privacy", "yearly", "0.2"],
  ["/terms", "yearly", "0.2"],
];
const categories = ["Pants", "Tops", "Two piece", "Skirts"];

const escapeXml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);

async function published() {
  const studio = (process.env.RMS_CONTENT_ORIGIN || "https://admin.rivermindstyle.com").replace(/\/$/, "");
  try {
    const response = await fetch(`${studio}/api/cms/published`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    return (await response.json()).content ?? null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "");
  const site = /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `https://${host}` : "https://rivermindstyle.com";
  const content = await published();
  const pages = staticPages.map(([path, changefreq, priority]) => ({ path, changefreq, priority }));
  for (const category of categories)
    pages.push({ path: `/shop?category=${encodeURIComponent(category)}`, changefreq: "daily", priority: "0.7" });
  const list = (key, status) => (Array.isArray(content?.[key]) ? content[key].filter((item) => item?.status === status && item.id) : []);
  for (const piece of list("products", "active"))
    pages.push({ path: `/product/${encodeURIComponent(piece.id)}`, changefreq: "weekly", priority: "0.8", image: piece.image });
  for (const piece of list("customDesigns", "active"))
    pages.push({ path: `/custom/${encodeURIComponent(piece.id)}`, changefreq: "weekly", priority: "0.8", image: piece.image });
  for (const item of list("collections", "published"))
    pages.push({ path: `/collection/${encodeURIComponent(item.id)}`, changefreq: "weekly", priority: "0.7" });
  for (const story of list("journals", "published"))
    pages.push({ path: `/journal/${encodeURIComponent(story.id)}`, changefreq: "monthly", priority: "0.5" });

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...pages.map(({ path, changefreq, priority, image }) =>
      [
        "  <url>",
        `    <loc>${escapeXml(site + path)}</loc>`,
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority}</priority>`,
        typeof image === "string" && image.startsWith("https://")
          ? `    <image:image><image:loc>${escapeXml(image)}</image:loc></image:image>`
          : "",
        "  </url>",
      ].filter(Boolean).join("\n"),
    ),
    "</urlset>",
    "",
  ].join("\n");
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  // A failed catalogue fetch still answers with the fixed pages, cached briefly.
  res.setHeader("Cache-Control", content ? "public, s-maxage=3600, stale-while-revalidate=86400" : "public, s-maxage=300");
  res.status(200).send(body);
}
