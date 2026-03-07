"use client";

import Link from "next/link";
import { Instagram, ArrowRight } from "lucide-react";
import { useState } from "react";

const Footer = () => {
  const [email, setEmail] = useState("");

  return (
    <footer className="bg-foreground text-background">
      {/* Newsletter */}
      <div className="section-padding py-20 border-b border-background/10">
        <div className="max-w-xl mx-auto text-center">
          <p className="label-text text-background/50 mb-4">Stay in the loop</p>

          <h3 className="heading-lg text-background mb-6">
            Join the VELURA world
          </h3>

          <p className="body-text text-background/60 mb-8">
            Be the first to know about new drops, exclusive offers, and styling tips.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setEmail("");
            }}
            className="flex border-b border-background/30"
          >
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              className="flex-1 bg-transparent text-background placeholder:text-background/40 py-3 text-sm font-body outline-none"
            />

            <button
              type="submit"
              className="px-4 text-background/60 hover:text-background transition-colors"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
          </form>
        </div>
      </div>

      {/* Links */}
      <div className="section-padding py-16 grid grid-cols-1 md:grid-cols-4 gap-10">
        <div>
          <h4 className="font-display text-2xl text-background mb-4">VELURA</h4>

          <p className="text-sm text-background/50 leading-relaxed font-body">
            Premium t-shirts designed for the modern woman. Ethically made with love.
          </p>
        </div>

        <div>
          <p className="label-text text-background/40 mb-4">Shop</p>

          <div className="space-y-3">
            <Link href="/shop" className="block text-sm text-background/70 hover:text-background transition-colors font-body">
              All T-Shirts
            </Link>

            <Link href="/shop" className="block text-sm text-background/70 hover:text-background transition-colors font-body">
              New Arrivals
            </Link>

            <Link href="/shop" className="block text-sm text-background/70 hover:text-background transition-colors font-body">
              Limited Edition
            </Link>
          </div>
        </div>

        <div>
          <p className="label-text text-background/40 mb-4">Help</p>

          <div className="space-y-3">
            <Link href="/" className="block text-sm text-background/70 hover:text-background transition-colors font-body">
              Size Guide
            </Link>

            <Link href="/" className="block text-sm text-background/70 hover:text-background transition-colors font-body">
              Shipping & Returns
            </Link>

            <Link href="/" className="block text-sm text-background/70 hover:text-background transition-colors font-body">
              Contact Us
            </Link>
          </div>
        </div>

        <div>
          <p className="label-text text-background/40 mb-4">Follow</p>

          <a
            href="#"
            className="inline-flex items-center gap-2 text-sm text-background/70 hover:text-background transition-colors font-body"
          >
            <Instagram className="w-4 h-4" /> @velura
          </a>
        </div>
      </div>

      <div className="section-padding py-6 border-t border-background/10">
        <p className="text-xs text-background/30 font-body">
          © 2026 VELURA. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default Footer;
