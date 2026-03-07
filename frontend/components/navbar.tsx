"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBag, Heart, Menu, X, Plus, Minus, Trash2 } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useState } from "react";
import Image from "next/image";

const Navbar = () => {
  const {
    totalItems,
    openCart,
    wishlist,
    isOpen,
    closeCart,
    items,
    removeItem,
    updateQuantity,
    subtotal,
    clearCart,
  } = useCart();

  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = [
    { href: "/", label: "Home" },
    { href: "/shop", label: "Shop" },
    { href: "/booking", label: "Book Fitting" },
  ];

  return (
    <>
      {/* NAVBAR */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/90 backdrop-blur-md border-b border-border">
        <nav className="section-padding flex items-center justify-between h-16 md:h-20">
          {/* Mobile menu */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden w-10 h-10 flex items-center justify-center"
          >
            {mobileOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>

          {/* Logo */}
          <Link
            href="/"
            className="font-display mx-24 text-2xl md:text-3xl font-semibold tracking-tight"
          >
            VELURA
          </Link>

          {/* Desktop Links */}
          <div className="hidden md:flex mx-24 items-center gap-10">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`label-text transition-colors duration-200 ${
                  pathname === l.href
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          {/* Icons */}
          <div className="flex mr-12 items-center gap-4">
            {/* Wishlist */}
            <Link href="/wishlist" className="relative">
              <Heart
                className={`w-5 h-5 ${
                  wishlist.length > 0 ? "fill-primary text-primary" : ""
                }`}
              />
              {wishlist.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-primary text-primary-foreground rounded-full text-[10px] flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </Link>

            {/* Cart */}
            <button onClick={openCart} className="relative">
              <ShoppingBag className="w-5 h-5" />
              {totalItems > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-primary text-primary-foreground rounded-full text-[10px] flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </button>
          </div>
        </nav>

        {/* Mobile dropdown */}
        {mobileOpen && (
          <div className="md:hidden bg-background border-b border-border">
            <div className="section-padding py-6 flex flex-col gap-4">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setMobileOpen(false)}
                  className="label-text text-foreground"
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* CART DRAWER */}
      {isOpen && (
        <>
          {/* Overlay */}
          <div
            className="fixed inset-0 bg-black/30 z-40"
            onClick={closeCart}
          ></div>

          {/* Drawer */}
          <div className="fixed top-0 right-0 w-96 h-full bg-background shadow-lg z-50 p-6 flex flex-col">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-semibold">Cart ({totalItems})</h2>
              <button onClick={closeCart}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto space-y-4">
              {items.length === 0 && (
                <p className="text-muted-foreground">Your cart is empty.</p>
              )}

              {items.map((item) => (
                <div key={item.id} className="flex gap-4 border-b pb-4">
                  {/* Image */}
                  <Image
                    src={item.image}
                    alt={item.name}
                    width={70}
                    height={70}
                    className="rounded-md object-cover"
                  />

                  <div className="flex-1">
                    {/* Name */}
                    <h3 className="font-medium">{item.name}</h3>

                    {/* Price */}
                    <p className="text-sm text-muted-foreground">
                      ${item.price}
                    </p>

                    {/* Quantity Controls */}
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        onClick={() =>
                          updateQuantity(item.id, item.quantity - 1)
                        }
                        className="p-1 border rounded"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <span>{item.quantity}</span>

                      <button
                        onClick={() =>
                          updateQuantity(item.id, item.quantity + 1)
                        }
                        className="p-1 border rounded"
                      >
                        <Plus className="w-4 h-4" />
                      </button>

                      {/* Remove */}
                      <button
                        onClick={() => removeItem(item.id)}
                        className="ml-auto text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="border-t pt-4 space-y-4">
                {/* Subtotal */}
                <div className="flex justify-between font-medium">
                  <span>Subtotal</span>
                  <span>${subtotal}</span>
                </div>

                {/* Checkout */}
                <Link
                  href="/checkout"
                  className="w-full bg-primary text-primary-foreground py-3 rounded-lg text-center block"
                >
                  Checkout
                </Link>

                {/* Clear Cart */}
                <button
                  onClick={clearCart}
                  className="w-full text-sm text-muted-foreground"
                >
                  Clear Cart
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
};

export default Navbar;
