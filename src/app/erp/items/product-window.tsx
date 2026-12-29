"use client";

import { ImagePlus, Trash2, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { saveItem } from "@/app/erp/actions";
import { ActionForm } from "@/components/erp/action-form";
import { ProductPhoto } from "@/components/erp/product-photo";
import { DEFAULT_PHOTO } from "@/content/photos";
import { CATEGORIES, RAW_CATEGORY } from "@/lib/constants";
import { money, qty } from "@/lib/format";
import type { Row } from "./catalogue";

/**
 * Makes any picture 800 x 600 and small enough to save quickly. The whole picture is kept:
 * where its shape differs, a soft copy of it fills the sides.
 */
async function shrink(file: File) {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");
  const [w, h] = [800, 600];
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, w, h);
  const draw = (scale: number) =>
    pen.drawImage(picture, (w - picture.width * scale) / 2, (h - picture.height * scale) / 2, picture.width * scale, picture.height * scale);
  pen.filter = "blur(28px) brightness(0.9)";
  draw(Math.max(w / picture.width, h / picture.height) * 1.15);
  pen.filter = "none";
  draw(Math.min(w / picture.width, h / picture.height));
  picture.close();
  let quality = 0.84;
  let data = canvas.toDataURL("image/jpeg", quality);
  while (data.length > 390_000 && quality > 0.3) data = canvas.toDataURL("image/jpeg", (quality -= 0.12));
  return data;
}

type Props = { units: string[]; product?: Row; canEdit: boolean; onClose: () => void; onSaved: (name: string) => void };

/** A window in the middle of the screen to add, change or look at one product. */
export function ProductWindow({ product, canEdit, onClose, onSaved, units }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  const close = () => dialog.current?.close();
  const title = !canEdit ? product!.name : product ? "Edit Product" : "Add Product";

  return (
    <dialog
      ref={dialog} onClose={onClose} aria-label={title}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      className="m-auto w-[min(96vw,46rem)] overflow-hidden rounded-3xl bg-white p-0 text-left text-base font-normal text-ink shadow-2xl backdrop:bg-denim/65 open:animate-rise"
    >
      <header className="grad-navy weave flex items-center justify-between gap-4 border-b-2 border-mustard px-5 py-4">
        <div className="min-w-0">
          <p className="text-[0.65rem] font-extrabold tracking-[0.24em] text-mustard uppercase">{product ? `${product.category} · ${product.sku}` : "New product"}</p>
          <h2 className="truncate font-display text-2xl font-semibold">{title}</h2>
        </div>
        <button type="button" onClick={close} aria-label="Close" className="shrink-0 rounded-full bg-white/10 p-2 hover:bg-white/25"><X size={18} /></button>
      </header>
      {canEdit ? <ProductForm units={units} product={product} onCancel={close} onSaved={(name) => { onSaved(name); close(); }} /> : <ProductView product={product!} />}
    </dialog>
  );
}

