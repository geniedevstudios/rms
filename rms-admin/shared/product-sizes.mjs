import sizeGuide from "./size-guide.json" with { type: "json" };

export const productSizes = sizeGuide.map(group => group.size);

// Products without saved availability predate the XXL size.
const originalSizes = ["S", "M", "L", "XL"];

export function availableSizes(product) {
  return product.availableSizes ?? originalSizes;
}

export const defaultPreorderDays = 21;

/** "now": every offered size takes pre-orders. "sold-out": a size switches to pre-order the moment it runs out. */
export function preorderMode(piece) {
  if (!piece || piece.leadDays) return "";
  return piece.preorder === "now" || piece.preorder === "sold-out" ? piece.preorder : "";
}

export function preorderDays(piece) {
  return Number.isInteger(piece?.preorderDays) ? piece.preorderDays : defaultPreorderDays;
}

/** Whether this size of this colour is ordered as a pre-order right now. `way` holds the sizes and stock. */
export function isPreorder(piece, way, size) {
  if (!piece || piece.leadDays || !way || !productSizes.includes(size) || !availableSizes(way).includes(size)) return false;
  const entry = Array.isArray(way.stock) ? way.stock.find((item) => item?.size === size) : undefined;
  // Ticked in the studio with no quantity: this size is always a pre-order.
  if (entry?.preorder === true) return true;
  const mode = preorderMode(piece);
  if (!mode) return false;
  if (mode === "now") return true;
  if (!Array.isArray(way.stock)) return false;
  return !entry || !Number.isInteger(entry.left) || entry.left <= 0;
}

// Pass `piece` so pre-order sizes count as available even with nothing left.
export function isSizeAvailable(product, size, piece) {
  if (!productSizes.includes(size) || !availableSizes(product).includes(size)) return false;
  if (piece && isPreorder(piece, product, size)) return true;
  if (!Array.isArray(product.stock)) return true;
  const entry = product.stock.find((item) => item?.size === size);
  return !!entry && Number.isInteger(entry.left) && entry.left > 0;
}
