"use client";

import { useQueries } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import ProductCard from "@/components/productcard";
import { EmptyState, PageLoader, ProductGridSkeleton } from "@/components/states";
import { useCart } from "@/context/CartContext";
import { request } from "@/lib/api";
import { keys } from "@/lib/queries";
import type { ProductDetail } from "@/lib/types";

export default function WishlistPage() {
  const { wishlist, hydrated, toggleWishlist } = useCart();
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
      <h1 className="heading-lg mb-8">Wishlist</h1>
      {wishlist.length === 0 ? (
        <EmptyState icon={Heart} title="Nothing saved yet" description="Tap the heart on any design to keep it here." action={{ href: "/shop", label: "Browse designs" }} />
      ) : loading ? (
        <ProductGridSkeleton count={wishlist.length} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
            {products.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
          {missing.length > 0 && (
            <p className="mt-8 text-sm text-muted-foreground">
              {missing.length} saved design(s) are no longer available.{" "}
              <button onClick={() => missing.forEach(toggleWishlist)} className="underline">Remove them</button>
            </p>
          )}
        </>
      )}
    </div>
  );
}
