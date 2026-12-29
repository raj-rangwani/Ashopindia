export const COMPANY = {
  name: "Ashop",
  legalName: "Accessories Shop",
  owner: "Janak Navinchandra Patel",
  email: "marketing@ashopindia.com",
  phone: "+91 93740 25173",
  phoneHref: "tel:+919374025173",
  whatsappHref: "https://wa.me/919374025173",
  address: "34, New Grain Market, Opposite Anupam Cinema, Khokhara Mehmadabad, Behind Ashima Textile, Khokhra, Ahmedabad - 380008",
  stateCode: "24",
};

export const ROLES = ["admin", "manager", "sales"] as const;
export const ROLE_NAMES = { admin: "Admin", manager: "Manager", sales: "Sales Team" } as const;
export type Role = (typeof ROLES)[number];

export const LOCATIONS = { store: "Factory store", showroom: "Showroom" } as const;
export type Location = keyof typeof LOCATIONS;

export const CATEGORIES = ["Buttons", "Metal ID", "PU Label", "Woven Label", "Tags", "Threads", "Zippers"] as const;
export const RAW_CATEGORY = "Raw material";
export const UNITS = ["Pcs", "Kg", "Mtr", "Cone", "Roll", "Sheet"] as const;

/** Production stages a job passes through, by product category. */
export const STAGES: Record<string, string[]> = {
  Buttons: ["Design and sample", "Die making", "Stamping", "Plating and finish", "Assembly", "Quality check", "Packing"],
  "Metal ID": ["Design and sample", "Die making", "Casting", "Plating and finish", "Quality check", "Packing"],
  "PU Label": ["Design and sample", "Die making", "Embossing and printing", "Cutting", "Quality check", "Packing"],
  "Woven Label": ["Design and sample", "Loom setup", "Weaving", "Cutting and folding", "Quality check", "Packing"],
  Tags: ["Design and sample", "Printing", "Die cutting", "Stringing", "Quality check", "Packing"],
  Threads: ["Shade matching", "Dyeing", "Winding", "Quality check", "Packing"],
  Zippers: ["Tape dyeing", "Teeth setting", "Slider assembly", "Cutting", "Quality check", "Packing"],
};
export const stagesFor = (category: string) => STAGES[category] ?? ["Production", "Quality check", "Packing"];

export const GST_STATES: Record<string, string> = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand",
  "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura", "17": "Meghalaya",
  "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh",
  "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka",
  "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
  "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};

export const SETTING_DEFAULTS: Record<string, string> = {
  tally_company: "",
  company_gstin: "",
  voucher_type_sales: "Sales",
  voucher_type_purchase: "Purchase",
  ledger_sales: "Sales",
  ledger_purchase: "Purchase",
  ledger_round_off: "Round Off",
  company_name: COMPANY.legalName,
  company_address: COMPANY.address,
  company_phone: COMPANY.phone,
  company_email: COMPANY.email,
  bill_note: "",
  delivery_days: "15",
  due_soon_days: "3",
  purchase_wait_days: "3",
  popup_alerts: "on",
};
