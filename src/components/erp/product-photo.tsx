import Image from "next/image";
import { Art } from "@/components/site/art";

/** A product's photo, or a drawing for the two that have none yet. Fills its (relative) parent. */
export function ProductPhoto({ photo, category, sizes }: { photo: string | null; category: string; sizes: string }) {
  // Uploaded pictures are already small, and need the sign-in cookie that the image resizer would not send.
  if (photo) return <Image src={photo} alt="" fill sizes={sizes} unoptimized={photo.startsWith("/api/")} className="object-cover" />;
  return <Art kind={category === "Threads" ? "threads" : "weave"} />;
}
