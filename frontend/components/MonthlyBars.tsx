import { formatMoney, formatMonth } from "@/lib/format";

/** Dependency-free bar chart of monthly royalties with an accessible table fallback. */
export default function MonthlyBars({ data }: { data: { month: string; units: number; royalties: string }[] }) {
  const max = Math.max(1, ...data.map((d) => Number(d.royalties)));
  return (
    <figure>
      <div className="flex h-48 items-end gap-3" aria-hidden>
        {data.map((d) => {
          const value = Number(d.royalties);
          return (
            <div key={d.month} className="group flex h-full flex-1 flex-col items-center justify-end gap-2">
              <span className="text-[11px] text-muted-foreground opacity-0 transition group-hover:opacity-100">{formatMoney(value)}</span>
              <div
                className="w-full max-w-12 rounded-t-md bg-foreground transition-all"
                style={{ height: `${Math.max(2, (value / max) * 100)}%`, opacity: value ? 1 : 0.15 }}
              />
              <span className="text-xs text-muted-foreground">{formatMonth(d.month)}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="sr-only">Royalties by month</figcaption>
      <table className="sr-only">
        <thead><tr><th>Month</th><th>Units</th><th>Royalties</th></tr></thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}><td>{d.month}</td><td>{d.units}</td><td>{formatMoney(d.royalties)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
