import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "../globals.css";
import "./admin.css";
import { arabic, arabicDisplay, latin } from "../fonts";
import { AdminLocale } from "@/components/admin/kit";
import { adminLocale, adminPrefs } from "@/lib/admin/run";
import { readSession } from "@/lib/auth/session";
import { dirOf } from "@/lib/money";

export const metadata: Metadata = { title: { default: "SEHTAK Admin", template: "%s | SEHTAK Admin" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const l = await adminLocale(await readSession()), { theme } = await adminPrefs();
  return <html lang={l} dir={dirOf(l)} className={`${latin.variable} ${arabic.variable} ${arabicDisplay.variable}`}><body className="adm" data-theme={theme}><AdminLocale l={l}>{children}</AdminLocale></body></html>;
}
