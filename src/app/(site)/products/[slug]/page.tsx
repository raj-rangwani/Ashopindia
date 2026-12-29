import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Art } from "@/components/site/art";
import { Cta } from "@/components/site/cta";
import { Gallery } from "@/components/site/gallery";
import { PageHead } from "@/components/site/page-head";
import { Reveal } from "@/components/site/reveal";
import { RANGES } from "@/content/catalog";

type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  return RANGES.find((r) => r.slug === slug);
};

export const dynamicParams = false;
export const generateStaticParams = () => RANGES.map((r) => ({ slug: r.slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const range = await find(params);
  return range ? { title: range.name, description: range.description } : {};
}

export default async function RangePage({ params }: Props) {
  const range = await find(params);
  if (!range) notFound();
  return (
    <>
      <PageHead eyebrow={range.name} title={range.tagline} intro={range.description} image={range.cover ?? undefined} />
      <section className="wrap grid gap-4 py-16 md:grid-cols-3">
        {range.options.map((o, i) => (
          <Reveal key={o.label} delay={i * 90} className="rounded-3xl bg-sand p-7">
            <h2 className="font-display text-2xl font-semibold">{o.label}</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {o.values.map((v) => <li key={v} className="rounded-full bg-paper px-3.5 py-1.5 text-sm font-semibold">{v}</li>)}
            </ul>
          </Reveal>
        ))}
      </section>
      <section className="wrap">
        {range.gallery.length ? <Gallery photos={range.gallery} /> : (
          <div className="grid overflow-hidden rounded-3xl bg-sand md:grid-cols-2">
            <div className="min-h-72"><Art kind={range.art!} /></div>
            <div className="flex flex-col justify-center p-8">
              <h2 className="font-display text-3xl font-semibold">Made to your shade and artwork</h2>
              <p className="mt-3 text-black/65">Tell us what you need and we will share samples for your approval.</p>
              <Link href={`/contact?interest=${encodeURIComponent(range.name)}`} className="btn-dark mt-6 self-start">Request samples</Link>
            </div>
          </div>
        )}
        <div className="mt-10 flex flex-wrap items-center gap-2">
          <Link href={`/contact?interest=${encodeURIComponent(range.name)}`} className="btn-gold mr-3">Enquire about {range.name}</Link>
          {RANGES.filter((r) => r.slug !== range.slug).map((r) => <Link key={r.slug} href={`/products/${r.slug}`} className="rounded-full border border-black/15 px-4 py-2 text-sm font-bold hover:bg-ink hover:text-paper">{r.name}</Link>)}
        </div>
      </section>
      <Cta />
    </>
  );
}
