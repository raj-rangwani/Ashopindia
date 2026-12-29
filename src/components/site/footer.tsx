import { Mail, MapPin, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { COMPANY } from "@/lib/constants";
import { RANGES } from "@/content/catalog";

export function Footer() {
  return (
    <footer className="denim text-paper">
      <div className="stitch" />
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1.4fr]">
        <div>
          <span className="inline-block rounded-2xl bg-paper p-4"><Image src="/images/logo.png" alt="Accessories Shop" width={150} height={117} className="h-auto w-32" /></span>
          <p className="mt-5 max-w-xs text-sm text-paper/65">A trusted partner to the garment industry, from Ahmedabad, for over 20 years.</p>
        </div>
        <div>
          <h2 className="eyebrow !text-mustard">Products</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {RANGES.map((r) => <li key={r.slug}><Link className="text-paper/70 hover:text-paper" href={`/products/${r.slug}`}>{r.name}</Link></li>)}
          </ul>
        </div>
        <div>
          <h2 className="eyebrow !text-mustard">Talk to us</h2>
          <ul className="mt-4 space-y-3 text-sm text-paper/75">
            <li className="flex gap-3"><Phone size={17} className="shrink-0 text-mustard" /><a href={COMPANY.phoneHref} className="hover:text-paper">{COMPANY.phone}</a></li>
            <li className="flex gap-3"><Mail size={17} className="shrink-0 text-mustard" /><a href={`mailto:${COMPANY.email}`} className="hover:text-paper">{COMPANY.email}</a></li>
            <li className="flex gap-3"><MapPin size={17} className="shrink-0 text-mustard" />{COMPANY.address}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="wrap flex flex-wrap justify-between gap-2 py-5 text-xs text-paper/50">
          <p>© {new Date().getFullYear()} {COMPANY.legalName}. Owned by {COMPANY.owner}.</p>
          <Link href="/login" className="hover:text-paper">Staff login</Link>
        </div>
      </div>
    </footer>
  );
}
