"use client";

import { FlaskConical, Lock, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { startChapaCheckout, usePaymentConfig, useSimulatePayment, useVerifyPayment } from "@/lib/queries";
import type { Order } from "@/lib/types";
import { ErrorState, Spinner } from "./states";

/**
 * Payment for an order awaiting payment. With Chapa configured, the customer
 * is sent to Chapa's hosted checkout (Telebirr, CBE Birr, M-Pesa, cards) and
 * comes back with `returning` set, at which point the API re-verifies the
 * payment. Without keys (local demo) a simulated payment is offered.
 */
export default function PaymentPanel({ order, returning = false }: { order: Order; returning?: boolean }) {
  const { t } = useI18n();
  const config = usePaymentConfig();
  if (config.isPending) return <Spinner />;
  if (config.isError) return <ErrorState error={config.error} onRetry={() => config.refetch()} />;
  if (config.data.mode === "simulated") return <SimulatedPayment order={order} />;
  if (config.data.mode === "chapa") return <ChapaPayment order={order} returning={returning} />;
  return <p className="text-sm text-red-700">{t("payment.unavailable")}</p>;
}

const VERIFY_ATTEMPTS = 5;
const VERIFY_INTERVAL_MS = 2500;

function ChapaPayment({ order, returning }: { order: Order; returning: boolean }) {
  const { t, money, errorText } = useI18n();
  const verify = useVerifyPayment();
  const { mutateAsync: verifyOrder } = verify;
  const [redirecting, setRedirecting] = useState(false);
  const [checking, setChecking] = useState(returning);
  const [unconfirmed, setUnconfirmed] = useState(false);

  // Back from Chapa: mobile-money confirmations can take a few seconds, so
  // ask the API a few times before telling the customer to check later.
  useEffect(() => {
    if (!returning) return;
    let cancelled = false;
    (async () => {
      for (let i = 0; i < VERIFY_ATTEMPTS && !cancelled; i++) {
        try {
          const latest = await verifyOrder(order.id);
          if (latest.status !== "pending_payment") {
            if (!cancelled) toast.success(t("payment.received"));
            return;
          }
        } catch {
          break;
        }
        await new Promise((r) => setTimeout(r, VERIFY_INTERVAL_MS));
      }
      if (!cancelled) {
        setChecking(false);
        setUnconfirmed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run once per return from Chapa; `t` changing language must not re-run it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returning, order.id, verifyOrder]);

  const pay = async () => {
    setRedirecting(true);
    try {
      const { checkout_url } = await startChapaCheckout(order.id);
      window.location.assign(checkout_url);
    } catch (err) {
      setRedirecting(false);
      toast.error(errorText(err, "common.errors.payment_failed"));
    }
  };

  if (checking) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-xl bg-muted p-5 text-sm">
        <Spinner className="h-4 w-4" /> {t("payment.confirming")}
      </p>
    );
  }

  return (
    <div className="rounded-xl border border-border p-5">
      {unconfirmed && (
        <div role="status" className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <p>{t("payment.notConfirmedYet")}</p>
          <button
            onClick={() => verify.mutate(order.id, { onError: (e) => toast.error(errorText(e)) })}
            disabled={verify.isPending}
            className="mt-2 inline-flex items-center gap-1.5 font-medium underline-offset-4 hover:underline"
          >
            {verify.isPending ? <Spinner className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
            {t("payment.checkAgain")}
          </button>
        </div>
      )}
      <p className="font-medium">{t("payment.chapaTitle")}</p>
      <p className="mt-1 text-xs text-muted-foreground">{t("payment.chapaBody")}</p>
      <button onClick={pay} disabled={redirecting} className="btn-primary mt-4 w-full">
        {redirecting ? <Spinner className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
        {redirecting ? t("payment.redirecting") : t("payment.payWithChapa", { amount: money(order.total) })}
      </button>
      <p className="mt-3 text-center text-xs tracking-wide text-muted-foreground">{t("payment.methods")}</p>
    </div>
  );
}

function SimulatedPayment({ order }: { order: Order }) {
  const { t, money, errorText } = useI18n();
  const pay = useSimulatePayment();
  return (
    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-amber-900">
        <FlaskConical className="h-4 w-4" /> {t("payment.demoTitle")}
      </p>
      <p className="mt-1 text-xs text-amber-900/80">{t("payment.demoBody")}</p>
      <button
        onClick={() =>
          pay.mutate(order.id, {
            onSuccess: () => toast.success(t("payment.received")),
            onError: (e) => toast.error(errorText(e, "common.errors.payment_failed")),
          })
        }
        disabled={pay.isPending}
        className="btn-primary mt-4 w-full"
      >
        {pay.isPending && <Spinner className="h-4 w-4" />} {t("payment.pay", { amount: money(order.total) })}
      </button>
      <p className="mt-3 text-center text-xs tracking-wide text-amber-900/70">{t("payment.methods")}</p>
    </div>
  );
}
