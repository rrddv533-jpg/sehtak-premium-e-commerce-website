import { cached } from "@/lib/cache";
import { db, settings } from "@/db";

/** Defaults double as the type definition. Every key is editable under Admin → Settings. */
export const DEFAULT_SETTINGS = {
  brand: {
    instagram: "sehtak.iq",
    whatsapp: "+9647764687700",
    phone: "+9647764687700",
    email: "",
    addressEn: "Airport Street, Baghdad, Iraq",
    addressAr: "شارع المطار، بغداد، العراق",
    logoLatin: "",
    logoArabic: "",
    logoIsTraced: true,
  },
  /** Photos used by the pages themselves. Replaced under Admin → Website content → Photos. */
  images: {
    everyday: "/media/wide-everyday.jpg", morning: "/media/life-morning.jpg", training: "/media/life-training.jpg", lectures: "/media/life-lectures.jpg", driving: "/media/car-thumb.jpg", late: "/media/life-fridge.jpg",
    baghdad: "/media/wide-baghdad.jpg", aboutStory: "/media/car-spoon.jpg", aboutVision: "/media/gal-block.jpg", share: "/media/share.jpg",
    /** Optional silent loop shown instead of the everyday photo. */
    everydayVideo: "",
  },
  commerce: {
    orderingEnabled: true,
    roundingIqd: 250,
    maxQtyPerLine: 24,
    leadDays: 1,
    cutoffHour: 20,
    horizonDays: 14,
    minDaysBeforeExpiry: 1,
    splitDeliveryFromCans: 8,
    chargeEachSplitDelivery: false,
    subscriptionMaxDaysPerDelivery: 7,
    subscriptionMinWeeks: 1,
    subscriptionMaxWeeks: 12,
  },
  payments: { cod: true, zaincash: false, asiapay: false, card: false },
  loyalty: { enabled: false, pointsPer1000Iqd: 1, referralPoints: 0, birthdayPoints: 0 },
  tracking: { ga4Id: "", metaPixelId: "", googleSiteVerification: "" },
  meta: { demo: false },
};
export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;

export async function loadSettings(): Promise<Settings> {
  const rows = await db.select().from(settings);
  const out = structuredClone(DEFAULT_SETTINGS) as Record<string, object>;
  for (const r of rows) if (r.key in out) out[r.key] = { ...out[r.key], ...(r.value as object) };
  return out as unknown as Settings;
}
/** The cache key contains the shape, so a new release never reads settings cached by an older one. */
const SHAPE = Object.values(DEFAULT_SETTINGS).flatMap((g) => Object.keys(g)).join();
export const getSettings = cached(loadSettings, ["settings", SHAPE], { tags: ["settings"], revalidate: 3600 });
