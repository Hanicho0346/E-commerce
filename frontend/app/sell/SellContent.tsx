"use client";

import { BarChart3, CheckCircle2, Palette, Wallet } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nProvider";

// Royalty bounds and the pricing example, in Birr. Keep in step with the
// backend's MIN_ROYALTY / MAX_ROYALTY and the Classic Tee's base price.
const MIN_ROYALTY = 50;
const MAX_ROYALTY = 1500;
const EXAMPLE_GARMENT_COST = 650; // Classic Tee base price in the demo data
const EXAMPLE_ROYALTY = 350;

const POINTS = [
  { icon: Palette, key: "upload" },
  { icon: Wallet, key: "royalty" },
  { icon: BarChart3, key: "track" },
] as const;

export default function SellContent() {
  const { t, money } = useI18n();
  return (
    <div className="container mx-auto px-6 py-16">
      <section className="mx-auto max-w-3xl text-center">
        <p className="label-text mb-4">{t("sell.eyebrow")}</p>
        <h1 className="font-display text-5xl leading-tight md:text-6xl">{t("sell.title")}</h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">{t("sell.intro")}</p>
        <Link href="/register?role=designer" className="btn-primary mt-10">{t("sell.cta")}</Link>
      </section>
      <section className="mt-24 grid gap-10 md:grid-cols-3">
        {POINTS.map(({ icon: Icon, key }) => (
          <div key={key} className="rounded-2xl border border-border p-8">
            <Icon className="mb-5 h-7 w-7" aria-hidden />
            <h2 className="text-lg font-semibold">{t(`sell.points.${key}.title`)}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t(`sell.points.${key}.text`, { min: money(MIN_ROYALTY), max: money(MAX_ROYALTY) })}
            </p>
          </div>
        ))}
      </section>
      <section className="mx-auto mt-20 max-w-2xl rounded-2xl bg-muted/60 p-8">
        <h2 className="font-semibold">{t("sell.pricing.title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("sell.pricing.example")}</p>
        <dl className="mt-6 space-y-2 text-sm">
          <div className="flex justify-between"><dt>{t("sell.pricing.garment")}</dt><dd>{money(EXAMPLE_GARMENT_COST)}</dd></div>
          <div className="flex justify-between"><dt>{t("sell.pricing.royalty")}</dt><dd>{money(EXAMPLE_ROYALTY)}</dd></div>
          <div className="flex justify-between border-t border-border pt-2 font-semibold"><dt>{t("sell.pricing.customerPays")}</dt><dd>{money(EXAMPLE_GARMENT_COST + EXAMPLE_ROYALTY)}</dd></div>
        </dl>
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="h-4 w-4" /> {t("sell.pricing.note")}</p>
      </section>
    </div>
  );
}
