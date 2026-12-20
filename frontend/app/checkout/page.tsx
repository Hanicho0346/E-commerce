"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import OrderSummary from "@/components/OrderSummary";
import ProductImage from "@/components/ProductImage";
import RequireRole from "@/components/RequireRole";
import { EmptyState, FieldError, PageLoader, Spinner } from "@/components/states";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { normalizePhone, REGIONS } from "@/lib/ethiopia";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MessageKey } from "@/lib/i18n/translate";
import { usePlaceOrder } from "@/lib/queries";
import { estimateShipping } from "@/lib/shipping";

const REGION_VALUES = REGIONS.map((r) => r.value) as [string, ...string[]];

function makeSchema(t: (key: MessageKey) => string) {
  return z.object({
    name: z.string().trim().min(2, t("checkout.validation.name")).max(120),
    email: z.email(t("checkout.validation.email")),
    phone: z
      .string()
      .trim()
      .refine((v) => normalizePhone(v) !== null, t("checkout.validation.phone")),
    region: z.enum(REGION_VALUES, t("checkout.validation.region")),
    city: z.string().trim().min(2, t("checkout.validation.city")).max(100),
    subcity: z.string().trim().min(2, t("checkout.validation.subcity")).max(100),
    line1: z.string().trim().min(3, t("checkout.validation.line1")).max(200),
    line2: z.string().trim().max(200).optional(),
  });
}
type Values = z.infer<ReturnType<typeof makeSchema>>;

type TextField = {
  name: Exclude<keyof Values, "region">;
  label: MessageKey;
  hint?: MessageKey;
  autoComplete: string;
  type?: string;
  span?: boolean;
};

const CONTACT: TextField[] = [
  { name: "name", label: "checkout.fields.name", autoComplete: "name", span: true },
  { name: "email", label: "checkout.fields.email", autoComplete: "email", type: "email" },
  { name: "phone", label: "checkout.fields.phone", hint: "checkout.fields.phoneHint", autoComplete: "tel", type: "tel" },
];
const ADDRESS: TextField[] = [
  { name: "city", label: "checkout.fields.city", autoComplete: "address-level2" },
  { name: "subcity", label: "checkout.fields.subcity", hint: "checkout.fields.subcityHint", autoComplete: "address-level3", span: true },
  { name: "line1", label: "checkout.fields.line1", hint: "checkout.fields.line1Hint", autoComplete: "address-line1", span: true },
  { name: "line2", label: "checkout.fields.line2", autoComplete: "address-line2", span: true },
];

export default function CheckoutPage() {
  return (
    <RequireRole>
      <Checkout />
    </RequireRole>
  );
}

function Checkout() {
  const { t, lang, errorText } = useI18n();
  const { user } = useAuth();
  const { items, hydrated, subtotal, clearCart } = useCart();
  const placeOrder = usePlaceOrder();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const schema = useMemo(() => makeSchema(t), [t]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { region: "addis_ababa" } });

  useEffect(() => {
    if (user) reset((v) => ({ ...v, name: v.name || user.full_name, email: v.email || user.email }));
  }, [user, reset]);

  if (!hydrated) return <PageLoader />;
  if (items.length === 0 && !placeOrder.isSuccess) {
    return (
      <div className="container mx-auto px-6 py-24">
        <EmptyState
          title={t("checkout.emptyTitle")}
          description={t("checkout.emptyDescription")}
          action={{ href: "/shop", label: t("common.actions.browse") }}
        />
      </div>
    );
  }

  const onSubmit = (values: Values) => {
    setServerError(null);
    placeOrder.mutate(
      {
        items: items.map((i) => ({ product: i.productId, variant: i.variantId, quantity: i.quantity })),
        shipping: { ...values, phone: normalizePhone(values.phone) ?? values.phone, line2: values.line2 ?? "" },
      },
      {
        onSuccess: (order) => {
          clearCart();
          toast.success(t("checkout.reservedToast", { number: order.number }));
          router.push(`/orders/${order.id}`);
        },
        onError: (err) => setServerError(errorText(err, "checkout.placeFailed")),
      },
    );
  };

  const field = (f: TextField) => (
    <div key={f.name} className={f.span ? "md:col-span-2" : ""}>
      <label htmlFor={f.name} className="field-label">{t(f.label)}</label>
      <input
        id={f.name}
        type={f.type ?? "text"}
        autoComplete={f.autoComplete}
        placeholder={f.hint ? t(f.hint) : undefined}
        className="input"
        aria-invalid={!!errors[f.name]}
        {...register(f.name)}
      />
      <FieldError message={errors[f.name]?.message} />
    </div>
  );

  return (
    <div className="container mx-auto px-6 py-12">
      <h1 className="heading-lg mb-10">{t("checkout.title")}</h1>
      <div className="grid gap-12 lg:grid-cols-3">
        <form onSubmit={handleSubmit(onSubmit)} className="lg:col-span-2" noValidate>
          <h2 className="text-lg font-semibold">{t("checkout.deliveryTitle")}</h2>
          <p className="mb-5 mt-1 text-sm text-muted-foreground">{t("checkout.deliveryNote")}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {CONTACT.map(field)}
            <div>
              <label htmlFor="region" className="field-label">{t("checkout.fields.region")}</label>
              <select id="region" className="input" aria-invalid={!!errors.region} {...register("region")}>
                {REGIONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r[lang]}
                  </option>
                ))}
              </select>
              <FieldError message={errors.region?.message} />
            </div>
            {ADDRESS.map(field)}
          </div>
          {serverError && (
            <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              {serverError}
            </p>
          )}
          <button type="submit" disabled={placeOrder.isPending} className="btn-primary mt-8 w-full md:w-auto">
            {placeOrder.isPending ? <Spinner className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            {t("checkout.submit")}
          </button>
          <p className="mt-3 text-xs text-muted-foreground">{t("checkout.reservedNote")}</p>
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
