"use client";

import { useCart } from "@/context/CartContext";
import Link from "next/link";
import Image from "next/image";
import { Minus, Plus, X, ArrowLeft } from "lucide-react";

const CartPage = () => {
  const { items, removeItem, updateQuantity, subtotal } = useCart();

  // Shipping Logic
  const shippingThreshold = 75;
  const shippingCost = subtotal >= shippingThreshold ? 0 : 8;
  const total = subtotal + shippingCost;

  return (
    <div className="min-h-screen pt-20 md:pt-24">
      <div className="container mx-auto px-4 py-12">
        <Link 
          href="/shop" 
          className="text-sm flex items-center gap-2 hover:text-foreground transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" /> Continue Shopping
        </Link>
        
        <h1 className="text-4xl font-bold mb-12">Your Bag</h1>

        {items.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-2xl text-muted-foreground mb-6">Your bag is empty</p>
            <Link href="/shop" className="bg-primary text-primary-foreground px-8 py-3 rounded-md inline-block">
              Shop Now
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
            {/* Items List */}
            <div className="lg:col-span-2 space-y-8">
              {items.map((item) => (
                <div key={`${item.product.id}-${item.size}`} className="flex gap-6 border-b border-border pb-8">
                  <Link href={`/product/${item.product.id}`} className="relative w-28 h-36 bg-muted shrink-0">
                    <Image
                      src={item.product.image}
                      alt={item.product.name}
                      fill
                      className="object-cover"
                    />
                  </Link>
                  
                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-display text-xl">{item.product.name}</h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        Size {item.size} · {item.product.color}
                      </p>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center border border-border">
                        <button 
                          onClick={() => updateQuantity(item.product.id, item.size, item.quantity - 1)} 
                          className="w-10 h-10 flex items-center justify-center hover:bg-muted transition-colors"
                          disabled={item.quantity <= 1}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-10 h-10 flex items-center justify-center text-sm font-medium border-x border-border">
                          {item.quantity}
                        </span>
                        <button 
                          onClick={() => updateQuantity(item.product.id, item.size, item.quantity + 1)} 
                          className="w-10 h-10 flex items-center justify-center hover:bg-muted transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="font-display text-xl">${item.product.price * item.quantity}</span>
                    </div>
                  </div>
                  
                  <button onClick={() => removeItem(item.product.id, item.size)} className="self-start">
                    <X className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
                  </button>
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="bg-card border border-border p-8 h-fit lg:sticky lg:top-28">
              <h3 className="text-xl font-bold mb-6">Order Summary</h3>
              <div className="space-y-4 mb-6">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>${subtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span>{shippingCost === 0 ? "Free" : `$${shippingCost}`}</span>
                </div>
                <div className="border-t border-border pt-4 flex justify-between font-bold text-lg">
                  <span>Total</span>
                  <span>${total}</span>
                </div>
              </div>
              <Link href="/checkout" className="bg-primary text-primary-foreground block text-center w-full py-3 rounded-md mb-3 hover:opacity-90 transition-opacity">
                Checkout
              </Link>
              <p className="text-xs text-center text-muted-foreground">
                Free shipping on orders over ${shippingThreshold}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CartPage;