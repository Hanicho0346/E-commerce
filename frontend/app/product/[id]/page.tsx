"use client";

import Link from "next/link";
import Image from "next/image";

import { products } from "@/data/products";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useState } from "react";

import { Star, Minus, Plus, ArrowLeft, Heart, Calendar } from "lucide-react";
import ProductCard from "@/components/productcard";
import { useParams } from "next/navigation";

const ProductPage = () => {
  const { id } = useParams();
  const product = products.find((p) => p.id === id);
  const { addItem, wishlist, toggleWishlist } = useCart();
  const { requireAuth } = useAuth();

  const [selectedSize, setSelectedSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [zoomStyle, setZoomStyle] = useState({});
  const [zooming, setZooming] = useState(false);

  const handleMouseMove = (e) => {
    const { left, top, width, height } =
      e.currentTarget.getBoundingClientRect();

    const x = ((e.pageX - left) / width) * 100;
    const y = ((e.pageY - top) / height) * 100;

    setZoomStyle({
      transformOrigin: `${x}% ${y}%`,
      transform: "scale(2)",
    });
  };

  if (!product) {
    return (
      <div className="min-h-screen pt-32 text-center px-6">
        <h1 className="heading-lg mb-6">Product not found</h1>
        <Link href="/shop" className="btn-primary inline-block">
          Back to Shop
        </Link>
      </div>
    );
  }

  const isWished = wishlist.includes(product.id);
  const related = products.filter((p) => p.id !== product.id).slice(0, 4);
  const avgRating =
    product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length;

  const handleAddToCart = () => {
    if (!selectedSize) return;
    requireAuth(() => addItem(product, selectedSize, quantity));
  };

  const handleToggleWishlist = () => {
    requireAuth(() => toggleWishlist(product.id));
  };

  return (
    <div className="min-h-screen pt-20 md:pt-24 px-4 md:px-8 lg:px-16">
      {/* Back link */}
      <div className="mb-6">
        <Link
          href="/shop"
          className="label-text flex items-center gap-2 hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Shop
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12">
        {/* Image gallery */}
        <div className="space-y-4">
          {/* Main Image */}
          <div
            className="aspect-square bg-muted overflow-hidden rounded-lg cursor-zoom-in"
            onMouseMove={handleMouseMove}
            onMouseEnter={() => setZooming(true)}
            onMouseLeave={() => {
              setZooming(false);
              setZoomStyle({ transform: "scale(1)" });
            }}
          >
            <Image
              src={product.images[activeImage]}
              alt={product.name}
              width={600}
              height={600}
              className="w-full h-full object-cover transition-transform duration-200"
              style={zooming ? zoomStyle : {}}
            />
          </div>

          {/* Thumbnails */}
          <div className="grid grid-cols-4 gap-4">
            {product.images.map((img, i) => (
              <button
                key={i}
                onClick={() => setActiveImage(i)}
                className={`aspect-square border-2 overflow-hidden transition-colors rounded-md ${
                  i === activeImage ? "border-foreground" : "border-transparent"
                }`}
              >
                <Image
                  src={img}
                  alt=""
                  className="w-full h-full object-cover"
                  width={100}
                  height={100}
                />
              </button>
            ))}
          </div>
        </div>

        {/* Details */}
        <div className="space-y-6">
          {product.badge === "limited" && (
            <span className="inline-block bg-primary text-primary-foreground text-[10px] font-medium tracking-[0.15em] uppercase px-3 py-1.5">
              Limited Edition
            </span>
          )}
          {product.badge === "new" && (
            <span className="inline-block bg-foreground text-background text-[10px] font-medium tracking-[0.15em] uppercase px-3 py-1.5">
              New Arrival
            </span>
          )}

          <h1 className="heading-lg">{product.name}</h1>

          {/* Ratings */}
          <div className="flex items-center gap-3">
            <div className="flex gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    i < Math.round(avgRating)
                      ? "fill-primary text-primary"
                      : "text-border"
                  }`}
                />
              ))}
            </div>
            <span className="body-text">
              ({product.reviews.length} reviews)
            </span>
          </div>

          {/* Price */}
          <div className="flex items-center gap-3">
            <span className="font-display text-3xl">${product.price}</span>
            {product.originalPrice && (
              <span className="font-body text-lg text-muted-foreground line-through">
                ${product.originalPrice}
              </span>
            )}
          </div>

          <p className="body-text">{product.description}</p>

          {/* Color */}
          <div className="flex items-center gap-3">
            <p className="label-text">Color — {product.color}</p>
            <div
              className="w-8 h-8 rounded-full border-2 border-foreground"
              style={{ backgroundColor: product.colorHex }}
            />
          </div>

          {/* Size */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="label-text">Size</p>
              <button className="text-xs text-primary underline underline-offset-4 font-body">
                Size Guide
              </button>
            </div>
            <div className="flex gap-3 mb-2">
              {product.sizes.map((s) => (
                <button
                  key={s}
                  onClick={() => setSelectedSize(s)}
                  className={`w-12 h-12 text-sm font-body font-medium border transition-all rounded-md ${
                    selectedSize === s
                      ? "bg-foreground text-background border-foreground"
                      : "border-border hover:border-foreground"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            {!selectedSize && (
              <p className="text-xs text-primary font-body">
                Please select a size
              </p>
            )}
          </div>

          {/* Quantity */}
          <div>
            <p className="label-text mb-2">Quantity</p>
            <div className="inline-flex items-center border border-border rounded-md overflow-hidden">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-12 h-12 flex items-center justify-center hover:bg-muted transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-12 h-12 flex items-center justify-center text-sm font-body font-medium border-x border-border">
                {quantity}
              </span>
              <button
                onClick={() => setQuantity(quantity + 1)}
                className="w-12 h-12 flex items-center justify-center hover:bg-muted transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={handleAddToCart}
              disabled={!selectedSize}
              className="btn-primary flex-1 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Add to Bag
            </button>
            <button
              onClick={handleToggleWishlist}
              className={`w-12 h-12 border flex items-center justify-center transition-colors rounded-md ${
                isWished
                  ? "border-primary bg-accent"
                  : "border-border hover:border-foreground"
              }`}
            >
              <Heart
                className={`w-5 h-5 ${isWished ? "fill-primary text-primary" : ""}`}
              />
            </button>
          </div>

          <Link
            href={`/booking?product=${product.id}`}
            className="btn-outline-dark w-full flex items-center justify-center gap-2"
          >
            <Calendar className="w-4 h-4" /> Book a Fitting
          </Link>
        </div>
      </div>

      {/* Reviews */}
      <div className="mt-16 space-y-6">
        <h2 className="heading-md mb-6">Customer Reviews</h2>
        {product.reviews.map((r, i) => (
          <div key={i} className="border-b border-border pb-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="flex gap-0.5">
                {Array.from({ length: r.rating }).map((_, j) => (
                  <Star key={j} className="w-3 h-3 fill-primary text-primary" />
                ))}
              </div>
              <span className="text-sm font-body font-medium">{r.name}</span>
              <span className="text-xs text-muted-foreground font-body">
                {r.date}
              </span>
            </div>
            <p className="body-text">{r.comment}</p>
          </div>
        ))}
      </div>

      {/* Related Products */}
      <div className="mt-16">
        <h2 className="heading-md mb-6">You May Also Love</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {related.map((p) => (
            <ProductCard key={p.id} product={p} index={0} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ProductPage;
