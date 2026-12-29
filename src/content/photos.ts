/** The photo shown for a product: the one uploaded for it, a cut from the client's pictures, or the standard one. */
const p = (name: string) => `/images/products/${name}.jpg`;

export const DEFAULT_PHOTO = "/images/default-product.jpg";

const BY_CODE: Record<string, string> = {
  "BTN-AB17": p("buttons-1"),
  "BTN-GM20": p("buttons-7"),
  "RVT-CU09": p("buttons-5"),
  "MID-PLT": p("metal-id-3"),
  "PUL-WST": p("pu-label-5"),
  "TAG-SET": p("tags-1"),
  "ZIP-BR45": p("zippers-1"),
};

/** Shown as a drawing: there is no photograph of these two yet. */
const DRAWN = ["WVL-MAIN", "THD-CS40"];

/** The picture standing for a whole range. No photo yet for woven labels and threads. */
export const CATEGORY_PHOTO: Record<string, string> = {
  Buttons: p("buttons-3"),
  "Metal ID": p("metal-id-2"),
  "PU Label": p("pu-label-3"),
  Tags: p("tags-9"),
  Zippers: p("zippers-2"),
};

/** null means "draw it". */
export function photoFor(item: { id: number; sku: string; photoVersion?: number }): string | null {
  if (item.photoVersion) return `/api/product-photo/${item.id}?v=${item.photoVersion}`;
  return DRAWN.includes(item.sku) ? null : (BY_CODE[item.sku] ?? DEFAULT_PHOTO);
}
