// Types mirroring the Threadline REST API (see /api/docs on the backend).

export type Role = "customer" | "designer" | "staff";

export interface DesignerSummary {
  display_name: string;
  slug: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  designer_profile: (DesignerSummary & { bio: string; location: string }) | null;
  date_joined: string;
}

export interface AuthResponse {
  access: string;
  refresh: string;
  user: User;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface Garment {
  id: number;
  name: string;
  slug: string;
  description: string;
  fabric: string;
  base_price: string;
}

export interface Variant {
  id: number;
  size: string;
  color: string;
  color_hex: string;
  sku: string;
  stock: number;
  in_stock: boolean;
}

export interface ProductSummary {
  id: number;
  slug: string;
  title: string;
  design_title: string;
  garment: string;
  image: string;
  price: string;
  designer: DesignerSummary | null;
  rating: number | null;
  review_count: number;
  units_sold: number;
  colors: { name: string; hex: string }[];
  created_at: string;
}

export interface ProductDetail extends ProductSummary {
  description: string;
  tags: string[];
  garment_detail: Garment;
  variants: Variant[];
}

export interface Review {
  id: number;
  author: string;
  rating: number;
  comment: string;
  created_at: string;
}

export interface DesignerPublic {
  display_name: string;
  slug: string;
  bio: string;
  location: string;
  product_count: number;
}

export type DesignStatus = "pending" | "approved" | "rejected";

export interface Design {
  id: number;
  title: string;
  slug: string;
  description: string;
  image: string;
  tags: string;
  status: DesignStatus;
  rejection_reason: string;
  created_at: string;
  reviewed_at: string | null;
  product_count: number;
  designer?: DesignerSummary | null;
}

export interface DesignerProduct {
  id: number;
  slug: string;
  title: string;
  design: number;
  garment: number;
  royalty: string;
  price: string;
  is_active: boolean;
  units_sold: number;
  created_at: string;
}

export type OrderStatus = "pending_payment" | "paid" | "shipped" | "delivered" | "cancelled";

export interface OrderItem {
  id: number;
  product: number | null;
  product_slug: string | null;
  product_title: string;
  image: string | null;
  size: string;
  color: string;
  unit_price: string;
  quantity: number;
  line_total: string;
}

/** Delivery address inside Ethiopia. */
export interface Shipping {
  name: string;
  email: string;
  phone: string;
  region: string;
  city: string;
  subcity: string;
  line1: string;
  line2?: string;
  /** Always "ET"; set by the API. */
  country?: string;
}

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  status_label: string;
  items: OrderItem[];
  subtotal: string;
  shipping_fee: string;
  total: string;
  currency: string;
  shipping: Shipping;
  reserved_until: string;
  created_at: string;
  paid_at: string | null;
  customer?: string;
}

export interface DesignerStats {
  units_sold: number;
  gross_sales: string;
  royalties_earned: string;
  designs: { approved: number; pending: number; rejected: number };
  monthly: { month: string; units: number; royalties: string }[];
  top_products: { product_id: number; title: string; units: number; royalties: string }[];
}

export interface StaffOverview {
  orders_by_status: Record<OrderStatus, number>;
  revenue: string;
  designs_pending_review: number;
}

export interface PaymentConfig {
  mode: "chapa" | "simulated" | "disabled";
  currency: string;
}
