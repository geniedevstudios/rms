import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { collectionForProduct, collectionTitle } from "../../../data/collections";
import { pieceColourways } from "../../../data/size-guide";
import type { Product } from "../../../types/product";
import { Link } from "../../../routing/link";
import { productPath } from "../../../routing/navigation";
import { ProductPurchase } from "../product-purchase/product-purchase";
import { ProductGallery, productFrames } from "../product-gallery/product-gallery";
import "./quick-view.styles.css";
import { PriceTag } from "../../sale/price-tag";

export function QuickView({ product }: { product: Product }) {
  const ways = pieceColourways(product);
  const [colourId, setColourId] = useState(ways[0]?.id ?? "");
  useEffect(() => {
    setColourId(pieceColourways(product)[0]?.id ?? "");
  }, [product.id]);
  const colourway = ways.find((way) => way.id === colourId) ?? ways[0];
  const collection = collectionForProduct(product.id);
  const collectionName = collection ? collectionTitle(collection) : "";
  if (!colourway) return null;
  return (
    <div className="quick-view-content">
      <ProductGallery
        key={colourway.id}
        frames={productFrames(colourway)}
        name={product.name}
        label="THE FULL LOOK"
      />
      <div className="quick-view-details">
        {collection && collectionName && (
          <Link to={`/collection/${collection.id}`} className="eyebrow">
            {collectionName}
          </Link>
        )}
        <div className="quick-view-title">
          <h3>{product.name}</h3>
          {product.tag && <span className="name-label">{product.tag}</span>}
        </div>
        <p className="quick-view-price"><PriceTag price={product.price} productId={product.id} colourwayId={colourway?.id} /></p>
        <p className="quick-view-description">{product.description}</p>
        <ProductPurchase product={product} colourway={colourway} onColour={setColourId} />
        <Link to={productPath(product.id)} className="text-link">
          View full details <ArrowUpRight size={15} />
        </Link>
      </div>
    </div>
  );
}
