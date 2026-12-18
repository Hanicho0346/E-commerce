"use client";

import { Heart, LayoutDashboard, LogOut, Menu, Package, ShieldCheck, ShoppingBag, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/shop", label: "Shop" },
  { href: "/designers", label: "Designers" },
  { href: "/sell", label: "Sell your art" },
];

export default function Navbar() {
  const { totalItems, openCart, wishlist, hydrated } = useCart();
  const { user, status, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMobileOpen(false), [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const badge = (n: number) =>
    hydrated && n > 0 ? (
      <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[10px] text-background">
        {n}
      </span>
    ) : null;

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/90 backdrop-blur-md">
      <nav className="container mx-auto flex h-16 items-center justify-between px-6 md:h-20" aria-label="Main">
        <div className="flex items-center gap-10">
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="-ml-2 flex h-10 w-10 items-center justify-center md:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link href="/" className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
            threadline<span className="text-muted-foreground">.</span>
          </Link>
          <div className="hidden items-center gap-8 md:flex">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "label-text transition-colors",
                  pathname.startsWith(l.href) ? "text-foreground" : "hover:text-foreground",
                )}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-5">
          <Link href="/wishlist" className="relative" aria-label={`Wishlist (${wishlist.length})`}>
            <Heart className="h-5 w-5" />
            {badge(wishlist.length)}
          </Link>
          <button onClick={openCart} className="relative" aria-label={`Open cart (${totalItems} items)`}>
            <ShoppingBag className="h-5 w-5" />
            {badge(totalItems)}
          </button>

          {status === "authenticated" && user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-sm font-medium text-background"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="Account menu"
              >
                {user.full_name.charAt(0).toUpperCase()}
              </button>
              {menuOpen && (
                <div role="menu" className="absolute right-0 mt-3 w-56 overflow-hidden rounded-xl border border-border bg-background shadow-lg">
                  <div className="border-b border-border px-4 py-3">
                    <p className="truncate text-sm font-medium">{user.full_name}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <MenuLink href="/orders" icon={Package} label="My orders" onClick={() => setMenuOpen(false)} />
                  {user.role === "designer" && (
                    <MenuLink href="/dashboard" icon={LayoutDashboard} label="Designer studio" onClick={() => setMenuOpen(false)} />
                  )}
                  {user.role === "staff" && (
                    <MenuLink href="/staff" icon={ShieldCheck} label="Staff console" onClick={() => setMenuOpen(false)} />
                  )}
                  <button
                    role="menuitem"
                    onClick={async () => {
                      setMenuOpen(false);
                      await logout();
                      router.push("/");
                    }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-muted"
                  >
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(pathname)}`}
              className="flex items-center gap-2 text-sm font-medium"
              aria-label="Sign in"
            >
              <User className="h-5 w-5" />
              <span className="hidden md:inline">Sign in</span>
            </Link>
          )}
        </div>
      </nav>

      {mobileOpen && (
        <div className="border-t border-border bg-background md:hidden">
          <div className="container mx-auto flex flex-col gap-4 px-6 py-6">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="label-text text-foreground">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

function MenuLink({
  href,
  icon: Icon,
  label,
  onClick,
}: {
  href: string;
  icon: typeof Package;
  label: string;
  onClick: () => void;
}) {
  return (
    <Link role="menuitem" href={href} onClick={onClick} className="flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-muted">
      <Icon className="h-4 w-4" /> {label}
    </Link>
  );
}
