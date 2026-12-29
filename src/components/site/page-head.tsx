import Image from "next/image";

export function PageHead({ eyebrow, title, intro, image }: { eyebrow: string; title: string; intro: string; image?: string }) {
  return (
    <section className="denim relative overflow-hidden text-paper">
      {image && <><Image src={image} alt="" fill priority sizes="100vw" className="object-cover" /><div className="absolute inset-0 bg-gradient-to-r from-denim via-denim/80 to-denim/25" /></>}
      <div className="wrap relative py-20 sm:py-28">
        <p className="eyebrow animate-rise !text-mustard">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl animate-rise font-display text-4xl font-semibold sm:text-6xl">{title}</h1>
        <p className="mt-5 max-w-xl animate-rise text-lg text-paper/80 [animation-delay:120ms]">{intro}</p>
      </div>
      <div className="stitch relative" />
    </section>
  );
}
