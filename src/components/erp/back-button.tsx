"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

/** Back to wherever the customer was tapped. */
export function BackButton({ otherwise }: { otherwise: string }) {
  const router = useRouter();
  return (
    <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push(otherwise))} className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-ink">
      <ArrowLeft size={15} /> Back
    </button>
  );
}
