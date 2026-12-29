"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

/** A window in the middle of the screen. It is open for as long as it is on the page. */
export function Modal({ eyebrow, title, onClose, children, width = "36rem" }: {
  eyebrow: string; title: string; onClose: () => void; children: (close: () => void) => React.ReactNode; width?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  const close = () => dialog.current?.close();
  return (
    <dialog ref={dialog} onClose={onClose} aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) close(); }} style={{ width: `min(96vw, ${width})` }}
      className="m-auto overflow-hidden rounded-3xl bg-white p-0 text-left text-base font-normal text-ink shadow-2xl backdrop:bg-denim/65 open:animate-rise">
      <div className="grad-navy weave flex items-center justify-between gap-4 border-b-2 border-mustard px-5 py-4">
        <div className="min-w-0">
          <p className="text-[0.65rem] font-extrabold tracking-[0.24em] text-mustard uppercase">{eyebrow}</p>
          <h2 className="truncate font-display text-2xl font-semibold">{title}</h2>
        </div>
        <button type="button" onClick={close} aria-label="Close" className="shrink-0 rounded-full bg-white/10 p-2 hover:bg-white/25"><X size={18} /></button>
      </div>
      <div className="max-h-[calc(90dvh-5.5rem)] overflow-y-auto">{children(close)}</div>
    </dialog>
  );
}
