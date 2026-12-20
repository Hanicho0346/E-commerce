"use client";

import { CheckCircle2, Clock } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import PaymentPanel from "@/components/PaymentPanel";
import ProductImage from "@/components/ProductImage";
import RequireRole from "@/components/RequireRole";
import StatusBadge from "@/components/StatusBadge";
import { EmptyState, ErrorState, PageLoader, Spinner } from "@/components/states";
import { ApiError } from "@/lib/api";
import { formatPhone, regionName } from "@/lib/ethiopia";
import { LOCALES } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useCancelOrder, useOrder } from "@/lib/queries";
import type { OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const TIMELINE: OrderStatus[] = ["pending_payment", "paid", "shipped", "delivered"];

export default function OrderPage() {
  return (
    <RequireRole>
      <Suspense fallback={<PageLoader />}>
        <OrderDetail />
      </Suspense>
    </RequireRole>
  );
}

/** True once when Chapa sends the customer back (?payment=return); the flag is then removed from the URL. */
function useReturnedFromChapa(): boolean {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [returning] = useState(() => params.get("payment") === "return");
  useEffect(() => {
    if (returning) router.replace(pathname, { scroll: false });
  }, [returning, router, pathname]);
  return returning;
}

function OrderDetail() {
  const { t, lang, money, date, errorText } = useI18n();
  const { id } = useParams<{ id: string }>();
  const order = useOrder(id);
  const cancel = useCancelOrder();
  const returning = useReturnedFromChapa();

  if (order.isPending) return <PageLoader label={t("orders.detail.loading")} />;
  if (order.isError) {
    return (
      <div className="container mx-auto px-6 py-24">
        {order.error instanceof ApiError && order.error.status === 404 ? (
          <EmptyState title={t("orders.detail.notFound")} action={{ href: "/orders", label: t("orders.title") }} />
        ) : (
          <ErrorState error={order.error} onRetry={() => order.refetch()} />
        )}
      </div>
    );
  }

  const o = order.data;
  const step = TIMELINE.indexOf(o.status);
  const expired = o.status === "pending_payment" && new Date(o.reserved_until) < new Date();
  const reservedTime = new Date(o.reserved_until).toLocaleTimeString(LOCALES[lang], { hour: "numeric", minute: "2-digit" });

  return (
    <div className="container mx-auto max-w-4xl px-6 py-12">
      <Link href="/orders" className="label-text hover:text-foreground">{t("orders.detail.back")}</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="heading-lg">{t("orders.detail.title", { number: o.number })}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("orders.detail.placed", { date: date(o.created_at) })}</p>
        </div>
        <StatusBadge status={o.status} />
      </div>

      {o.status !== "cancelled" && (
        <ol className="mt-8 grid grid-cols-4 gap-2" aria-label={t("orders.detail.progress")}>
          {TIMELINE.map((s, i) => (
            <li key={s} className="text-center">
              <div className={cn("h-1.5 rounded-full", i <= step ? "bg-foreground" : "bg-muted")} />
              <span className={cn("mt-2 block text-xs", i <= step ? "text-foreground" : "text-muted-foreground")}>
                {t(`orders.detail.timeline.${s as "pending_payment" | "paid" | "shipped" | "delivered"}`)}
              </span>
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
                <span className="text-sm font-medium">{money(item.line_total)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-border pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">{t("checkout.summary.subtotal")}</dt><dd>{money(o.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">{t("checkout.summary.delivery")}</dt><dd>{Number(o.shipping_fee) === 0 ? t("checkout.summary.free") : money(o.shipping_fee)}</dd></div>
            <div className="flex justify-between pt-2 text-base font-semibold"><dt>{t("checkout.summary.total")}</dt><dd>{money(o.total)}</dd></div>
          </dl>
          <div className="mt-8 text-sm">
            <p className="label-text mb-2">{t("orders.detail.deliverTo")}</p>
            <address className="not-italic leading-relaxed text-muted-foreground">
              {o.shipping.name} · {formatPhone(o.shipping.phone)}<br />
              {o.shipping.line1}{o.shipping.line2 ? `, ${o.shipping.line2}` : ""}<br />
              {o.shipping.subcity}, {o.shipping.city}, {regionName(o.shipping.region, lang)}
            </address>
          </div>
        </div>

        <aside className="md:col-span-2">
          {o.status === "pending_payment" && !expired && (
            <div className="space-y-4">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" /> {t("orders.detail.reservedUntil", { time: reservedTime })}
              </p>
              <PaymentPanel order={o} returning={returning} />
              <button
                onClick={() =>
                  cancel.mutate(o.id, {
                    onSuccess: () => toast(t("orders.detail.cancelled")),
                    onError: (e) => toast.error(errorText(e, "orders.detail.cancelFailed")),
                  })
                }
                disabled={cancel.isPending}
                className="w-full text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                {cancel.isPending ? <Spinner className="mx-auto h-4 w-4" /> : t("orders.detail.cancel")}
              </button>
            </div>
          )}
          {expired && (
            <p className="rounded-xl bg-muted p-5 text-sm">
              {t("orders.detail.expired")} <Link href="/shop" className="underline">{t("orders.detail.shopAgain")}</Link>
            </p>
          )}
          {["paid", "shipped", "delivered"].includes(o.status) && (
            <div className="rounded-xl bg-emerald-50 p-5 text-sm text-emerald-900">
              <CheckCircle2 className="mb-2 h-6 w-6" />
              <p className="font-medium">{t("orders.detail.thanks")}</p>
              <p className="mt-1 text-emerald-900/80">{t("orders.detail.receipt", { email: o.shipping.email })}</p>
              {o.status === "paid" && (
                <p className="mt-1 text-emerald-900/80">{t("orders.detail.courier", { phone: formatPhone(o.shipping.phone) })}</p>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
