// Sales, created under Promotions in the studio: a percent, whole days in Ghana time (= UTC),
// and the pieces they cover. A piece id covers every colour; "pieceId/colourwayId" covers one.
// Keep this file identical in rms-admin/shared and rms-app/src/shared: the server charges
// from it and the storefront displays from it.

const day = /^\d{4}-\d{2}-\d{2}$/;
export const maxSalePercent = 90;
// Personal waitlist codes (RMS25-…) give this percent on every piece codes cover, replacing a smaller sale percent.
export const defaultCodePercent = 25;

/** A sale's days as timestamps, or null when they aren't valid. */
export function saleWindow(sale) {
  if (!sale || !day.test(sale.startsOn || "") || !day.test(sale.endsOn || "")) return null;
  const start = Date.parse(`${sale.startsOn}T00:00:00.000Z`);
  const end = Date.parse(`${sale.endsOn}T23:59:59.999Z`);
  return Number.isFinite(start) && Number.isFinite(end) && end >= start ? { start, end } : null;
}

export function saleRunning(sale, now = Date.now()) {
  const period = saleWindow(sale);
  return sale?.active !== false && !!period && now >= period.start && now <= period.end;
}

/** Whether a sale includes this piece, or this colour of it. */
export function saleCovers(sale, productId, colourwayId = "") {
  const pieces = Array.isArray(sale?.pieces) ? sale.pieces : [];
  return pieces.includes(productId) || (!!colourwayId && pieces.includes(`${productId}/${colourwayId}`));
}

/** The percentage off right now: the best running sale covering the piece, or 0. */
export function salePercent(product, colourwayId, promotions, now = Date.now()) {
  let best = 0;
  for (const sale of promotions?.sales ?? []) {
    if (!saleRunning(sale, now) || !saleCovers(sale, product?.id, colourwayId)) continue;
    if (Number.isInteger(sale.percent) && sale.percent > best && sale.percent <= maxSalePercent) best = sale.percent;
  }
  return best;
}

/** Discount on one unit, in cents, so every surface rounds the same way. */
export const unitDiscountCents = (price, percent) => Math.round((Math.round(price * 100) * percent) / 100);

/** Price after a percentage, in cedis. */
export const discounted = (price, percent) => (Math.round(price * 100) - unitDiscountCents(price, percent)) / 100;

/** The price a shopper pays for one unit with no code, in cedis. */
export function salePrice(product, colourwayId, promotions, now = Date.now()) {
  return discounted(product.price, salePercent(product, colourwayId, promotions, now));
}
