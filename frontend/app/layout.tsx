import "./globals.css";
import Providers from "@/providers/Providers";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import CartDrawer from "@/components/CartDrawer";
import AuthModal from "@/components/AuthModel";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Navbar />
          <CartDrawer />
          <AuthModal />

          {children}

          <Footer />
        </Providers>
      </body>
    </html>
  );
}
