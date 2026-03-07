import image1 from "@/assets/product-rose-tee.jpg";
import image2 from "@/assets/product-white-tee.jpg";
import image3 from "@/assets/product-white-tee.jpg";
import image4 from "@/assets/product-sage-tee.jpg";
import image5 from "@/assets/product-cream-tee.jpg";
import image6 from "@/assets/product-black-tee.jpg";
import image7 from "@/assets/product-black-tee.jpg";
import image8 from "@/assets/product-black-tee.jpg";
import image9 from "@/assets/product-rose-tee.jpg";
import image10 from "@/assets/product-lavender-tee.jpg";

/* Missing imports — add these */
import image11 from "@/assets/product-cream-tee.jpg";
import image12 from "@/assets/hero-model.jpg";
import image13 from "@/assets/product-sage-tee.jpg";
import image14 from "@/assets/collection-basics.jpg";
import image15 from "@/assets/collection-limited.jpg";
import { StaticImageData } from "next/dist/shared/lib/image-external";

export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
 image: string | StaticImageData;
  images: (string | StaticImageData)[];
  color: string;
  colorHex: string;
  sizes: string[];
  category: string;
  badge?: "limited" | "new" | "sale";
  description: string;
  popularity: number;
  reviews: Review[];
}

export interface Review {
  name: string;
  rating: number;
  comment: string;
  date: string;
}

const sampleReviews: Review[] = [
  {
    name: "Emma S.",
    rating: 5,
    comment: "The softest tee I've ever owned. The fit is absolutely perfect.",
    date: "2026-02-15",
  },
  {
    name: "Olivia M.",
    rating: 4,
    comment: "Beautiful color, great quality fabric. Runs slightly oversized.",
    date: "2026-02-10",
  },
  {
    name: "Sophia L.",
    rating: 5,
    comment: "I own three of these now. The quality is unmatched at this price.",
    date: "2026-01-28",
  },
];

export const products: Product[] = [
  {
    id: "1",
    name: "The Essential Crew",
    price: 48,
    image: "/images/collection-basics.jpg",
    images: [
      image1,
     image2,
    image3,
    ],
    color: "Rose",
    colorHex: "#d4898f",
    sizes: ["XS", "S", "M", "L", "XL"],
    category: "Basics",
    badge: "new",
    description:
      "Our signature crew neck in premium Pima cotton. Relaxed fit with a slightly cropped hem. Pre-washed for ultimate softness from the first wear.",
    popularity: 95,
    reviews: sampleReviews,
  },
  {
    id: "2",
    name: "Oversized Sage Tee",
    price: 52,
    image:image4,
    images: [image5, image6],
    color: "Sage",
    colorHex: "#9bb09a",
    sizes: ["XS", "S", "M", "L"],
    category: "Oversized",
    description:
      "Relaxed oversized silhouette in a calming sage green. Drop shoulder seam with raw-edge hem detail.",
    popularity: 82,
    reviews: sampleReviews.slice(0, 2),
  },
  {
    id: "3",
    name: "Classic V-Neck",
    price: 38,
    originalPrice: 52,
    image: image7,
    images: [image7, image8],
    color: "Black",
    colorHex: "#1a1a1a",
    sizes: ["XS", "S", "M", "L", "XL"],
    category: "Basics",
    badge: "sale",
    description:
      "The perfect black tee. V-neckline with a slightly fitted silhouette. Made from organic cotton with a touch of stretch.",
    popularity: 90,
    reviews: sampleReviews,
  },
  {
    id: "4",
    name: "Dreamy Lavender Tee",
    price: 45,
    image: image9,
    images: [
      image9,
      image10,
    ],
    color: "Lavender",
    colorHex: "#c4b5e0",
    sizes: ["S", "M", "L"],
    category: "Limited Edition",
    badge: "limited",
    description:
      "Part of our Spring limited collection. Soft lavender hue in brushed jersey cotton. Only 200 pieces made.",
    popularity: 78,
    reviews: sampleReviews.slice(1),
  },
  {
    id: "5",
    name: "The Everyday Cream",
    price: 42,
    image: image11,
    images: [
      image11,
      image12,
      image13,
    ],
    color: "Cream",
    colorHex: "#e8d5c0",
    sizes: ["XS", "S", "M", "L", "XL"],
    category: "Basics",
    description:
      "A wardrobe staple in warm cream. Slightly cropped with a relaxed fit. Pairs beautifully with everything.",
    popularity: 88,
    reviews: sampleReviews,
  },
  {
    id: "6",
    name: "Pure White Essential",
    price: 44,
    image: image14,
    images: [
      image14,
      image15,
    ],
    color: "White",
    colorHex: "#f5f5f0",
    sizes: ["XS", "S", "M", "L", "XL"],
    category: "Basics",
    badge: "new",
    description:
      "The quintessential white tee, elevated. Heavyweight organic cotton with a boxy fit and ribbed neckline.",
    popularity: 92,
    reviews: sampleReviews,
  },
];

export const categories = ["All", "Basics", "Oversized", "Limited Edition"];

export const sizes = ["XS", "S", "M", "L", "XL"];

export const colors = [
  { name: "Rose", hex: "#d4898f" },
  { name: "Sage", hex: "#9bb09a" },
  { name: "Black", hex: "#1a1a1a" },
  { name: "Lavender", hex: "#c4b5e0" },
  { name: "Cream", hex: "#e8d5c0" },
  { name: "White", hex: "#f5f5f0" },
];
