"use client";

import { ImagePlus, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import MonthlyBars from "@/components/MonthlyBars";
import ProductImage from "@/components/ProductImage";
import RequireRole from "@/components/RequireRole";
import StatusBadge from "@/components/StatusBadge";
import { EmptyState, ErrorState, FieldError, Skeleton, Spinner } from "@/components/states";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  useCreateProduct,
  useGarments,
  useMyDesigns,
  useMyProducts,
  useMyStats,
  useToggleProduct,
  useUploadDesign,
} from "@/lib/queries";
import { cn } from "@/lib/utils";

const TABS = ["overview", "designs", "products"] as const;
type Tab = (typeof TABS)[number];

/** Royalty limits per item, in Birr; the API enforces the same range. */
const ROYALTY_MIN = 50;
const ROYALTY_MAX = 1500;
const ROYALTY_STEP = 10;
const ROYALTY_DEFAULT = "200";

export default function DashboardPage() {
  return (
    <RequireRole roles={["designer"]}>
      <Dashboard />
    </RequireRole>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <div className="container mx-auto px-6 py-12">
      <p className="label-text">{t("dashboard.eyebrow")}</p>
      <h1 className="mt-1 font-display text-4xl">{user?.designer_profile?.display_name}</h1>
      <div className="mt-8 flex gap-6 border-b border-border" role="tablist">
        {TABS.map((key) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn("-mb-px border-b-2 pb-3 text-sm font-medium", tab === key ? "border-foreground" : "border-transparent text-muted-foreground")}
          >
            {t(`dashboard.tabs.${key}`)}
          </button>
        ))}
      </div>
      <div className="mt-8">
        {tab === "overview" && <Overview />}
        {tab === "designs" && <Designs />}
        {tab === "products" && <Products />}
      </div>
    </div>
  );
}

