/* Payment methods share one interface, so a provider can be added without touching checkout,
   orders or finance. Only cash on delivery is implemented. The others are declared so the
   dashboard can explain what they need; none of them is ever offered to a customer until an
   adapter exists, its credentials are present and an administrator switches it on.
   Card numbers must always be typed on the provider's own hosted page. This app has no field,
   column or log for them, and none may be added. */
export type PaymentId = "cod" | "zaincash" | "asiapay" | "card";
export type StartedPayment = { redirectUrl: string; reference: string };
export type PaymentResult = { reference: string; orderNumber: string; amountIqd: number; paid: boolean };
export interface PaymentProvider {
  id: PaymentId;
  nameEn: string; nameAr: string;
  /** Environment variables the adapter needs. */
  requires: string[];
  /** Opens a hosted payment page. Absent for cash. */
  start?(o: { number: string; amountIqd: number; returnUrl: string }): Promise<StartedPayment>;
  /** Verifies the provider's signature. The browser's own return is never trusted. */
  verify?(req: Request): Promise<PaymentResult>;
}
export const PROVIDERS: PaymentProvider[] = [
  { id: "cod", nameEn: "Cash on delivery", nameAr: "الدفع نقداً عند الاستلام", requires: [] },
  { id: "zaincash", nameEn: "ZainCash", nameAr: "زين كاش", requires: ["ZAINCASH_MERCHANT_ID", "ZAINCASH_SECRET", "ZAINCASH_MSISDN"] },
  { id: "asiapay", nameEn: "AsiaPay", nameAr: "آسيا باي", requires: ["ASIAPAY_MERCHANT_ID", "ASIAPAY_SECRET"] },
  { id: "card", nameEn: "Bank cards", nameAr: "البطاقات المصرفية", requires: ["CARD_GATEWAY_KEY", "CARD_GATEWAY_SECRET"] },
];
/** Cash, or a provider with a finished adapter and all its credentials. */
export const usable = (p: PaymentProvider) => p.id === "cod" || (!!p.start && !!p.verify && p.requires.every((k) => !!process.env[k]));
