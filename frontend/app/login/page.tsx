"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FieldError, PageLoader, Spinner } from "@/components/states";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { safeNext } from "@/lib/safe-redirect";
import AuthShell from "@/components/AuthShell";

type T = ReturnType<typeof useI18n>["t"];

const makeSchema = (t: T) =>
  z.object({
    email: z.email(t("auth.validation.email")),
    password: z.string().min(1, t("auth.validation.passwordRequired")),
  });
type Values = z.infer<ReturnType<typeof makeSchema>>;

export default function LoginPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const { login } = useAuth();
  const { t, errorText } = useI18n();
  const schema = useMemo(() => makeSchema(t), [t]);
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Values) => {
    setServerError(null);
    try {
      const user = await login(values.email, values.password);
      toast.success(t("auth.login.welcome", { name: user.full_name.split(" ")[0] }));
      const home = user.role === "designer" ? "/dashboard" : user.role === "staff" ? "/staff" : "/";
      router.replace(params.get("next") ? next : home);
    } catch (err) {
      // Wrong email or password: simplejwt answers 401 with code "no_active_account".
      setServerError(
        err instanceof ApiError && (err.code === "no_active_account" || err.status === 401)
          ? t("auth.login.wrongCredentials")
          : errorText(err),
      );
    }
  };

  return (
    <AuthShell title={t("auth.login.title")} subtitle={t("auth.login.subtitle")}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="field-label">{t("auth.fields.email")}</label>
          <input id="email" type="email" autoComplete="email" className="input" aria-invalid={!!errors.email} {...register("email")} />
          <FieldError message={errors.email?.message} />
        </div>
        <div>
          <label htmlFor="password" className="field-label">{t("auth.fields.password")}</label>
          <input id="password" type="password" autoComplete="current-password" className="input" aria-invalid={!!errors.password} {...register("password")} />
          <FieldError message={errors.password?.message} />
        </div>
        {serverError && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{serverError}</p>}
        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          {isSubmitting && <Spinner className="h-4 w-4" />} {t("common.actions.signIn")}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("auth.login.newHere")}{" "}
        <Link href={`/register${params.get("next") ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-foreground underline underline-offset-4">
          {t("auth.login.createAccount")}
        </Link>
      </p>
    </AuthShell>
  );
}
