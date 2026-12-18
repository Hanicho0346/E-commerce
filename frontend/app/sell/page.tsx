import { BarChart3, CheckCircle2, Palette, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Sell your art" };

const POINTS = [
  { icon: Palette, title: "Upload your artwork", text: "PNG, JPEG or WEBP, at least 400 × 400 px. Our team reviews every design for originality and print quality." },
  { icon: Wallet, title: "Set your royalty", text: "Choose between $1 and $40 per item. The retail price is the garment cost plus your royalty, shown openly." },
  { icon: BarChart3, title: "Track every sale", text: "Your studio dashboard shows units sold, royalties earned and your best performers, month by month." },
];

export default function SellPage() {
  return (
    <div className="container mx-auto px-6 py-16">
      <section className="mx-auto max-w-3xl text-center">
        <p className="label-text mb-4">For artists</p>
        <h1 className="font-display text-5xl leading-tight md:text-6xl">Your art. Our printing. Your royalties.</h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
          No inventory, no upfront cost. Upload a design, choose which garments it goes on, and we handle printing,
          shipping and customer support.
        </p>
        <Link href="/register?role=designer" className="btn-primary mt-10">Open your free studio</Link>
      </section>
      <section className="mt-24 grid gap-10 md:grid-cols-3">
        {POINTS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-2xl border border-border p-8">
            <Icon className="mb-5 h-7 w-7" aria-hidden />
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>
      <section className="mx-auto mt-20 max-w-2xl rounded-2xl bg-muted/60 p-8">
        <h2 className="font-semibold">How pricing works</h2>
        <p className="mt-2 text-sm text-muted-foreground">Example: your design on a Classic Tee.</p>
        <dl className="mt-6 space-y-2 text-sm">
          <div className="flex justify-between"><dt>Garment & printing (Classic Tee)</dt><dd>$16.00</dd></div>
          <div className="flex justify-between"><dt>Your royalty (you choose)</dt><dd>$8.00</dd></div>
          <div className="flex justify-between border-t border-border pt-2 font-semibold"><dt>Customer pays</dt><dd>$24.00</dd></div>
        </dl>
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="h-4 w-4" /> Royalties are recorded on every paid order and shown on your dashboard.</p>
      </section>
    </div>
  );
}
