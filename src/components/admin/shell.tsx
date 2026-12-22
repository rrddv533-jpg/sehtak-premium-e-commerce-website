"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { setPref, staffLogout } from "@/app/admin/actions/auth";
import { can, type Permission, type Role } from "@/lib/auth/rbac";
import { Lockup } from "../site/logo";
import { LangSwitch } from "./auth";
import { useAdmin } from "./kit";

const NAV: { href: string; en: string; ar: string; perm: Permission }[][] = [
  [{ href: "/admin", en: "Overview", ar: "نظرة عامة", perm: "dashboard" }, { href: "/admin/orders", en: "Orders", ar: "الطلبات", perm: "orders" }, { href: "/admin/delivery", en: "Delivery", ar: "التوصيل", perm: "delivery" }, { href: "/admin/subscriptions", en: "Subscriptions", ar: "الاشتراكات", perm: "subscriptions" }, { href: "/admin/customers", en: "Customers", ar: "الزبائن", perm: "customers" }],
  [{ href: "/admin/products", en: "Products", ar: "المنتجات", perm: "products" }, { href: "/admin/inventory", en: "Inventory", ar: "المخزون", perm: "inventory" }, { href: "/admin/retailers", en: "Shops", ar: "نقاط البيع", perm: "retailers" }, { href: "/admin/wholesale", en: "Wholesale", ar: "الجملة", perm: "wholesale" }],
  [{ href: "/admin/finance", en: "Finance", ar: "المالية", perm: "finance" }, { href: "/admin/marketing", en: "Marketing", ar: "التسويق", perm: "marketing" }, { href: "/admin/content", en: "Website content", ar: "محتوى الموقع", perm: "content" }],
  [{ href: "/admin/settings", en: "Settings", ar: "الإعدادات", perm: "settings" }, { href: "/admin/users", en: "Team", ar: "الفريق", perm: "users" }, { href: "/admin/audit", en: "Activity log", ar: "سجل النشاط", perm: "audit" }],
];
export function Shell({ children, role, name, unread, counts, theme, demo, nudge }: { children: ReactNode; role: Role; name: string; unread: number; counts: Record<string, number>; theme: string; demo: boolean; nudge: boolean }) {
  const { L } = useAdmin(), path = usePathname(), [open, set] = useState(false);
  useEffect(() => { set(false); }, [path]);
  const nav = (
    <nav aria-label={L("Dashboard", "لوحة التحكم")} className="grid gap-4 px-3">
      {NAV.map((g) => g.filter((i) => can(role, i.perm))).filter((g) => g.length).map((g, k) => <ul key={k} className="grid gap-0.5 not-first:border-t not-first:border-[#292929] not-first:pt-4">{g.map((i) => { const on = i.href === "/admin" ? path === i.href : path.startsWith(i.href), n = counts[i.href]; return <li key={i.href}><Link href={i.href} aria-current={on ? "page" : undefined} className="flex min-h-11 items-center justify-between rounded px-3 lg:min-h-9 font-semibold transition-colors">{L(i.en, i.ar)}{n > 0 && <span className="grid min-w-6 place-items-center rounded bg-[#f7f7f5] px-1.5 text-[0.82rem] font-bold text-[#080808] tabular-nums">{n}</span>}</Link></li>; })}</ul>)}
    </nav>
  );
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <aside className={`side no-print fixed inset-0 z-50 flex-col overflow-y-auto pb-6 lg:sticky lg:top-0 lg:flex lg:h-dvh ${open ? "flex" : "hidden"}`}>
        <div className="flex h-16 shrink-0 items-center justify-between px-6"><Link href="/admin" aria-label="SEHTAK"><Lockup className="h-5 text-[#f7f7f5]" /></Link><button type="button" className="min-h-11 px-2 font-semibold lg:hidden" onClick={() => set(false)}>{L("Close", "إغلاق")}</button></div>
        <div className="flex-1 pt-3">{nav}</div>
        <div className="mt-4 grid gap-0.5 px-6 text-[0.92rem]"><Link href="/admin/me" className="py-1.5 font-semibold">{name}</Link><button type="button" className="py-1.5 text-start" onClick={() => setPref("theme", theme === "dark" ? "light" : "dark")}>{theme === "dark" ? L("Light mode", "الوضع الفاتح") : L("Dark mode", "الوضع الداكن")}</button><LangSwitch className="py-1.5 text-start" /><a href="/" target="_blank" className="py-1.5">{L("Open the website", "فتح الموقع")}</a><button type="button" className="py-1.5 text-start" onClick={() => staffLogout()} data-testid="staff-signout">{L("Sign out", "تسجيل الخروج")}</button></div>
      </aside>
      <div className="min-w-0">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-(--line) bg-(--bg) px-4 lg:hidden"><button type="button" className="b !min-h-10" aria-expanded={open} onClick={() => set(true)} data-testid="admin-menu">{L("Menu", "القائمة")}</button><Lockup className="h-4" /><Link href="/admin/notifications" className="b !min-h-10">{L("Alerts", "التنبيهات")}{unread > 0 && ` ${unread}`}</Link></header>
        {demo && <p className="no-print border-b border-(--line) bg-(--wash) px-4 py-2 text-[0.92rem] font-semibold lg:px-8" data-testid="admin-demo">{L("Sample data. Nothing here is a real order, customer or payment.", "بيانات تجريبية. لا توجد هنا طلبات أو زبائن أو مدفوعات حقيقية.")}</p>}
        {nudge && <p className="no-print border-b border-(--line) px-4 py-2 text-[0.92rem] lg:px-8">{L("Your account can see money and customer details.", "حسابك يطّلع على الأموال وبيانات الزبائن.")} <Link href="/admin/me" className="link font-semibold">{L("Turn on two-step sign-in", "فعّل التحقق بخطوتين")}</Link></p>}
        <main id="main" className="px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
