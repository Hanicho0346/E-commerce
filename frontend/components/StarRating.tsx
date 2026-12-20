"use client";

import { Star } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";

export default function StarRating({ value, size = "sm" }: { value: number; size?: "sm" | "md" }) {
  const { t } = useI18n();
  const cls = size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={t("product.stars", { value: value.toFixed(1) })}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          className={cn(cls, n <= Math.round(value) ? "fill-foreground text-foreground" : "text-muted-foreground/40")}
        />
      ))}
    </span>
  );
}
