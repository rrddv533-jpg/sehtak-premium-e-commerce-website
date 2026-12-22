/* Launch data taken from the brand brief and the printed SEHTAK label.
   Anything the brand has not supplied is left empty, never estimated. */
import { existsSync, readFileSync } from "node:fs";

export const LABEL_SOURCE = "Printed SEHTAK back label (supplied artwork)";
export const FRONT_SOURCE = "Printed SEHTAK front label (supplied artwork)";

const labelLine = { en: "OAT · MILK · WHEY · DATES · NO ADDED SUGAR", ar: "شوفان · حليب · واي · تمر · بدون سكر مضاف" };
const storage = { en: "Keep refrigerated at 4–8 °C.", ar: "يُحفظ مبرداً بين 4–8 °م." };

export const PRODUCTS = [
  {
    slug: "chocolate-malt", sku: "STK-MALT-230", status: "active", sort: 1, featured: true, tagColor: "#6e4340", scene: "graphite", sceneImage: "/media/tex-cocoa.jpg", image: "/media/pack-chocolate-malt.webp",
    en: { name: "Chocolate Malt", subtitle: "Protein pudding", description: "Deep chocolate with a warm malt finish. Thick enough to hold a spoon." },
    ar: { name: "شوكولاتة مالت", subtitle: "بودينغ بروتين", description: "شوكولاتة غنية بلمسة مالت دافئة. قوامها كثيف يوقف الملعقة." },
    // The back label shows 341 kcal, which matches the figure printed on the Chocolate Malt can.
    nutrition: { source: LABEL_SOURCE, servingSizeG: 230, servingsPerContainer: 1, calories: 341, proteinG: 25.1, carbsG: 44, fiberG: 4, fatG: 7.2, saturatedFatG: 4.2 },
  },
  {
    slug: "banana-cream", sku: "STK-BANA-230", status: "active", sort: 2, featured: true, tagColor: "#f7a54a", scene: "cream", sceneImage: "/media/tex-banana.jpg", image: "/media/pack-banana-cream.webp",
    en: { name: "Banana Cream", subtitle: "Protein pudding", description: "Soft, ripe and mellow. The gentle one, with the same 25 grams." },
    ar: { name: "كريمة الموز", subtitle: "بودينغ بروتين", description: "ناعمة وهادئة بطعم الموز الناضج. الألطف بين النكهات، وبنفس الـ25 غراماً." },
    nutrition: { source: FRONT_SOURCE, servingSizeG: 230, servingsPerContainer: 1, proteinG: 25 },
  },
  {
    slug: "choco-coco", sku: "STK-COCO-230", status: "active", sort: 3, featured: true, tagColor: "#74a58c", scene: "charcoal", sceneImage: "/media/tex-coco.jpg", image: "/media/pack-choco-coco.webp",
    en: { name: "Choco Coco", subtitle: "Protein pudding", description: "Chocolate meets coconut. Dark first, bright after." },
    ar: { name: "شوكو كوكو", subtitle: "بودينغ بروتين", description: "شوكولاتة تلتقي بجوز الهند. تبدأ غامقة وتنتهي منعشة." },
    nutrition: { source: FRONT_SOURCE, servingSizeG: 230, servingsPerContainer: 1, proteinG: 25 },
  },
  {
    // Named in the brief, but no pack artwork or label has been supplied yet, so it stays a draft.
    slug: "chocolate-dream", sku: "STK-DREAM", status: "draft", sort: 4, featured: false, tagColor: "#292929", scene: "graphite", sceneImage: null, image: null,
    en: { name: "Chocolate Dream", subtitle: "Protein pudding", description: "" },
    ar: { name: "حلم الشوكولاتة", subtitle: "بودينغ بروتين", description: "" },
    nutrition: null,
  },
] as const;
export const SHARED = { labelLine, storage };

export const INGREDIENTS = [
  { slug: "oats", nameEn: "Oats", nameAr: "شوفان", noteEn: "For body and a slow, steady bite.", noteAr: "يعطي القوام والامتلاء.", image: "/media/ing-oats.jpg" },
  { slug: "milk", nameEn: "Milk", nameAr: "حليب", noteEn: "For a clean, cold creaminess.", noteAr: "لقوام كريمي بارد ونظيف.", image: "/media/ing-milk.jpg" },
  { slug: "whey", nameEn: "Whey protein", nameAr: "بروتين مصل الحليب", noteEn: "Where most of the protein comes from.", noteAr: "المصدر الأساسي للبروتين.", image: "/media/ing-whey.jpg" },
  { slug: "dates", nameEn: "Dates", nameAr: "تمر", noteEn: "Sweetness the Iraqi way.", noteAr: "حلاوة على الطريقة العراقية.", image: "/media/ing-dates.jpg" },
] as const;

