"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/states";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container mx-auto px-6 py-24">
      {/* Not the raw error: its message may be internal. ErrorState shows common.errors.generic. */}
      <ErrorState error={null} onRetry={reset} />
    </div>
  );
}
