import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/footer";
import Navbar from "@/components/navbar";
import { DEFAULT_LANG, isLang, LANG_COOKIE, type Lang } from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/translate";
import Providers from "@/providers/Providers";

async function currentLang(): Promise<Lang> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(value) ? value : DEFAULT_LANG;
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await currentLang();
  const title = translate(lang, "common.meta.title");
  return {
    title: { default: title, template: "%s · Threadline" },
    description: translate(lang, "common.meta.description"),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await currentLang();
  return (
    <html lang={lang}>
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:bg-foreground focus:px-4 focus:py-2 focus:text-background">
          {translate(lang, "common.skipToContent")}
        </a>
        <Providers lang={lang}>
          <Navbar />
          <CartDrawer />
          <main id="main" className="flex-1 pt-16 md:pt-20">
            {children}
          </main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
