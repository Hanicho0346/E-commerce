"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

export default function OrderSummary({
  subtotal,
  shipping,
  children,
}: {
  subtotal: number;
  shipping: number;
  children?: React.ReactNode;
}) {
  const { t, money } = useI18n();
  return (
    <aside className="h-fit rounded-2xl bg-muted/60 p-6">
      <h2 className="font-semibold">{t("checkout.summary.title")}</h2>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">{t("checkout.summary.subtotal")}</dt><dd>{money(subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">{t("checkout.summary.deliveryEstimate")}</dt><dd>{shipping === 0 ? t("checkout.summary.free") : money(shipping)}</dd></div>
        <div className="flex justify-between border-t border-border pt-3 text-base font-semibold"><dt>{t("checkout.summary.total")}</dt><dd>{money(subtotal + shipping)}</dd></div>
      </dl>
      {children}
    </aside>
  );
}
