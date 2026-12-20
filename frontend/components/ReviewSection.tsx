"use client";

import { Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { useAddReview, useReviews } from "@/lib/queries";
import { cn } from "@/lib/utils";
import StarRating from "./StarRating";
import { ErrorState, Skeleton, Spinner } from "./states";

export default function ReviewSection({ slug }: { slug: string }) {
  const reviews = useReviews(slug);
  const { user } = useAuth();
  const add = useAddReview(slug);
  const { t, date, errorText } = useI18n();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (rating < 1) {
      setFormError(t("product.reviews.chooseRating"));
      return;
    }
    add.mutate(
      { rating, comment: comment.trim() },
      {
        onSuccess: () => {
          toast.success(t("product.reviews.thanks"));
          setRating(0);
          setComment("");
          void reviews.refetch();
        },
        onError: (err) => setFormError(errorText(err, "product.reviews.postFailed")),
      },
    );
  };

  return (
    <section id="reviews" className="mt-20 grid gap-12 border-t border-border pt-12 md:grid-cols-3">
      <div>
        <h2 className="heading-lg">{t("product.reviews.title")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("product.reviews.verifiedOnly")}</p>
        {user ? (
          <form onSubmit={submit} className="mt-6 space-y-3" noValidate>
            <div className="flex gap-1" role="radiogroup" aria-label={t("product.reviews.rating")}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={t("product.reviews.star", { count: n })}
                  onClick={() => setRating(n)}
                >
                  <Star className={cn("h-6 w-6", n <= rating ? "fill-foreground" : "text-muted-foreground")} />
                </button>
              ))}
            </div>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1500}
              rows={4}
              placeholder={t("product.reviews.placeholder")}
              className="input"
              aria-label={t("product.reviews.yourReview")}
            />
            {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
            <button type="submit" disabled={add.isPending} className="btn-primary">
              {add.isPending && <Spinner className="h-4 w-4" />} {t("product.reviews.post")}
            </button>
          </form>
        ) : (
          <p className="mt-6 text-sm">
            {t("product.reviews.signInBefore")}
            <Link href={`/login?next=/product/${slug}`} className="underline underline-offset-4">
              {t("common.actions.signIn")}
            </Link>
            {t("product.reviews.signInAfter")}
          </p>
        )}
      </div>
      <div className="md:col-span-2">
        {reviews.isPending ? (
          <div className="space-y-4">{[0, 1].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
        ) : reviews.isError ? (
          <ErrorState error={reviews.error} onRetry={() => reviews.refetch()} />
        ) : reviews.data.results.length === 0 ? (
          <p className="text-muted-foreground">{t("product.reviews.empty")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {reviews.data.results.map((r) => (
              <li key={r.id} className="py-5 first:pt-0">
                <div className="flex items-center justify-between">
                  <StarRating value={r.rating} />
                  <time className="text-xs text-muted-foreground" dateTime={r.created_at}>{date(r.created_at)}</time>
                </div>
                {r.comment && <p className="mt-2 text-sm leading-relaxed">{r.comment}</p>}
                <p className="mt-2 text-xs text-muted-foreground">{r.author} · {t("product.reviews.verifiedBuyer")}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
