// December 2026 sale. Africa/Accra is UTC, so these are whole local days.
// Keep this file identical in rms-admin/shared and rms-app/src/shared: the server charges
// from it and the storefront displays from it.
export const sale = {
  percent: 20,
  // Personal waitlist codes (RMS25-…) give this instead of the sale percent, on the same pieces.
  codePercent: 25,
  startsAt: Date.parse("2026-12-10T00:00:00.000Z"),
  endsAt: Date.parse("2026-12-13T23:59:59.999Z"),
  // A product id covers every colourway; "productId/colourwayId" covers one colourway only.
  pieces: [
    "zee-top",
    "frankie-shirt",
    "osa-jewel-pants",
    "ara-shirt",
    "yama-set",
    "nikota",
    "ave-elana",
    "elana-pants",
    "pandora-skirt",
  ],
};

export const saleActive = (now = Date.now()) => now >= sale.startsAt && now <= sale.endsAt;

export function onSale(productId, colourwayId = "", now = Date.now()) {
  if (!saleActive(now)) return false;
  return sale.pieces.includes(productId) || (!!colourwayId && sale.pieces.includes(`${productId}/${colourwayId}`));
}

/** Discount on one unit, in cents, so every surface rounds the same way. */
export const unitDiscountCents = (price, percent) => Math.round((Math.round(price * 100) * percent) / 100);

/** The price a shopper pays for one unit with no code, in cedis. */
export function salePrice(price, productId, colourwayId = "", now = Date.now()) {
  if (!onSale(productId, colourwayId, now)) return price;
  return (Math.round(price * 100) - unitDiscountCents(price, sale.percent)) / 100;
}
