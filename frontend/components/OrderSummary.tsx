import { formatMoney } from "@/lib/format";

export default function OrderSummary({ subtotal, shipping, children }: { subtotal: number; shipping: number; children?: React.ReactNode }) {
  return (
    <aside className="h-fit rounded-2xl bg-muted/60 p-6">
      <h2 className="font-semibold">Summary</h2>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{formatMoney(subtotal)}</dd></div>
        <div className="flex justify-between"><dt className="text-muted-foreground">Shipping (estimate)</dt><dd>{shipping === 0 ? "Free" : formatMoney(shipping)}</dd></div>
        <div className="flex justify-between border-t border-border pt-3 text-base font-semibold"><dt>Total</dt><dd>{formatMoney(subtotal + shipping)}</dd></div>
      </dl>
      {children}
    </aside>
  );
}