export const ALLERGENS = [
  { code: "milk", nameEn: "Milk", nameAr: "الحليب", noteEn: "including whey", noteAr: "بما فيه مصل الحليب" },
  { code: "gluten", nameEn: "Gluten", nameAr: "الغلوتين", noteEn: "from oats", noteAr: "من الشوفان" },
] as const;

/** slug, English, Arabic, side of the Tigris, priority, approximate centre for the demo map */
export const DISTRICTS: [string, string, string, "karkh" | "rusafa", boolean][] = [
  ["al-mansour", "Al-Mansour", "المنصور", "karkh", true],
  ["al-yarmouk", "Al-Yarmouk", "اليرموك", "karkh", true],
  ["al-dawoodi", "Al-Dawoodi", "الداودي", "karkh", true],
  ["hay-al-jameaa", "Hay Al-Jameaa", "حي الجامعة", "karkh", true],
  ["hay-al-adel", "Hay Al-Adel", "حي العدل", "karkh", true],
  ["hay-al-khadra", "Hay Al-Khadra", "حي الخضراء", "karkh", true],
  ["al-amriya", "Al-Amriya", "العامرية", "karkh", true],
  ["hay-al-jihad", "Hay Al-Jihad", "حي الجهاد", "karkh", true],
  ["al-jadriya", "Al-Jadriya", "الجادرية", "rusafa", true],
  ["al-kadhimiya", "Al-Kadhimiya", "الكاظمية", "karkh", true],
  ["al-atifiyah", "Al-Atifiyah", "العطيفية", "karkh", true],
  ["al-harithiya", "Al-Harithiya", "الحارثية", "karkh", true],
  ["al-qadisiyah", "Al-Qadisiyah", "القادسية", "karkh", true],
  ["al-mamoun", "Al-Mamoun", "المأمون", "karkh", true],
  ["al-mutanabbi", "Al-Mutanabbi", "المتنبي", "rusafa", false],
  ["zayouna", "Zayouna", "زيونة", "rusafa", false],
];

/** Shops to prepare as unpublished drafts: [name, Arabic name, area, Arabic area, district slug or null].
    Unconfirmed shop names stay out of this public code, so they are read from scripts/retailers.private.json,
    which git ignores. Without that file the store simply starts with no shops. */
type RetailerDraft = [string, string, string, string, string | null];
const RETAILERS_FILE = "scripts/retailers.private.json";
export const RETAILERS: RetailerDraft[] = existsSync(RETAILERS_FILE) ? JSON.parse(readFileSync(RETAILERS_FILE, "utf8")) : [];

export const PLANS = [
  { slug: "starter", nameEn: "Starter", nameAr: "البداية", blurbEn: "A can every other day or so.", blurbAr: "علبة كل يومين تقريباً.", cansPerWeek: 3, sort: 1, isFeatured: false },
  { slug: "active", nameEn: "Active", nameAr: "النشيط", blurbEn: "One for every working day.", blurbAr: "علبة لكل يوم دوام.", cansPerWeek: 5, sort: 2, isFeatured: true },
  { slug: "performance", nameEn: "Performance", nameAr: "الأداء", blurbEn: "One a day. No gaps.", blurbAr: "علبة كل يوم. بدون انقطاع.", cansPerWeek: 7, sort: 3, isFeatured: false },
  { slug: "custom", nameEn: "Custom", nameAr: "على مزاجك", blurbEn: "You set the number.", blurbAr: "أنت تحدد العدد.", cansPerWeek: null, sort: 4, isFeatured: false },
] as const;

