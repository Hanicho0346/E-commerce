"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useQueryClient } from "@tanstack/react-query";
import { CreditCard, FlaskConical } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { createPaymentIntent, keys, usePaymentConfig, useSimulatePayment } from "@/lib/queries";
import type { Order } from "@/lib/types";
import { ErrorState, Spinner } from "./states";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
let stripePromise: Promise<Stripe | null> | null = null;
const getStripe = () => (stripePromise ??= publishableKey ? loadStripe(publishableKey) : Promise.resolve(null));

export default function PaymentPanel({ order }: { order: Order }) {
  const config = usePaymentConfig();
  if (config.isPending) return <Spinner />;
  if (config.isError) return <ErrorState error={config.error} onRetry={() => config.refetch()} />;
  if (config.data.mode === "simulated") return <SimulatedPayment order={order} />;
  if (config.data.mode === "stripe" && publishableKey) return <StripePayment order={order} />;
  return <p className="text-sm text-red-700">Payments are not configured on this server.</p>;
}

function SimulatedPayment({ order }: { order: Order }) {
  const pay = useSimulatePayment();
  return (
    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-amber-900">
        <FlaskConical className="h-4 w-4" /> Demo mode: no real card is charged
      </p>
      <p className="mt-1 text-xs text-amber-900/80">
        Stripe keys aren&apos;t configured, so the API runs a simulated payment. Add test keys to use Stripe Elements.
      </p>
      <button
        onClick={() =>
          pay.mutate(order.id, {
            onSuccess: () => toast.success("Payment received. Thank you!"),
            onError: (e) => toast.error(e instanceof ApiError ? e.message : "Payment failed"),
          })
        }
        disabled={pay.isPending}
        className="btn-primary mt-4 w-full"
      >
        {pay.isPending && <Spinner className="h-4 w-4" />} Pay {formatMoney(order.total)}
      </button>
    </div>
  );
}

function StripePayment({ order }: { order: Order }) {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    createPaymentIntent(order.id)
      .then((r) => !cancelled && setClientSecret(r.client_secret))
      .catch((e) => !cancelled && setError(e));
    return () => {
      cancelled = true;
    };
  }, [order.id]);

  if (error) return <ErrorState error={error} />;
  if (!clientSecret) return <Spinner />;
  return (
    <Elements stripe={getStripe()} options={{ clientSecret, appearance: { theme: "stripe", variables: { colorPrimary: "#111111" } } }}>
      <StripeForm order={order} />
    </Elements>
  );
}

function StripeForm({ order }: { order: Order }) {
  const stripe = useStripe();
  const elements = useElements();
  const qc = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    setMessage(null);
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
      confirmParams: { return_url: `${window.location.origin}/orders/${order.id}` },
    });
    if (error) {
      setMessage(error.message ?? "Your payment could not be completed.");
      setSubmitting(false);
      return;
    }
    if (paymentIntent?.status === "succeeded" || paymentIntent?.status === "processing") {
      toast.success("Payment submitted. Confirming with your bank…");
      // The webhook marks the order paid; poll briefly so the page updates.
      for (let i = 0; i < 10; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        await qc.invalidateQueries({ queryKey: keys.order(order.id) });
        const latest = qc.getQueryData<Order>(keys.order(order.id));
        if (latest && latest.status !== "pending_payment") break;
      }
    }
    setSubmitting(false);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <PaymentElement />
      {message && <p role="alert" className="text-sm text-red-600">{message}</p>}
      <button type="submit" disabled={!stripe || submitting} className="btn-primary w-full">
        {submitting ? <Spinner className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />} Pay {formatMoney(order.total)}
      </button>
      <p className="text-center text-xs text-muted-foreground">Test card: 4242 4242 4242 4242, any future date, any CVC.</p>
    </form>
  );
}
