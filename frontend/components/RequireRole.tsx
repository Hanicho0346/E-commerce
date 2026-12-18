"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import type { Role } from "@/lib/types";
import { EmptyState, PageLoader } from "./states";
import { ShieldAlert } from "lucide-react";

/**
 * Client-side route guard for UX only. Real authorization is enforced by the
 * API; this just avoids showing pages a user can't use.
 */
export default function RequireRole({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [status, router, pathname]);

  if (status !== "authenticated" || !user) return <PageLoader label="Checking your session" />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container mx-auto px-6 py-24">
        <EmptyState
          icon={ShieldAlert}
          title="You don't have access to this page"
          description="This area is for a different type of account."
          action={{ href: "/", label: "Back to home" }}
        />
      </div>
    );
  }
  return <>{children}</>;
}
