'use client';
import { useCart } from "@/context/CartContext";
import { products } from "@/data/products";
import ProductCard from "@/components/productcard";
import { Heart } from "lucide-react";
import Link from "next/link";

const WishlistPage = () => {
  const { wishlist } = useCart();
  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="min-h-screen pt-24 mx-24 pb-16 section-padding">
      <div className="flex items-center gap-3 mb-10">
        <Heart className="w-6 h-6 fill-primary text-primary" />
        <h1 className="heading-lg">My Wishlist</h1>
        <span className="text-sm text-muted-foreground font-body">({wishlistProducts.length} items)</span>
      </div>

      {wishlistProducts.length === 0 ? (
        <div className="text-center py-20">
          <Heart className="w-12 h-12 mx-auto text-muted-foreground/40 mb-4" />
          <p className="body-text text-muted-foreground mb-6">Your wishlist is empty</p>
          <Link href="/shop" className="btn-primary inline-block">Browse Shop</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {wishlistProducts.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      )}
    </div>
  );
};

export default WishlistPage;
