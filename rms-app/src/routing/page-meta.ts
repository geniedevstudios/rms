/** Title, description and canonical address for search engines and shared links. */
const brand = "RIVERMINDSTYLE";
export const homeTitle = `Women's Clothing & Made-to-Order Fashion in Accra, Ghana | ${brand}`;
export const defaultDescription =
  "RIVERMINDSTYLE is a women's fashion house in Accra, Ghana: ready-to-wear dresses, sets, tops and skirts, and made-to-order pieces cut to your measurements. We ship worldwide.";

/** Pages that describe a service get a "<service> in <area>" title. */
export const servicePages = new Map<string, { title: string; description: string }>([
  ["/", { title: homeTitle, description: defaultDescription }],
  ["/shop", {
    title: `Shop Women's Clothing Online in Ghana | ${brand}`,
    description: "Shop RIVERMINDSTYLE ready-to-wear: dresses, two-piece sets, tops, skirts and pants designed in Accra, Ghana. Delivery across Ghana and worldwide shipping.",
  }],
  ["/custom", {
    title: `Made-to-Order & Custom Dresses in Accra, Ghana | ${brand}`,
    description: "Custom and made-to-order dresses and sets from our Accra atelier, cut to your measurements. Book a consultation or order a design online.",
  }],
  ["/collection", {
    title: `Women's Fashion Collections from Accra, Ghana | ${brand}`,
    description: "Explore RIVERMINDSTYLE collections: considered silhouettes and expressive femininity, designed and made in Accra, Ghana.",
  }],
  ["/gift-cards", {
    title: `Fashion Gift Cards in Ghana | ${brand}`,
    description: "Give a RIVERMINDSTYLE gift card, delivered by email and usable on ready-to-wear and made-to-order pieces.",
  }],
  ["/about", {
    title: `Our World: A Women's Fashion House in Accra | ${brand}`,
    description: "The story, atelier and people behind RIVERMINDSTYLE, a women's fashion house in Accra, Ghana.",
  }],
]);

function setTag(selector: string, create: () => HTMLElement, attr: string, value: string) {
  let tag = document.head.querySelector<HTMLElement>(selector);
  if (!tag) {
    tag = create();
    document.head.appendChild(tag);
  }
  tag.setAttribute(attr, value);
}

const meta = (key: "name" | "property", value: string) => () => {
  const tag = document.createElement("meta");
  tag.setAttribute(key, value);
  return tag;
};

export function setPageMeta({ title, description, path }: { title: string; description?: string; path: string }) {
  const text = (description || defaultDescription).replace(/\s+/g, " ").trim();
  const summary = text.length > 160 ? `${text.slice(0, 157).replace(/\s+\S*$/, "")}…` : text;
  const url = `${window.location.origin}${path}`;
  document.title = title;
  setTag('meta[name="description"]', meta("name", "description"), "content", summary);
  setTag('meta[property="og:title"]', meta("property", "og:title"), "content", title);
  setTag('meta[property="og:description"]', meta("property", "og:description"), "content", summary);
  setTag('meta[property="og:url"]', meta("property", "og:url"), "content", url);
  setTag('meta[name="twitter:title"]', meta("name", "twitter:title"), "content", title);
  setTag('meta[name="twitter:description"]', meta("name", "twitter:description"), "content", summary);
  setTag('link[rel="canonical"]', () => {
    const link = document.createElement("link");
    link.rel = "canonical";
    return link;
  }, "href", url);
}
