"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { Role } from "@/lib/types";
import { EmptyState, PageLoader } from "./states";
import { ShieldAlert } from "lucide-react";

/**
 * Client-side route guard for UX only. Real authorization is enforced by the
 * API; this just avoids showing pages a user can't use.
 */
export default function RequireRole({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, status } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  if (status !== "authenticated" || !user) return <PageLoader label={t("dashboard.access.checking")} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container mx-auto px-6 py-24">
        <EmptyState
          icon={ShieldAlert}
          title={t("dashboard.access.deniedTitle")}
          description={t("dashboard.access.deniedDescription")}
          action={{ href: "/", label: t("common.actions.goHome") }}
        />
      </div>
    );
  }
  return <>{children}</>;
}
