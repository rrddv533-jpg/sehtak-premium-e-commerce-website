/** An error whose message is safe and useful to show to staff, in both languages. */
export class UserError extends Error { constructor(public en: string, public ar: string) { super(en); } }

const CHECKS: Record<string, [string, string]> = {
  districts_active_configured: ["Set a delivery fee and at least one delivery day before opening this area.", "حدد أجرة التوصيل ويوم توصيل واحد على الأقل قبل فتح المنطقة."],
  retailers_publish_verified: ["Verify the shop and add its map coordinates before publishing it.", "تحقق من نقطة البيع وأضف إحداثياتها قبل نشرها."],
  variants_sale_below_price: ["The sale price has to be lower than the normal price.", "سعر التخفيض يجب أن يكون أقل من السعر العادي."],
  variants_price_positive: ["The price has to be more than zero.", "السعر يجب أن يكون أكبر من صفر."],
  batches_dates: ["The expiry date has to be after the production date.", "تاريخ الانتهاء يجب أن يكون بعد تاريخ الإنتاج."],
  batches_qty: ["That quantity would leave less stock than customers have already ordered.", "هذه الكمية تجعل المخزون أقل من الطلبات المحجوزة."],
  discount_value: ["A percentage has to be between 1 and 100, and a fixed discount more than zero.", "النسبة بين 1 و100، والمبلغ الثابت أكبر من صفر."],
};
type Pg = { code?: string; constraint_name?: string };
/** Turns database constraint failures into plain language. Anything unexpected stays generic and is logged. */
export function explain(e: unknown): { en: string; ar: string } {
  if (e instanceof UserError) return { en: e.en, ar: e.ar };
  const pg = ((e as { cause?: Pg })?.cause ?? e) as Pg;
  if (pg?.code === "23505") return { en: "That already exists. Use a different name or code.", ar: "هذا موجود مسبقاً. استخدم اسماً أو رمزاً آخر." };
  if (pg?.code === "23503") return { en: "This is still used by other records, so it can't be removed. Switch it off instead.", ar: "مرتبط بسجلات أخرى ولا يمكن حذفه. أوقفه بدلاً من ذلك." };
  if (pg?.code === "23514") { const m = CHECKS[pg.constraint_name ?? ""]; if (m) return { en: m[0], ar: m[1] }; return { en: "One of the values isn't allowed.", ar: "إحدى القيم غير مسموحة." }; }
  if ((e as Error)?.name === "Forbidden" || (e as Error)?.message?.startsWith("You do not have permission")) return { en: "You don't have permission to do this.", ar: "ليست لديك صلاحية لهذا الإجراء." };
  console.error(e);
  return { en: "Something went wrong. Nothing was changed.", ar: "حدث خلل. لم يتغير أي شيء." };
}
