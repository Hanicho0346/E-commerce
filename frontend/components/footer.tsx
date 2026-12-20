"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nProvider";

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-24 border-t border-border">
      <div className="container mx-auto grid gap-10 px-6 py-16 md:grid-cols-4">
        <div className="md:col-span-2">
          <p className="font-display text-2xl font-semibold">threadline.</p>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">{t("layout.footer.tagline")}</p>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">{t("layout.footer.delivery")}</p>
        </div>
        <div>
          <p className="label-text mb-4">{t("layout.footer.shop")}</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/shop" className="hover:underline">{t("layout.footer.allDesigns")}</Link></li>
            <li><Link href="/shop?ordering=-units_sold" className="hover:underline">{t("layout.footer.bestsellers")}</Link></li>
            <li><Link href="/designers" className="hover:underline">{t("layout.footer.designers")}</Link></li>
          </ul>
        </div>
        <div>
          <p className="label-text mb-4">{t("layout.footer.create")}</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/sell" className="hover:underline">{t("layout.footer.sell")}</Link></li>
            <li><Link href="/register?role=designer" className="hover:underline">{t("layout.footer.openStudio")}</Link></li>
            <li><Link href="/dashboard" className="hover:underline">{t("layout.footer.designerStudio")}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        {t("layout.footer.disclaimer", { year: new Date().getFullYear() })}
      </div>
    </footer>
  );
}
