import type { Lang } from "@/lib/i18n/config";

/** Regional states and chartered cities; values match the API's `region` choices. */
export const REGIONS = [
  { value: "addis_ababa", en: "Addis Ababa", am: "አዲስ አበባ" },
  { value: "dire_dawa", en: "Dire Dawa", am: "ድሬ ዳዋ" },
  { value: "afar", en: "Afar", am: "አፋር" },
  { value: "amhara", en: "Amhara", am: "አማራ" },
  { value: "benishangul_gumuz", en: "Benishangul-Gumuz", am: "ቤኒሻንጉል ጉሙዝ" },
  { value: "central_ethiopia", en: "Central Ethiopia", am: "ማዕከላዊ ኢትዮጵያ" },
  { value: "gambela", en: "Gambela", am: "ጋምቤላ" },
  { value: "harari", en: "Harari", am: "ሐረሪ" },
  { value: "oromia", en: "Oromia", am: "ኦሮሚያ" },
  { value: "sidama", en: "Sidama", am: "ሲዳማ" },
  { value: "somali", en: "Somali", am: "ሶማሌ" },
  { value: "south_ethiopia", en: "South Ethiopia", am: "ደቡብ ኢትዮጵያ" },
  { value: "south_west_ethiopia", en: "South West Ethiopia Peoples'", am: "ደቡብ ምዕራብ ኢትዮጵያ ሕዝቦች" },
  { value: "tigray", en: "Tigray", am: "ትግራይ" },
] as const;

export type Region = (typeof REGIONS)[number]["value"];

export function regionName(value: string, lang: Lang): string {
  return REGIONS.find((r) => r.value === value)?.[lang] ?? value;
}

// Same rule as the API: Ethio telecom (9…) or Safaricom (7…) mobile numbers,
// written as +2519…, 2519…, 09… or 9….
const PHONE = /^(?:\+?251|0)?([79]\d{8})$/;

/** "0911 22 33 44" -> "+251911223344", or null when it isn't an Ethiopian mobile number. */
export function normalizePhone(value: string): string | null {
  const match = PHONE.exec(value.replace(/[\s\-().]/g, ""));
  return match ? `+251${match[1]}` : null;
}

/** "+251911223344" -> "0911 22 33 44" for display. */
export function formatPhone(e164: string): string {
  const local = "0" + e164.replace(/^\+251/, "");
  return local.length === 10 ? `${local.slice(0, 4)} ${local.slice(4, 6)} ${local.slice(6, 8)} ${local.slice(8)}` : e164;
}
