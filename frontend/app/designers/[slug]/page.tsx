"use client";

import { MapPin } from "lucide-react";
import { useParams } from "next/navigation";
import ProductCard from "@/components/productcard";
import { EmptyState, ErrorState, ProductGridSkeleton, Skeleton } from "@/components/states";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useDesigner, useProducts } from "@/lib/queries";

export default function DesignerPage() {
  const { slug } = useParams<{ slug: string }>();
  const designer = useDesigner(slug);
  const { t } = useI18n();
  const products = useProducts({ designer: slug, ordering: "-units_sold", page_size: 24 });

  if (designer.isError) {
    return (
      <div className="container mx-auto px-6 py-24">
        {designer.error instanceof ApiError && designer.error.status === 404 ? (
          <EmptyState title={t("designers.notFound")} action={{ href: "/designers", label: t("designers.all") }} />
        ) : (
          <ErrorState error={designer.error} onRetry={() => designer.refetch()} />
        )}
      </div>
    );
  }

  return (
    <div className="container mx-auto px-6 py-12">
      <header className="mb-12 flex flex-col items-center text-center">
        {designer.isPending ? (
          <>
            <Skeleton className="h-20 w-20 rounded-full" />
            <Skeleton className="mt-4 h-8 w-48" />
          </>
        ) : (
          <>
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-foreground font-display text-4xl text-background">
              {designer.data.display_name.charAt(0)}
            </div>
            <h1 className="mt-4 font-display text-4xl">{designer.data.display_name}</h1>
            {designer.data.location && (
              <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{designer.data.location}</p>
            )}
            <p className="mt-4 max-w-xl text-muted-foreground">{designer.data.bio}</p>
          </>
        )}
      </header>
      {products.isPending ? (
        <ProductGridSkeleton />
      ) : products.isError ? (
        <ErrorState error={products.error} onRetry={() => products.refetch()} />
      ) : products.data.results.length === 0 ? (
        <EmptyState title={t("designers.noProducts")} />
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
          {products.data.results.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
}
