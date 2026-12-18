"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import ProductCard from "@/components/productcard";
import { EmptyState, ErrorState, PageLoader, ProductGridSkeleton, Spinner } from "@/components/states";
import { type ProductFilters, useGarments, useProducts } from "@/lib/queries";
import { cn } from "@/lib/utils";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const COLORS = [
  { name: "Black", hex: "#111111" },
  { name: "White", hex: "#F5F5F2" },
  { name: "Cream", hex: "#EDE4D3" },
  { name: "Sage", hex: "#9CAF88" },
  { name: "Rose", hex: "#E8B4B8" },
  { name: "Lavender", hex: "#C3B1E1" },
];
const SORTS = [
  { value: "-created_at", label: "Newest" },
  { value: "-units_sold", label: "Bestselling" },
  { value: "price", label: "Price: low to high" },
  { value: "-price", label: "Price: high to low" },
  { value: "-avg_rating", label: "Top rated" },
];
const FILTER_KEYS = ["search", "garment", "color", "size", "max_price", "ordering", "page", "designer"] as const;

export default function ShopPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Shop />
    </Suspense>
  );
}

function Shop() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const garments = useGarments();
  const [showFilters, setShowFilters] = useState(false);

  // The URL is the single source of truth for filters, so results are shareable.
  const filters: ProductFilters = useMemo(() => {
    const f: ProductFilters = {};
    for (const k of FILTER_KEYS) {
      const v = params.get(k);
      if (v) (f as Record<string, string | number>)[k] = k === "page" ? Number(v) : v;
    }
    return f;
  }, [params]);

  const [searchText, setSearchText] = useState(filters.search ?? "");
  const products = useProducts(filters);

  const update = (patch: Partial<Record<(typeof FILTER_KEYS)[number], string | undefined>>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in patch)) next.delete("page");
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  // Debounce search input into the URL.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((filters.search ?? "") !== searchText.trim()) update({ search: searchText.trim() || undefined });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText]);

  const activeCount = ["garment", "color", "size", "max_price"].filter((k) => params.get(k)).length;
  const page = filters.page ?? 1;
  const total = products.data?.count ?? 0;
  const pageSize = 12;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="container mx-auto px-6 pb-24">
      <section className="py-14 text-center">
        <p className="label-text mb-3">The collection</p>
        <h1 className="heading-lg">Shop independent designs</h1>
      </section>

      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <label className="relative w-full md:max-w-sm">
          <span className="sr-only">Search designs</span>
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search designs, tags or artists"
            className="input pl-11"
          />
        </label>
        <div className="flex items-center gap-3">
          <select
            aria-label="Sort by"
            value={filters.ordering ?? "-created_at"}
            onChange={(e) => update({ ordering: e.target.value })}
            className="input w-auto py-2.5"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm"
            aria-expanded={showFilters}
          >
            <SlidersHorizontal className="h-4 w-4" /> Filters
            {activeCount > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-[10px] text-background">
                {activeCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {showFilters && (
        <section className="mb-8 grid gap-8 rounded-xl border border-border p-6 md:grid-cols-4" aria-label="Filters">
          <div>
            <p className="label-text mb-3">Garment</p>
            <div className="flex flex-wrap gap-2">
              {garments.data?.map((g) => (
                <Chip key={g.slug} active={filters.garment === g.slug} onClick={() => update({ garment: filters.garment === g.slug ? undefined : g.slug })}>
                  {g.name}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="label-text mb-3">Size in stock</p>
            <div className="flex flex-wrap gap-2">
              {SIZES.map((s) => (
                <Chip key={s} active={filters.size === s} onClick={() => update({ size: filters.size === s ? undefined : s })}>
                  {s}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="label-text mb-3">Colour</p>
            <div className="flex flex-wrap gap-2.5">
              {COLORS.map((c) => (
                <button
                  key={c.name}
                  title={c.name}
                  aria-label={c.name}
                  aria-pressed={filters.color === c.name}
                  onClick={() => update({ color: filters.color === c.name ? undefined : c.name })}
                  className={cn(
                    "h-8 w-8 rounded-full border-2 transition-transform",
                    filters.color === c.name ? "scale-110 border-foreground" : "border-border",
                  )}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>
          <div>
            <p className="label-text mb-3">Max price: {filters.max_price ? `$${filters.max_price}` : "any"}</p>
            <input
              type="range"
              min={20}
              max={70}
              step={5}
              value={filters.max_price ?? 70}
              onChange={(e) => update({ max_price: e.target.value === "70" ? undefined : e.target.value })}
              className="w-full accent-foreground"
              aria-label="Maximum price"
            />
          </div>
          {activeCount > 0 && (
            <div className="md:col-span-4">
              <button
                onClick={() => update({ garment: undefined, color: undefined, size: undefined, max_price: undefined })}
                className="flex items-center gap-1 text-sm underline-offset-4 hover:underline"
              >
                <X className="h-3.5 w-3.5" /> Clear filters
              </button>
            </div>
          )}
        </section>
      )}

      <div className="mb-6 flex h-5 items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
        {products.isFetching && <Spinner className="h-4 w-4" />}
        {products.data && `${total} design${total === 1 ? "" : "s"}`}
      </div>

      {products.isPending ? (
        <ProductGridSkeleton />
      ) : products.isError ? (
        <ErrorState error={products.error} onRetry={() => products.refetch()} />
      ) : products.data.results.length === 0 ? (
        <EmptyState
          title="No designs match"
          description="Try removing a filter or searching for something broader."
          action={
            <button onClick={() => router.replace(pathname)} className="btn-outline-dark">
              Reset everything
            </button>
          }
        />
      ) : (
        <>
          <div className={cn("grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4", products.isPlaceholderData && "opacity-60")}>
            {products.data.results.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 4} />
            ))}
          </div>
          {pages > 1 && (
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
              <button
                disabled={page <= 1}
                onClick={() => update({ page: String(page - 1) })}
                className="rounded-full border border-border px-4 py-2 text-sm disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-3 text-sm text-muted-foreground">
                Page {page} of {pages}
              </span>
              <button
                disabled={page >= pages}
                onClick={() => update({ page: String(page + 1) })}
                className="rounded-full border border-border px-4 py-2 text-sm disabled:opacity-40"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
        active ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground",
      )}
    >
      {children}
    </button>
  );
}
