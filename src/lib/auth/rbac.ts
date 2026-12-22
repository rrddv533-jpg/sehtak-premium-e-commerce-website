import type { ROLES } from "@/db/schema";

export type Role = (typeof ROLES)[number];
export const PERMISSIONS = ["dashboard", "products", "orders", "payments", "inventory", "retailers", "delivery", "delivery_setup", "subscriptions", "finance", "marketing", "customers", "content", "wholesale", "settings", "users", "audit", "confidential"] as const;
export type Permission = (typeof PERMISSIONS)[number];

const MATRIX: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  administrator: PERMISSIONS,
  order_manager: ["dashboard", "orders", "payments", "customers", "subscriptions", "delivery", "delivery_setup", "wholesale"],
  inventory_manager: ["dashboard", "products", "inventory", "retailers"],
  delivery_staff: ["delivery"],
  marketing_manager: ["dashboard", "marketing", "content"],
  customer: [],
};
export const can = (role: Role, p: Permission) => MATRIX[role].includes(p);
export const isStaff = (role: Role) => role !== "customer";
/** Only an owner can create, change or remove owners. */
export const canManageRole = (actor: Role, target: Role) => can(actor, "users") && (actor === "owner" || target !== "owner");
