export const LANGS = ["en", "am"] as const;
export type Lang = (typeof LANGS)[number];

export const DEFAULT_LANG: Lang = "en";
export const LANG_COOKIE = "tl_lang";

/** BCP 47 locale used for numbers, money and dates. */
export const LOCALES: Record<Lang, string> = { en: "en-ET", am: "am-ET" };

/** Shown in the language switcher, each in its own language. */
export const LANG_NAMES: Record<Lang, string> = { en: "English", am: "አማርኛ" };

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}
