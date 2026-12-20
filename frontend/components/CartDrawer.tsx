"use client";

import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { MAX_QTY, useCart } from "@/context/CartContext";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/shipping";
import ProductImage from "./ProductImage";

export default function CartDrawer() {
  const { items, isOpen, closeCart, updateQuantity, removeItem, subtotal, totalItems } = useCart();
  const { t, money } = useI18n();

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeCart();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isOpen, closeCart]);

  if (!isOpen) return null;
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/30" onClick={closeCart} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("cart.drawer.label")}
        className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-background shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <h2 className="text-lg font-semibold">{t("cart.drawer.title", { count: totalItems })}</h2>
          <button onClick={closeCart} aria-label={t("cart.drawer.close")}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <ShoppingBag className="h-10 w-10 text-muted-foreground" aria-hidden />
            <p className="text-muted-foreground">{t("cart.drawer.empty")}</p>
            <Link href="/shop" onClick={closeCart} className="btn-primary">
              {t("common.actions.browse")}
            </Link>
          </div>
        ) : (
          <>
            <div className="border-b border-border bg-muted/50 px-6 py-3 text-xs text-muted-foreground">
              {remaining > 0
                ? t("cart.drawer.freeDeliveryRemaining", { amount: money(remaining) })
                : t("cart.drawer.freeDeliveryUnlocked")}
            </div>
            <ul className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {items.map((item) => (
                <li key={`${item.productId}-${item.variantId}`} className="flex gap-4">
                  <Link href={`/product/${item.slug}`} onClick={closeCart} className="shrink-0">
                    <ProductImage src={item.image} alt={item.title} className="h-24 w-20 rounded-md" sizes="80px" />
                  </Link>
                  <div className="flex flex-1 flex-col">
                    <p className="text-sm font-medium leading-snug">{item.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {item.color} · {item.size}
                    </p>
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="flex items-center rounded-full border border-border">
                        <button
                          onClick={() => updateQuantity(item.variantId, item.productId, item.quantity - 1)}
                          className="p-1.5"
                          aria-label={t("cart.drawer.decrease", { title: item.title })}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm" aria-live="polite">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.variantId, item.productId, item.quantity + 1)}
                          disabled={item.quantity >= MAX_QTY}
                          className="p-1.5 disabled:opacity-30"
                          aria-label={t("cart.drawer.increase", { title: item.title })}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-medium">{money(Number(item.price) * item.quantity)}</span>
                      <button
                        onClick={() => removeItem(item.variantId, item.productId)}
                        className="text-muted-foreground hover:text-red-600"
                        aria-label={t("cart.drawer.remove", { title: item.title })}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-4 border-t border-border px-6 py-5">
              <div className="flex justify-between font-medium">
                <span>{t("cart.drawer.subtotal")}</span>
                <span>{money(subtotal)}</span>
              </div>
              <p className="text-xs text-muted-foreground">{t("cart.drawer.note")}</p>
              <Link href="/checkout" onClick={closeCart} className="btn-primary w-full">
                {t("cart.drawer.checkout")}
              </Link>
              <Link href="/cart" onClick={closeCart} className="block text-center text-sm text-muted-foreground hover:text-foreground">
                {t("cart.drawer.viewCart")}
              </Link>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
