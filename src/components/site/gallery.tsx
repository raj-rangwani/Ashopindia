"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

export function Gallery({ photos }: { photos: { src: string; alt: string }[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const step = (by: number) => setIndex((i) => (i + by + photos.length) % photos.length);
  const current = photos[index];
  return (
    <>
      <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
        {photos.map((p, i) => (
          <button key={p.src} className="group mb-4 block w-full overflow-hidden rounded-2xl" onClick={() => { setIndex(i); dialog.current?.showModal(); }}>
            <Image src={p.src} alt={p.alt} width={2000} height={1333} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="h-auto w-full transition-transform duration-700 group-hover:scale-105" />
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="m-auto w-[min(94vw,70rem)] max-w-none bg-transparent text-paper backdrop:bg-black/90"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}
      >
        {current && <Image src={current.src} alt={current.alt} width={2000} height={1333} sizes="94vw" className="max-h-[80vh] w-full object-contain" />}
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-sm">{current?.alt}</p>
          <div className="flex gap-2">
            {photos.length > 1 && <><button className="rounded-full bg-white/15 p-2" aria-label="Previous photo" onClick={() => step(-1)}><ChevronLeft /></button>
              <button className="rounded-full bg-white/15 p-2" aria-label="Next photo" onClick={() => step(1)}><ChevronRight /></button></>}
            <button className="rounded-full bg-white/15 p-2" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
          </div>
        </div>
      </dialog>
    </>
  );
}
