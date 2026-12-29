import type { Metadata } from "next";
import { Cta } from "@/components/site/cta";
import { PageHead } from "@/components/site/page-head";
import { RangeCard } from "@/components/site/range-card";
import { Reveal } from "@/components/site/reveal";
import { RANGES } from "@/content/catalog";

export const metadata: Metadata = { title: "Products", description: "Buttons, metal IDs, PU and woven labels, tags, threads and zippers." };

export default function Products() {
  return (
    <>
      <PageHead eyebrow="Products" title="Seven ranges, one standard" intro="Choose a range to see finishes, materials and recent work." image="/images/buttons.jpg" />
      <section className="wrap grid gap-4 pt-16 sm:grid-cols-2 lg:grid-cols-3">
        {RANGES.map((r, i) => <Reveal key={r.slug} delay={(i % 3) * 90} className="h-96"><RangeCard range={r} /></Reveal>)}
      </section>
      <Cta />
    </>
  );
}