export const FAQS: [string, string, string, string, string][] = [
  ["product", "What is SEHTAK?", "شنو صحتك؟", "A refrigerated protein pudding, ready to eat from the can. Each can is 230 g, give or take 5 g.", "بودينغ بروتين مبرد وجاهز للأكل من العلبة. وزن العلبة 230 غ، زائد أو ناقص 5 غ."],
  ["product", "How much protein is in a can?", "كم غرام بروتين بالعلبة؟", "25 g, as printed on the front of the can. The product page has the full panel for every flavour we've confirmed.", "25 غ كما هو مطبوع على واجهة العلبة. وتجد القيم الكاملة في صفحة كل نكهة تم تأكيدها."],
  ["product", "What's in it?", "شنو مكوناته؟", "Oats, milk, whey protein and dates. The ingredient list on your can is always the final word.", "شوفان وحليب وبروتين مصل الحليب وتمر. وقائمة المكونات المطبوعة على علبتك هي المرجع دائماً."],
  ["product", "Does it contain allergens?", "هل يحتوي على مسببات حساسية؟", "Yes. It contains milk, including whey, and gluten from oats. If you have an allergy, read the can and ask us before you order.", "نعم. يحتوي على الحليب بما فيه مصل الحليب، والغلوتين من الشوفان. إذا كانت لديك حساسية، اقرأ العلبة واسألنا قبل الطلب."],
  ["product", "How should I store it?", "كيف أحفظه؟", "In the fridge, at 4–8 °C.", "في الثلاجة بين 4 و8 °م."],
  ["delivery", "Where do you deliver?", "وين توصلون؟", "To selected neighborhoods in Baghdad. Check yours on the delivery areas page. If we're not there yet, send us a request.", "إلى مناطق محددة في بغداد. تأكد من منطقتك في صفحة مناطق التوصيل، وإذا ما وصلناها بعد أرسل لنا طلباً."],
  ["delivery", "How much is delivery?", "كم أجور التوصيل؟", "It depends on your district. You'll see the exact fee in your cart as soon as you choose where you are.", "تختلف حسب المنطقة. يظهر المبلغ في سلتك بمجرد اختيار منطقتك."],
  ["orders", "How do I pay?", "كيف أدفع؟", "Cash on delivery, in Iraqi dinar.", "نقداً عند الاستلام بالدينار العراقي."],
  ["orders", "Is my order confirmed when WhatsApp opens?", "هل يتأكد طلبي عند فتح واتساب؟", "Not yet. Your order is saved, and we confirm it once we've replied to your message.", "ليس بعد. طلبك محفوظ، ونؤكده بعد الرد على رسالتك."],
  ["orders", "Can I order without an account?", "أگدر أطلب بدون حساب؟", "Yes. An account just makes reordering faster and lets you manage a subscription.", "نعم. الحساب يسهّل إعادة الطلب ويتيح لك إدارة الاشتراك."],
  ["subscriptions", "How do subscriptions work?", "كيف تعمل الاشتراكات؟", "Choose how many cans you want each week, your flavours and your days. We call to confirm, then deliver in small, fresh drops. You pay cash each time.", "اختار عدد العلب أسبوعياً والنكهات والأيام. نتصل للتأكيد، ثم نوصل على دفعات طازجة صغيرة، وتدفع نقداً كل مرة."],
  ["subscriptions", "Can I pause or cancel?", "أگدر أوقف أو ألغي؟", "Yes, from your account. Pausing moves your remaining deliveries, so you don't lose them.", "نعم، من حسابك. الإيقاف المؤقت يؤجل التوصيلات المتبقية حتى لا تخسرها."],
];

