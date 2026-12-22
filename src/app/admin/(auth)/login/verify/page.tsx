import { redirect } from "next/navigation";
import { VerifyForm } from "@/components/admin/auth";
import { adminLocale, sayIn } from "@/lib/admin/run";
import { readSession } from "@/lib/auth/session";
export const metadata = { title: "Verify" };
export default async function Verify() {
  const u = await readSession();
  if (!u?.mfaPending) redirect("/admin/login");
  const L = sayIn(await adminLocale(u));
  return <><h1 className="mb-6">{L("One more step", "خطوة أخيرة")}</h1><VerifyForm /></>;
}
