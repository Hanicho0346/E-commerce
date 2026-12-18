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
import { formatMoney } from "@/lib/format";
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

const TABS = ["Overview", "Designs", "Products"] as const;
type Tab = (typeof TABS)[number];

export default function DashboardPage() {
  return (
    <RequireRole roles={["designer"]}>
      <Dashboard />
    </RequireRole>
  );
}

function Dashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("Overview");
  return (
    <div className="container mx-auto px-6 py-12">
      <p className="label-text">Designer studio</p>
      <h1 className="mt-1 font-display text-4xl">{user?.designer_profile?.display_name}</h1>
      <div className="mt-8 flex gap-6 border-b border-border" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn("-mb-px border-b-2 pb-3 text-sm font-medium", tab === t ? "border-foreground" : "border-transparent text-muted-foreground")}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="mt-8">
        {tab === "Overview" && <Overview />}
        {tab === "Designs" && <Designs />}
        {tab === "Products" && <Products />}
      </div>
    </div>
  );
}

function Overview() {
  const stats = useMyStats();
  if (stats.isPending) return <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>;
  if (stats.isError) return <ErrorState error={stats.error} onRetry={() => stats.refetch()} />;
  const s = stats.data;
  const cards = [
    { label: "Royalties earned", value: formatMoney(s.royalties_earned) },
    { label: "Units sold", value: s.units_sold.toLocaleString() },
    { label: "Gross sales", value: formatMoney(s.gross_sales) },
    { label: "Designs live / in review", value: `${s.designs.approved} / ${s.designs.pending}` },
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
          <h2 className="mb-6 font-semibold">Royalties, last 6 months</h2>
          <MonthlyBars data={s.monthly} />
        </section>
        <section className="rounded-xl border border-border p-6">
          <h2 className="mb-4 font-semibold">Top products</h2>
          {s.top_products.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sales yet. Share your designer page to get started.</p>
          ) : (
            <ol className="space-y-3 text-sm">
              {s.top_products.map((p, i) => (
                <li key={p.product_id} className="flex items-center justify-between gap-3">
                  <span className="truncate"><span className="mr-2 text-muted-foreground">{i + 1}.</span>{p.title}</span>
                  <span className="shrink-0 text-muted-foreground">{p.units} sold</span>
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
  return (
    <div className="grid gap-10 lg:grid-cols-3">
      <UploadDesignForm />
      <section className="lg:col-span-2">
        <h2 className="mb-4 font-semibold">Your designs</h2>
        {designs.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : designs.isError ? (
          <ErrorState error={designs.error} onRetry={() => designs.refetch()} />
        ) : designs.data.results.length === 0 ? (
          <EmptyState icon={ImagePlus} title="No designs yet" description="Upload your first artwork to get started." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {designs.data.results.map((d) => (
              <li key={d.id} className="flex gap-4 rounded-xl border border-border p-3">
                <ProductImage src={d.image} alt={d.title} className="h-24 w-20 shrink-0 rounded-lg" sizes="80px" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{d.title}</p>
                  <div className="mt-1"><StatusBadge status={d.status} /></div>
                  {d.status === "rejected" && d.rejection_reason && (
                    <p className="mt-2 text-xs text-red-700">Reason: {d.rejection_reason}</p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">{d.product_count} product(s)</p>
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
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const next: Record<string, string> = {};
    if (!String(data.get("title") ?? "").trim()) next.title = "Give your design a title.";
    const file = data.get("image");
    if (!(file instanceof File) || file.size === 0) next.image = "Choose an image.";
    else if (file.size > 5 * 1024 * 1024) next.image = "Image must be 5 MB or smaller.";
    setErrors(next);
    if (Object.keys(next).length) return;

    upload.mutate(data, {
      onSuccess: () => {
        toast.success("Design submitted for review.");
        form.reset();
        setPreview(null);
      },
      onError: (err) => {
        if (err instanceof ApiError) {
          setErrors({ image: err.field("image") ?? "", title: err.field("title") ?? "", form: err.details ? "" : err.message });
        } else setErrors({ form: "Upload failed." });
      },
    });
  };

  return (
    <form onSubmit={submit} className="h-fit space-y-4 rounded-xl border border-border p-6" noValidate>
      <h2 className="font-semibold">Upload a design</h2>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-muted/50 hover:border-foreground"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Preview of selected design" className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground"><Upload className="h-6 w-6" />Choose image</span>
        )}
      </button>
      <input
        ref={fileRef}
        name="image"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        aria-label="Design image"
        onChange={(e) => {
          const f = e.target.files?.[0];
          setPreview(f ? URL.createObjectURL(f) : null);
        }}
      />
      <FieldError message={errors.image} />
      <div>
        <label htmlFor="title" className="field-label">Title</label>
        <input id="title" name="title" maxLength={100} className="input" aria-invalid={!!errors.title} />
        <FieldError message={errors.title} />
      </div>
      <div>
        <label htmlFor="description" className="field-label">Description</label>
        <textarea id="description" name="description" rows={3} maxLength={2000} className="input" />
      </div>
      <div>
        <label htmlFor="tags" className="field-label">Tags (comma separated)</label>
        <input id="tags" name="tags" maxLength={200} placeholder="minimal, nature" className="input" />
      </div>
      <FieldError message={errors.form} />
      <button type="submit" disabled={upload.isPending} className="btn-primary w-full">
        {upload.isPending && <Spinner className="h-4 w-4" />} Submit for review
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
  const [design, setDesign] = useState("");
  const [garment, setGarment] = useState("");
  const [royalty, setRoyalty] = useState("6.00");
  const [error, setError] = useState<string | null>(null);

  const approved = useMemo(() => designs.data?.results.filter((d) => d.status === "approved") ?? [], [designs.data]);
  const base = garments.data?.find((g) => String(g.id) === garment)?.base_price;
  const royaltyNum = Number(royalty);
  const royaltyValid = Number.isFinite(royaltyNum) && royaltyNum >= 1 && royaltyNum <= 40;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!design || !garment) return setError("Choose a design and a garment.");
    if (!royaltyValid) return setError("Royalty must be between $1 and $40.");
    create.mutate(
      { design: Number(design), garment: Number(garment), royalty: royaltyNum.toFixed(2) },
      {
        onSuccess: (p) => toast.success(`${p.title} is now on sale at ${formatMoney(p.price)}`),
        onError: (err) => setError(err instanceof ApiError ? err.message : "Could not create the product."),
      },
    );
  };

  return (
    <div className="grid gap-10 lg:grid-cols-3">
      <form onSubmit={submit} className="h-fit space-y-4 rounded-xl border border-border p-6" noValidate>
        <h2 className="font-semibold">Put a design on a garment</h2>
        {approved.length === 0 && !designs.isPending && (
          <p className="text-sm text-muted-foreground">You need an approved design first.</p>
        )}
        <div>
          <label htmlFor="design" className="field-label">Approved design</label>
          <select id="design" value={design} onChange={(e) => setDesign(e.target.value)} className="input">
            <option value="">Select…</option>
            {approved.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="garment" className="field-label">Garment</label>
          <select id="garment" value={garment} onChange={(e) => setGarment(e.target.value)} className="input">
            <option value="">Select…</option>
            {garments.data?.map((g) => <option key={g.id} value={g.id}>{g.name} (base {formatMoney(g.base_price)})</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="royalty" className="field-label">Your royalty per item ($1 to $40)</label>
          <input id="royalty" type="number" step="0.5" min={1} max={40} value={royalty} onChange={(e) => setRoyalty(e.target.value)} className="input" aria-invalid={!royaltyValid} />
        </div>
        {base && royaltyValid && (
          <p className="text-sm text-muted-foreground">Customer price: <strong className="text-foreground">{formatMoney(Number(base) + royaltyNum)}</strong></p>
        )}
        <FieldError message={error ?? undefined} />
        <button type="submit" disabled={create.isPending} className="btn-primary w-full">
          {create.isPending && <Spinner className="h-4 w-4" />} Publish product
        </button>
      </form>

      <section className="lg:col-span-2">
        <h2 className="mb-4 font-semibold">Your products</h2>
        {products.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : products.isError ? (
          <ErrorState error={products.error} onRetry={() => products.refetch()} />
        ) : products.data.results.length === 0 ? (
          <EmptyState title="No products yet" description="Combine an approved design with a garment to start selling." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Royalty</th><th className="px-4 py-3">Sold</th><th className="px-4 py-3">Listed</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.data.results.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium">{p.title}</td>
                    <td className="px-4 py-3">{formatMoney(p.price)}</td>
                    <td className="px-4 py-3">{formatMoney(p.royalty)}</td>
                    <td className="px-4 py-3">{p.units_sold}</td>
                    <td className="px-4 py-3">
                      <button
                        role="switch"
                        aria-checked={p.is_active}
                        aria-label={`${p.is_active ? "Unlist" : "List"} ${p.title}`}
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
