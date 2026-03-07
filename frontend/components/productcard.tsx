"use client";

import { Heart } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { type Product } from "@/data/products";
import { useCart } from "@/context/CartContext";

interface Props {
  product: Product;
  index?: number;
}

const ProductCard = ({ product, index = 0 }: Props) => {
  const { wishlist, toggleWishlist } = useCart();
  const isWished = wishlist.includes(product.id);

  return (
    <div
      className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow duration-300 overflow-hidden"
      style={{ animationDelay: `${index * 100}ms` }}
    >
      {/* Badge */}
      {product.badge && (
        <span
          className={`absolute top-4 left-4 px-3 py-1 text-[10px] font-medium tracking-wide uppercase rounded ${
            product.badge === "limited"
              ? "bg-primary text-white"
              : product.badge === "new"
                ? "bg-green-500 text-white"
                : "bg-red-500 text-white"
          }`}
        >
          {product.badge === "limited"
            ? "Limited Edition"
            : product.badge === "new"
              ? "New"
              : "Sale"}
        </span>
      )}

      {/* Wishlist */}
      <button
        onClick={(e) => {
          e.preventDefault();
          toggleWishlist(product.id);
        }}
        className="absolute top-4 right-4 p-2 rounded-full bg-white shadow hover:bg-gray-50 transition"
      >
        <Heart
          className={`w-4 h-4 ${isWished ? "fill-primary text-primary" : ""}`}
        />
      </button>

      <Link href={`/product/${product.id}`}>
        <div className="aspect-square overflow-hidden bg-gray-50">
          <Image
            src={product.image}
            alt={product.name}
            width={500}
            height={500}
            className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
          />
        </div>

        <div className="p-4">
          <p className="text-sm text-gray-500 mb-1">{product.color}</p>
          <h3 className="text-lg font-semibold mb-2">{product.name}</h3>
          <div className="flex items-center gap-2">
            <span className="font-medium">${product.price}</span>
            {product.originalPrice && (
              <span className="text-gray-400 line-through">
                ${product.originalPrice}
              </span>
            )}
          </div>

          {/* Popularity */}
          <div className="mt-3 flex items-center gap-2">
            <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-1000"
                style={{ width: `${product.popularity}%` }}
              />
            </div>
            <span className="text-xs text-gray-400">
              {product.popularity}% love this
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
};

export default ProductCard;
