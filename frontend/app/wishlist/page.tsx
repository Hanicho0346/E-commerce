"use client";

import { useQueries } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import ProductCard from "@/components/productcard";
import { EmptyState, PageLoader, ProductGridSkeleton } from "@/components/states";
import { useCart } from "@/context/CartContext";
import { request } from "@/lib/api";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { keys } from "@/lib/queries";
import type { ProductDetail } from "@/lib/types";

export default function WishlistPage() {
  const { wishlist, hydrated, toggleWishlist } = useCart();
  const { t } = useI18n();
  const results = useQueries({
    queries: wishlist.map((slug) => ({
      queryKey: keys.product(slug),
      queryFn: () => request<ProductDetail>(`/products/${slug}/`),
      retry: false,
    })),
  });

  if (!hydrated) return <PageLoader />;
  const loading = results.some((r) => r.isPending);
  const products = results.flatMap((r) => (r.data ? [r.data] : []));
  const missing = wishlist.filter((slug, i) => results[i]?.isError);

  return (
    <div className="container mx-auto px-6 py-12">
      <h1 className="heading-lg mb-8">{t("wishlist.title")}</h1>
      {wishlist.length === 0 ? (
        <EmptyState
          icon={Heart}
          title={t("wishlist.empty.title")}
          description={t("wishlist.empty.description")}
          action={{ href: "/shop", label: t("common.actions.browse") }}
        />
      ) : loading ? (
        <ProductGridSkeleton count={wishlist.length} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
          {missing.length > 0 && (
            <p className="mt-8 text-sm text-muted-foreground">
              {t("wishlist.missing", { count: missing.length })}{" "}
              <button onClick={() => missing.forEach(toggleWishlist)} className="underline">{t("wishlist.removeMissing")}</button>
            </p>
          )}
        </>
      )}
    </div>
  );
}
