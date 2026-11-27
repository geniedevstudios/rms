import { useMoney } from "../currency/currency.context";
import { onSale, sale, salePrice } from "../../shared/sale.mjs";
import "./price-tag.css";

/** A piece's price, struck through with the sale price beside it while the December sale runs. */
export function PriceTag({ price, productId, colourwayId = "", quantity = 1 }: { price: number; productId: string; colourwayId?: string; quantity?: number }) {
  const money = useMoney();
  if (!onSale(productId, colourwayId)) return <>{money(price * quantity)}</>;
  return (
    <span className="price-tag">
      <s aria-label={`Was ${money(price * quantity)}`}>{money(price * quantity)}</s>{" "}
      <span>{money(salePrice(price, productId, colourwayId) * quantity)}</span>{" "}
      <small>−{sale.percent}%</small>
    </span>
  );
}
