import { isPreorder, isSizeAvailable, preorderDays, productSizes } from "../shared/product-sizes.mjs";
import { resolveColourway } from "../shared/colourways.mjs";
import { quantityCap } from "../shared/stock.mjs";
import { salePercent, unitDiscountCents, defaultCodePercent, saleWindow, maxSalePercent } from "../shared/sale.mjs";

function check(condition, message) {
  if (!condition) throw Object.assign(new Error(message), { status: 400 });
}
const text = (value, max = 500) => typeof value === "string" && value.length <= max;
export function validatePromotions(promotions, media) {
  if (promotions === undefined) return;
  check(promotions && Array.isArray(promotions.codes) && promotions.codes.length <= 200, "Invalid promotions.");
  const codes = new Set();
  for (const code of promotions.codes) {
    check(code && /^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code.code) && !codes.has(code.code), "Use unique promo codes of 3–32 letters, numbers, hyphens or underscores.");
    codes.add(code.code);
    check(["percentage", "fixed"].includes(code.type) && Number.isFinite(code.value) && code.value > 0 && code.value <= (code.type === "percentage" ? 99 : 1e7), "Enter a discount greater than zero (percentage discounts are limited to 99%).");
    check(code.pieces === undefined || (Array.isArray(code.pieces) && code.pieces.length >= 1 && code.pieces.length <= 200 &&
      new Set(code.pieces).size === code.pieces.length && code.pieces.every((id) => typeof id === "string" && /^[a-z0-9-]{1,96}$/.test(id))),
      `Choose valid pieces for ${code.code}.`);
    for (const limit of ["maxUses", "maxPerCustomer"])
      check(code[limit] === undefined || (Number.isInteger(code[limit]) && code[limit] >= 1 && code[limit] <= 100000),
        `Enter a whole number of uses from 1 to 100000 for ${code.code}, or leave it blank.`);
    check(Number.isFinite(code.minimumSpend) && code.minimumSpend >= 0 && code.minimumSpend <= 1e7 && typeof code.active === "boolean", "Enter a valid minimum spend and promo status.");
    check(code.expiresOn === "" || (typeof code.expiresOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(code.expiresOn) && Number.isFinite(Date.parse(code.expiresOn)) && new Date(code.expiresOn).toISOString().startsWith(code.expiresOn)), "Choose a valid expiry date.");
  }
  if (promotions.sales !== undefined) {
    check(Array.isArray(promotions.sales) && promotions.sales.length <= 20, "Keep to 20 sales or fewer.");
    const ids = new Set();
    for (const sale of promotions.sales) {
      check(sale && /^[a-z0-9-]{1,64}$/.test(sale.id) && !ids.has(sale.id), "Each sale needs its own id.");
      ids.add(sale.id);
      check(text(sale.name, 80) && sale.name.trim(), "Give each sale a name.");
      check(Number.isInteger(sale.percent) && sale.percent >= 1 && sale.percent <= maxSalePercent, `Enter a sale percent from 1 to ${maxSalePercent}.`);
      check(saleWindow(sale), `Choose valid days for ${sale.name.trim()}: the last day can't be before the first.`);
      check(typeof sale.active === "boolean", "Choose whether each sale is on.");
      check(Array.isArray(sale.pieces) && sale.pieces.length <= 200 && new Set(sale.pieces).size === sale.pieces.length &&
        sale.pieces.every((id) => typeof id === "string" && /^[a-z0-9-]{1,96}(\/[a-z0-9-]{1,96})?$/.test(id)), `Choose valid pieces for ${sale.name.trim()}.`);
    }
  }
  check(
    promotions.morePopups === undefined || (Array.isArray(promotions.morePopups) && promotions.morePopups.length <= 9),
    "Keep to 10 pop-ups or fewer.",
  );
  const popupIds = new Set();
  for (const ad of promotions.morePopups ?? []) {
    check(ad && /^[a-z0-9-]{1,64}$/.test(ad.id) && !popupIds.has(ad.id), "Each pop-up needs its own id.");
    popupIds.add(ad.id);
  }
  const adverts = [["banner", promotions.banner], ["popup", promotions.popup], ...(promotions.morePopups ?? []).map((ad) => ["popup", ad])];
  for (const [key, ad] of adverts) {
    check(ad && typeof ad.enabled === "boolean" && text(ad.title, 120) && text(ad.message, 1000) && text(ad.buttonLabel, 60) && text(ad.imageAlt) && text(ad.image, 2000), "Complete the advertisement fields.");
    check(ad.topLine === undefined || text(ad.topLine, 80), "Keep the pop-up's top line to 80 characters.");
    check(ad.cornerImage === undefined || (key === "popup" && text(ad.cornerImage, 2000) && media.some(m => m.url === ad.cornerImage && m.type === "image")),
      "Choose the pop-up's corner picture from the media library.");
    check(ad.cornerSide === undefined || ["left", "right"].includes(ad.cornerSide), "Choose the left or right corner for the pop-up's picture.");
    check(typeof ad.buttonHref === "string" && /^\/(?!\/)[a-zA-Z0-9/?=&%._#-]*$/.test(ad.buttonHref), "Use a storefront path for advertisement links, such as /shop.");
    check(!ad.enabled || (ad.message.trim() && (key !== "popup" || ad.title.trim())), "Add a message (and a popup title) before enabling the advertisement.");
    check(!ad.image || media.some(m => m.url === ad.image && m.type === "image"), "Choose an advertisement image from the media library.");
  }
}

export const personalCodePattern = /^RMS25-[A-Z0-9]{10}$/;
const accra = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Africa/Accra" });

// Personal waitlist codes are single-use and only work for the email that joined.
function checkPersonal(personal, email, now) {
  check(personal, "This promo code is unavailable or has expired.");
  check(!personal.redeemedAt, "This code has already been used.");
  check(now >= personal.validFrom && now <= personal.validUntil,
    `Your code works from ${accra.format(personal.validFrom)} to ${accra.format(personal.validUntil)}.`);
  check(email, "Enter the email you joined the waitlist with, then apply your code.");
  check(email === personal.email, "This code belongs to the email you joined the waitlist with. Use that email at checkout.");
}

// Only server-owned prices, the sale in shared/sale.mjs, and published or personal codes affect the amount charged.
// `personal` is the stored record for an RMS25- code (or null when it doesn't exist); `email` is the checkout email.
// `uses` counts paid orders that already used a published code: { total, byEmail } (null when not looked up).
export function quoteCheckout(published, body, now = Date.now(), { personal = null, email = "", uses = null } = {}) {
  check(Array.isArray(body.items) && body.items.length > 0 && body.items.length <= 30, "Add pieces to your bag.");
  const catalog = [...published.products, ...published.customDesigns].filter(p => p.status === "active");
  const items = body.items.map(item => {
    const piece = catalog.find(p => p.id === item?.productId);
    check(piece && Number.isInteger(item.quantity) && item.quantity >= 1 && item.quantity <= 10 && productSizes.includes(item.size), "A piece in your bag is unavailable.");
    const way = resolveColourway(piece, item.colourwayId);
    check(way, `That colour is no longer available for ${piece.name}. Please choose another colour or remove it from your bag.`);
    check(isSizeAvailable(way, item.size, piece), `Size ${item.size} is no longer available for ${piece.name}. Please choose another size or remove it from your bag.`);
    const line = { productId: piece.id, name: piece.name, image: way.image || piece.image, price: piece.price, quantity: item.quantity, size: item.size, colourwayId: way.id, color: way.color || "", salePercent: salePercent(piece, way.id, published.promotions, now) };
    // Decided here, not by the browser, so the studio and the customer see the same thing on the order.
    if (isPreorder(piece, way, item.size)) Object.assign(line, { preorder: true, preorderDays: preorderDays(piece) });
    return line;
  });
  const demand = new Map();
  for (const item of items) {
    const key = `${item.productId}\0${item.colourwayId}\0${item.size}`;
    demand.set(key, (demand.get(key) || 0) + item.quantity);
  }
  for (const [key, quantity] of demand) {
    const [productId, colourwayId, size] = key.split("\0");
    const piece = catalog.find((product) => product.id === productId);
    const way = resolveColourway(piece, colourwayId);
    if (!Array.isArray(way?.stock)) continue;
    const cap = quantityCap(way, size, 10, piece);
    check(quantity <= cap, `Only ${cap} left in size ${size}${way.color ? ` (${way.color})` : ""} for ${piece.name}.`);
  }
  const subtotalCents = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
  const promoCode = String(body.promoCode || "").trim().toUpperCase();
  const usePersonal = personalCodePattern.test(promoCode);
  if (usePersonal) checkPersonal(personal, String(email || "").trim().toLowerCase(), now);
  // A personal code replaces the sale percent on sale pieces (never lowering it); it doesn't add to it.
  const codePercent = usePersonal ? personal.percent || defaultCodePercent : 0;
  let saleCents = 0;
  for (const item of items) {
    if (!item.salePercent) { delete item.salePercent; continue; }
    if (usePersonal) item.salePercent = Math.max(item.salePercent, codePercent);
    saleCents += unitDiscountCents(item.price, item.salePercent) * item.quantity;
  }
  if (usePersonal) check(saleCents > 0, "Your code applies to the sale pieces. Add one to your bag to use it.");
  let discountCents = saleCents;
  if (promoCode && !usePersonal) {
    const promo = published.promotions?.codes.find(p => p.code === promoCode && p.active);
    check(promo && (!promo.expiresOn || now <= Date.parse(`${promo.expiresOn}T23:59:59.999Z`)), "This promo code is unavailable or has expired.");
    check(subtotalCents >= Math.round(promo.minimumSpend * 100), `This code requires a minimum spend of GH₵ ${promo.minimumSpend.toFixed(2)}.`);
    if (promo.maxUses) check(!uses || uses.total < promo.maxUses, "This code has been used as many times as it can be.");
    if (promo.maxPerCustomer) {
      check(String(email || "").trim(), "Enter your email, then apply your code.");
      check(!uses || uses.byEmail < promo.maxPerCustomer,
        promo.maxPerCustomer === 1 ? "You’ve already used this code." : `You’ve already used this code ${promo.maxPerCustomer} times.`);
    }
    // A code limited to some pieces discounts only those pieces (after any sale on them).
    const limited = Array.isArray(promo.pieces) && promo.pieces.length > 0;
    const base = limited
      ? items.filter(item => promo.pieces.includes(item.productId)).reduce((sum, item) =>
        sum + (Math.round(item.price * 100) - (item.salePercent ? unitDiscountCents(item.price, item.salePercent) : 0)) * item.quantity, 0)
      : subtotalCents - saleCents;
    if (limited) {
      const names = [...published.products, ...published.customDesigns].filter(p => promo.pieces.includes(p.id)).map(p => p.name);
      check(base > 0, `This code is for ${names.length ? names.join(", ") : "selected pieces"} only. Add ${names.length === 1 ? "it" : "one"} to your bag to use it.`);
    }
    const off = promo.type === "percentage" ? Math.round(base * promo.value / 100) : Math.round(promo.value * 100);
    discountCents += limited ? Math.min(off, base) : off;
  }
  check(discountCents < subtotalCents, "Your order total must be greater than this discount.");
  return { items, subtotal: subtotalCents / 100, saleDiscount: (usePersonal ? 0 : saleCents) / 100, discount: discountCents / 100, total: (subtotalCents - discountCents) / 100, promoCode };
}
