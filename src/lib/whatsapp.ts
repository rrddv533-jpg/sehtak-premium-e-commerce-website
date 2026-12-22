import { formatDate } from "./dates";
import { formatIQD, type Locale } from "./money";
import { localPhone } from "./phone";

export type WaOrder = {
  number: string; locale: Locale; name: string; phone: string;
  districtNameEn: string; districtNameAr: string; neighborhood: string; street: string; house: string; landmark: string;
  lat: number | null; lng: number | null; deliveryDate: string; slotLabel: string; notes: string;
  subtotalIqd: number; boxDiscountIqd: number; codeDiscountIqd: number; discountCode: string | null; deliveryFeeIqd: number; totalIqd: number;
  splitDates: { date: string; cans: number }[];
  items: { nameEn: string; nameAr: string; qty: number; boxLabel: string | null }[];
};

const LRM = "\u200e";

/** Builds the confirmation text from the stored order, never from what the browser sent. */
export function orderMessage(o: WaOrder): string {
  const ar = o.locale === "ar", l = o.locale, t = (en: string, arabic: string) => (ar ? arabic : en);
  const discount = o.boxDiscountIqd + o.codeDiscountIqd;
  const lines: (string | null)[] = [
    t("Hello SEHTAK,", "مرحباً صحتك،"), "",
    t("I'd like to confirm this order:", "أرغب بتأكيد الطلب التالي:"), "",
    `${t("Order number", "رقم الطلب")}: ${LRM}#${o.number}`, "",
    t("Products:", "المنتجات:"),
    ...o.items.map((i) => `- ${LRM}${ar ? i.nameAr : i.nameEn}${LRM} × ${i.qty}${i.boxLabel ? ` (${i.boxLabel})` : ""}`), "",
    `${t("Subtotal", "المجموع")}: ${formatIQD(o.subtotalIqd, l)}`,
    discount ? `${t("Discount", "الخصم")}${o.discountCode ? ` (${LRM}${o.discountCode}${LRM})` : ""}: ${formatIQD(discount, l)}` : null,
    `${t("Delivery", "أجور التوصيل")}: ${o.deliveryFeeIqd ? formatIQD(o.deliveryFeeIqd, l) : t("Free", "مجاني")}`,
    `${t("Total", "المبلغ الكلي")}: ${formatIQD(o.totalIqd, l)}`, "",
    `${t("Name", "الاسم")}: ${o.name}`,
    `${t("Phone", "رقم الهاتف")}: ${LRM}${localPhone(o.phone)}`,
    `${t("Area", "المنطقة")}: ${ar ? o.districtNameAr : o.districtNameEn}`,
    `${t("Address", "العنوان")}: ${[o.neighborhood, o.street, o.house].filter(Boolean).join(ar ? "، " : ", ")}`,
    `${t("Nearest landmark", "أقرب نقطة دالة")}: ${o.landmark}`,
    o.lat != null && o.lng != null ? `${t("Map pin", "الموقع")}: https://maps.google.com/?q=${o.lat},${o.lng}` : null,
    `${t("Delivery time", "وقت التوصيل")}: ${formatDate(o.deliveryDate, l, { weekday: "long", day: "numeric", month: "long" })}${o.slotLabel ? ` — ${LRM}${o.slotLabel}` : ""}`,
    ...(o.splitDates.length > 1 ? [`${t("Split delivery", "توصيل على دفعات")}: ${o.splitDates.map((s) => `${formatDate(s.date, l)} (${s.cans})`).join(" / ")}`] : []),
    o.notes ? `${t("Notes", "ملاحظات")}: ${o.notes}` : null, "",
    `${t("Payment: cash on delivery", "طريقة الدفع: عند الاستلام")}`, "",
    t("Thank you.", "شكراً لكم."),
  ];
  return lines.filter((x) => x !== null).join("\n");
}
