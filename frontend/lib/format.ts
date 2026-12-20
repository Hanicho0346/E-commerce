import { DEFAULT_LANG, type Lang, LOCALES } from "@/lib/i18n/config";

export const CURRENCY = "ETB";

const moneyFormats = new Map<string, Intl.NumberFormat>();

/** Birr amount: "ETB 1,250" / "ብር 1,250" for whole amounts, "ETB 1,250.50" otherwise. */
export function formatMoney(value: string | number, lang: Lang = DEFAULT_LANG): string {
  const raw = typeof value === "string" ? Number(value) : value;
  const n = Number.isFinite(raw) ? raw : 0;
  const decimals = Number.isInteger(n) ? 0 : 2;
  const cacheKey = `${lang}:${decimals}`;
  let fmt = moneyFormats.get(cacheKey);
  if (!fmt) {
    fmt = new Intl.NumberFormat(LOCALES[lang], {
      style: "currency",
      currency: CURRENCY,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    moneyFormats.set(cacheKey, fmt);
  }
  return fmt.format(n);
}

export function formatDate(iso: string, lang: Lang = DEFAULT_LANG): string {
  return new Date(iso).toLocaleDateString(LOCALES[lang], { year: "numeric", month: "short", day: "numeric" });
}

export function formatMonth(yyyyMm: string, lang: Lang = DEFAULT_LANG): string {
  const [y, m] = yyyyMm.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(LOCALES[lang], { month: "short", timeZone: "UTC" });
}

export function formatNumber(value: number, lang: Lang = DEFAULT_LANG): string {
  return value.toLocaleString(LOCALES[lang]);
}

/** Cents-safe sum of decimal strings/numbers. */
export function sumMoney(values: (string | number)[]): number {
  return values.reduce<number>((acc, v) => acc + Math.round(Number(v) * 100), 0) / 100;
}