const en = (s: string) => s.trim();
export const POLICIES = [
  { slug: "privacy", en: { title: "Privacy policy", body: en(`
SEHTAK sells refrigerated protein snacks in Baghdad, Iraq. This policy explains what we collect when you use this website and why.

## What we collect
- Your name, phone number and delivery address, so we can deliver your order.
- Your email address, if you create an account.
- Your location, only if you tap the button to share it.
- Order and subscription history.

## What we use it for
We use your details to deliver orders, answer you, manage subscriptions and keep our accounts. We send offers only if you agreed to receive them, and you can stop them at any time.

## Who sees it
Our staff and the person delivering your order. When you choose to send your order on WhatsApp, that message is handled under WhatsApp's own terms. We don't sell your information.

## Cookies
We use one cookie to keep you signed in and one to remember your language. Analytics tools load only if you allow them.

## Your choices
You can change your details, stop offers or delete your account from your account page. To ask about your information, use the contact page.`) },
    ar: { title: "سياسة الخصوصية", body: en(`
تبيع صحتك سناكات بروتين مبردة في بغداد، العراق. توضح هذه السياسة البيانات التي نجمعها عند استخدامك للموقع وسبب جمعها.

## ما الذي نجمعه
- الاسم ورقم الهاتف وعنوان التوصيل، لتوصيل طلبك.
- البريد الإلكتروني، إذا أنشأت حساباً.
- موقعك الجغرافي، فقط إذا ضغطت على زر مشاركته.
- سجل الطلبات والاشتراكات.

## كيف نستخدمها
نستخدم بياناتك لتوصيل الطلبات والرد عليك وإدارة الاشتراكات وتنظيم حساباتنا. لا نرسل العروض إلا بموافقتك، ويمكنك إيقافها في أي وقت.

## من يطّلع عليها
موظفونا والشخص المسؤول عن توصيل طلبك. وعندما تختار إرسال طلبك عبر واتساب، تخضع الرسالة لشروط واتساب. نحن لا نبيع بياناتك.

## ملفات تعريف الارتباط
نستخدم ملفاً واحداً لإبقائك مسجلاً للدخول وآخر لحفظ لغتك. ولا تعمل أدوات التحليل إلا بموافقتك.

## خياراتك
يمكنك تعديل بياناتك أو إيقاف العروض أو حذف حسابك من صفحة الحساب. وللاستفسار عن بياناتك، استخدم صفحة التواصل.`) } },
  { slug: "terms", en: { title: "Terms and conditions", body: en(`
These terms apply when you order from the SEHTAK website.

## Orders
Placing an order sends us a request. Your order is confirmed when we tell you so. If something is unavailable, or a price was shown in error, we'll contact you before delivering anything.

## Prices and payment
Prices are in Iraqi dinar. Delivery fees are shown before you place your order. Payment is cash on delivery.

## Subscriptions
Subscriptions start after we confirm them with you. You pay for each delivery when it arrives. Subscriptions don't renew by themselves.

## Our products
SEHTAK products contain milk and gluten. Always read the label on the can. Information on this website isn't medical or dietary advice.

## Contact
SEHTAK, Airport Street, Baghdad, Iraq.`) },
    ar: { title: "الشروط والأحكام", body: en(`
تسري هذه الشروط عند الطلب من موقع صحتك.

## الطلبات
إرسال الطلب هو طلب شراء، ويصبح مؤكداً عند إبلاغك بذلك. إذا كان أحد المنتجات غير متوفر أو ظهر سعر بالخطأ، نتواصل معك قبل التوصيل.

## الأسعار والدفع
الأسعار بالدينار العراقي، وتظهر أجور التوصيل قبل إرسال الطلب. الدفع نقداً عند الاستلام.

## الاشتراكات
يبدأ الاشتراك بعد تأكيده معك. تدفع قيمة كل توصيلة عند وصولها، ولا يتجدد الاشتراك تلقائياً.

## منتجاتنا
تحتوي منتجات صحتك على الحليب والغلوتين. اقرأ ملصق العلبة دائماً. المعلومات في هذا الموقع ليست نصيحة طبية أو غذائية.

## التواصل
صحتك، شارع المطار، بغداد، العراق.`) } },
  { slug: "refunds", en: { title: "Delivery and refunds", body: en(`
## Delivery
We deliver to selected districts in Baghdad on the days shown at checkout. Someone needs to be available to receive the order, because the product must go straight into a fridge.

## When your order arrives
Check the cans before the driver leaves. If a can is damaged, open or past its date, don't accept it, and tell us right away.

## Refunds
If we delivered something wrong or damaged, we'll replace it or refund you. Because SEHTAK is refrigerated food, we can't take back cans that were delivered in good condition.

## Cancelling
You can cancel free of charge until your order leaves for delivery. Message us on WhatsApp with your order number.`) },
    ar: { title: "التوصيل والاسترجاع", body: en(`
## التوصيل
نوصل إلى مناطق محددة في بغداد في الأيام الظاهرة عند إتمام الطلب. يجب أن يكون هناك من يستلم الطلب، لأن المنتج يحتاج إلى الثلاجة مباشرة.

## عند وصول الطلب
افحص العلب قبل مغادرة السائق. إذا كانت العلبة متضررة أو مفتوحة أو منتهية الصلاحية، لا تستلمها وأبلغنا فوراً.

## الاسترجاع
إذا وصلك منتج خاطئ أو متضرر، نستبدله أو نعيد المبلغ. ولأن صحتك غذاء مبرد، لا يمكننا استرجاع العلب التي سُلّمت بحالة جيدة.

## الإلغاء
يمكنك إلغاء الطلب مجاناً قبل خروجه للتوصيل. راسلنا على واتساب مع رقم الطلب.`) } },
];

export const GALLERY = [
  ["/media/gal-palm.jpg", "Banana Cream in palm-leaf shadow", "كريمة الموز بظل سعف النخيل"],
  ["/media/car-thumb.jpg", "Chocolate Malt on the road", "شوكولاتة مالت على الطريق"],
  ["/media/gal-block.jpg", "Two flavours on concrete blocks", "نكهتان على كتل خرسانية"],
  ["/media/car-spoon.jpg", "A spoonful of Chocolate Malt", "ملعقة من شوكولاتة مالت"],
  ["/media/life-training.jpg", "After training", "بعد التمرين"],
  ["/media/life-fridge.jpg", "Three flavours in the fridge", "ثلاث نكهات في الثلاجة"],
] as const;
