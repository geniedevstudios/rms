import { siteContent } from "../../content/content";
import { useMoney } from "../currency/currency.context";
import { discounted, salePercent } from "../../shared/sale.mjs";
import type { Product } from "../../types/product";
import "./price-tag.css";

/** A piece's price; during the sale period, the old price struck through with the sale price beside it. */
export function PriceTag({ product, colourwayId = "", quantity = 1 }: { product: Product; colourwayId?: string; quantity?: number }) {
  const money = useMoney();
  const percent = salePercent(product, colourwayId, siteContent.promotions);
  if (!percent) return <>{money(product.price * quantity)}</>;
  return (
    <span className="price-tag">
      <s aria-label={`Was ${money(product.price * quantity)}`}>{money(product.price * quantity)}</s>{" "}
      <span>{money(discounted(product.price, percent) * quantity)}</span>
    </span>
  );
}
