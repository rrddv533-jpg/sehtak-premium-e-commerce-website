import { asc, ne } from "drizzle-orm";
import { Team } from "@/components/admin/site";
import { Title } from "@/components/admin/ui";
import { db, ROLES, users } from "@/db";
import { staffPage } from "@/lib/admin/run";
import { canManageRole } from "@/lib/auth/rbac";
import { formatInstant } from "@/lib/dates";
import { localPhone } from "@/lib/phone";

export const metadata = { title: "Team" };
export default async function Users() {
  const { u, l, L } = await staffPage("users"), rows = await db.select().from(users).where(ne(users.role, "customer")).orderBy(asc(users.role), asc(users.name));
  return <><Title>{L("Team", "الفريق")}</Title><Team roles={ROLES.filter((r) => r !== "customer" && canManageRole(u.role, r))} rows={rows.map((x) => ({ id: x.id, name: x.name, email: x.email, role: x.role, phone: x.phone ? localPhone(x.phone) : "", active: x.isActive, mfa: x.mfaEnabled, last: x.lastLoginAt ? formatInstant(x.lastLoginAt, l) : L("Never", "لم يدخل بعد"), me: x.id === u.id }))} /></>;
}
