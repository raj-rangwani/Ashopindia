"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import type { State } from "@/app/erp/actions";

type Props = {
  action: (state: State, data: FormData) => Promise<State>;
  children: React.ReactNode;
  className?: string;
  confirm?: string;
  resetOnOk?: boolean;
  onOk?: () => void; // for a form in a window that should close once saved
};

/** A form that keeps what was typed when the server rejects it, and shows why. */
export function ActionForm({ action, children, className, confirm, resetOnOk, onOk }: Props) {
  const [state, dispatch, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && resetOnOk) form.current?.reset();
  }, [state, resetOnOk]);
  // Once for each successful save, not each time the caller passes a new function.
  useEffect(() => {
    if (state.ok) onOk?.();
  }, [state]);

  return (
    <form
      ref={form}
      method="post"
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending || (confirm && !window.confirm(confirm))) return;
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => dispatch(data));
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {/* While empty it takes no room, so it adds no gap under the button. */}
      <p aria-live="polite" className={`empty:absolute empty:size-0 empty:p-0 col-span-full w-full text-sm font-semibold ${state.error ? "text-rust" : "text-teal"} ${state.error || state.ok ? "mt-2" : ""}`}>
        {pending ? "Saving..." : (state.error ?? state.ok)}
      </p>
    </form>
  );
}
