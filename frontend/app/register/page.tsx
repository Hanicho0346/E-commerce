"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FieldError, PageLoader, Spinner } from "@/components/states";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { safeNext } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";
import AuthShell from "@/components/AuthShell";

type T = ReturnType<typeof useI18n>["t"];

const makeSchema = (t: T) =>
  z
    .object({
      role: z.enum(["customer", "designer"]),
      full_name: z.string().trim().min(2, t("auth.validation.name")),
      display_name: z.string().trim().max(80, t("auth.validation.studioNameMax", { max: 80 })).optional(),
      email: z.email(t("auth.validation.email")),
      password: z
        .string()
        .min(8, t("auth.validation.passwordMin", { min: 8 }))
        .refine((v) => !/^\d+$/.test(v), t("auth.validation.passwordNumeric")),
    })
    .refine((v) => v.role !== "designer" || (v.display_name && v.display_name.length >= 2), {
      path: ["display_name"],
      message: t("auth.validation.studioName"),
    });
type Values = z.infer<ReturnType<typeof makeSchema>>;

export default function RegisterPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const { register: signUp } = useAuth();
  const { t, errorText } = useI18n();
  const schema = useMemo(() => makeSchema(t), [t]);
  const router = useRouter();
  const params = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { role: params.get("role") === "designer" ? "designer" : "customer" },
  });
  const role = useWatch({ control, name: "role" });

  const onSubmit = async (values: Values) => {
    setServerError(null);
    try {
      const user = await signUp({ ...values, display_name: values.role === "designer" ? values.display_name : undefined });
      toast.success(t("auth.register.success"));
      router.replace(user.role === "designer" ? "/dashboard" : safeNext(params.get("next")));
    } catch (err) {
      if (err instanceof ApiError && err.details) {
        let mapped = false;
        for (const field of ["email", "password", "full_name", "display_name"] as const) {
          const msg = err.field(field);
          if (msg) {
            setError(field, { message: msg });
            mapped = true;
          }
        }
        if (mapped) return;
      }
      setServerError(errorText(err));
    }
  };

  return (
    <AuthShell
      title={role === "designer" ? t("auth.register.titleDesigner") : t("auth.register.titleCustomer")}
      subtitle={role === "designer" ? t("auth.register.subtitleDesigner") : t("auth.register.subtitleCustomer")}
    >
      <div className="mb-6 grid grid-cols-2 rounded-full bg-muted p-1 text-sm" role="tablist" aria-label={t("auth.register.accountType")}>
        {(["customer", "designer"] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={role === r}
            onClick={() => setValue("role", r)}
            className={cn("rounded-full py-2 font-medium transition", role === r ? "bg-background shadow-sm" : "text-muted-foreground")}
          >
            {r === "customer" ? t("auth.register.customer") : t("auth.register.designer")}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="full_name" className="field-label">{t("auth.fields.fullName")}</label>
          <input id="full_name" autoComplete="name" className="input" aria-invalid={!!errors.full_name} {...register("full_name")} />
          <FieldError message={errors.full_name?.message} />
        </div>
        {role === "designer" && (
          <div>
            <label htmlFor="display_name" className="field-label">{t("auth.fields.studioName")}</label>
            <input id="display_name" className="input" aria-invalid={!!errors.display_name} {...register("display_name")} />
            <FieldError message={errors.display_name?.message} />
          </div>
        )}
        <div>
          <label htmlFor="email" className="field-label">{t("auth.fields.email")}</label>
          <input id="email" type="email" autoComplete="email" className="input" aria-invalid={!!errors.email} {...register("email")} />
          <FieldError message={errors.email?.message} />
        </div>
        <div>
          <label htmlFor="password" className="field-label">{t("auth.fields.password")}</label>
          <input id="password" type="password" autoComplete="new-password" className="input" aria-invalid={!!errors.password} {...register("password")} />
          <FieldError message={errors.password?.message} />
        </div>
        {serverError && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{serverError}</p>}
        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          {isSubmitting && <Spinner className="h-4 w-4" />} {t("auth.register.submit")}
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("auth.register.haveAccount")}{" "}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">{t("common.actions.signIn")}</Link>
      </p>
    </AuthShell>
  );
}
