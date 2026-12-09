import { Ruler, ShoppingBag, Heart, Share2 } from "lucide-react";
import type { Colourway, Product } from "../../../types/product";
import { sizeLabel, sizesFor, shortSize, availableSizes, isSizeAvailable, pieceColourways } from "../../../data/size-guide";
import { isPreorder, preorderDays, preorderMode } from "../../../shared/product-sizes.mjs";
import { optimizedImage } from "../../../shared/media-url.mjs";
import { quantityCap } from "../../../shared/stock.mjs";
import { useProductSelection } from "../use-product-selection";
import { useDialogs } from "../../../components/dialogs/dialogs.context";
import { useToast } from "../../../components/toast/toast.context";
import "./product-purchase.styles.css";

export function ProductPurchase({
  product,
  colourway,
  onColour,
}: {
  product: Product;
  colourway: Colourway;
  onColour: (id: string) => void;
}) {
  const { size, sizeError, selectSize, addToCart, isSaved, toggleSaved } =
    useProductSelection(product, colourway);
  const { openDialog } = useDialogs();
  const { notify } = useToast();
  // The share link shows the piece's photo, name and price in WhatsApp, Instagram and similar apps.
  const share = async () => {
    const link = `${window.location.origin}/share/${product.leadDays ? "custom" : "product"}/${encodeURIComponent(product.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url: link });
        return;
      }
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(link);
      notify("Link copied.");
    } catch {
      notify("Could not copy the link.");
    }
  };
  const ways = pieceColourways(product);
  const soldOut = availableSizes(colourway).every((item) => !isSizeAvailable(colourway, item, product));
  // The chosen size, or the whole piece when every size is a pre-order.
  const preordering = size ? isPreorder(product, colourway, size) : preorderMode(product) === "now";
  const someSizesPreorder = availableSizes(colourway).some((item) => isPreorder(product, colourway, item));
  const left = size && !preordering ? quantityCap(colourway, size, Number.MAX_SAFE_INTEGER) : null;
  const counted = size ? Array.isArray(colourway.stock) : false;
  return (
    <>
      {ways.length > 1 && (
        <div className="colour-choice">
          <div className="colour-options" role="group" aria-label="Choose a colour">
            {ways.map((way) => (
              <button
                key={way.id}
                type="button"
                aria-pressed={way.id === colourway.id}
                aria-label={way.color || "Colour"}
                className={way.id === colourway.id ? "selected" : ""}
                onClick={() => onColour(way.id)}
              >
                {way.swatchImage ? (
                  // A fabric or print close-up chosen in the studio.
                  <img className="colour-photo is-swatch" src={optimizedImage(way.swatchImage, 96)} alt="" loading="lazy" />
                ) : /^#[0-9a-fA-F]{6}$/.test(way.swatch) ? (
                  <i style={{ background: way.swatch }} />
                ) : (
                  // No colour picked in the studio: a tiny photo of that colourway stands in.
                  way.image && <img className="colour-photo" src={optimizedImage(way.image, 64)} alt="" loading="lazy" />
                )}
                <span>{way.color}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="size-heading">
        <span>
          Select size {size && `— ${size}`}
          {preordering && size ? " · Pre-order" : ""}
          {counted && left != null && left > 0 && left <= 2 ? ` · ${left} left` : ""}
        </span>
        <button
          type="button"
          onClick={() => openDialog({ type: "size-guide" })}
          aria-haspopup="dialog"
        >
          <Ruler size={13} /> Size guide
        </button>
      </div>
      <div className="size-options" role="group" aria-label={product.sizing === "uk" ? "Select your UK size" : "Select your size"}>
        {sizesFor(product).map((s) => (
          <button
            key={s}
            title={sizeLabel(s) + (isPreorder(product, colourway, s) ? " · Pre-order" : "")}
            aria-label={sizeLabel(s) + (isPreorder(product, colourway, s) ? " · Pre-order" : "")}
            disabled={!isSizeAvailable(colourway, s, product)}
            className={[size === s ? "selected" : "", isPreorder(product, colourway, s) && preorderMode(product) !== "now" ? "is-preorder" : ""].filter(Boolean).join(" ")}
            aria-pressed={size === s}
            onClick={() => selectSize(s)}
          >
            {shortSize(s)}
          </button>
        ))}
      </div>
      {soldOut && <p className="form-error" role="status">This piece is currently sold out.</p>}
      {!soldOut && (preordering || (!size && someSizesPreorder)) && (
        <p className="preorder-note" role="status">
          {preordering ? (
            <>
              {/* "Pre-order now" pieces haven't sold out, they aren't made yet. */}
              <strong>
                {preorderMode(product) === "sold-out" ? "Sold out in your size? Pre-order is open." : "Pre-order is open."}
              </strong>
              <br />
              Complete payment to secure your piece in our next production batch, delivered in about{" "}
              {preorderDays(product)} {preorderDays(product) === 1 ? "day" : "days"}.
            </>
          ) : (
            `Sizes marked with a dot are pre-order and delivered to you in about ${preorderDays(product)} days.`
          )}
        </p>
      )}
      {sizeError && (
        <p role="alert" className="form-error">
          Please select an available size to continue.
        </p>
      )}
      <div className="add-bag-row">
        <button className="button dark" onClick={addToCart} disabled={soldOut}>
          {soldOut ? "Sold out" : preordering ? "Pre-order" : "Add to bag"} <ShoppingBag size={17} />
        </button>
        <button
          className={`button outline product-save ${isSaved ? "is-saved" : ""}`}
          aria-label={isSaved ? `Unsave ${product.name}` : `Save ${product.name}`}
          aria-pressed={isSaved}
          onClick={toggleSaved}
        >
          <Heart size={19} fill={isSaved ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          className="button outline product-save"
          aria-label={`Share ${product.name}`}
          onClick={share}
        >
          <Share2 size={19} />
        </button>
      </div>
    </>
  );
}
