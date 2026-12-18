"use client";

import { CheckCircle2, Clock } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import PaymentPanel from "@/components/PaymentPanel";
import ProductImage from "@/components/ProductImage";
import RequireRole from "@/components/RequireRole";
import StatusBadge from "@/components/StatusBadge";
import { EmptyState, ErrorState, PageLoader, Spinner } from "@/components/states";
import { ApiError } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { useCancelOrder, useOrder } from "@/lib/queries";
import type { OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const TIMELINE: OrderStatus[] = ["pending_payment", "paid", "shipped", "delivered"];
const LABELS: Record<string, string> = { pending_payment: "Reserved", paid: "Paid", shipped: "Shipped", delivered: "Delivered" };

export default function OrderPage() {
  return (
    <RequireRole>
      <OrderDetail />
    </RequireRole>
  );
}

function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const order = useOrder(id);
  const cancel = useCancelOrder();

  if (order.isPending) return <PageLoader label="Loading order" />;
  if (order.isError) {
    return (
      <div className="container mx-auto px-6 py-24">
        {order.error instanceof ApiError && order.error.status === 404 ? (
          <EmptyState title="Order not found" action={{ href: "/orders", label: "Your orders" }} />
        ) : (
          <ErrorState error={order.error} onRetry={() => order.refetch()} />
        )}
      </div>
    );
  }

  const o = order.data;
  const step = TIMELINE.indexOf(o.status);
  const expired = o.status === "pending_payment" && new Date(o.reserved_until) < new Date();

  return (
    <div className="container mx-auto max-w-4xl px-6 py-12">
      <Link href="/orders" className="label-text hover:text-foreground">← All orders</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-lg">Order {o.number}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Placed {formatDate(o.created_at)}</p>
        </div>
        <StatusBadge status={o.status} label={o.status_label} />
      </div>

      {o.status !== "cancelled" && (
        <ol className="mt-8 grid grid-cols-4 gap-2" aria-label="Order progress">
          {TIMELINE.map((s, i) => (
            <li key={s} className="text-center">
              <div className={cn("h-1.5 rounded-full", i <= step ? "bg-foreground" : "bg-muted")} />
              <span className={cn("mt-2 block text-xs", i <= step ? "text-foreground" : "text-muted-foreground")}>{LABELS[s]}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-10 grid gap-10 md:grid-cols-5">
        <div className="md:col-span-3">
          <ul className="divide-y divide-border">
            {o.items.map((item) => (
              <li key={item.id} className="flex gap-4 py-4 first:pt-0">
                <ProductImage src={item.image} alt={item.product_title} className="h-20 w-16 shrink-0 rounded" sizes="64px" />
                <div className="flex-1 text-sm">
                  {item.product_slug ? (
                    <Link href={`/product/${item.product_slug}`} className="font-medium hover:underline">{item.product_title}</Link>
                  ) : (
                    <span className="font-medium">{item.product_title}</span>
                  )}
                  <p className="text-muted-foreground">{item.color} · {item.size} · ×{item.quantity}</p>
                </div>
                <span className="text-sm font-medium">{formatMoney(item.line_total)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-border pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{formatMoney(o.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Shipping</dt><dd>{Number(o.shipping_fee) === 0 ? "Free" : formatMoney(o.shipping_fee)}</dd></div>
            <div className="flex justify-between pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatMoney(o.total)}</dd></div>
          </dl>
          <div className="mt-8 text-sm">
            <p className="label-text mb-2">Shipping to</p>
            <address className="not-italic leading-relaxed text-muted-foreground">
              {o.shipping.name}<br />
              {o.shipping.line1}{o.shipping.line2 ? `, ${o.shipping.line2}` : ""}<br />
              {o.shipping.city} {o.shipping.postal_code}, {o.shipping.country}
            </address>
          </div>
        </div>

        <aside className="md:col-span-2">
          {o.status === "pending_payment" && !expired && (
            <div className="space-y-4">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" /> Items reserved until{" "}
                {new Date(o.reserved_until).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </p>
              <PaymentPanel order={o} />
              <button
                onClick={() =>
                  cancel.mutate(o.id, {
                    onSuccess: () => toast("Order cancelled and items released."),
                    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not cancel"),
                  })
                }
                disabled={cancel.isPending}
                className="w-full text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                {cancel.isPending ? <Spinner className="mx-auto h-4 w-4" /> : "Cancel this order"}
              </button>
            </div>
          )}
          {expired && (
            <p className="rounded-xl bg-muted p-5 text-sm">
              This reservation expired, so the items were released. <Link href="/shop" className="underline">Shop again</Link>.
            </p>
          )}
          {["paid", "shipped", "delivered"].includes(o.status) && (
            <div className="rounded-xl bg-emerald-50 p-5 text-sm text-emerald-900">
              <CheckCircle2 className="mb-2 h-6 w-6" />
              <p className="font-medium">Thank you! Your order is confirmed.</p>
              <p className="mt-1 text-emerald-900/80">A receipt will go to {o.shipping.email}. Each artist has earned a royalty.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
