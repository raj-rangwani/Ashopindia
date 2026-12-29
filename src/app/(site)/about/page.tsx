import type { Metadata } from "next";
import Image from "next/image";
import { Cta } from "@/components/site/cta";
import { PageHead } from "@/components/site/page-head";
import { Reveal } from "@/components/site/reveal";
import { COMPANY } from "@/lib/constants";

export const metadata: Metadata = { title: "About us", description: "Over 20 years of garment accessories from Ahmedabad, Gujarat." };

export default function About() {
  return (
    <>
      <PageHead eyebrow="About us" title="Over twenty years of getting the small things right" intro="Ashop is a garment accessories maker in Ahmedabad, Gujarat." image="/images/metal-id.jpg" />
      <section className="wrap grid gap-12 py-20 lg:grid-cols-[1.2fr_1fr]">
        <Reveal className="space-y-5 text-lg leading-relaxed text-black/75">
          <p className="font-display text-3xl leading-snug text-ink">Established over 20 years ago in Ahmedabad, Ashop has emerged as a leading provider of top-quality garment accessories.</p>
          <p>What began as a humble venture specializing in tags and labels has since evolved into a comprehensive solution for all garment accessory needs.</p>
          <p>At Ashop, we take pride in our commitment to excellence and innovation. With a dedicated team of skilled in-house designers and state-of-the-art production facilities, we are equipped to meet the unique requirements of each client.</p>
          <p>Our extensive range of products, including buttons, metal IDs, threads and zippers, reflects our dedication to offering diverse and high-quality solutions to our customers.</p>
          <p>Beyond providing exceptional products, we strive to deliver outstanding customer service. Our goal is to ensure that every interaction with Ashop is seamless, leaving our clients with a positive experience.</p>
        </Reveal>
        <Reveal className="space-y-4">
          <Image src="/images/black-tags.jpg" alt="Black hang tags" width={2000} height={1333} sizes="(min-width: 1024px) 40vw, 90vw" className="rounded-3xl" />
          <div className="rounded-3xl bg-teal p-8 text-paper">
            <p className="eyebrow !text-mustard-soft">Our mission</p>
            <p className="mt-3 font-display text-2xl">To be a trusted partner in the garment industry, offering superior quality, innovative designs and unparalleled service to our valued clients worldwide.</p>
            <p className="mt-6 text-sm text-paper/75">{COMPANY.owner}, Owner</p>
          </div>
        </Reveal>
      </section>
      <Cta />
    </>
  );
}
