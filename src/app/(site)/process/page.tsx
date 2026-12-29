import type { Metadata } from "next";
import Image from "next/image";
import { Cta } from "@/components/site/cta";
import { PageHead } from "@/components/site/page-head";
import { Reveal } from "@/components/site/reveal";

export const metadata: Metadata = { title: "Process", description: "How an order moves from your artwork to delivery." };

const STEPS = [
  ["Share your requirement", "Meet our sales team or send your artwork, quantity, finish and delivery date.", "denim-tag"],
  ["Design and sample", "Our designers prepare the artwork and a sample for you to approve.", "products/pu-label-6"],
  ["Order booking", "The approved order is booked with its quantities, rates and delivery date.", "products/tags-8"],
  ["Production", "Your lot moves stage by stage, such as die making, stamping or printing, and finishing.", "products/buttons-4"],
  ["Quality check and packing", "Pieces are checked, rejected ones are removed and the good lot is packed.", "buttons"],
  ["Billing and dispatch", "Final quantities are confirmed, the bill is raised and the goods are sent.", "black-tags"],
];

export default function Process() {
  return (
    <>
      <PageHead eyebrow="Process" title="From your artwork to your garment" intro="Six clear steps, with every order tracked from booking to billing." image="/images/tags-dark.jpg" />
      <ol className="wrap space-y-16 py-20">
        {STEPS.map(([title, body, photo], i) => (
          <li key={title}>
            <Reveal className="grid items-center gap-8 md:grid-cols-2">
              <Image src={`/images/${photo}.jpg`} alt="" width={1600} height={1067} sizes="(min-width: 768px) 45vw, 90vw" className={`aspect-[3/2] rounded-3xl object-cover ${i % 2 ? "md:order-2" : ""}`} />
              <div>
                <span className="font-display text-7xl font-semibold text-mustard">{String(i + 1).padStart(2, "0")}</span>
                <h2 className="mt-2 font-display text-3xl font-semibold">{title}</h2>
                <p className="mt-3 max-w-md text-black/65">{body}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
      <Cta />
    </>
  );
}