function ProductForm({ product, onCancel, onSaved, units }: { units: string[]; product?: Row; onCancel: () => void; onSaved: (name: string) => void }) {
  const [category, setCategory] = useState<string>(product?.category ?? CATEGORIES[0]);
  const [name, setName] = useState(product?.name ?? "");
  const [chosen, setChosen] = useState("");
  const [removed, setRemoved] = useState(false);
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);
  const raw = category === RAW_CATEGORY;
  // What the product will show after saving; removing an upload brings back the picture it had without one.
  const picture = !product ? DEFAULT_PHOTO : removed ? product.standard : product.picture;
  const canRemove = !!chosen || (!!product?.uploaded && !removed);

  const choose = async (file?: File) => {
    if (!file) return;
    setProblem("");
    try {
      setChosen(await shrink(file));
      setRemoved(false);
    } catch {
      setProblem("This file cannot be opened as a picture. Choose a JPG or PNG photo.");
    }
  };

  return (
    <ActionForm action={saveItem} onOk={() => onSaved(name.trim())} className="flex max-h-[calc(90dvh-5.5rem)] flex-col [&>p]:px-5 [&>p:not(:empty)]:pb-3">
      <div className="grid gap-5 overflow-y-auto p-5 md:grid-cols-[16rem_1fr]">
        <div>
          <p className="label">Photo <span className="font-normal text-slate-400">(optional)</span></p>
          <label
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files[0]); }}
            className={`group denim relative block aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-2xl ring-2 ring-offset-2 transition focus-within:ring-mustard ${over ? "ring-mustard" : "ring-transparent hover:ring-mustard/60"}`}
          >
            {/* A picture just chosen is still in the browser, so it is shown as it is. */}
            {chosen
              ? <Image src={chosen} alt="Chosen photo" fill unoptimized className="object-cover" />
              : <ProductPhoto photo={picture} category={category} sizes="16rem" />}
            <span className="absolute top-2 right-2 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-ink shadow-lg transition group-hover:bg-mustard">
              <ImagePlus size={14} /> {canRemove ? "Change photo" : "Add photo"}
            </span>
            <input type="file" accept="image/*" className="sr-only" aria-label="Choose a photo" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {canRemove && (
            <button type="button" onClick={() => { setChosen(""); setRemoved(!!product?.uploaded); }} className="mt-2 flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-rust">
              <Trash2 size={13} /> Remove photo
            </button>
          )}
          <p className={`mt-2 text-xs ${problem ? "font-bold text-rust" : "text-slate-400"}`}>{problem || "Click or drop a picture here. Without one, the standard picture is shown."}</p>
          <input type="hidden" name="photo" value={chosen} />
          {removed && <input type="hidden" name="remove_photo" value="1" />}
          {product && <input type="hidden" name="sku" value={product.sku} />}
        </div>

        <div className="grid grid-cols-2 content-start gap-3">
          <label className="col-span-2"><span className="label">Product name *</span>
            <input name="name" className="input" required maxLength={120} autoFocus={!product} value={name} onChange={(e) => setName(e.target.value)} placeholder="Antique brass button 17 mm" />
          </label>
          <label><span className="label">Category *</span>
            <select name="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              {[...CATEGORIES, RAW_CATEGORY].map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label><span className="label">Sold by *</span>
            <select name="unit" className="input" defaultValue={product?.unit ?? "Pcs"}>{units.map((u) => <option key={u}>{u}</option>)}</select>
          </label>
          <label key={raw ? "buy" : "sell"}><span className="label">{raw ? "Buying price" : "Selling price"} (₹) *</span>
            <input name={raw ? "purchase_price" : "sale_price"} type="number" step="0.01" min="0" required className="input" placeholder="0.00"
              defaultValue={(raw ? product?.purchasePrice : product?.salePrice) || ""} />
          </label>
          <label><span className="label">GST %</span><input name="gst_rate" type="number" step="0.01" min="0" max="40" className="input" defaultValue={product?.gstRate ?? 18} /></label>
          <label className={product ? "" : "col-span-2"}><span className="label">HSN code <span className="font-normal text-slate-400">(optional)</span></span>
            <input name="hsn" className="input" maxLength={20} defaultValue={product?.hsn} />
          </label>
          {product && (
            <label><span className="label">Warn when stock is below</span><input name="reorder_level" type="number" step="0.01" min="0" className="input" defaultValue={product.reorderLevel} /></label>
          )}
        </div>
      </div>
      <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 px-5 py-4">
        <button type="button" onClick={onCancel} className="rounded-full px-5 py-2.5 text-sm font-extrabold text-slate-500 hover:bg-slate-100">Cancel</button>
        <button className="btn-gold">{product ? "Save Changes" : "Add Product"}</button>
      </div>
    </ActionForm>
  );
}

/** What a sales person sees: the picture and the facts needed to sell it. */
function ProductView({ product: p }: { product: Row }) {
  const facts = [
    ["Selling price", `${money(p.salePrice)} / ${p.unit}`], ["In stock", `${qty(p.store + p.showroom)} ${p.unit}`], ["In showroom", `${qty(p.showroom)} ${p.unit}`],
    ["In factory", `${qty(p.store)} ${p.unit}`], ["GST", `${p.gstRate}%`], ["HSN code", p.hsn || "-"],
  ];
  return (
    <div className="grid max-h-[calc(90dvh-5.5rem)] gap-5 overflow-y-auto p-5 md:grid-cols-[18rem_1fr]">
      <span className="denim relative block aspect-[4/3] w-full overflow-hidden rounded-2xl"><ProductPhoto photo={p.picture} category={p.category} sizes="18rem" /></span>
      <dl className="grid grid-cols-2 content-start gap-2.5">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-slate-100 px-3 py-2"><dt className="text-[0.65rem] font-bold text-slate-400">{label}</dt><dd className="text-sm font-extrabold">{value}</dd></div>
        ))}
      </dl>
    </div>
  );
}
