/** The shape of the local data. */
import type { Location, Role } from "./constants.ts";

export type User = { id: number; name: string; email: string; passwordHash: string; role: Role; active: boolean };
export type Party = {
  id: number; kind: "customer" | "supplier"; name: string; contact: string; phone: string; email: string;
  address: string; city: string; stateCode: string; gstin: string;
};
export type Item = {
  id: number; sku: string; name: string; kind: "finished" | "raw"; category: string; unit: string; hsn: string;
  gstRate: number; salePrice: number; purchasePrice: number; reorderLevel: number;
  /** Set when a picture has been uploaded (the picture itself is kept apart); changes each time it is replaced. */
  photoVersion?: number;
};
export type StockMove = { id: number; itemId: number; location: Location; qty: number; reason: string; ref: string; userId: number | null; at: string };
export type Purchase = {
  id: number; code: string; supplierId: number; status: "ordered" | "received" | "cancelled"; billNo: string;
  orderDate: string; receivedDate: string | null; notes: string; createdBy: number | null;
  lines: { itemId: number; qty: number; rate: number; gstRate: number }[];
};
export type OrderLine = { id: number; itemId: number; note: string; qty: number; rate: number; gstRate: number; billedQty: number };
export type Order = {
  id: number; code: string; customerId: number; salespersonId: number | null; orderDate: string; dueDate: string;
  status: "new" | "in_production" | "ready" | "billed" | "cancelled"; priority: "normal" | "urgent"; notes: string; lines: OrderLine[];
};
export type Stage = {
  id: number; seq: number; name: string; status: "pending" | "active" | "done";
  goodQty: number | null; rejectedQty: number | null; note: string; doneBy: number | null; doneAt: string | null;
};
export type Job = {
  id: number; code: string; orderId: number; lineId: number; status: "open" | "done" | "cancelled";
  plannedQty: number; producedQty: number; stages: Stage[];
};
export type Invoice = {
  id: number; code: string; kind: "order" | "counter"; orderId: number | null; customerId: number; date: string;
  taxable: number; tax: number; total: number; tallyVoucherNo: string; createdBy: number | null;
  lines: { itemId: number; orderLineId: number | null; qty: number; rate: number; gstRate: number }[];
};
export type TallyJob = {
  id: number; type: "sales" | "purchase"; refId: number; status: "queued" | "sending" | "done" | "failed" | "check";
  voucherNo: string; masterId: string; error: string; attempts: number; lockedAt: string | null;
};
export type Activity = { id: number; userId: number | null; entity: "order" | "purchase" | "invoice" | "item" | "party" | "stock" | "user" | "settings"; entityId: number; action: string; at: string };
export type Enquiry = {
  id: number; name: string; company: string; phone: string; email: string; interest: string; message: string;
  handled: boolean; at: string;
};

/** Raise this when saved data from an older version can no longer be used. */
export const DATA_VERSION = 4;

export type Store = {
  version: number;
  /** Last number issued per record type, so codes are never reused. */
  seq: Record<string, number>;
  settings: Record<string, string>;
  users: User[];
  parties: Party[];
  items: Item[];
  stockMoves: StockMove[];
  purchases: Purchase[];
  orders: Order[];
  jobs: Job[];
  invoices: Invoice[];
  tallyJobs: TallyJob[];
  activity: Activity[];
  enquiries: Enquiry[];
  /** Choice lists an administrator has changed; see config.ts. */
  lists?: Record<string, string[]>;
};
