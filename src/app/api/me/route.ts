import { eq } from "drizzle-orm";
import { asCustomer, favorites } from "@/db";
import { currentCustomer } from "@/lib/auth/session";

export async function GET() {
  const c = await currentCustomer();
  if (!c) return Response.json({ signedIn: false, favorites: [] }, { headers: { "cache-control": "private, no-store" } });
  const fav = await asCustomer(c.id, (tx) => tx.select({ p: favorites.productId }).from(favorites).where(eq(favorites.customerId, c.id)));
  return Response.json({ signedIn: true, name: c.name, phone: c.phone, favorites: fav.map((f) => f.p) }, { headers: { "cache-control": "private, no-store" } });
}
