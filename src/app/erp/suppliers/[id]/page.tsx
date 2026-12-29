import { MapPin, Phone, ShoppingBag, Trophy } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/erp/back-button";
import { Box } from "@/components/erp/box";
import { PageHero } from "@/components/erp/page-hero";
import { ProductPhoto } from "@/components/erp/product-photo";
import { Badge } from "@/components/erp/ui";
import { ACCESS } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { compactMoney, day, money, qty } from "@/lib/format";
import { supplierHistory } from "@/lib/lists";
import { read } from "@/lib/store";

const SHOWN = 50;

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser(ACCESS.purchases);
  const history = supplierHistory(read(), Number((await params).id));
  if (!history) notFound();
  const { party: p, state, purchases, favourites } = history;

  return (
    <div className="space-y-4">
      <BackButton otherwise="/erp/suppliers" />
      <PageHero
        eyebrow="Supplier" title={p.name} photo="/images/denim-tag.jpg"
        stats={[{ label: "Bought so far", value: compactMoney(history.spend) }, { label: "Purchases", value: purchases.length }, { label: "Delivery pending", value: history.waiting, alert: history.waiting > 0 }]}
        action={<Link href={`/erp/purchases/new?supplier=${p.id}`} className="btn-gold"><ShoppingBag size={16} /> Buy from them</Link>}
      />
      <div className="panel flex flex-wrap gap-x-6 gap-y-2 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600">
        <span className="flex items-center gap-2"><MapPin size={15} className="text-teal" />{[p.address, p.city, state].filter(Boolean).join(", ")}</span>
        {p.phone && <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="flex items-center gap-2 hover:underline"><Phone size={15} className="text-teal" />{p.phone}</a>}
        {p.contact && <span>{p.contact}</span>}
        {p.gstin && <span>GSTIN {p.gstin}</span>}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <ul className="space-y-3">
          {purchases.slice(0, SHOWN).map((o) => (
            <li key={o.id} className="panel rounded-3xl p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="mr-auto">
                  <p className="font-display text-lg font-semibold">{o.code}</p>
                  <p className="text-xs text-slate-400">Ordered {day(o.date)}{o.received && ` · received ${day(o.received)} · bill ${o.bill}`}</p>
                </div>
                <Badge status={o.status} />
                <p className="text-xl font-extrabold tabular-nums">{money(o.total)}</p>
              </div>
              <ul className="mt-3 divide-y divide-slate-100">
                {o.lines.map((l) => (
                  <li key={l.name} className="flex items-center gap-3 py-2">
                    <span className="denim relative size-10 shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={l.photo} category={l.category} sizes="40px" /></span>
                    <span className="min-w-0 flex-1 truncate text-sm font-bold">{l.name}</span>
                    <span className="text-sm font-extrabold tabular-nums">{qty(l.qty)} {l.unit} <span className="font-normal text-slate-400">@ {money(l.rate)}</span></span>
                  </li>
                ))}
              </ul>
              <Link href={`/erp/purchases/new?repeat=${o.id}`} prefetch={false} className="mt-2 inline-block text-xs font-extrabold text-teal hover:underline">Buy again</Link>
            </li>
          ))}
          {!purchases.length && <li className="panel rounded-3xl p-10 text-center text-sm text-slate-400">Nothing has been bought from this supplier yet.</li>}
          {purchases.length > SHOWN && <li className="text-center text-sm font-bold text-slate-400">The latest {SHOWN} of {purchases.length} are shown.</li>}
        </ul>
        <Box title="What we buy most" note="By value before GST" icon={Trophy}>
          <ul className="space-y-3">
            {favourites.map((f) => (
              <li key={f.name} className="flex items-center gap-3">
                <span className="denim relative size-11 shrink-0 overflow-hidden rounded-xl"><ProductPhoto photo={f.photo} category={f.category} sizes="44px" /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-extrabold">{f.name}</span><span className="text-xs text-slate-400">{qty(f.qty)} {f.unit}</span></span>
                <span className="text-sm font-extrabold tabular-nums">{compactMoney(f.value)}</span>
              </li>
            ))}
          </ul>
          {!favourites.length && <p className="text-sm text-slate-400">No purchases yet.</p>}
        </Box>
      </div>
    </div>
  );
}
