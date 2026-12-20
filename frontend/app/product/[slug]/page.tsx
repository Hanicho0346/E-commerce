"use client";

import { Check, Heart, Minus, Plus, Truck } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import ProductCard from "@/components/productcard";
import ProductImage from "@/components/ProductImage";
import ReviewSection from "@/components/ReviewSection";
import StarRating from "@/components/StarRating";
import { EmptyState, ErrorState, Skeleton } from "@/components/states";
import { MAX_QTY, useCart } from "@/context/CartContext";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useProduct, useRelated } from "@/lib/queries";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/shipping";
import { cn } from "@/lib/utils";

const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL"];

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const product = useProduct(slug);
  const related = useRelated(slug);
  const { addItem, wishlist, toggleWishlist } = useCart();
  const { t, money } = useI18n();

  const [color, setColor] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  const colors = useMemo(() => {
    const seen = new Map<string, string>();
    product.data?.variants.forEach((v) => seen.set(v.color, v.color_hex));
    return [...seen.entries()].map(([name, hex]) => ({ name, hex }));
  }, [product.data]);

  const activeColor = color ?? colors[0]?.name ?? null;
  const sizes = useMemo(
    () =>
      (product.data?.variants ?? [])
        .filter((v) => v.color === activeColor)
        .sort((a, b) => SIZE_ORDER.indexOf(a.size) - SIZE_ORDER.indexOf(b.size)),
    [product.data, activeColor],
  );
  const variant = sizes.find((v) => v.size === size);

  if (product.isPending) {
    return (
      <div className="container mx-auto grid gap-12 px-6 py-12 md:grid-cols-2">
        <Skeleton className="aspect-[4/5] w-full rounded-2xl" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-6 w-20" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }
  if (product.isError) {
    return (
      <div className="container mx-auto px-6 py-24">
        {product.error instanceof ApiError && product.error.status === 404 ? (
          <EmptyState
            title={t("product.notFound.title")}
            description={t("product.notFound.description")}
            action={{ href: "/shop", label: t("common.actions.browse") }}
          />
        ) : (
          <ErrorState error={product.error} onRetry={() => product.refetch()} />
        )}
      </div>
    );
  }

  const p = product.data;
  const wished = wishlist.includes(p.slug);

  const add = () => {
    if (!variant) {
      toast.error(t("product.chooseSizeFirst"));
      return;
    }
    addItem(
      {
        productId: p.id,
        slug: p.slug,
        title: p.title,
        image: p.image,
        price: p.price,
        variantId: variant.id,
        size: variant.size,
        color: variant.color,
      },
      qty,
    );
    toast.success(t("product.added", { title: p.design_title }));
  };

  return (
    <div className="container mx-auto px-6 py-10">
      <nav aria-label={t("product.breadcrumb.label")} className="mb-6 text-xs text-muted-foreground">
        <Link href="/shop" className="hover:text-foreground">{t("product.breadcrumb.shop")}</Link> /{" "}
        <span className="text-foreground">{p.design_title}</span>
      </nav>

      <div className="grid gap-12 md:grid-cols-2">
        <ProductImage src={p.image} alt={t("product.imageAlt", { title: p.design_title, garment: p.garment })} priority sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[4/5] w-full rounded-2xl" />

        <div>
          {p.designer && (
            <Link href={`/designers/${p.designer.slug}`} className="label-text hover:text-foreground">
              {t("product.by", { name: p.designer.display_name })}
            </Link>
          )}
          <h1 className="mt-2 font-display text-4xl leading-tight">{p.design_title}</h1>
          <p className="mt-1 text-muted-foreground">{p.garment}</p>
          <div className="mt-4 flex items-center gap-4">
            <span className="text-2xl font-medium">{money(p.price)}</span>
            {p.rating !== null && p.review_count > 0 && (
              <a href="#reviews" className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <StarRating value={p.rating} /> {p.rating.toFixed(1)} ({p.review_count})
              </a>
            )}
          </div>

          <p className="mt-6 leading-relaxed text-muted-foreground">{p.description}</p>

          <fieldset className="mt-8">
            <legend className="label-text mb-3">{t("product.colour")} <span className="text-foreground">{activeColor}</span></legend>
            <div className="flex flex-wrap gap-3">
              {colors.map((c) => (
                <button
                  key={c.name}
                  onClick={() => {
                    setColor(c.name);
                    setSize(null);
                  }}
                  aria-label={c.name}
                  aria-pressed={activeColor === c.name}
                  className={cn("h-9 w-9 rounded-full border-2", activeColor === c.name ? "border-foreground ring-2 ring-foreground ring-offset-2" : "border-border")}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-6">
            <legend className="label-text mb-3">{t("product.size")}</legend>
            <div className="flex flex-wrap gap-2">
              {sizes.map((v) => (
                <button
                  key={v.id}
                  disabled={!v.in_stock}
                  onClick={() => {
                    setSize(v.size);
                    setQty(1);
                  }}
                  aria-pressed={size === v.size}
                  className={cn(
                    "h-11 min-w-12 rounded-lg border px-3 text-sm font-medium transition-colors",
                    size === v.size ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground",
                    !v.in_stock && "cursor-not-allowed text-muted-foreground line-through opacity-50 hover:border-border",
                  )}
                >
                  {v.size}
                </button>
              ))}
            </div>
            <p className="mt-2 h-4 text-xs text-muted-foreground" aria-live="polite">
              {variant && variant.stock <= 5 ? t("product.lowStock", { count: variant.stock }) : ""}
            </p>
          </fieldset>

          <div className="mt-6 flex gap-3">
            <div className="flex items-center rounded-full border border-border">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3" aria-label={t("product.decrease")}>
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center" aria-live="polite">{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(variant?.stock ?? MAX_QTY, MAX_QTY, q + 1))}
                className="p-3"
                aria-label={t("product.increase")}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button onClick={add} className="btn-primary flex-1">
              {variant ? t("product.addToCart", { price: money(Number(p.price) * qty) }) : t("product.selectSize")}
            </button>
            <button
              onClick={() => toggleWishlist(p.slug)}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-border"
              aria-label={wished ? t("product.removeFromWishlist") : t("product.saveToWishlist")}
              aria-pressed={wished}
            >
              <Heart className={cn("h-5 w-5", wished && "fill-foreground")} />
            </button>
          </div>

          <ul className="mt-8 space-y-2 border-t border-border pt-6 text-sm text-muted-foreground">
            <li className="flex items-center gap-2"><Truck className="h-4 w-4" /> {t("product.freeDelivery", { amount: money(FREE_SHIPPING_THRESHOLD) })}</li>
            <li className="flex items-center gap-2"><Check className="h-4 w-4" /> {p.garment_detail.fabric}</li>
            <li className="flex items-center gap-2"><Check className="h-4 w-4" /> {t("product.printedOnDemand")}</li>
          </ul>
          {p.tags.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {p.tags.map((tag) => (
                <Link key={tag} href={`/shop?search=${encodeURIComponent(tag)}`} className="rounded-full bg-muted px-3 py-1 text-xs hover:bg-border">
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <ReviewSection slug={p.slug} />

      {related.data && related.data.length > 0 && (
        <section className="mt-20">
          <h2 className="heading-lg mb-8">{t("product.related")}</h2>
          <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
            {related.data.map((r) => <ProductCard key={r.id} product={r} />)}
          </div>
        </section>
      )}
    </div>
  );
}
