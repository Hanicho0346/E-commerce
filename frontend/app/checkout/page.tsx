"use client";

import { useState, useEffect } from "react";
import { useCart } from "@/context/CartContext";
import Link from "next/link";
import Image from "next/image";
import { CheckCircle } from "lucide-react";

const CheckoutPage = () => {
  const { items, subtotal } = useCart();
  const [submitted, setSubmitted] = useState(false);
  const [mounted, setMounted] = useState(false);

  // shipping logic
  const shipping = subtotal >= 75 ? 0 : 8;
  const total = subtotal + shipping;

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  if (submitted) {
    return (
      <div className="min-h-screen pt-32 px-6 flex flex-col items-center justify-center text-center">
        <CheckCircle className="w-16 h-16 text-green-600 mb-6" />
        <h1 className="text-4xl font-bold mb-4">Order Placed!</h1>
        <p className="text-gray-600 max-w-md mb-8">
          Thank you for your purchase. We&apos;ll send a confirmation to your email.
        </p>
        <Link href="/shop" className="bg-black text-white px-8 py-3 hover:bg-gray-800 transition-colors">
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20 md:pt-24">
      <div className="container mx-auto px-6 py-12">
        <h1 className="text-4xl font-bold mb-12">Checkout</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Form */}
          <div className="lg:col-span-2">
            <form 
              onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }} 
              className="space-y-12"
            >
              <section>
                <h2 className="text-xl font-semibold mb-6">Shipping Information</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { label: "First Name", placeholder: "Jane" },
                    { label: "Last Name", placeholder: "Doe" },
                    { label: "Email", placeholder: "jane@example.com", span: true, type: "email" },
                    { label: "Address", placeholder: "123 Main St", span: true },
                    { label: "City", placeholder: "New York" },
                    { label: "ZIP Code", placeholder: "10001" },
                  ].map((f) => (
                    <div key={f.label} className={f.span ? "md:col-span-2" : ""}>
                      <label className="text-xs uppercase tracking-wider font-bold mb-2 block text-gray-600">
                        {f.label}
                      </label>
                      <input
                        required
                        type={f.type || "text"}
                        placeholder={f.placeholder}
                        className="w-full bg-white border border-gray-200 px-4 py-3 text-sm outline-none focus:border-black transition-colors"
                      />
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="text-xl font-semibold mb-6">Payment</h2>
                <div className="bg-gray-50 border border-gray-200 p-6 space-y-4">
                  <div>
                    <label className="text-xs uppercase tracking-wider font-bold mb-2 block text-gray-600">
                      Card Number
                    </label>
                    <input 
                      required
                      placeholder="4242 4242 4242 4242" 
                      className="w-full bg-white border border-gray-200 px-4 py-3 text-sm outline-none focus:border-black transition-colors" 
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs uppercase tracking-wider font-bold mb-2 block text-gray-600">
                        Expiry
                      </label>
                      <input 
                        required
                        placeholder="MM/YY" 
                        className="w-full bg-white border border-gray-200 px-4 py-3 text-sm outline-none focus:border-black transition-colors" 
                      />
                    </div>
                    <div>
                      <label className="text-xs uppercase tracking-wider font-bold mb-2 block text-gray-600">
                        CVC
                      </label>
                      <input 
                        required
                        placeholder="123" 
                        className="w-full bg-white border border-gray-200 px-4 py-3 text-sm outline-none focus:border-black transition-colors" 
                      />
                    </div>
                  </div>
                </div>
              </section>

              <button 
                type="submit" 
                className="w-full bg-black text-white py-4 font-bold uppercase tracking-widest hover:bg-gray-900 transition-colors"
              >
                Place Order — ${total}
              </button>
            </form>
          </div>

          {/* Summary Sidebar */}
          <div className="bg-white border border-gray-200 p-8 h-fit lg:sticky lg:top-28">
            <h3 className="text-xl font-semibold mb-6">Order Summary</h3>
            <div className="space-y-6 mb-6">
              {items.map((item) => (
                <div key={`${item.product.id}-${item.size}`} className="flex gap-4">
                  <div className="relative w-16 h-16 bg-gray-100 shrink-0">
                    <Image 
                      src={item.product.image} 
                      alt={item.product.name} 
                      fill 
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.product.name}</p>
                    <p className="text-xs text-gray-500">Size {item.size} × {item.quantity}</p>
                  </div>
                  <p className="text-sm font-medium">${item.product.price * item.quantity}</p>
                </div>
              ))}
            </div>
            
            <div className="border-t border-gray-200 pt-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span>Subtotal</span>
                <span>${subtotal}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Shipping</span>
                <span>{shipping === 0 ? "Free" : `$${shipping}`}</span>
              </div>
              <div className="flex justify-between font-bold text-lg pt-3 border-t border-gray-200 mt-2">
                <span>Total</span>
                <span>${total}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;