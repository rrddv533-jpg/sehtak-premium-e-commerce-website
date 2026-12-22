import Link from "next/link";
import { staffPage } from "@/lib/admin/run";
export default async function Denied() {
  const { u, L } = await staffPage();
  return <><h1 className="mb-3">{L("Not your area", "ليست ضمن صلاحياتك")}</h1><p className="mb-6">{L("Your role doesn't include this page. Ask an owner if you need it.", "دورك لا يشمل هذه الصفحة. اطلبها من المالك إذا احتجتها.")}</p><Link className="b b-main" href={u.role === "delivery_staff" ? "/admin/delivery" : "/admin"}>{L("Back", "رجوع")}</Link></>;
}
