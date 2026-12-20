"use client";

import { EmptyState } from "@/components/states";
import { useI18n } from "@/lib/i18n/I18nProvider";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="container mx-auto px-6 py-24">
      <EmptyState
        title={t("layout.notFound.title")}
        description={t("layout.notFound.description")}
        action={{ href: "/", label: t("common.actions.goHome") }}
      />
    </div>
  );
}
