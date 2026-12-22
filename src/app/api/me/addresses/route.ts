import { desc, eq } from "drizzle-orm";
import { addresses, asCustomer } from "@/db";
import { currentCustomer } from "@/lib/auth/session";

export async function GET() {
  const c = await currentCustomer();
  const rows = c ? await asCustomer(c.id, (tx) => tx.select({ id: addresses.id, label: addresses.label, districtId: addresses.districtId, neighborhood: addresses.neighborhood, street: addresses.street, landmark: addresses.landmark, house: addresses.house, isDefault: addresses.isDefault }).from(addresses).where(eq(addresses.customerId, c.id)).orderBy(desc(addresses.isDefault))) : [];
  return Response.json(rows, { headers: { "cache-control": "private, no-store" } });
}
