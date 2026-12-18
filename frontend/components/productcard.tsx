"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { formatMoney } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import ProductImage from "./ProductImage";
import StarRating from "./StarRating";

export default function ProductCard({ product, priority }: { product: ProductSummary; priority?: boolean }) {
  const { wishlist, toggleWishlist } = useCart();
  const wished = wishlist.includes(product.slug);

  return (
    <article className="group relative">
      <button
        onClick={() => toggleWishlist(product.slug)}
        className="absolute right-3 top-3 z-10 rounded-full bg-background/90 p-2 shadow-sm transition hover:bg-background"
        aria-label={wished ? `Remove ${product.design_title} from wishlist` : `Save ${product.design_title} to wishlist`}
        aria-pressed={wished}
      >
        <Heart className={cn("h-4 w-4", wished && "fill-foreground")} />
      </button>
      {product.units_sold >= 5 && (
        <span className="absolute left-3 top-3 z-10 rounded-full bg-foreground px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-background">
          Bestseller
        </span>
      )}
      <Link href={`/product/${product.slug}`} className="block">
        <ProductImage
          src={product.image}
          alt={`${product.design_title} printed on a ${product.garment}`}
          priority={priority}
          className="aspect-[4/5] w-full rounded-xl transition-transform duration-500 [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-105"
        />
        <div className="mt-3 space-y-1">
          <p className="label-text">{product.designer?.display_name ?? "Threadline"}</p>
          <h3 className="font-medium leading-snug">{product.design_title}</h3>
          <p className="text-xs text-muted-foreground">{product.garment}</p>
          <div className="flex items-center justify-between pt-1">
            <span className="font-medium">{formatMoney(product.price)}</span>
            {product.rating !== null && product.review_count > 0 && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <StarRating value={product.rating} /> ({product.review_count})
              </span>
            )}
          </div>
          <div className="flex gap-1 pt-1" aria-label="Available colours">
            {product.colors.slice(0, 6).map((c) => (
              <span
                key={c.name}
                title={c.name}
                className="h-3 w-3 rounded-full border border-border"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      </Link>
    </article>
  );
}
