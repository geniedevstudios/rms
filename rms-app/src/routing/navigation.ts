/** The shop uses real page addresses (/product/x) so search engines can index each page. */
const listeners = new Set<() => void>();

export const currentRoute = () => window.location.pathname + window.location.search;

/** Old links (emails, posts, bookmarks) used "#/path?query": move them to "/path?query". */
export function upgradeHashLink() {
  const hash = window.location.hash;
  if (!hash.startsWith("#/")) return;
  const [path, query = ""] = hash.slice(1).split("?");
  const params = new URLSearchParams(window.location.search);
  new URLSearchParams(query).forEach((value, key) => params.set(key, value));
  const search = params.toString();
  window.history.replaceState(window.history.state, "", path + (search ? `?${search}` : ""));
}

export function onRouteChange(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

/** Accepts "/shop" or the older "#/shop" form. */
export function go(path: string, { replace = false } = {}) {
  const to = path.startsWith("#") ? path.slice(1) : path;
  if (!to.startsWith("/") || to === currentRoute()) return;
  window.history[replace ? "replaceState" : "pushState"](null, "", to);
  listeners.forEach((listener) => listener());
}

export const productPath = (id: string) => `/product/${encodeURIComponent(id)}`;
export const customPath = (id: string) => `/custom/${encodeURIComponent(id)}`;
export const piecePath = (piece: { id: string; leadDays?: number }) =>
  piece.leadDays ? customPath(piece.id) : productPath(piece.id);
