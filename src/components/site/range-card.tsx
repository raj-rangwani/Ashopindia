import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { Range } from "@/content/catalog";
import { Art } from "./art";

export function RangeCard({ range, className = "", sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" }: { range: Range; className?: string; sizes?: string }) {
  return (
    <Link href={`/products/${range.slug}`} className={`group relative block h-full min-h-72 overflow-hidden rounded-3xl bg-denim ${className}`}>
      <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-110">
        {range.cover ? <Image src={range.cover} alt={range.name} fill sizes={sizes} className="object-cover" /> : <Art kind={range.art!} />}
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-6 text-paper">
        <div>
          <h3 className="font-display text-3xl font-semibold">{range.name}</h3>
          <p className="mt-1 text-sm text-paper/80">{range.tagline}</p>
        </div>
        <span className="rounded-full bg-mustard p-2.5 text-ink transition-transform group-hover:rotate-45"><ArrowUpRight size={18} /></span>
      </div>
    </Link>
  );
}
