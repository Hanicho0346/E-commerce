"use client";

import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import OrderSummary from "@/components/OrderSummary";
import ProductImage from "@/components/ProductImage";
import { EmptyState, PageLoader } from "@/components/states";
import { MAX_QTY, useCart } from "@/context/CartContext";
import { formatMoney } from "@/lib/format";
import { estimateShipping } from "@/lib/shipping";

export default function CartPage() {
  const { items, hydrated, updateQuantity, removeItem, subtotal } = useCart();
  if (!hydrated) return <PageLoader label="Loading your cart" />;

  if (items.length === 0) {
    return (
      <div className="container mx-auto px-6 py-24">
        <EmptyState icon={ShoppingBag} title="Your cart is empty" description="Find something you love from an independent artist." action={{ href: "/shop", label: "Browse designs" }} />
      </div>
    );
  }

  const shipping = estimateShipping(subtotal);
  return (
    <div className="container mx-auto px-6 py-12">
      <h1 className="heading-lg mb-10">Your cart</h1>
      <div className="grid gap-12 lg:grid-cols-3">
        <ul className="divide-y divide-border lg:col-span-2">
          {items.map((item) => (
            <li key={`${item.productId}-${item.variantId}`} className="flex gap-5 py-6 first:pt-0">
              <Link href={`/product/${item.slug}`}>
                <ProductImage src={item.image} alt={item.title} className="h-32 w-28 rounded-lg" sizes="112px" />
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex justify-between gap-4">
                  <div>
                    <Link href={`/product/${item.slug}`} className="font-medium hover:underline">{item.title}</Link>
                    <p className="mt-1 text-sm text-muted-foreground">{item.color} · Size {item.size}</p>
                  </div>
                  <p className="font-medium">{formatMoney(Number(item.price) * item.quantity)}</p>
                </div>
                <div className="mt-auto flex items-center justify-between">
                  <div className="flex items-center rounded-full border border-border">
                    <button onClick={() => updateQuantity(item.variantId, item.productId, item.quantity - 1)} className="p-2" aria-label="Decrease quantity">
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-8 text-center">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(item.variantId, item.productId, item.quantity + 1)}
                      disabled={item.quantity >= MAX_QTY}
                      className="p-2 disabled:opacity-30"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <button onClick={() => removeItem(item.variantId, item.productId)} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-red-600">
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <OrderSummary subtotal={subtotal} shipping={shipping}>
          <Link href="/checkout" className="btn-primary mt-6 w-full">Continue to checkout</Link>
        </OrderSummary>
      </div>
    </div>
  );
}
