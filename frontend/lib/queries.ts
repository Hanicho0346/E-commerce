"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "./api";
import type {
  Design,
  DesignerProduct,
  DesignerPublic,
  DesignerStats,
  Garment,
  Order,
  OrderStatus,
  Paginated,
  PaymentConfig,
  ProductDetail,
  ProductSummary,
  Review,
  Shipping,
  StaffOverview,
} from "./types";

export interface ProductFilters {
  search?: string;
  garment?: string;
  designer?: string;
  color?: string;
  size?: string;
  min_price?: string;
  max_price?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export const keys = {
  products: (f: ProductFilters) => ["products", f] as const,
  product: (slug: string) => ["product", slug] as const,
  related: (slug: string) => ["product", slug, "related"] as const,
  reviews: (slug: string) => ["product", slug, "reviews"] as const,
  garments: ["garments"] as const,
  designers: ["designers"] as const,
  designer: (slug: string) => ["designers", slug] as const,
  orders: ["orders"] as const,
  order: (id: string) => ["orders", id] as const,
  myDesigns: ["me", "designs"] as const,
  myProducts: ["me", "products"] as const,
  myStats: ["me", "stats"] as const,
  staffDesigns: (status: string) => ["staff", "designs", status] as const,
  staffOrders: (status: string) => ["staff", "orders", status] as const,
  staffOverview: ["staff", "overview"] as const,
  paymentConfig: ["payment-config"] as const,
};

// --- Catalogue ---------------------------------------------------------------

export const useProducts = (filters: ProductFilters) =>
  useQuery({
    queryKey: keys.products(filters),
    queryFn: ({ signal }) =>
      request<Paginated<ProductSummary>>("/products/", { query: { ...filters }, signal }),
    placeholderData: keepPreviousData,
  });

export const useProduct = (slug: string) =>
  useQuery({
    queryKey: keys.product(slug),
    queryFn: ({ signal }) => request<ProductDetail>(`/products/${slug}/`, { signal }),
    enabled: !!slug,
  });

export const useRelated = (slug: string) =>
  useQuery({
    queryKey: keys.related(slug),
    queryFn: () => request<ProductSummary[]>(`/products/${slug}/related/`),
    enabled: !!slug,
  });

export const useReviews = (slug: string) =>
  useQuery({
    queryKey: keys.reviews(slug),
    queryFn: () => request<Paginated<Review>>(`/products/${slug}/reviews/`),
    enabled: !!slug,
  });

export function useAddReview(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { rating: number; comment: string }) =>
      request<Review>(`/products/${slug}/reviews/`, { method: "POST", body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.product(slug) });
    },
  });
}

export const useGarments = () =>
  useQuery({ queryKey: keys.garments, queryFn: () => request<Garment[]>("/garments/"), staleTime: 5 * 60_000 });

export const useDesigners = () =>
  useQuery({ queryKey: keys.designers, queryFn: () => request<Paginated<DesignerPublic>>("/designers/") });

export const useDesigner = (slug: string) =>
  useQuery({
    queryKey: keys.designer(slug),
    queryFn: () => request<DesignerPublic>(`/designers/${slug}/`),
    enabled: !!slug,
  });

// --- Orders & payments -------------------------------------------------------

export const useOrders = (enabled = true) =>
  useQuery({ queryKey: keys.orders, queryFn: () => request<Paginated<Order>>("/orders/"), enabled });

export const useOrder = (id: string) =>
  useQuery({ queryKey: keys.order(id), queryFn: () => request<Order>(`/orders/${id}/`), enabled: !!id });

export const usePaymentConfig = () =>
  useQuery({
    queryKey: keys.paymentConfig,
    queryFn: () => request<PaymentConfig>("/payments/config/"),
    staleTime: Infinity,
  });

export interface CheckoutBody {
  items: { product: number; variant: number; quantity: number }[];
  shipping: Shipping;
}

export function usePlaceOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CheckoutBody) => request<Order>("/orders/", { method: "POST", body }),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(order.id), order);
      void qc.invalidateQueries({ queryKey: keys.orders });
    },
  });
}

export function useCancelOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => request<Order>(`/orders/${id}/cancel/`, { method: "POST" }),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(order.id), order);
      void qc.invalidateQueries({ queryKey: keys.orders });
    },
  });
}

export function useSimulatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => request<Order>("/payments/simulate/", { method: "POST", body: { order: orderId } }),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(order.id), order);
      void qc.invalidateQueries({ queryKey: keys.orders });
    },
  });
}

/** Start (or resume) a Chapa checkout; the customer is then sent to `checkout_url`. */
export const startChapaCheckout = (orderId: string) =>
  request<{ checkout_url: string }>("/payments/checkout/", { method: "POST", body: { order: orderId } });

/** After returning from Chapa: the API re-checks the payment and returns the order. */
export function useVerifyPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => request<Order>("/payments/verify/", { method: "POST", body: { order: orderId } }),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(order.id), order);
      void qc.invalidateQueries({ queryKey: keys.orders });
    },
  });
}

// --- Designer workspace ------------------------------------------------------

export const useMyDesigns = () =>
  useQuery({ queryKey: keys.myDesigns, queryFn: () => request<Paginated<Design>>("/designer/designs/", { query: { page_size: 60 } }) });

export const useMyProducts = () =>
  useQuery({
    queryKey: keys.myProducts,
    queryFn: () => request<Paginated<DesignerProduct>>("/designer/products/", { query: { page_size: 60 } }),
  });

export const useMyStats = () =>
  useQuery({ queryKey: keys.myStats, queryFn: () => request<DesignerStats>("/designer/stats/") });

export function useUploadDesign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) => request<Design>("/designer/designs/", { method: "POST", body: form }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.myDesigns }),
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { design: number; garment: number; royalty: string }) =>
      request<DesignerProduct>("/designer/products/", { method: "POST", body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.myProducts });
      void qc.invalidateQueries({ queryKey: keys.myDesigns });
    },
  });
}

export function useToggleProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      request<DesignerProduct>(`/designer/products/${id}/`, { method: "PATCH", body: { is_active } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: keys.myProducts }),
  });
}

// --- Staff -------------------------------------------------------------------

export const useStaffOverview = () =>
  useQuery({ queryKey: keys.staffOverview, queryFn: () => request<StaffOverview>("/staff/overview/") });

export const useStaffDesigns = (status: string) =>
  useQuery({
    queryKey: keys.staffDesigns(status),
    queryFn: () => request<Paginated<Design>>("/staff/designs/", { query: { status, page_size: 60 } }),
  });

export const useStaffOrders = (status: string) =>
  useQuery({
    queryKey: keys.staffOrders(status),
    queryFn: () => request<Paginated<Order>>("/staff/orders/", { query: { status: status || undefined, page_size: 60 } }),
  });

export function useModerateDesign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: number; action: "approve" | "reject"; reason?: string }) =>
      request<Design>(`/staff/designs/${id}/${action}/`, { method: "POST", body: action === "reject" ? { reason } : undefined }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["staff"] });
    },
  });
}

export function useUpdateOrderStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: OrderStatus }) =>
      request<Order>(`/staff/orders/${id}/status/`, { method: "POST", body: { status } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["staff"] }),
  });
}
