import type { ReactNode } from "react";
import { LangSwitch } from "@/components/admin/auth";
import { Lockup } from "@/components/site/logo";
export default function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="grid min-h-dvh place-items-center p-5"><div className="w-full max-w-sm"><Lockup className="mb-10 h-8" /><div className="panel p-6">{children}</div><div className="mt-5"><LangSwitch /></div></div></main>;
}
