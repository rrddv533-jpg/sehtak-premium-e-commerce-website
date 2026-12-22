import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/auth";
import { adminLocale, sayIn } from "@/lib/admin/run";
import { isStaff } from "@/lib/auth/rbac";
import { readSession } from "@/lib/auth/session";
export const metadata = { title: "Sign in" };
export default async function Login() {
  const u = await readSession();
  if (u && isStaff(u.role)) redirect(u.mfaPending ? "/admin/login/verify" : "/admin");
  const L = sayIn(await adminLocale());
  return <><h1 className="mb-6">{L("Staff sign in", "دخول فريق العمل")}</h1><LoginForm /></>;
}
