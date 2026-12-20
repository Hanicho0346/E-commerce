"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** Dependency-free bar chart of monthly royalties with an accessible table fallback. */
export default function MonthlyBars({ data }: { data: { month: string; units: number; royalties: string }[] }) {
  const { t, money, month, number } = useI18n();
  const max = Math.max(1, ...data.map((d) => Number(d.royalties)));
  return (
    <figure>
      <div className="flex h-48 items-end gap-3" aria-hidden>
        {data.map((d) => {
          const value = Number(d.royalties);
          return (
            <div key={d.month} className="group flex h-full flex-1 flex-col items-center justify-end gap-2">
              <span className="text-[11px] text-muted-foreground opacity-0 transition group-hover:opacity-100">{money(value)}</span>
              <div
                className="w-full max-w-12 rounded-t-md bg-foreground transition-all"
                style={{ height: `${Math.max(2, (value / max) * 100)}%`, opacity: value ? 1 : 0.15 }}
              />
              <span className="text-xs text-muted-foreground">{month(d.month)}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="sr-only">{t("dashboard.chart.caption")}</figcaption>
      <table className="sr-only">
        <thead><tr><th>{t("dashboard.chart.month")}</th><th>{t("dashboard.chart.units")}</th><th>{t("dashboard.chart.royalties")}</th></tr></thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}><td>{month(d.month)}</td><td>{number(d.units)}</td><td>{money(d.royalties)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
