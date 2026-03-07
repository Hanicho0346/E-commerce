"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Truck, Leaf, Sparkles, Star, Quote } from "lucide-react";

import heroImage from "@/assets/hero-model.jpg";
import hero2 from "@/assets/product-lavender-tee.jpg";
import hero3 from "@/assets/product-rose-tee.jpg";
import hero4 from "@/assets/product-sage-tee.jpg";
import collectionBasics from "@/assets/collection-basics.jpg";
import collectionGraphic from "@/assets/collection-graphic.jpg";
import collectionLimited from "@/assets/collection-limited.jpg";

import { products } from "@/data/products";
import ProductCard from "@/components/productcard";

// Hero slides data
const heroSlides = [
  { image: heroImage, subtitle: "Spring 2026 Collection", title: "Effortless", accent: "Elegance", desc: "Premium t-shirts crafted for the modern woman. Designed with intention, made with care." },
  { image: hero2, subtitle: "New Arrivals", title: "Soft", accent: "Rosé", desc: "Discover our signature rose collection — where comfort meets sophistication." },
  { image: hero3, subtitle: "Everyday Essentials", title: "Natural", accent: "Beauty", desc: "Organic fabrics in nature-inspired tones. Effortlessly chic, endlessly comfortable." },
  { image: hero4, subtitle: "Limited Edition", title: "Bold", accent: "Statement", desc: "Make your mark with our exclusive graphic and premium black collection." },
];

// Testimonials
const testimonials = [
  { name: "Mia R.", text: "VELURA tees are the only ones I buy now. The quality speaks for itself.", rating: 5 },
  { name: "Isabella T.", text: "Finally found a brand that understands what we want — simple, elegant, perfect.", rating: 5 },
  { name: "Ava K.", text: "The limited edition lavender tee? I get compliments every single time.", rating: 5 },
];

export default function HomePage() {
  const [current, setCurrent] = useState(0);
  const featured = products.slice(0, 4);

  // Auto slide hero
  useEffect(() => {
    const timer = setInterval(() => setCurrent((prev) => (prev + 1) % heroSlides.length), 4000);
    return () => clearInterval(timer);
  }, []);

  // Collections
  const collections = [
    { img: collectionBasics, title: "Everyday Basics", desc: "Timeless essentials" },
    { img: collectionGraphic, title: "Graphic Tees", desc: "Express yourself" },
    { img: collectionLimited, title: "Limited Edition", desc: "While they last" },
  ];

  // Unique Selling Points
  const usps = [
    { icon: Leaf, title: "Sustainably Made", desc: "Organic cotton, ethical factories, carbon-neutral shipping." },
    { icon: Sparkles, title: "Premium Quality", desc: "Pre-washed Pima cotton that gets softer with every wear." },
    { icon: Truck, title: "Free Shipping", desc: "Complimentary shipping on all orders over $75." },
  ];

  return (
    <main className="min-h-screen pt-16 md:pt-20">

      {/* Hero Section */}
      <section 
        className="relative h-screen w-full overflow-hidden cursor-pointer select-none"
        onClick={() => setCurrent((prev) => (prev + 1) % heroSlides.length)}
      >
        {heroSlides.map((slide, i) => (
          <div key={i} className={`absolute inset-0 transition-opacity duration-1000 ${i === current ? "opacity-100" : "opacity-0"}`}>
            <Image src={slide.image} alt={slide.title} fill priority className="object-cover" />
          </div>
        ))}

        <div className="absolute inset-0 bg-gradient-to-r from-foreground/80 via-foreground/40 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/50 via-transparent to-foreground/20" />

        <div className="relative h-full flex items-center px-6 md:px-36 z-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.3em] uppercase text-background/60 mb-4">{heroSlides[current].subtitle}</p>
            <h1 className="font-display text-5xl md:text-7xl font-light tracking-tight leading-tight text-background mb-4">
              {heroSlides[current].title}<br />
              <span className="italic text-primary">{heroSlides[current].accent}</span>
            </h1>
            <p className="text-sm md:text-base text-background/70 max-w-md mb-6 leading-relaxed">{heroSlides[current].desc}</p>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5">
              <Link href="/shop" className="bg-primary text-primary-foreground px-8 py-3 text-xs font-medium tracking-[0.2em] uppercase inline-flex items-center gap-2.5 hover:opacity-90 transition-opacity">
                Shop Now <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/booking" className="border border-background/40 text-background px-8 py-3 text-xs font-medium tracking-[0.2em] uppercase hover:bg-background/10 transition-colors">
                Book Fitting
              </Link>
            </div>
          </div>
        </div>

        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex gap-2.5 z-20">
          {heroSlides.map((_, i) => (
            <button
              key={i}
              onClick={(e) => { e.stopPropagation(); setCurrent(i); }}
              className={`h-1 rounded-full transition-all duration-500 ${i === current ? "w-10 bg-background" : "w-3 bg-background/30"}`}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>
      </section>

      {/* Collections Section */}
      <section className="py-24 px-6 md:px-36">
        <div className="text-center mb-16">
          <p className="label-text mb-3">Curated For You</p>
          <h2 className="heading-lg">Our Collections</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {collections.map((col) => (
            <Link key={col.title} href="/shop" className="group relative aspect-[3/4] block overflow-hidden rounded-lg">
              <Image src={col.img} alt={col.title} fill className="object-cover transition-transform duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-foreground/20 group-hover:bg-foreground/30 transition-colors duration-500" />
              <div className="absolute bottom-0 left-0 right-0 p-6">
                <p className="text-xs tracking-[0.2em] uppercase text-background/70 mb-1">{col.desc}</p>
                <h3 className="font-display text-2xl md:text-3xl text-background">{col.title}</h3>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-24 px-6 md:px-36 bg-secondary/50">
        <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-12 gap-4">
          <div>
            <p className="label-text mb-2">Bestsellers</p>
            <h2 className="heading-lg">Most Loved</h2>
          </div>
          <Link href="/shop" className="label-text flex items-center gap-2 hover:text-foreground transition-colors">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {featured.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="py-24 px-6 md:px-36">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 max-w-5xl mx-auto">
          {usps.map((usp) => (
            <div key={usp.title} className="text-center">
              <div className="w-14 h-14 rounded-full bg-accent flex items-center justify-center mx-auto mb-5">
                <usp.icon className="w-6 h-6 text-accent-foreground" />
              </div>
              <h3 className="font-display text-xl mb-3">{usp.title}</h3>
              <p className="body-text">{usp.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-24 px-6 md:px-36 bg-accent/50">
        <div className="text-center mb-16">
          <p className="label-text mb-3">Real Talk</p>
          <h2 className="heading-lg">What Our Girls Say</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {testimonials.map((t) => (
            <div key={t.name} className="bg-background p-8 rounded-lg relative">
              <Quote className="w-8 h-8 text-primary/20 absolute top-6 right-6" />
              <div className="flex gap-1 mb-4 justify-center">
                {Array.from({ length: t.rating }).map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-primary text-primary" />
                ))}
              </div>
              <p className="body-text mb-6 italic text-center">{t.text}</p>
              <p className="text-sm font-medium text-center">{t.name}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
