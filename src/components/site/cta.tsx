import Link from "next/link";
import { COMPANY } from "@/lib/constants";

export function Cta() {
  return (
    <section className="wrap py-20">
      <div className="relative overflow-hidden rounded-[2rem] bg-mustard px-6 py-14 text-center sm:px-12">
        <div className="stitch absolute inset-x-6 top-4 opacity-60 [filter:brightness(0)]" />
        <h2 className="mx-auto max-w-2xl font-display text-4xl font-semibold sm:text-5xl">Have artwork ready? Let us turn it into hardware.</h2>
        <p className="mx-auto mt-4 max-w-lg">Share your design, quantity and finish. Our team will come back with options and samples.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/contact" className="btn-dark">Send an enquiry</Link>
          <a href={COMPANY.whatsappHref} className="btn-line" target="_blank" rel="noreferrer">WhatsApp us</a>
        </div>
        <div className="stitch absolute inset-x-6 bottom-4 opacity-60 [filter:brightness(0)]" />
      </div>
    </section>
  );
}
