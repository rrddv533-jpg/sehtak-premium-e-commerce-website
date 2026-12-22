import { SettingsForm, type SF } from "@/components/admin/site";
import { Panel, Status, Title } from "@/components/admin/ui";
import { staffPage } from "@/lib/admin/run";
import { mailConfigured } from "@/lib/notify";
import { PROVIDERS, usable } from "@/lib/payments";
import { loadSettings } from "@/lib/settings";

export const metadata = { title: "Settings" };
const COMMERCE: SF[] = [
  { k: "orderingEnabled", en: "Take orders on the website", ar: "استقبال الطلبات من الموقع", t: "bool", hen: "Switch off for holidays or maintenance. The website stays open.", har: "أوقفه في العطل أو الصيانة. يبقى الموقع مفتوحاً." }, { k: "chargeEachSplitDelivery", en: "Charge delivery for each part of a split order", ar: "احتساب أجرة لكل دفعة من الطلب المقسم", t: "bool" },
  { k: "leadDays", en: "Days needed before delivery", ar: "أيام التجهيز قبل التوصيل", t: "int", hen: "0 allows same-day delivery.", har: "0 يسمح بالتوصيل في اليوم نفسه." }, { k: "cutoffHour", en: "Daily cut-off hour (0–24, Baghdad)", ar: "آخر ساعة للطلب اليومي (0–24 بتوقيت بغداد)", t: "int", hen: "Later orders move one day on.", har: "الطلبات بعدها تؤجل يوماً." },
  { k: "horizonDays", en: "Customers can book this many days ahead", ar: "عدد الأيام المتاحة للحجز مقدماً", t: "int" }, { k: "minDaysBeforeExpiry", en: "Days left on a can at delivery, at least", ar: "أقل أيام متبقية للصلاحية عند التسليم", t: "int", hen: "Older cans are never assigned to an order.", har: "العلب الأقرب للانتهاء لا تُحجز لأي طلب." },
  { k: "maxQtyPerLine", en: "Most cans of one flavour per order", ar: "أقصى عدد من النكهة الواحدة لكل طلب", t: "int" }, { k: "splitDeliveryFromCans", en: "Offer two deliveries from this many cans", ar: "عرض توصيلتين ابتداءً من عدد علب", t: "int", hen: "0 switches it off.", har: "0 لإيقاف الخيار." },
  { k: "roundingIqd", en: "Round discounts to", ar: "تقريب الخصومات إلى", t: "int", opts: [["1", "1"], ["250", "250"], ["500", "500"], ["1000", "1,000"]] }, { k: "subscriptionMaxDaysPerDelivery", en: "Subscriptions: a drop lasts at most (days)", ar: "الاشتراكات: أقصى أيام تغطيها التوصيلة", t: "int", hen: "Used until the product's shelf life is entered.", har: "يُستخدم حتى إدخال مدة صلاحية المنتج." },
  { k: "subscriptionMinWeeks", en: "Shortest subscription (weeks)", ar: "أقصر اشتراك (أسابيع)", t: "int" }, { k: "subscriptionMaxWeeks", en: "Longest subscription (weeks)", ar: "أطول اشتراك (أسابيع)", t: "int" },
];
const CLUB: SF[] = [{ k: "enabled", en: "SEHTAK CLUB is open", ar: "نادي صحتك مفتوح", t: "bool", hen: "Decide the rules first: customers will see their points.", har: "حدد القواعد أولاً: سيرى الزبائن نقاطهم." }, { k: "pointsPer1000Iqd", en: "Points for each 1,000 IQD received", ar: "نقاط لكل 1,000 د.ع مستلمة", t: "int" }, { k: "referralPoints", en: "Points when an invited friend's first order is delivered", ar: "نقاط عند توصيل أول طلب لصديق مدعو", t: "int" }, { k: "birthdayPoints", en: "Birthday points", ar: "نقاط عيد الميلاد", t: "int" }];
const TRACK: SF[] = [{ k: "ga4Id", en: "Google Analytics 4 ID", ar: "معرّف Google Analytics 4", t: "text", ltr: true, hen: "Looks like G-XXXXXXX", har: "يشبه G-XXXXXXX" }, { k: "metaPixelId", en: "Meta Pixel ID", ar: "معرّف Meta Pixel", t: "text", ltr: true }, { k: "googleSiteVerification", en: "Google Search Console code", ar: "رمز Google Search Console", t: "text", ltr: true }];
export default async function SettingsPage() {
  const { L } = await staffPage("settings"), s = await loadSettings(), env = (...k: string[]) => k.every((x) => !!process.env[x]);
  const links: [string, boolean, string][] = [
    [L("Database", "قاعدة البيانات"), true, ""],
    [L("Picture storage", "تخزين الصور"), env("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"), L("Pictures are saved on this server's own disk. Connect storage before going live on Vercel.", "تُحفظ الصور على قرص الخادم. اربط التخزين قبل الإطلاق على Vercel.")],
    [L("Email", "البريد الإلكتروني"), mailConfigured(), L("Password reset emails can't be sent yet.", "لا يمكن إرسال رسائل استعادة كلمة المرور بعد.")],
    [L("Daily job", "المهمة اليومية"), env("CRON_SECRET"), L("Subscription orders and expiry write-offs must be started by hand.", "يجب تشغيل طلبات الاشتراكات وشطب المنتهي يدوياً.")],
    [L("Meta Conversions API", "Meta Conversions API"), env("META_CAPI_TOKEN") && !!s.tracking.metaPixelId, L("Optional. Reports confirmed orders to Meta, for customers who accepted tracking.", "اختياري. يرسل الطلبات المؤكدة إلى Meta لمن وافق على التتبع.")],
  ];
  return (
    <>
      <Title>{L("Settings", "الإعدادات")}</Title>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="grid gap-5"><SettingsForm group="commerce" title={L("Orders and delivery", "الطلبات والتوصيل")} init={s.commerce} fields={COMMERCE} /><SettingsForm group="loyalty" title="SEHTAK CLUB" init={s.loyalty} fields={CLUB} /></div>
        <div className="grid gap-5">
          <SettingsForm group="payments" title={L("Ways to pay", "طرق الدفع")} hint={L("A method appears to customers only when it works. Card details are never typed on this website or stored.", "لا تظهر الطريقة للزبائن إلا عندما تعمل فعلاً. لا تُكتب بيانات البطاقات في الموقع ولا تُحفظ.")} init={s.payments} fields={PROVIDERS.map((p) => ({ k: p.id, en: p.nameEn, ar: p.nameAr, t: "bool" as const, ...(usable(p) ? {} : { hen: "Not connected. Needs a merchant contract and an integration.", har: "غير مربوط. يحتاج عقد تاجر وربطاً تقنياً." }) }))} />
          <SettingsForm group="tracking" title={L("Measurement", "القياس")} hint={L("Google and Meta load only for visitors who accept. Your own visit counts under Marketing work without them.", "لا يُحمّل Google وMeta إلا لمن يوافق من الزوار. إحصاءاتك في صفحة التسويق تعمل بدونهما.")} init={s.tracking} fields={TRACK} />
          <Panel title={L("Connections", "الاتصالات")}><ul className="grid gap-4">{links.map(([k, ok, why]) => <li key={k} className="grid grid-cols-[1fr_auto] gap-x-4"><b>{k}</b><Status s={ok ? "active" : "draft"}>{ok ? L("Connected", "متصل") : L("Not set up", "غير مفعّل")}</Status>{!ok && <span className="soft col-span-2">{why}</span>}</li>)}</ul></Panel>
        </div>
      </div>
    </>
  );
}
