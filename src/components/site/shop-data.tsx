"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { PublicDistrict } from "@/lib/catalog";

export type Brand = { instagram: string; whatsapp: string; phone: string; logoLatin: string; logoArabic: string };
type Data = { districts: PublicDistrict[]; brand: Brand; maxQty: number };
const Ctx = createContext<Data | null>(null);
export function ShopDataProvider({ children, ...v }: Data & { children: ReactNode }) { return <Ctx.Provider value={v}>{children}</Ctx.Provider>; }
export const useShopData = () => useContext(Ctx)!;
