export type Range = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  cover: string | null; // null = no photograph yet, an illustration is drawn instead
  art?: "threads" | "weave";
  gallery: { src: string; alt: string }[];
  options: { label: string; values: string[] }[];
};

const img = (file: string) => `/images/${file}.jpg`;
const shots = (name: string, count: number, alt: string) => Array.from({ length: count }, (_, i) => ({ src: img(`products/${name}-${i + 1}`), alt: `${alt} ${i + 1}` }));

export const RANGES: Range[] = [
  {
    slug: "buttons",
    name: "Buttons",
    tagline: "Metal buttons that carry your brand",
    description:
      "Jeans and garment buttons with your name, crest or slogan struck into the metal. Our in-house designers develop the artwork and we finish each lot to match your wash and hardware.",
    cover: img("buttons"),
    gallery: [{ src: img("buttons"), alt: "Two embossed metal buttons on tan leather" }, ...shots("buttons", 8, "Branded jeans buttons")],
    options: [
      { label: "Type", values: ["Tack button", "Shank button", "Snap button", "Rivet"] },
      { label: "Finish", values: ["Antique brass", "Antique copper", "Gunmetal", "Nickel", "Matte black"] },
      { label: "Branding", values: ["Embossed", "Engraved", "Enamel fill", "Printed insert"] },
    ],
  },
  {
    slug: "metal-id",
    name: "Metal ID",
    tagline: "Badges and plates with real weight",
    description:
      "Custom metal IDs, logo plates and badges for waistbands, pockets and bags, developed from your artwork into a finished trim.",
    cover: img("metal-id"),
    gallery: [{ src: img("metal-id"), alt: "Custom metal brand plates on washed denim" }, ...shots("metal-id", 3, "Metal brand plates")],
    options: [
      { label: "Shape", values: ["Plate", "Badge", "Cut-out lettering", "Loop tab"] },
      { label: "Finish", values: ["Antique brass", "Antique copper", "Antique silver", "Gunmetal", "Gold"] },
      { label: "Fixing", values: ["Stitch holes", "Prongs", "Rivet", "Screw back"] },
    ],
  },
  {
    slug: "pu-label",
    name: "PU Label",
    tagline: "Leather-look patches, made to order",
    description:
      "PU waist patches and labels with deboss, emboss or print, in the colours that suit each collection.",
    cover: img("products/pu-label-3"),
    gallery: shots("pu-label", 12, "PU patch labels"),
    options: [
      { label: "Material", values: ["PU", "Microfibre", "Leatherette", "Jacron paper"] },
      { label: "Technique", values: ["Deboss", "Emboss", "Screen print", "Foil", "Laser"] },
      { label: "Attachment", values: ["Stitch on", "Stitch with metal trim"] },
    ],
  },
  {
    slug: "woven-label",
    name: "Woven Label",
    tagline: "Sharp lettering, woven not printed",
    description: "Woven main labels, size labels and tabs that stay legible wash after wash.",
    cover: null,
    art: "weave",
    gallery: [],
    options: [
      { label: "Weave", values: ["Damask", "Satin", "Taffeta"] },
      { label: "Fold", values: ["Straight cut", "End fold", "Centre fold", "Loop fold"] },
      { label: "Use", values: ["Main label", "Size label", "Side tab", "Wash care"] },
    ],
  },
  {
    slug: "tags",
    name: "Tags",
    tagline: "Hang tags that sell the garment",
    description:
      "Where Ashop began over twenty years ago. Printed and die-cut hang tags, booklets and tag sets, complete with strings and seals.",
    cover: img("black-tags"),
    gallery: [{ src: img("black-tags"), alt: "Black hang tags on blue" }, { src: img("tags-dark"), alt: "Navy, red and black hang tags with strings" }, { src: img("denim-tag"), alt: "Orange hang tag on a denim pocket" }, ...shots("tags", 15, "Hang tag set")],
    options: [
      { label: "Stock", values: ["Art card", "Kraft", "Textured board", "Black board"] },
      { label: "Finish", values: ["Matte lamination", "Spot UV", "Foil", "Emboss", "Die cut"] },
      { label: "Add-ons", values: ["Waxed string", "Seal tag", "Barcode and QR", "Eyelet"] },
    ],
  },
  {
    slug: "threads",
    name: "Threads",
    tagline: "Shade-matched stitching threads",
    description: "Threads for construction and contrast stitching, matched to your denim shades.",
    cover: null,
    art: "threads",
    gallery: [],
    options: [
      { label: "Fibre", values: ["Core spun", "Spun polyester", "Cotton"] },
      { label: "Use", values: ["Topstitch", "Construction", "Overlock", "Embroidery"] },
      { label: "Supply", values: ["Cones", "Shade matched lots"] },
    ],
  },
  {
    slug: "zippers",
    name: "Zippers",
    tagline: "Smooth running, built for denim",
    description: "Metal, nylon and moulded zippers with branded pullers, cut to the lengths your patterns need.",
    cover: img("products/zippers-2"),
    gallery: shots("zippers", 3, "Brass zipper on denim"),
    options: [
      { label: "Teeth", values: ["Brass", "Aluminium", "Nylon coil", "Moulded"] },
      { label: "Size", values: ["#3", "#4", "#5"] },
      { label: "Puller", values: ["Standard", "Custom branded"] },
    ],
  },
];
