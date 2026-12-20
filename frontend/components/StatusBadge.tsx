"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";
import { cn } from "@/lib/utils";

const STYLES: Record<string, string> = {
  pending_payment: "bg-amber-50 text-amber-800 border-amber-200",
  paid: "bg-blue-50 text-blue-800 border-blue-200",
  shipped: "bg-indigo-50 text-indigo-800 border-indigo-200",
  delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  cancelled: "bg-neutral-100 text-neutral-600 border-neutral-200",
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  rejected: "bg-red-50 text-red-800 border-red-200",
};

export default function StatusBadge({ status, label }: { status: string; label?: string }) {
  const { t } = useI18n();
  const known = status in STYLES;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide",
        STYLES[status] ?? "bg-muted text-foreground border-border",
      )}
    >
      {label ?? (known ? t(`common.status.${status}` as MessageKey) : status.replace("_", " "))}
    </span>
  );
}
