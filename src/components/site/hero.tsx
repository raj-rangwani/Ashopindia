"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";

const SLIDES = [
  { src: "/images/tags-dark.jpg", label: "Tag sets", href: "/products/tags" },
  { src: "/images/buttons.jpg", label: "Buttons", href: "/products/buttons" },
  { src: "/images/metal-id.jpg", label: "Metal ID", href: "/products/metal-id" },
  { src: "/images/denim-tag.jpg", label: "Tags", href: "/products/tags" },
];

export function Hero() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % SLIDES.length), 6000);
    return () => clearTimeout(t);
  }, [active]);

  return (
    <section className="relative flex min-h-[88svh] items-end overflow-hidden bg-denim text-paper">
      {SLIDES.map((s, i) => (
        <div key={s.src} aria-hidden className={`absolute inset-0 transition-opacity duration-1000 ${i === active ? "opacity-100" : "opacity-0"}`}>
          <Image src={s.src} alt="" fill sizes="100vw" priority={i === 0} className="animate-drift object-cover" />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-denim via-denim/35 to-denim/5" />
      <div className="absolute inset-0 bg-gradient-to-r from-denim/70 via-denim/20 to-transparent" />
      <div className="wrap relative pt-36 pb-10">
        <p className="eyebrow animate-rise !text-mustard">Garment accessories, Ahmedabad</p>
        <h1 className="mt-4 max-w-4xl animate-rise font-display text-5xl leading-[1.04] font-semibold sm:text-7xl lg:text-8xl">
          The details that <em className="text-mustard">finish</em> great denim.
        </h1>
        <p className="mt-6 max-w-xl animate-rise text-lg text-paper/80 [animation-delay:150ms]">
          Buttons, metal IDs, labels, tags, threads and zippers, designed in house and made for your brand. Trusted work for over 20 years.
        </p>
        <div className="mt-8 flex animate-rise flex-wrap gap-3 [animation-delay:250ms]">
          <Link href="/products" className="btn-gold">Explore the range <ArrowRight size={16} /></Link>
          <Link href="/contact" className="btn-line hover:!bg-paper hover:!text-ink">Request samples</Link>
        </div>
        <div className="mt-12 grid grid-cols-4 gap-3">
          {SLIDES.map((s, i) => (
            <button key={s.src} onClick={() => setActive(i)} aria-pressed={i === active} className="group text-left">
              <span className={`block h-0.5 transition-colors ${i === active ? "bg-mustard" : "bg-paper/25 group-hover:bg-paper/60"}`} />
              <span className={`mt-2 block text-xs font-bold sm:text-sm ${i === active ? "" : "text-paper/55"}`}>{s.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
