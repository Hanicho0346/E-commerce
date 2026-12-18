"use client";

import { MapPin, Users } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState, Skeleton } from "@/components/states";
import { useDesigners } from "@/lib/queries";

export default function DesignersPage() {
  const designers = useDesigners();
  return (
    <div className="container mx-auto px-6 py-12">
      <section className="py-8 text-center">
        <p className="label-text mb-3">The people behind the prints</p>
        <h1 className="heading-lg">Designers</h1>
      </section>
      {designers.isPending ? (
        <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 rounded-xl" />)}</div>
      ) : designers.isError ? (
        <ErrorState error={designers.error} onRetry={() => designers.refetch()} />
      ) : designers.data.results.length === 0 ? (
        <EmptyState icon={Users} title="No designers yet" action={{ href: "/register?role=designer", label: "Be the first" }} />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {designers.data.results.map((d) => (
            <Link key={d.slug} href={`/designers/${d.slug}`} className="rounded-xl border border-border p-6 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-foreground font-display text-2xl text-background">
                {d.display_name.charAt(0)}
              </div>
              <p className="text-lg font-semibold">{d.display_name}</p>
              {d.location && <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3 w-3" />{d.location}</p>}
              <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{d.bio}</p>
              <p className="label-text mt-4">{d.product_count} product{d.product_count === 1 ? "" : "s"}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
