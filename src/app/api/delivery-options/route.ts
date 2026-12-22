import { z } from "zod";
import { deliveryOptions } from "@/lib/delivery";
import { loadSettings } from "@/lib/settings";

export async function GET(req: Request) {
  const id = z.uuid().safeParse(new URL(req.url).searchParams.get("district"));
  if (!id.success) return Response.json({ error: "invalid" }, { status: 400 });
  const o = await deliveryOptions(id.data, (await loadSettings()).commerce);
  return o ? Response.json(o, { headers: { "cache-control": "no-store" } }) : Response.json({ error: "unavailable" }, { status: 404 });
}
