"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import OrderSummary from "@/components/OrderSummary";
import ProductImage from "@/components/ProductImage";
import RequireRole from "@/components/RequireRole";
import { EmptyState, FieldError, PageLoader, Spinner } from "@/components/states";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { ApiError } from "@/lib/api";
import { usePlaceOrder } from "@/lib/queries";
import { estimateShipping } from "@/lib/shipping";

const schema = z.object({
  name: z.string().trim().min(2, "Enter the recipient's name.").max(120),
  email: z.email("Enter a valid email."),
  line1: z.string().trim().min(3, "Enter a street address.").max(200),
  line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2, "Enter a city.").max(100),
  postal_code: z.string().trim().regex(/^[A-Za-z0-9 -]{3,10}$/, "Enter a valid postal code."),
  country: z.string().trim().regex(/^[A-Za-z]{2}$/, "Use a 2-letter country code, e.g. US."),
});
type Values = z.infer<typeof schema>;

const FIELDS: { name: keyof Values; label: string; autoComplete: string; span?: boolean; optional?: boolean }[] = [
  { name: "name", label: "Full name", autoComplete: "name", span: true },
  { name: "email", label: "Email for receipts", autoComplete: "email", span: true },
  { name: "line1", label: "Address", autoComplete: "address-line1", span: true },
  { name: "line2", label: "Apartment, suite (optional)", autoComplete: "address-line2", span: true, optional: true },
  { name: "city", label: "City", autoComplete: "address-level2" },
  { name: "postal_code", label: "Postal code", autoComplete: "postal-code" },
  { name: "country", label: "Country code", autoComplete: "country" },
];

export default function CheckoutPage() {
  return (
    <RequireRole>
      <Checkout />
    </RequireRole>
  );
}

function Checkout() {
  const { user } = useAuth();
  const { items, hydrated, subtotal, clearCart } = useCart();
  const placeOrder = usePlaceOrder();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { country: "US" } });

  useEffect(() => {
    if (user) reset((v) => ({ ...v, name: v.name || user.full_name, email: v.email || user.email }));
  }, [user, reset]);

  if (!hydrated) return <PageLoader />;
  if (items.length === 0 && !placeOrder.isSuccess) {
    return (
      <div className="container mx-auto px-6 py-24">
        <EmptyState title="Nothing to check out" description="Your cart is empty." action={{ href: "/shop", label: "Browse designs" }} />
      </div>
    );
  }

  const onSubmit = (values: Values) => {
    setServerError(null);
    placeOrder.mutate(
      {
        items: items.map((i) => ({ product: i.productId, variant: i.variantId, quantity: i.quantity })),
        shipping: { ...values, line2: values.line2 ?? "", country: values.country.toUpperCase() },
      },
      {
        onSuccess: (order) => {
          clearCart();
          toast.success(`Order ${order.number} reserved. Complete payment to confirm it.`);
          router.push(`/orders/${order.id}`);
        },
        onError: (err) => setServerError(err instanceof ApiError ? err.message : "We couldn't place your order."),
      },
    );
  };

  return (
    <div className="container mx-auto px-6 py-12">
      <h1 className="heading-lg mb-10">Checkout</h1>
      <div className="grid gap-12 lg:grid-cols-3">
        <form onSubmit={handleSubmit(onSubmit)} className="lg:col-span-2" noValidate>
          <h2 className="mb-5 text-lg font-semibold">Shipping details</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {FIELDS.map((f) => (
              <div key={f.name} className={f.span ? "md:col-span-2" : ""}>
                <label htmlFor={f.name} className="field-label">{f.label}</label>
                <input id={f.name} autoComplete={f.autoComplete} className="input" aria-invalid={!!errors[f.name]} {...register(f.name)} />
                <FieldError message={errors[f.name]?.message} />
              </div>
            ))}
          </div>
          {serverError && (
            <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {serverError}
            </p>
          )}
          <button type="submit" disabled={placeOrder.isPending} className="btn-primary mt-8 w-full md:w-auto">
            {placeOrder.isPending ? <Spinner className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            Reserve items & continue to payment
          </button>
          <p className="mt-3 text-xs text-muted-foreground">
            Stock is held for 30 minutes while you pay. Prices are confirmed by our server.
          </p>
        </form>

        <OrderSummary subtotal={subtotal} shipping={estimateShipping(subtotal)}>
          <ul className="mt-6 space-y-3 border-t border-border pt-4">
            {items.map((i) => (
              <li key={`${i.productId}-${i.variantId}`} className="flex items-center gap-3 text-sm">
                <ProductImage src={i.image} alt={i.title} className="h-14 w-12 shrink-0 rounded" sizes="48px" />
                <span className="flex-1">
                  {i.title}
                  <span className="block text-xs text-muted-foreground">{i.color} · {i.size} · ×{i.quantity}</span>
                </span>
              </li>
            ))}
          </ul>
        </OrderSummary>
      </div>
    </div>
  );
}
