"use client";

import { ArrowRight, BadgeDollarSign, Brush, Printer } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import heroImage from "@/assets/hero-model.jpg";
import ProductCard from "@/components/productcard";
import { ErrorState, ProductGridSkeleton, Skeleton } from "@/components/states";
import { useDesigners, useProducts } from "@/lib/queries";

const STEPS = [
  { icon: Brush, title: "Artists upload", text: "Independent designers submit original artwork. Our team reviews every design before it goes live." },
  { icon: Printer, title: "We print on demand", text: "Nothing is mass-produced. Your piece is printed on a quality blank only once you order it." },
  { icon: BadgeDollarSign, title: "Designers get paid", text: "Every sale pays the artist a royalty they set themselves, shown openly on their dashboard." },
];

export default function HomePage() {
  const bestsellers = useProducts({ ordering: "-units_sold", page_size: 4 });
  const latest = useProducts({ ordering: "-created_at", page_size: 4 });
  const designers = useDesigners();

  return (
    <>
      <section className="relative isolate overflow-hidden">
        <Image src={heroImage} alt="" fill priority className="-z-10 object-cover" sizes="100vw" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/75 via-black/40 to-transparent" />
        <div className="container mx-auto flex min-h-[78vh] items-center px-6 py-24">
          <div className="max-w-xl text-white">
            <p className="mb-4 text-xs font-medium uppercase tracking-[0.3em] text-white/70">Independent art · Printed on demand</p>
            <h1 className="font-display text-5xl leading-[1.05] md:text-7xl">
              Wear the work of <em className="text-white/90">real artists.</em>
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-white/80">
              Threadline is a marketplace for independent designers. Pick a design you love, choose your garment and
              colour, and the artist earns a royalty on every piece.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/shop" className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-3 text-sm font-medium text-black hover:bg-white/90">
                Shop designs <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/sell" className="rounded-full border border-white/50 px-8 py-3 text-sm font-medium text-white hover:bg-white/10">
                Sell your art
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-6 py-20">
        <div className="grid gap-10 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <div key={title}>
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="label-text">Step {i + 1}</span>
              </div>
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <ProductRow title="Bestsellers" href="/shop?ordering=-units_sold" query={bestsellers} />
      <ProductRow title="Just added" href="/shop?ordering=-created_at" query={latest} />

      <section className="container mx-auto px-6 py-16">
        <div className="mb-8 flex items-end justify-between">
          <h2 className="heading-lg">Meet the designers</h2>
          <Link href="/designers" className="label-text hover:text-foreground">
            All designers →
          </Link>
        </div>
        {designers.isPending ? (
          <div className="grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-36 rounded-xl" />)}
          </div>
        ) : designers.isError ? (
          <ErrorState error={designers.error} onRetry={() => designers.refetch()} />
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {designers.data.results.slice(0, 3).map((d) => (
              <Link
                key={d.slug}
                href={`/designers/${d.slug}`}
                className="rounded-xl border border-border p-6 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-foreground font-display text-xl text-background">
                  {d.display_name.charAt(0)}
                </div>
                <p className="font-semibold">{d.display_name}</p>
                <p className="text-xs text-muted-foreground">{d.location}</p>
                <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{d.bio}</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="container mx-auto px-6 py-16">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-foreground px-8 py-12 text-background md:flex-row md:items-center md:px-14">
          <div>
            <h2 className="font-display text-3xl md:text-4xl">Are you an artist?</h2>
            <p className="mt-2 max-w-lg text-background/70">
              Open a free studio, upload your designs and set your own royalty. We handle printing, shipping and support.
            </p>
          </div>
          <Link href="/register?role=designer" className="rounded-full bg-background px-8 py-3 text-sm font-medium text-foreground hover:bg-background/90">
            Open your studio
          </Link>
        </div>
      </section>
    </>
  );
}

function ProductRow({
  title,
  href,
  query,
}: {
  title: string;
  href: string;
  query: ReturnType<typeof useProducts>;
}) {
  return (
    <section className="container mx-auto px-6 py-12">
      <div className="mb-8 flex items-end justify-between">
        <h2 className="heading-lg">{title}</h2>
        <Link href={href} className="label-text hover:text-foreground">
          View all →
        </Link>
      </div>
      {query.isPending ? (
        <ProductGridSkeleton count={4} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : query.data.results.length === 0 ? (
        <p className="text-muted-foreground">No designs yet. Check back soon.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
          {query.data.results.map((p, i) => (
            <ProductCard key={p.id} product={p} priority={i < 2} />
          ))}
        </div>
      )}
    </section>
  );
}
