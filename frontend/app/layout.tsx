import type { Metadata } from "next";
import "./globals.css";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/footer";
import Navbar from "@/components/navbar";
import Providers from "@/providers/Providers";

export const metadata: Metadata = {
  title: { default: "Threadline: independent designs, printed on demand", template: "%s · Threadline" },
  description:
    "A marketplace where independent designers sell their artwork on apparel and earn a royalty on every sale.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:bg-foreground focus:px-4 focus:py-2 focus:text-background">
          Skip to content
        </a>
        <Providers>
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
