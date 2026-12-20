"use client";

import { Languages } from "lucide-react";
import { LANG_NAMES, LANGS } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { cn } from "@/lib/utils";

/** Two-option toggle between English and Amharic; the choice is saved in a cookie. */
export default function LanguageSwitcher({ className }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <div role="group" aria-label={t("common.language")} className={cn("flex items-center gap-1 text-xs", className)}>
      <Languages aria-hidden className="mr-1 h-4 w-4 text-muted-foreground" />
      {LANGS.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          onClick={() => setLang(code)}
          aria-pressed={lang === code}
          className={cn(
            "rounded-full px-2.5 py-1 transition-colors",
            lang === code ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {LANG_NAMES[code]}
        </button>
      ))}
    </div>
  );
}
