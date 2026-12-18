"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/states";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container mx-auto px-6 py-24">
      <ErrorState error={new Error("An unexpected error occurred. Please try again.")} onRetry={reset} />
    </div>
  );
}
