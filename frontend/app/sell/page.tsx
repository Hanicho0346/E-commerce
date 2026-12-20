import type { Metadata } from "next";
import { cookies } from "next/headers";
import { DEFAULT_LANG, isLang, LANG_COOKIE } from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/translate";
import SellContent from "./SellContent";

export async function generateMetadata(): Promise<Metadata> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  const lang = isLang(value) ? value : DEFAULT_LANG;
  return { title: translate(lang, "sell.meta.title") };
}

export default function SellPage() {
  return <SellContent />;
}
