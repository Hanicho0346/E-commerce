"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import ProductCard from "@/components/productcard";
import { EmptyState, ErrorState, PageLoader, ProductGridSkeleton, Spinner } from "@/components/states";
import { useI18n } from "@/lib/i18n/I18nProvider";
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
  { value: "-created_at", label: "newest" },
  { value: "-units_sold", label: "bestselling" },
  { value: "price", label: "priceAsc" },
  { value: "-price", label: "priceDesc" },
  { value: "-avg_rating", label: "topRated" },
] as const;
// Max-price slider bounds in Birr. Garments retail for roughly 600–2,500 ETB;
// the top of the range means "any price" and clears the filter.
const PRICE_MIN = 500;
const PRICE_MAX = 3000;
const PRICE_STEP = 100;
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
  const { t, money } = useI18n();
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
    const timer = setTimeout(() => {
      if ((filters.search ?? "") !== searchText.trim()) update({ search: searchText.trim() || undefined });
    }, 350);
    return () => clearTimeout(timer);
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
        <p className="label-text mb-3">{t("shop.eyebrow")}</p>
        <h1 className="heading-lg">{t("shop.title")}</h1>
      </section>

      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <label className="relative w-full md:max-w-sm">
          <span className="sr-only">{t("shop.search.label")}</span>
          <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t("shop.search.placeholder")}
            className="input pl-11"
          />
        </label>
        <div className="flex items-center gap-3">
          <select
            aria-label={t("shop.sort.label")}
            value={filters.ordering ?? "-created_at"}
            onChange={(e) => update({ ordering: e.target.value })}
            className="input w-auto py-2.5"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {t(`shop.sort.${s.label}`)}
              </option>
            ))}
          </select>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm"
            aria-expanded={showFilters}
          >
            <SlidersHorizontal className="h-4 w-4" /> {t("shop.filters.toggle")}
            {activeCount > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-[10px] text-background">
                {activeCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {showFilters && (
        <section className="mb-8 grid gap-8 rounded-xl border border-border p-6 md:grid-cols-4" aria-label={t("shop.filters.label")}>
          <div>
            <p className="label-text mb-3">{t("shop.filters.garment")}</p>
            <div className="flex flex-wrap gap-2">
              {garments.data?.map((g) => (
                <Chip key={g.slug} active={filters.garment === g.slug} onClick={() => update({ garment: filters.garment === g.slug ? undefined : g.slug })}>
                  {g.name}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="label-text mb-3">{t("shop.filters.size")}</p>
            <div className="flex flex-wrap gap-2">
              {SIZES.map((s) => (
                <Chip key={s} active={filters.size === s} onClick={() => update({ size: filters.size === s ? undefined : s })}>
                  {s}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="label-text mb-3">{t("shop.filters.colour")}</p>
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
            <p className="label-text mb-3">
              {t("shop.filters.maxPrice", { price: filters.max_price ? money(filters.max_price) : t("shop.filters.any") })}
            </p>
            <input
              type="range"
              min={PRICE_MIN}
              max={PRICE_MAX}
              step={PRICE_STEP}
              value={filters.max_price ?? PRICE_MAX}
              onChange={(e) => update({ max_price: Number(e.target.value) >= PRICE_MAX ? undefined : e.target.value })}
              className="w-full accent-foreground"
              aria-label={t("shop.filters.maxPriceLabel")}
            />
          </div>
          {activeCount > 0 && (
            <div className="md:col-span-4">
              <button
                onClick={() => update({ garment: undefined, color: undefined, size: undefined, max_price: undefined })}
                className="flex items-center gap-1 text-sm underline-offset-4 hover:underline"
              >
                <X className="h-3.5 w-3.5" /> {t("shop.filters.clear")}
              </button>
            </div>
          )}
        </section>
      )}

      <div className="mb-6 flex h-5 items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
        {products.isFetching && <Spinner className="h-4 w-4" />}
        {products.data && t("shop.count", { count: total })}
      </div>

      {products.isPending ? (
        <ProductGridSkeleton />
      ) : products.isError ? (
        <ErrorState error={products.error} onRetry={() => products.refetch()} />
      ) : products.data.results.length === 0 ? (
        <EmptyState
          title={t("shop.empty.title")}
          description={t("shop.empty.description")}
          action={
            <button onClick={() => router.replace(pathname)} className="btn-outline-dark">
              {t("shop.empty.reset")}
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
            <nav className="mt-12 flex items-center justify-center gap-2" aria-label={t("shop.pagination.label")}>
              <button
                disabled={page <= 1}
                onClick={() => update({ page: String(page - 1) })}
                className="rounded-full border border-border px-4 py-2 text-sm disabled:opacity-40"
              >
                {t("shop.pagination.previous")}
              </button>
              <span className="px-3 text-sm text-muted-foreground">
                {t("shop.pagination.page", { page, pages })}
              </span>
              <button
                disabled={page >= pages}
                onClick={() => update({ page: String(page + 1) })}
                className="rounded-full border border-border px-4 py-2 text-sm disabled:opacity-40"
              >
                {t("shop.pagination.next")}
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
