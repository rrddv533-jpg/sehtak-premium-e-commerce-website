import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Register, SignIn } from "@/components/account/auth-forms";
import { Dashboard } from "@/components/account/dashboard";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { fill, getDict, pick } from "@/content";
import { addresses, asCustomer, db, discountCodes, favorites, loyaltyLedger, orderItems, orders, subscriptionDeliveries, subscriptionItems, subscriptionPlans, subscriptions } from "@/db";
import { currentCustomer } from "@/lib/auth/session";
import { getCatalog } from "@/lib/catalog";
import { baghdadDate } from "@/lib/dates";
import { formatIQD, type Locale } from "@/lib/money";
import { localPhone } from "@/lib/phone";
import { earliestDate } from "@/lib/schedule";
import { siteUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: PageProps<"/[locale]/account">): Promise<Metadata> {
  return { title: (await getDict((await params).locale as Locale))["nav.account"], robots: { index: false, follow: false } };
}

export default async function Account({ params, searchParams }: PageProps<"/[locale]/account">) {
  const l = (await params).locale as Locale, ar = l === "ar", q = await searchParams;
  const [d, c, products, s] = await Promise.all([getDict(l), currentCustomer(), getCatalog(l), getSettings()]);
  const dict = pick(d, ["acc", "checkout", "status", "sub", "subs", "box"]);
  if (!c) {
    const reg = q.mode === "register", next = typeof q.next === "string" ? q.next : undefined;
    return <I18nProvider dict={dict}><PageHead title={d[reg ? "acc.registerTitle" : "acc.signinTitle"]} /><div data-tone="light" className="wrap min-h-[50vh] border-t-2 bg-paper py-10 pb-28 lg:py-14">{reg ? <Register next={next} invite={s.loyalty.enabled && s.loyalty.referralPoints > 0 ? (typeof q.ref === "string" ? q.ref.slice(0, 8) : "") : undefined} /> : <SignIn next={next} />}</div></I18nProvider>;
  }
  const today = baghdadDate(), firstEditable = earliestDate(s.commerce);
  // Everything personal is read through row-level security as this customer.
  const own = await asCustomer(c.id, async (tx) => {
    const os = await tx.select().from(orders).where(eq(orders.customerId, c.id)).orderBy(desc(orders.createdAt)).limit(50);
    const ss = await tx.select().from(subscriptions).where(eq(subscriptions.customerId, c.id)).orderBy(desc(subscriptions.createdAt));
    return {
      os, ss, items: os.length ? await tx.select().from(orderItems).where(inArray(orderItems.orderId, os.map((o) => o.id))) : [],
      mix: ss.length ? await tx.select().from(subscriptionItems).where(inArray(subscriptionItems.subscriptionId, ss.map((x) => x.id))) : [],
      next: ss.length ? await tx.select().from(subscriptionDeliveries).where(and(inArray(subscriptionDeliveries.subscriptionId, ss.map((x) => x.id)), sql`${subscriptionDeliveries.deliverOn} >= ${today}`, inArray(subscriptionDeliveries.status, ["scheduled", "skipped", "ordered"]))).orderBy(asc(subscriptionDeliveries.deliverOn)) : [],
      adr: await tx.select().from(addresses).where(eq(addresses.customerId, c.id)).orderBy(desc(addresses.isDefault), asc(addresses.createdAt)),
      fav: await tx.select({ p: favorites.productId }).from(favorites).where(eq(favorites.customerId, c.id)),
      points: await tx.select({ n: sql<number>`coalesce(sum(${loyaltyLedger.points}), 0)::int` }).from(loyaltyLedger).where(eq(loyaltyLedger.customerId, c.id)),
    };
  });
  const [codes, plans] = await Promise.all([
    // Offers reach only customers who agreed to receive them.
    c.marketingConsent ? db.select().from(discountCodes).where(and(eq(discountCodes.isActive, true), eq(discountCodes.showInAccount, true), or(isNull(discountCodes.startsAt), sql`${discountCodes.startsAt} <= now()`), or(isNull(discountCodes.endsAt), gt(discountCodes.endsAt, new Date())), or(isNull(discountCodes.maxUses), sql`${discountCodes.uses} < ${discountCodes.maxUses}`))) : [],
    db.select().from(subscriptionPlans),
  ]);
  return (
    <I18nProvider dict={dict}>
      <PageHead title={fill(d["acc.hello"], { name: c.name.split(" ")[0] })} size="d-lg" />
      <Dashboard name={c.name} phone={localPhone(c.phone)} consent={c.marketingConsent} products={products} points={s.loyalty.enabled ? own.points[0].n : null} invite={s.loyalty.enabled && s.loyalty.referralPoints > 0 && c.referralCode ? `${siteUrl()}/${l}/account?mode=register&ref=${c.referralCode}` : null}
        orders={own.os.map((o) => ({ id: o.id, number: o.number, token: o.publicToken, status: o.status, date: baghdadDate(o.createdAt), total: o.totalIqd, items: own.items.filter((i) => i.orderId === o.id).map((i) => ({ variantId: i.variantId, name: ar ? i.nameAr : i.nameEn, qty: i.qty })) }))}
        subs={own.ss.map((x) => { const plan = plans.find((p) => p.id === x.planId); return { id: x.id, number: x.number, plan: plan ? (ar ? plan.nameAr : plan.nameEn) : x.planName, status: x.status, cansPerWeek: x.cansPerWeek, days: x.deliveryDays, endDate: x.endDate, weekly: x.weeklyIqd, renewalRequested: !!x.renewalRequestedAt, mix: own.mix.filter((m) => m.subscriptionId === x.id).map((m) => ({ variantId: m.variantId, qty: m.qtyPerWeek })), address: { neighborhood: x.neighborhood, street: x.street, landmark: x.landmark, house: x.house }, next: own.next.filter((n) => n.subscriptionId === x.id).slice(0, 6).map((n) => ({ id: n.id, deliverOn: n.deliverOn, cans: n.cans, status: n.status, locked: n.status === "ordered" || n.deliverOn < firstEditable })) }; })}
        addresses={own.adr} favourites={products.filter((p) => own.fav.some((f) => f.p === p.id))}
        codes={codes.map((k) => ({ code: k.code, text: k.kind === "percent" ? `\u200e−${k.value}%` : k.kind === "fixed" ? `\u200e−${formatIQD(k.value, l)}` : `${d["cart.delivery"]}: ${d["common.free"]}` }))} />
    </I18nProvider>
  );
}
