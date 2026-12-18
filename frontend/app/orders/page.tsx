"use client";

import { Package } from "lucide-react";
import Link from "next/link";
import RequireRole from "@/components/RequireRole";
import StatusBadge from "@/components/StatusBadge";
import { EmptyState, ErrorState, Skeleton } from "@/components/states";
import { formatDate, formatMoney } from "@/lib/format";
import { useOrders } from "@/lib/queries";

export default function OrdersPage() {
  return (
    <RequireRole>
      <Orders />
    </RequireRole>
  );
}

function Orders() {
  const orders = useOrders();
  return (
    <div className="container mx-auto px-6 py-12">
      <h1 className="heading-lg mb-8">Your orders</h1>
      {orders.isPending ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : orders.data.results.length === 0 ? (
        <EmptyState icon={Package} title="No orders yet" description="When you buy something, it'll show up here." action={{ href: "/shop", label: "Start shopping" }} />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {orders.data.results.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 hover:bg-muted/50">
                <div>
                  <p className="font-medium">{o.number}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(o.created_at)} · {o.items.reduce((n, i) => n + i.quantity, 0)} item(s)
                  </p>
                </div>
                <div className="flex items-center gap-6">
                  <StatusBadge status={o.status} label={o.status_label} />
                  <span className="w-20 text-right font-medium">{formatMoney(o.total)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
