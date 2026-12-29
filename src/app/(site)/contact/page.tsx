import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHead } from "@/components/site/page-head";
import { COMPANY } from "@/lib/constants";
import { EnquiryForm } from "./form";

export const metadata: Metadata = { title: "Contact us", description: "Call, email or visit Ashop in Khokhra, Ahmedabad." };

export default function Contact() {
  const cards = [
    [Phone, "Call", COMPANY.phone, COMPANY.phoneHref],
    [MessageCircle, "WhatsApp", COMPANY.phone, COMPANY.whatsappHref],
    [Mail, "Email", COMPANY.email, `mailto:${COMPANY.email}`],
    [MapPin, "Visit", COMPANY.address, `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(COMPANY.address)}`],
  ] as const;
  return (
    <>
      <PageHead eyebrow="Contact" title="Let us talk about your next collection" intro="Send your requirement or reach us directly." image="/images/black-tags.jpg" />
      <section className="wrap grid gap-10 py-16 lg:grid-cols-[1fr_1.3fr]">
        <ul className="space-y-3">
          {cards.map(([Icon, label, value, href]) => (
            <li key={label}>
              <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="flex gap-4 rounded-2xl bg-sand p-5 transition hover:bg-mustard-soft">
                <span className="h-fit rounded-full bg-ink p-3 text-paper"><Icon size={18} /></span>
                <span><span className="eyebrow">{label}</span><span className="mt-1 block font-bold break-words">{value}</span></span>
              </a>
            </li>
          ))}
        </ul>
        <Suspense><EnquiryForm /></Suspense>
      </section>
    </>
  );
}
