"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { formatDate, formatMoney, formatMonth, formatNumber } from "@/lib/format";
import { ApiError } from "@/lib/api";
import { LANG_COOKIE, type Lang } from "./config";
import { type MessageKey, translate, type Vars } from "./translate";

type I18n = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Translate a message key, e.g. t("shop.title") or t("shop.count", { count: 3 }). */
  t: (key: MessageKey, vars?: Vars) => string;
  /** User-facing text for an error: a translated message for known API error codes, else a fallback. */
  errorText: (error: unknown, fallback?: MessageKey) => string;
  money: (value: string | number) => string;
  date: (iso: string) => string;
  month: (yyyyMm: string) => string;
  number: (value: number) => string;
};

const I18nContext = createContext<I18n | null>(null);

// API error codes that have their own translated message in common.errors.
const KNOWN_ERRORS = new Set([
  "network_error",
  "server_error",
  "authentication_failed",
  "not_authenticated",
  "token_not_valid",
  "permission_denied",
  "not_found",
  "throttled",
  "insufficient_stock",
  "product_unavailable",
  "invalid_variant",
  "empty_cart",
  "bad_quantity",
  "too_many_lines",
  "expired",
  "not_payable",
  "payments_unavailable",
  "payment_failed",
  "payment_gateway_error",
  "not_a_buyer",
  "duplicate_review",
  "has_sales",
  "invalid_transition",
  "stale_state",
]);

export function I18nProvider({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    document.documentElement.lang = next;
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  const value = useMemo<I18n>(() => {
    const t = (key: MessageKey, vars?: Vars) => translate(lang, key, vars);
    return {
      lang,
      setLang,
      t,
      errorText: (error, fallback = "common.errors.generic") => {
        if (error instanceof ApiError && KNOWN_ERRORS.has(error.code)) {
          return t(`common.errors.${error.code}` as MessageKey);
        }
        // Validation and other server messages are only available in English.
        if (error instanceof ApiError && lang === "en") return error.message;
        return t(fallback);
      },
      money: (v) => formatMoney(v, lang),
      date: (iso) => formatDate(iso, lang),
      month: (ym) => formatMonth(ym, lang),
      number: (n) => formatNumber(n, lang),
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}
