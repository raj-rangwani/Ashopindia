import { ArrowRight } from "lucide-react";
import Link from "next/link";

/** A card with a tinted heading strip: icon, title and, where useful, a link to the full screen. */
export function Box({ title, note, icon: Icon, href, link = "View all", tools, children, className = "" }: {
  title: string; note?: string; icon: React.ComponentType<{ size?: number }>; href?: string; link?: string; tools?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`panel flex min-w-0 flex-col overflow-hidden rounded-3xl ${className}`}>
      <div className="flex flex-wrap items-center gap-3 border-b border-teal/10 bg-teal-soft/70 px-4 py-3">
        <span className="grad-navy flex size-9 shrink-0 items-center justify-center rounded-full"><Icon size={17} /></span>
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold">{title}</h2>
          {note && <p className="text-[0.7rem] text-slate-500">{note}</p>}
        </div>
        <div className="ml-auto flex items-center gap-3">
          {tools}
          {href && <Link href={href} className="flex items-center gap-1 text-xs font-extrabold text-teal underline-offset-4 hover:underline">{link} <ArrowRight size={13} /></Link>}
        </div>
      </div>
      <div className="flex-1 p-4">{children}</div>
    </section>
  );
}
