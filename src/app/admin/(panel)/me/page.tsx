import { MyMfa, MyPassword } from "@/components/admin/site";
import { Panel, Title } from "@/components/admin/ui";
import { roleLabel } from "@/lib/admin/labels";
import { staffPage } from "@/lib/admin/run";

export const metadata = { title: "My account" };
export default async function Me() {
  const { u, L } = await staffPage();
  return <><Title>{L("My account", "حسابي")}</Title><p className="mb-5"><b>{u.name}</b>, {L(...roleLabel[u.role])}<br /><span className="soft ltr-iso">{u.email}</span></p><div className="grid items-start gap-5 xl:grid-cols-2"><Panel title={L("Two-step sign-in", "التحقق بخطوتين")}><MyMfa on={u.mfaEnabled} /></Panel><Panel title={L("Password", "كلمة المرور")}><MyPassword /></Panel></div></>;
}
