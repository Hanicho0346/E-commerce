"use client";

import { useState, useMemo } from "react";
import {
  products,
  categories,
  sizes,
  colors as colorOptions,
} from "@/data/products";
import ProductCard from "@/components/productcard";
import { SlidersHorizontal, X } from "lucide-react";

export default function ShopPage() {
  const [category, setCategory] = useState("All");
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 100]);
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (category !== "All" && p.category !== category) return false;

      if (
        selectedSizes.length > 0 &&
        !selectedSizes.some((s) => p.sizes.includes(s))
      )
        return false;

      if (selectedColors.length > 0 && !selectedColors.includes(p.color))
        return false;

      if (p.price < priceRange[0] || p.price > priceRange[1]) return false;

      return true;
    });
  }, [category, selectedSizes, selectedColors, priceRange]);

  const toggleSize = (s: string) => {
    setSelectedSizes((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  };

  const toggleColor = (c: string) => {
    setSelectedColors((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  };

  const activeFilterCount =
    selectedSizes.length +
    selectedColors.length +
    (priceRange[0] > 0 || priceRange[1] < 100 ? 1 : 0);

  return (
    <div className="min-h-screen pt-20 md:pt-24">

      {/* Header */}
      <section className="px-6 md:px-36 py-24 text-center">
        <p className="label-text mb-3">Collection</p>
        <h1 className="heading-lg">All T-Shirts</h1>
      </section>

      {/* Category Tabs */}
      <section className="px-6 md:px-36 mb-12 flex items-center justify-center gap-6">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`label-text pb-2 border-b-2 transition-colors ${
              category === c
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {c}
          </button>
        ))}
      </section>

      {/* Filter Bar */}
      <section className="px-6 md:px-36 mb-12 flex items-center justify-between">
        <p className="body-text">{filtered.length} products</p>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2 label-text hover:text-foreground transition-colors"
        >
          <SlidersHorizontal className="w-4 h-4" />
          Filters
          {activeFilterCount > 0 && (
            <span className="w-5 h-5 bg-primary text-primary-foreground rounded-full text-[10px] flex items-center justify-center">
              {activeFilterCount}
            </span>
          )}
        </button>
      </section>

      {/* Filters Panel */}
      {showFilters && (
        <section className="px-6 md:px-36 mb-12">
          <div className="bg-card p-6 border border-border grid grid-cols-1 md:grid-cols-3 gap-8 rounded-lg">
            {/* Size */}
            <div>
              <p className="label-text mb-4">Size</p>
              <div className="flex flex-wrap gap-2">
                {sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => toggleSize(s)}
                    className={`w-10 h-10 text-xs font-medium border rounded ${
                      selectedSizes.includes(s)
                        ? "bg-foreground text-background border-foreground"
                        : "border-border hover:border-foreground"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Color */}
            <div>
              <p className="label-text mb-4">Color</p>
              <div className="flex flex-wrap gap-3">
                {colorOptions.map((c) => (
                  <button
                    key={c.name}
                    onClick={() => toggleColor(c.name)}
                    className={`w-8 h-8 rounded-full border-2 transition-transform ${
                      selectedColors.includes(c.name)
                        ? "border-foreground scale-110"
                        : "border-transparent"
                    }`}
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                  />
                ))}
              </div>
            </div>

            {/* Price */}
            <div>
              <p className="label-text mb-4">Price Range</p>
              <input
                type="range"
                min={0}
                max={100}
                value={priceRange[1]}
                onChange={(e) =>
                  setPriceRange([priceRange[0], Number(e.target.value)])
                }
                className="w-full"
              />
              <div className="flex justify-between text-xs mt-1">
                <span>$0</span>
                <span>${priceRange[1]}</span>
              </div>
            </div>

            {/* Clear All */}
            {activeFilterCount > 0 && (
              <div className="md:col-span-3 flex justify-end mt-4">
                <button
                  onClick={() => {
                    setSelectedSizes([]);
                    setSelectedColors([]);
                    setPriceRange([0, 100]);
                  }}
                  className="label-text flex items-center gap-1 text-primary"
                >
                  <X className="w-3 h-3" /> Clear All
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Product Grid */}
      <section className="px-6 md:px-36 pb-24">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {filtered.map((p) => (
            <ProductCard key={p.id} product={p} index={0} />
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="text-center py-20">
            <p className="text-muted-foreground">
              No products match your filters
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
