/** Shown the moment a menu item is clicked, while the screen is being prepared. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse space-y-5">
      <div className="h-40 rounded-[2rem] bg-slate-200" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-3xl bg-slate-200/70" />)}</div>
      <div className="h-72 rounded-3xl bg-slate-200/50" />
    </div>
  );
}
