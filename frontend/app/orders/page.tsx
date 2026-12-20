"use client";

import { Package } from "lucide-react";
import Link from "next/link";
import RequireRole from "@/components/RequireRole";
import StatusBadge from "@/components/StatusBadge";
import { EmptyState, ErrorState, Skeleton } from "@/components/states";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useOrders } from "@/lib/queries";

export default function OrdersPage() {
  return (
    <RequireRole>
      <Orders />
    </RequireRole>
  );
}

function Orders() {
  const { t, money, date } = useI18n();
  const orders = useOrders();
  return (
    <div className="container mx-auto px-6 py-12">
      <h1 className="heading-lg mb-8">{t("orders.title")}</h1>
      {orders.isPending ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : orders.data.results.length === 0 ? (
        <EmptyState
          icon={Package}
          title={t("orders.emptyTitle")}
          description={t("orders.emptyDescription")}
          action={{ href: "/shop", label: t("orders.startShopping") }}
        />
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {orders.data.results.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 hover:bg-muted/50">
                <div>
                  <p className="font-medium">{o.number}</p>
                  <p className="text-sm text-muted-foreground">
                    {date(o.created_at)} · {t("orders.items", { count: o.items.reduce((n, i) => n + i.quantity, 0) })}
                  </p>
                </div>
                <div className="flex items-center gap-6">
                  <StatusBadge status={o.status} />
                  <span className="w-28 text-right font-medium">{money(o.total)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
