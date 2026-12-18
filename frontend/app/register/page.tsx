"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FieldError, PageLoader, Spinner } from "@/components/states";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { safeNext } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";
import AuthShell from "@/components/AuthShell";

const schema = z
  .object({
    role: z.enum(["customer", "designer"]),
    full_name: z.string().trim().min(2, "Enter your name."),
    display_name: z.string().trim().max(80).optional(),
    email: z.email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .refine((v) => !/^\d+$/.test(v), "Password can't be only numbers."),
  })
  .refine((v) => v.role !== "designer" || (v.display_name && v.display_name.length >= 2), {
    path: ["display_name"],
    message: "Choose a public studio name.",
  });
type Values = z.infer<typeof schema>;

export default function RegisterPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const { register: signUp } = useAuth();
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
      toast.success("Your account is ready.");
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
      setServerError((err as Error).message);
    }
  };

  return (
    <AuthShell
      title={role === "designer" ? "Open your studio" : "Create an account"}
      subtitle={role === "designer" ? "Upload designs, set your royalty and get paid on every sale." : "Check out faster and keep track of your orders."}
    >
      <div className="mb-6 grid grid-cols-2 rounded-full bg-muted p-1 text-sm" role="tablist" aria-label="Account type">
        {(["customer", "designer"] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={role === r}
            onClick={() => setValue("role", r)}
            className={cn("rounded-full py-2 font-medium transition", role === r ? "bg-background shadow-sm" : "text-muted-foreground")}
          >
            {r === "customer" ? "I'm shopping" : "I'm a designer"}
          </button>
        ))}
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="full_name" className="field-label">Full name</label>
          <input id="full_name" autoComplete="name" className="input" aria-invalid={!!errors.full_name} {...register("full_name")} />
          <FieldError message={errors.full_name?.message} />
        </div>
        {role === "designer" && (
          <div>
            <label htmlFor="display_name" className="field-label">Studio name (public)</label>
            <input id="display_name" className="input" aria-invalid={!!errors.display_name} {...register("display_name")} />
            <FieldError message={errors.display_name?.message} />
          </div>
        )}
        <div>
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" type="email" autoComplete="email" className="input" aria-invalid={!!errors.email} {...register("email")} />
          <FieldError message={errors.email?.message} />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <input id="password" type="password" autoComplete="new-password" className="input" aria-invalid={!!errors.password} {...register("password")} />
          <FieldError message={errors.password?.message} />
        </div>
        {serverError && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{serverError}</p>}
        <button type="submit" disabled={isSubmitting} className="btn-primary w-full">
          {isSubmitting && <Spinner className="h-4 w-4" />} Create account
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-foreground underline underline-offset-4">Sign in</Link>
      </p>
    </AuthShell>
  );
}
