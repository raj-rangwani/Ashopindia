import { ArrowRight, Gem, PenTool, ShieldCheck, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Cta } from "@/components/site/cta";
import { Hero } from "@/components/site/hero";
import { RangeCard } from "@/components/site/range-card";
import { Reveal } from "@/components/site/reveal";
import { RANGES } from "@/content/catalog";

const STRENGTHS = [
  [PenTool, "In-house design", "Our designers develop your logo and idea into a trim that can be manufactured."],
  [Gem, "Finish that lasts", "Plating, printing and embossing chosen to suit the garment and its wash."],
  [ShieldCheck, "Checked at each stage", "Every lot is followed from sample to packing, with quality checked before dispatch."],
  [Truck, "One partner, all trims", "Order the full set for a collection together, matched and delivered."],
] as const;

export default function Home() {
  const layout = ["lg:col-span-4", "lg:col-span-2", "lg:col-span-2", "lg:col-span-2", "lg:col-span-2", "lg:col-span-3", "lg:col-span-3"];
  const order = ["buttons", "metal-id", "tags", "pu-label", "woven-label", "zippers", "threads"];
  const names = RANGES.map((r) => r.name);
  return (
    <>
      <Hero />
      <div className="overflow-hidden bg-ink py-4 text-paper" aria-hidden>
        <div className="flex w-max animate-marquee">
          {[0, 1].map((n) => (
            <ul key={n} className="flex shrink-0">
              {[...names, ...names].map((name, i) => <li key={i} className="flex items-center gap-8 pr-8 font-display text-2xl italic">{name}<span className="size-2 rotate-45 bg-mustard" /></li>)}
            </ul>
          ))}
        </div>
      </div>

      <section className="wrap py-20">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Our product range</p>
            <h2 className="mt-2 max-w-xl font-display text-4xl font-semibold sm:text-5xl">Every trim your garment needs</h2>
          </div>
          <Link href="/products" className="flex items-center gap-2 text-sm font-bold text-teal">View all products <ArrowRight size={16} /></Link>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {order.map((slug, i) => (
            <Reveal key={slug} delay={(i % 3) * 90} className={`h-80 lg:h-96 ${layout[i]}`}>
              <RangeCard range={RANGES.find((r) => r.slug === slug)!} sizes={i === 0 ? "66vw" : undefined} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-sand py-20">
        <div className="wrap grid items-center gap-12 lg:grid-cols-2">
          <Reveal className="relative pr-10 pb-16">
            <Image src="/images/buttons.jpg" alt="Embossed metal buttons on leather" width={1600} height={1024} sizes="(min-width: 1024px) 45vw, 90vw" className="rounded-3xl" />
            <Image src="/images/tags-dark.jpg" alt="Hang tags with strings and seals" width={2000} height={1333} sizes="30vw" className="absolute right-0 bottom-0 w-3/5 rounded-2xl border-8 border-sand" />
          </Reveal>
          <Reveal>
            <p className="eyebrow">About Ashop</p>
            <h2 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">Started with tags and labels. Grown into the full trim box.</h2>
            <p className="mt-5 text-black/70">
              For over 20 years in Ahmedabad, Ashop has supplied garment makers with top-quality accessories. Skilled in-house designers and modern production facilities let us meet the particular requirements of each client.
            </p>
            <dl className="mt-8 grid grid-cols-3 gap-4">
              {[["20+", "Years of work"], ["7", "Product ranges"], ["100%", "Made to your artwork"]].map(([n, label]) => (
                <div key={label}><dt className="font-display text-5xl font-semibold text-teal">{n}</dt><dd className="mt-1 text-xs font-bold text-black/55">{label}</dd></div>
              ))}
            </dl>
            <Link href="/about" className="btn-dark mt-8">Read our story</Link>
          </Reveal>
        </div>
      </section>

      <section className="wrap py-20">
        <Reveal><p className="eyebrow">Why brands work with us</p></Reveal>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STRENGTHS.map(([Icon, title, body], i) => (
            <Reveal key={title} delay={i * 90}>
              <div className="stitch mb-5" />
              <Icon className="text-teal" size={30} strokeWidth={1.6} />
              <h3 className="mt-4 font-display text-2xl font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-black/65">{body}</p>
            </Reveal>
          ))}
        </div>
      </section>
      <Cta />
    </>
  );
}