function Overview() {
  const stats = useMyStats();
  const { t, money, number } = useI18n();
  if (stats.isPending) return <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>;
  if (stats.isError) return <ErrorState error={stats.error} onRetry={() => stats.refetch()} />;
  const s = stats.data;
  const cards = [
    { label: t("dashboard.overview.royaltiesEarned"), value: money(s.royalties_earned) },
    { label: t("dashboard.overview.unitsSold"), value: number(s.units_sold) },
    { label: t("dashboard.overview.grossSales"), value: money(s.gross_sales) },
    { label: t("dashboard.overview.designsLive"), value: `${number(s.designs.approved)} / ${number(s.designs.pending)}` },
  ];
  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-border p-5">
            <p className="label-text">{c.label}</p>
            <p className="mt-2 text-2xl font-semibold">{c.value}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-border p-6 lg:col-span-2">
          <h2 className="mb-6 font-semibold">{t("dashboard.overview.chartTitle")}</h2>
          <MonthlyBars data={s.monthly} />
        </section>
        <section className="rounded-xl border border-border p-6">
          <h2 className="mb-4 font-semibold">{t("dashboard.overview.topProducts")}</h2>
          {s.top_products.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("dashboard.overview.noSales")}</p>
          ) : (
            <ol className="space-y-3 text-sm">
              {s.top_products.map((p, i) => (
                <li key={p.product_id} className="flex items-center justify-between gap-3">
                  <span className="truncate"><span className="mr-2 text-muted-foreground">{i + 1}.</span>{p.title}</span>
                  <span className="shrink-0 text-muted-foreground">{t("dashboard.overview.sold", { count: p.units })}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

function Designs() {
  const designs = useMyDesigns();
  const { t } = useI18n();
  return (
    <div className="grid gap-10 lg:grid-cols-3">
      <UploadDesignForm />
      <section className="lg:col-span-2">
        <h2 className="mb-4 font-semibold">{t("dashboard.designs.title")}</h2>
        {designs.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : designs.isError ? (
          <ErrorState error={designs.error} onRetry={() => designs.refetch()} />
        ) : designs.data.results.length === 0 ? (
          <EmptyState icon={ImagePlus} title={t("dashboard.designs.emptyTitle")} description={t("dashboard.designs.emptyDescription")} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {designs.data.results.map((d) => (
              <li key={d.id} className="flex gap-4 rounded-xl border border-border p-3">
                <ProductImage src={d.image} alt={d.title} className="h-24 w-20 shrink-0 rounded-lg" sizes="80px" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{d.title}</p>
                  <div className="mt-1"><StatusBadge status={d.status} /></div>
                  {d.status === "rejected" && d.rejection_reason && (
                    <p className="mt-2 text-xs text-red-700">{t("dashboard.designs.reason", { reason: d.rejection_reason })}</p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">{t("dashboard.designs.productCount", { count: d.product_count })}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function UploadDesignForm() {
  const upload = useUploadDesign();
  const { t, errorText } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const next: Record<string, string> = {};
    if (!String(data.get("title") ?? "").trim()) next.title = t("dashboard.upload.errors.title");
    const file = data.get("image");
    if (!(file instanceof File) || file.size === 0) next.image = t("dashboard.upload.errors.image");
    else if (file.size > 5 * 1024 * 1024) next.image = t("dashboard.upload.errors.imageSize");
    setErrors(next);
    if (Object.keys(next).length) return;

    upload.mutate(data, {
      onSuccess: () => {
        toast.success(t("dashboard.upload.success"));
        form.reset();
        setPreview(null);
      },
      onError: (err) => {
        if (err instanceof ApiError) {
          setErrors({ image: err.field("image") ?? "", title: err.field("title") ?? "", form: err.details ? "" : errorText(err, "dashboard.upload.errors.failed") });
        } else setErrors({ form: t("dashboard.upload.errors.failed") });
      },
    });
  };

  return (
    <form onSubmit={submit} className="h-fit space-y-4 rounded-xl border border-border p-6" noValidate>
      <h2 className="font-semibold">{t("dashboard.upload.title")}</h2>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/50 hover:border-foreground"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={t("dashboard.upload.preview")} className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground"><Upload className="h-6 w-6" />{t("dashboard.upload.chooseImage")}</span>
        )}
      </button>
      <input
        ref={fileRef}
        name="image"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-label={t("dashboard.upload.imageLabel")}
        onChange={(e) => {
          const f = e.target.files?.[0];
          setPreview(f ? URL.createObjectURL(f) : null);
        }}
      />
      <FieldError message={errors.image} />
      <div>
        <label htmlFor="title" className="field-label">{t("dashboard.upload.titleLabel")}</label>
        <input id="title" name="title" maxLength={100} className="input" aria-invalid={!!errors.title} />
        <FieldError message={errors.title} />
      </div>
      <div>
        <label htmlFor="description" className="field-label">{t("dashboard.upload.descriptionLabel")}</label>
        <textarea id="description" name="description" rows={3} maxLength={2000} className="input" />
      </div>
      <div>
        <label htmlFor="tags" className="field-label">{t("dashboard.upload.tagsLabel")}</label>
        <input id="tags" name="tags" maxLength={200} placeholder={t("dashboard.upload.tagsPlaceholder")} className="input" />
      </div>
      <FieldError message={errors.form} />
      <button type="submit" disabled={upload.isPending} className="btn-primary w-full">
        {upload.isPending && <Spinner className="h-4 w-4" />} {t("dashboard.upload.submit")}
      </button>
    </form>
  );
}

function Products() {
  const products = useMyProducts();
  const designs = useMyDesigns();
  const garments = useGarments();
  const create = useCreateProduct();
  const toggle = useToggleProduct();
  const { t, money, number, errorText } = useI18n();
  const [design, setDesign] = useState("");
  const [garment, setGarment] = useState("");
  const [royalty, setRoyalty] = useState(ROYALTY_DEFAULT);
  const [error, setError] = useState<string | null>(null);

  const approved = useMemo(() => designs.data?.results.filter((d) => d.status === "approved") ?? [], [designs.data]);
  const base = garments.data?.find((g) => String(g.id) === garment)?.base_price;
  const royaltyNum = Number(royalty);
  const royaltyValid = Number.isFinite(royaltyNum) && royaltyNum >= ROYALTY_MIN && royaltyNum <= ROYALTY_MAX;

  const range = { min: money(ROYALTY_MIN), max: money(ROYALTY_MAX) };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!design || !garment) return setError(t("dashboard.products.errors.choose"));
    if (!royaltyValid) return setError(t("dashboard.products.errors.royaltyRange", range));
    create.mutate(
      { design: Number(design), garment: Number(garment), royalty: royaltyNum.toFixed(2) },
      {
        onSuccess: (p) => toast.success(t("dashboard.products.published", { title: p.title, price: money(p.price) })),
        onError: (err) => setError(errorText(err, "dashboard.products.errors.failed")),
      },
    );
  };

  return (
    <div className="grid gap-10 lg:grid-cols-3">
      <form onSubmit={submit} className="h-fit space-y-4 rounded-xl border border-border p-6" noValidate>
        <h2 className="font-semibold">{t("dashboard.products.formTitle")}</h2>
        {approved.length === 0 && !designs.isPending && (
          <p className="text-sm text-muted-foreground">{t("dashboard.products.needApproved")}</p>
        )}
        <div>
          <label htmlFor="design" className="field-label">{t("dashboard.products.designLabel")}</label>
          <select id="design" value={design} onChange={(e) => setDesign(e.target.value)} className="input">
            <option value="">{t("dashboard.products.select")}</option>
            {approved.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="garment" className="field-label">{t("dashboard.products.garmentLabel")}</label>
          <select id="garment" value={garment} onChange={(e) => setGarment(e.target.value)} className="input">
            <option value="">{t("dashboard.products.select")}</option>
            {garments.data?.map((g) => <option key={g.id} value={g.id}>{t("dashboard.products.garmentOption", { name: g.name, price: money(g.base_price) })}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="royalty" className="field-label">{t("dashboard.products.royaltyLabel", range)}</label>
          <input id="royalty" type="number" step={ROYALTY_STEP} min={ROYALTY_MIN} max={ROYALTY_MAX} value={royalty} onChange={(e) => setRoyalty(e.target.value)} className="input" aria-invalid={!royaltyValid} />
        </div>
        {base && royaltyValid && (
          <p className="text-sm text-muted-foreground">{t("dashboard.products.customerPrice")} <strong className="text-foreground">{money(Number(base) + royaltyNum)}</strong></p>
        )}
        <FieldError message={error ?? undefined} />
        <button type="submit" disabled={create.isPending} className="btn-primary w-full">
          {create.isPending && <Spinner className="h-4 w-4" />} {t("dashboard.products.publish")}
        </button>
      </form>

      <section className="lg:col-span-2">
        <h2 className="mb-4 font-semibold">{t("dashboard.products.listTitle")}</h2>
        {products.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : products.isError ? (
          <ErrorState error={products.error} onRetry={() => products.refetch()} />
        ) : products.data.results.length === 0 ? (
          <EmptyState title={t("dashboard.products.emptyTitle")} description={t("dashboard.products.emptyDescription")} />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr><th className="px-4 py-3">{t("dashboard.products.columns.product")}</th><th className="px-4 py-3">{t("dashboard.products.columns.price")}</th><th className="px-4 py-3">{t("dashboard.products.columns.royalty")}</th><th className="px-4 py-3">{t("dashboard.products.columns.sold")}</th><th className="px-4 py-3">{t("dashboard.products.columns.listed")}</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.data.results.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium">{p.title}</td>
                    <td className="px-4 py-3">{money(p.price)}</td>
                    <td className="px-4 py-3">{money(p.royalty)}</td>
                    <td className="px-4 py-3">{number(p.units_sold)}</td>
                    <td className="px-4 py-3">
                      <button
                        role="switch"
                        aria-checked={p.is_active}
                        aria-label={t(p.is_active ? "dashboard.products.unlist" : "dashboard.products.list", { title: p.title })}
                        onClick={() => toggle.mutate({ id: p.id, is_active: !p.is_active })}
                        className={cn("relative h-6 w-11 rounded-full transition", p.is_active ? "bg-foreground" : "bg-border")}
                      >
                        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-background transition-all", p.is_active ? "left-[22px]" : "left-0.5")} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
