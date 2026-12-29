import type { Role } from "./constants.ts";

/**
 * Which roles (besides admin) may open each screen.
 * Manager runs the business. The sales team only records sales: orders, stock sales, its customers and the price list.
 * Sales people see their own entries only (see mine()).
 */
export const ACCESS = {
  dashboard: ["manager", "sales"],
  orders: ["manager", "sales"],
  newOrder: ["manager", "sales"],
  sale: ["manager", "sales"],
  parties: ["manager", "sales"],
  items: ["manager", "sales"],
  production: ["manager"],
  purchases: ["manager"],
  inventory: ["manager"],
  stockChange: ["manager"],
  billing: ["manager"],
  editItem: ["manager"],
  enquiries: ["manager"],
  reports: ["manager"],
  daily: ["manager"],
  stockHistory: ["manager"],
  alerts: ["manager", "sales"],
  settings: [],
} satisfies Record<string, Role[]>;

export const can = (role: Role, area: keyof typeof ACCESS) => role === "admin" || (ACCESS[area] as Role[]).includes(role);

/** Whether this user may see a record entered by `ownerId`. */
export const mine = (user: { id: number; role: Role }, ownerId: number | null) => user.role !== "sales" || ownerId === user.id;
