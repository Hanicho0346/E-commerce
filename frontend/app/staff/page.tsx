"use client";

import { Check, Inbox, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import ProductImage from "@/components/ProductImage";
import RequireRole from "@/components/RequireRole";
import StatusBadge from "@/components/StatusBadge";
import { EmptyState, ErrorState, Skeleton, Spinner } from "@/components/states";
import { ApiError } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { useModerateDesign, useStaffDesigns, useStaffOrders, useStaffOverview, useUpdateOrderStatus } from "@/lib/queries";
import type { Order, OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const NEXT_STATUS: Partial<Record<OrderStatus, { status: OrderStatus; label: string }[]>> = {
  paid: [{ status: "shipped", label: "Mark shipped" }, { status: "cancelled", label: "Cancel" }],
  shipped: [{ status: "delivered", label: "Mark delivered" }],
};

export default function StaffPage() {
  return (
    <RequireRole roles={["staff"]}>
      <Console />
    </RequireRole>
  );
}

function Console() {
  const overview = useStaffOverview();
  const [tab, setTab] = useState<"moderation" | "orders">("moderation");
  return (
    <div className="container mx-auto px-6 py-12">
      <p className="label-text">Staff console</p>
      <h1 className="mt-1 font-display text-4xl">Operations</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-4">
        {overview.isPending ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)
        ) : overview.isError ? (
          <div className="md:col-span-4"><ErrorState error={overview.error} onRetry={() => overview.refetch()} /></div>
        ) : (
          [
            { label: "Designs to review", value: overview.data.designs_pending_review },
            { label: "Orders to ship", value: overview.data.orders_by_status.paid },
            { label: "Awaiting payment", value: overview.data.orders_by_status.pending_payment },
            { label: "Revenue (paid)", value: formatMoney(overview.data.revenue) },
          ].map((c) => (
            <div key={c.label} className="rounded-xl border border-border p-5">
              <p className="label-text">{c.label}</p>
              <p className="mt-2 text-2xl font-semibold">{c.value}</p>
            </div>
          ))
        )}
      </div>
      <div className="mt-10 flex gap-6 border-b border-border" role="tablist">
        {(["moderation", "orders"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("-mb-px border-b-2 pb-3 text-sm font-medium capitalize", tab === t ? "border-foreground" : "border-transparent text-muted-foreground")}>
            {t === "moderation" ? "Design moderation" : "Orders"}
          </button>
        ))}
      </div>
      <div className="mt-8">{tab === "moderation" ? <Moderation /> : <Orders />}</div>
    </div>
  );
}

function Moderation() {
  const designs = useStaffDesigns("pending");
  const moderate = useModerateDesign();
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [reason, setReason] = useState("");

  if (designs.isPending) return <Skeleton className="h-48 w-full" />;
  if (designs.isError) return <ErrorState error={designs.error} onRetry={() => designs.refetch()} />;
  if (designs.data.results.length === 0) return <EmptyState icon={Inbox} title="Queue is clear" description="No designs are waiting for review." />;

  const act = (id: number, action: "approve" | "reject", why?: string) =>
    moderate.mutate(
      { id, action, reason: why },
      {
        onSuccess: (d) => {
          toast.success(`${d.title} ${action === "approve" ? "approved" : "rejected"}`);
          setRejecting(null);
          setReason("");
        },
        onError: (e) => toast.error(e instanceof ApiError ? e.message : "Action failed"),
      },
    );

  return (
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {designs.data.results.map((d) => (
        <li key={d.id} className="overflow-hidden rounded-xl border border-border">
          <ProductImage src={d.image} alt={d.title} className="aspect-square w-full" />
          <div className="space-y-3 p-4">
            <div>
              <p className="font-medium">{d.title}</p>
              <p className="text-xs text-muted-foreground">by {d.designer?.display_name} · {formatDate(d.created_at)}</p>
            </div>
            {d.description && <p className="line-clamp-2 text-sm text-muted-foreground">{d.description}</p>}
            {rejecting === d.id ? (
              <div className="space-y-2">
                <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Reason shown to the designer" className="input" aria-label="Rejection reason" />
                <div className="flex gap-2">
                  <button disabled={!reason.trim() || moderate.isPending} onClick={() => act(d.id, "reject", reason.trim())} className="flex-1 rounded-full bg-red-600 py-2 text-sm text-white disabled:opacity-50">Reject</button>
                  <button onClick={() => setRejecting(null)} className="flex-1 rounded-full border border-border py-2 text-sm">Back</button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <button disabled={moderate.isPending} onClick={() => act(d.id, "approve")} className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-foreground py-2 text-sm text-background disabled:opacity-50">
                  {moderate.isPending ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />} Approve
                </button>
                <button onClick={() => setRejecting(d.id)} className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-border py-2 text-sm">
                  <X className="h-4 w-4" /> Reject
                </button>
              </div>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Orders() {
  const [status, setStatus] = useState("paid");
  const orders = useStaffOrders(status);
  const update = useUpdateOrderStatus();

  const change = (o: Order, next: OrderStatus) =>
    update.mutate(
      { id: o.id, status: next },
      {
        onSuccess: () => toast.success(`${o.number} → ${next}`),
        onError: (e) => toast.error(e instanceof ApiError ? e.message : "Update failed"),
      },
    );

  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-2">
        {["", "pending_payment", "paid", "shipped", "delivered", "cancelled"].map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={cn("rounded-full border px-3.5 py-1.5 text-xs font-medium", status === s ? "border-foreground bg-foreground text-background" : "border-border")}>
            {s ? s.replace("_", " ") : "all"}
          </button>
        ))}
      </div>
      {orders.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : orders.data.results.length === 0 ? (
        <EmptyState icon={Inbox} title="No orders here" />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Placed</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Status</th><th className="px-4 py-3" /></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.data.results.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-medium">{o.number}</td>
                  <td className="px-4 py-3">{o.customer}</td>
                  <td className="px-4 py-3">{formatDate(o.created_at)}</td>
                  <td className="px-4 py-3">{formatMoney(o.total)}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.status} label={o.status_label} /></td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      {NEXT_STATUS[o.status]?.map((n) => (
                        <button key={n.status} disabled={update.isPending} onClick={() => change(o, n.status)} className={cn("rounded-full border px-3 py-1 text-xs", n.status === "cancelled" ? "border-red-200 text-red-700" : "border-border")}>
                          {n.label}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
