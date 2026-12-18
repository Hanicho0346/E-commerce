const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatMoney(value: string | number): string {
  const n = typeof value === "string" ? Number(value) : value;
  return money.format(Number.isFinite(n) ? n : 0);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function formatMonth(yyyyMm: string): string {
  const [y, m] = yyyyMm.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
}

/** Cents-safe sum of decimal strings/numbers. */
export function sumMoney(values: (string | number)[]): number {
  return values.reduce<number>((acc, v) => acc + Math.round(Number(v) * 100), 0) / 100;
}
