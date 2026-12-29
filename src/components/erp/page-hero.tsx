import Image from "next/image";

/** The banner at the top of a screen: title, key numbers and the main button. */
export function PageHero({ eyebrow, title, photo, stats, action }: {
  eyebrow: string; title: string; photo: string; stats: { label: string; value: React.ReactNode; alert?: boolean }[]; action?: React.ReactNode;
}) {
  return (
    <section className="grad-navy weave relative overflow-hidden rounded-[2rem] p-6 pb-8 sm:p-8 sm:pb-9 print:hidden">
      <div className="absolute inset-y-0 right-0 hidden w-1/2 md:block">
        <Image src={photo} alt="" fill priority sizes="40vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#17233a] via-[#17233a]/60 to-[#b48c08]/25" />
      </div>
      <span aria-hidden className="absolute -top-32 -left-16 size-80 rounded-full bg-[radial-gradient(circle,rgb(210_168_12/0.3),transparent_66%)]" />
      <div className="relative">
        <p className="flex items-center gap-2 text-xs font-extrabold tracking-[0.24em] text-mustard uppercase"><span className="h-px w-8 bg-mustard" />{eyebrow}</p>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-display text-3xl font-semibold drop-shadow sm:text-4xl">{title}</h1>
          {action}
        </div>
        <div className="mt-5 flex flex-wrap gap-3 empty:hidden">
          {stats.map((s) => (
            <div key={s.label} className={`min-w-36 rounded-2xl border border-t-2 bg-gradient-to-b px-4 py-2.5 shadow-lg shadow-black/20 ${s.alert ? "border-rust from-rust/70 to-rust/35" : "border-white/10 border-t-mustard from-white/15 to-white/5"}`}>
              <p className="text-2xl font-extrabold tabular-nums">{s.value}</p>
              <p className="text-[0.68rem] font-bold text-white/70">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
      <span aria-hidden className="stitch absolute right-8 bottom-3 left-8 opacity-50" />
    </section>
  );
}

/** "3 days late", "Due today", "5 days left". */
export function dueText(due: string, now: string) {
  const days = Math.round((Date.parse(due) - Date.parse(now)) / 864e5);
  if (days < 0) return `${-days} day${days === -1 ? "" : "s"} late`;
  return days === 0 ? "Due today" : `${days} day${days === 1 ? "" : "s"} left`;
}
