import { sql } from "drizzle-orm";
import {
  boolean, check, date, index, integer, jsonb, numeric, pgEnum, pgTable, primaryKey, real,
  smallint, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

/* Money is always an integer number of Iraqi dinars. Business dates are plain
   DATE values in Asia/Baghdad; instants are TIMESTAMPTZ. */

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp({ withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());
const ts = () => timestamp({ withTimezone: true });
const dec = () => numeric({ precision: 9, scale: 2, mode: "number" });

export const ROLES = ["owner", "administrator", "order_manager", "inventory_manager", "delivery_staff", "marketing_manager", "customer"] as const;
export const ORDER_STATUSES = ["awaiting_confirmation", "confirmed", "preparing", "out_for_delivery", "delivered", "cancelled", "returned"] as const;
export const PIPELINE = ["new", "contacted", "meeting_scheduled", "sample_requested", "negotiation", "approved", "rejected", "active_partner"] as const;
export const EXPENSE_CATEGORIES = ["ingredients", "packaging", "production", "delivery", "advertising", "employees", "rent_utilities", "other"] as const;

export const roleEnum = pgEnum("user_role", ROLES);
export const localeEnum = pgEnum("locale", ["en", "ar"]);
export const productStatusEnum = pgEnum("product_status", ["draft", "active", "archived"]);
export const orderStatusEnum = pgEnum("order_status", ORDER_STATUSES);
export const paymentStatusEnum = pgEnum("payment_status", ["unpaid", "partial", "paid", "refunded"]);
export const batchStatusEnum = pgEnum("batch_status", ["available", "quarantined", "expired", "depleted"]);
export const movementEnum = pgEnum("movement_type", ["produced", "sale", "retailer_out", "retailer_return", "customer_return", "damaged", "expired", "waste", "adjustment"]);
export const subscriptionStatusEnum = pgEnum("subscription_status", ["requested", "active", "paused", "cancel_requested", "cancelled", "completed"]);
export const subDeliveryStatusEnum = pgEnum("subscription_delivery_status", ["scheduled", "skipped", "ordered", "delivered", "cancelled"]);
export const pipelineEnum = pgEnum("wholesale_status", PIPELINE);
export const discountKindEnum = pgEnum("discount_kind", ["percent", "fixed", "free_delivery"]);
export const expenseEnum = pgEnum("expense_category", EXPENSE_CATEGORIES);
export const mediaKindEnum = pgEnum("media_kind", ["image", "texture", "spin", "video"]);
export const retailerTermsEnum = pgEnum("retailer_terms", ["consignment", "purchase"]);

/* ---------------------------------------------------------------- identity */

export const users = pgTable("users", {
  id: id(),
  email: text().notNull(),
  passwordHash: text().notNull(),
  role: roleEnum().notNull().default("customer"),
  name: text().notNull(),
  phone: text(),
  locale: localeEnum().notNull().default("ar"),
  isActive: boolean().notNull().default(true),
  mfaSecret: text(),
  mfaEnabled: boolean().notNull().default(false),
  recoveryCodes: jsonb().$type<string[]>().notNull().default([]),
  lastLoginAt: ts(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("users_email_unique").on(sql`lower(${t.email})`)]);

export const sessions = pgTable("sessions", {
  tokenHash: text().primaryKey(),
  userId: uuid().notNull().references(() => users.id, { onDelete: "cascade" }),
  mfaPending: boolean().notNull().default(false),
  expiresAt: ts().notNull(),
  ip: text(),
  userAgent: text(),
  createdAt: createdAt(),
}, (t) => [index().on(t.userId), index().on(t.expiresAt)]);

export const passwordResets = pgTable("password_resets", {
  tokenHash: text().primaryKey(),
  userId: uuid().notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: ts().notNull(),
  usedAt: ts(),
  createdAt: createdAt(),
});

export const customers = pgTable("customers", {
  id: id(),
  userId: uuid().references(() => users.id, { onDelete: "set null" }),
  name: text().notNull(),
  phone: text().notNull(),
  email: text(),
  notes: text(),
  marketingConsent: boolean().notNull().default(false),
  marketingConsentAt: ts(),
  birthday: date(),
  referralCode: text().unique(),
  referredBy: uuid(),
  createdAt: createdAt(),
  deletedAt: ts(),
}, (t) => [
  uniqueIndex("customers_user_unique").on(t.userId),
  // A phone number identifies one guest profile. Registered accounts are kept
  // separate, so signing up with someone else's number never exposes their orders.
  uniqueIndex("customers_guest_phone_unique").on(t.phone).where(sql`${t.userId} is null and ${t.deletedAt} is null`),
  index().on(t.phone),
]);

/* ---------------------------------------------------------------- catalogue */

export const products = pgTable("products", {
  id: id(),
  slug: text().notNull().unique(),
  status: productStatusEnum().notNull().default("draft"),
  featured: boolean().notNull().default(false),
  sort: integer().notNull().default(0),
  tagColor: text().notNull().default("#292929"),
  scene: text().notNull().default("graphite"),
  sceneImage: text(),
  launchAt: ts(),
  shelfLifeDays: integer(),
  storageMinC: smallint(),
  storageMaxC: smallint(),
  lowStockThreshold: integer().notNull().default(20),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [check("products_shelf_life_positive", sql`${t.shelfLifeDays} is null or ${t.shelfLifeDays} > 0`)]);

export const productVariants = pgTable("product_variants", {
  id: id(),
  productId: uuid().notNull().references(() => products.id, { onDelete: "cascade" }),
  sku: text().notNull().unique(),
  labelEn: text(),
  labelAr: text(),
  netWeightG: integer(),
  netWeightToleranceG: integer(),
  priceIqd: integer(),
  salePriceIqd: integer(),
  saleStartsAt: ts(),
  saleEndsAt: ts(),
  isDefault: boolean().notNull().default(true),
  isActive: boolean().notNull().default(true),
}, (t) => [
  uniqueIndex("variants_one_default").on(t.productId).where(sql`${t.isDefault}`),
  check("variants_price_positive", sql`${t.priceIqd} is null or ${t.priceIqd} > 0`),
  check("variants_sale_below_price", sql`${t.salePriceIqd} is null or (${t.salePriceIqd} > 0 and ${t.salePriceIqd} < ${t.priceIqd})`),
]);

export const productTranslations = pgTable("product_translations", {
  productId: uuid().notNull().references(() => products.id, { onDelete: "cascade" }),
  locale: localeEnum().notNull(),
  name: text().notNull(),
  subtitle: text().notNull().default(""),
  description: text().notNull().default(""),
  storage: text().notNull().default(""),
  shelfLife: text().notNull().default(""),
  labelLine: text().notNull().default(""),
  seoTitle: text(),
  seoDescription: text(),
}, (t) => [primaryKey({ columns: [t.productId, t.locale] })]);

export const nutritionFacts = pgTable("nutrition_facts", {
  productId: uuid().primaryKey().references(() => products.id, { onDelete: "cascade" }),
  verified: boolean().notNull().default(false),
  source: text(),
  verifiedAt: ts(),
  verifiedBy: uuid().references(() => users.id, { onDelete: "set null" }),
  servingSizeG: dec(),
  servingsPerContainer: dec(),
  calories: dec(),
  proteinG: dec(),
  carbsG: dec(),
  fiberG: dec(),
  sugarsG: dec(),
  addedSugarsG: dec(),
  fatG: dec(),
  saturatedFatG: dec(),
  transFatG: dec(),
  sodiumMg: dec(),
  other: jsonb().$type<{ nameEn: string; nameAr: string; amount: number; unit: string }[]>().notNull().default([]),
});

export const ingredients = pgTable("ingredients", {
  id: id(),
  slug: text().notNull().unique(),
  nameEn: text().notNull(),
  nameAr: text().notNull(),
  noteEn: text().notNull().default(""),
  noteAr: text().notNull().default(""),
  image: text(),
  imageIsPlaceholder: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
});

export const productIngredients = pgTable("product_ingredients", {
  productId: uuid().notNull().references(() => products.id, { onDelete: "cascade" }),
  ingredientId: uuid().notNull().references(() => ingredients.id, { onDelete: "restrict" }),
  approved: boolean().notNull().default(false),
  sort: integer().notNull().default(0),
}, (t) => [primaryKey({ columns: [t.productId, t.ingredientId] })]);

export const allergens = pgTable("allergens", {
  id: id(),
  code: text().notNull().unique(),
  nameEn: text().notNull(),
  nameAr: text().notNull(),
});

export const productAllergens = pgTable("product_allergens", {
  productId: uuid().notNull().references(() => products.id, { onDelete: "cascade" }),
  allergenId: uuid().notNull().references(() => allergens.id, { onDelete: "restrict" }),
  mayContain: boolean().notNull().default(false),
  noteEn: text().notNull().default(""),
  noteAr: text().notNull().default(""),
}, (t) => [primaryKey({ columns: [t.productId, t.allergenId] })]);

export const productMedia = pgTable("product_media", {
  id: id(),
  productId: uuid().notNull().references(() => products.id, { onDelete: "cascade" }),
  kind: mediaKindEnum().notNull().default("image"),
  url: text().notNull(),
  altEn: text().notNull().default(""),
  altAr: text().notNull().default(""),
  width: integer(),
  height: integer(),
  isCutout: boolean().notNull().default(false),
  isPlaceholder: boolean().notNull().default(false),
  sort: integer().notNull().default(0),
}, (t) => [index().on(t.productId, t.sort)]);

/** Formulation and supplier data. Owner and administrators only; never joined by any storefront query. */
export const productConfidential = pgTable("product_confidential", {
  productId: uuid().primaryKey().references(() => products.id, { onDelete: "cascade" }),
  formulation: text().notNull().default(""),
  suppliers: text().notNull().default(""),
  updatedAt: updatedAt(),
});

/* ---------------------------------------------------------------- inventory */

export const productionBatches = pgTable("production_batches", {
  id: id(),
  code: text().notNull().unique(),
  variantId: uuid().notNull().references(() => productVariants.id, { onDelete: "restrict" }),
  manufacturedOn: date().notNull(),
  expiresOn: date().notNull(),
  qtyProduced: integer().notNull(),
  qtyOnHand: integer().notNull(),
  qtyReserved: integer().notNull().default(0),
  unitCostIqd: integer(),
  status: batchStatusEnum().notNull().default("available"),
  notes: text(),
  createdAt: createdAt(),
}, (t) => [
  index().on(t.variantId, t.expiresOn),
  check("batches_dates", sql`${t.expiresOn} > ${t.manufacturedOn}`),
  check("batches_qty", sql`${t.qtyOnHand} >= 0 and ${t.qtyReserved} >= 0 and ${t.qtyReserved} <= ${t.qtyOnHand} and ${t.qtyProduced} >= 0`),
]);

export const stockMovements = pgTable("stock_movements", {
  id: id(),
  batchId: uuid().notNull().references(() => productionBatches.id, { onDelete: "restrict" }),
  type: movementEnum().notNull(),
  qty: integer().notNull(),
  reason: text(),
  orderId: uuid(),
  retailerId: uuid(),
  userId: uuid().references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [index().on(t.batchId), index().on(t.createdAt)]);

/* ---------------------------------------------------------------- delivery */

export const deliveryDistricts = pgTable("delivery_districts", {
  id: id(),
  slug: text().notNull().unique(),
  nameEn: text().notNull(),
  nameAr: text().notNull(),
  side: text().notNull().default("karkh"),
  isPriority: boolean().notNull().default(false),
  isActive: boolean().notNull().default(false),
  feeIqd: integer(),
  minOrderIqd: integer().notNull().default(0),
  freeThresholdIqd: integer(),
  deliveryDays: smallint().array().notNull().default(sql`'{}'::smallint[]`),
  maxDailyOrders: integer(),
  etaEn: text().notNull().default(""),
  etaAr: text().notNull().default(""),
  notesEn: text().notNull().default(""),
  notesAr: text().notNull().default(""),
  lat: real(),
  lng: real(),
  sort: integer().notNull().default(0),
}, (t) => [
  // A district cannot go live until it has a fee and at least one delivery day.
  check("districts_active_configured", sql`not ${t.isActive} or (${t.feeIqd} is not null and cardinality(${t.deliveryDays}) > 0)`),
  check("districts_money", sql`(${t.feeIqd} is null or ${t.feeIqd} >= 0) and ${t.minOrderIqd} >= 0`),
]);

export const deliverySlots = pgTable("delivery_slots", {
  id: id(),
  districtId: uuid().references(() => deliveryDistricts.id, { onDelete: "cascade" }),
  startTime: text().notNull(),
  endTime: text().notNull(),
  isActive: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
});

export const deliveryInterest = pgTable("delivery_interest", {
  id: id(),
  area: text().notNull(),
  name: text(),
  phone: text().notNull(),
  createdAt: createdAt(),
  handledAt: ts(),
});

export const addresses = pgTable("addresses", {
  id: id(),
  customerId: uuid().notNull().references(() => customers.id, { onDelete: "cascade" }),
  label: text().notNull().default(""),
  districtId: uuid().references(() => deliveryDistricts.id, { onDelete: "set null" }),
  neighborhood: text().notNull().default(""),
  street: text().notNull().default(""),
  landmark: text().notNull().default(""),
  house: text().notNull().default(""),
  lat: real(),
  lng: real(),
  isDefault: boolean().notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index().on(t.customerId)]);

/* ---------------------------------------------------------------- orders */

export const orders = pgTable("orders", {
  id: id(),
  number: text().notNull().unique(),
  publicToken: text().notNull().unique(),
  idempotencyKey: text().notNull().unique(),
  customerId: uuid().notNull().references(() => customers.id, { onDelete: "restrict" }),
  status: orderStatusEnum().notNull().default("awaiting_confirmation"),
  paymentStatus: paymentStatusEnum().notNull().default("unpaid"),
  paymentMethod: text().notNull().default("cod"),
  locale: localeEnum().notNull(),
  source: text().notNull().default("web"),
  name: text().notNull(),
  phone: text().notNull(),
  districtId: uuid().references(() => deliveryDistricts.id, { onDelete: "set null" }),
  districtNameEn: text().notNull(),
  districtNameAr: text().notNull(),
  neighborhood: text().notNull().default(""),
  street: text().notNull().default(""),
  landmark: text().notNull().default(""),
  house: text().notNull().default(""),
  lat: real(),
  lng: real(),
  deliveryDate: date().notNull(),
  slotLabel: text().notNull().default(""),
  splitDates: jsonb().$type<{ date: string; cans: number }[]>().notNull().default([]),
  notes: text().notNull().default(""),
  subtotalIqd: integer().notNull(),
  boxDiscountIqd: integer().notNull().default(0),
  codeDiscountIqd: integer().notNull().default(0),
  discountCode: text(),
  deliveryFeeIqd: integer().notNull(),
  totalIqd: integer().notNull(),
  assignedTo: uuid().references(() => users.id, { onDelete: "set null" }),
  adminNotes: text().notNull().default(""),
  cancelReason: text(),
  stockCommitted: boolean().notNull().default(false),
  /** The visitor allowed advertising cookies, so a confirmed purchase may be reported to Meta. */
  adConsent: boolean().notNull().default(false),
  createdAt: createdAt(),
  confirmedAt: ts(),
  deliveredAt: ts(),
  paidAt: ts(),
}, (t) => [
  index().on(t.status), index().on(t.createdAt), index().on(t.deliveryDate, t.districtId), index().on(t.customerId),
  check("orders_money", sql`${t.subtotalIqd} >= 0 and ${t.deliveryFeeIqd} >= 0 and ${t.totalIqd} >= 0 and ${t.totalIqd} = ${t.subtotalIqd} - ${t.boxDiscountIqd} - ${t.codeDiscountIqd} + ${t.deliveryFeeIqd}`),
]);

export const orderItems = pgTable("order_items", {
  id: id(),
  orderId: uuid().notNull().references(() => orders.id, { onDelete: "cascade" }),
  variantId: uuid().notNull().references(() => productVariants.id, { onDelete: "restrict" }),
  nameEn: text().notNull(),
  nameAr: text().notNull(),
  qty: integer().notNull(),
  unitPriceIqd: integer().notNull(),
  boxKey: text(),
  boxLabel: text(),
}, (t) => [index().on(t.orderId), check("order_items_qty", sql`${t.qty} > 0 and ${t.unitPriceIqd} >= 0`)]);

export const orderAllocations = pgTable("order_allocations", {
  id: id(),
  orderItemId: uuid().notNull().references(() => orderItems.id, { onDelete: "cascade" }),
  batchId: uuid().notNull().references(() => productionBatches.id, { onDelete: "restrict" }),
  qty: integer().notNull(),
  unitCostIqd: integer(),
}, (t) => [index().on(t.orderItemId), index().on(t.batchId)]);

export const orderEvents = pgTable("order_events", {
  id: id(),
  orderId: uuid().notNull().references(() => orders.id, { onDelete: "cascade" }),
  fromStatus: orderStatusEnum(),
  toStatus: orderStatusEnum().notNull(),
  note: text(),
  userId: uuid().references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [index().on(t.orderId)]);

export const payments = pgTable("payments", {
  id: id(),
  orderId: uuid().notNull().references(() => orders.id, { onDelete: "restrict" }),
  direction: text().notNull().default("in"),
  amountIqd: integer().notNull(),
  method: text().notNull().default("cod"),
  provider: text(),
  providerRef: text(),
  note: text(),
  recordedBy: uuid().references(() => users.id, { onDelete: "set null" }),
  receivedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [index().on(t.orderId), index().on(t.receivedAt), check("payments_amount", sql`${t.amountIqd} > 0 and ${t.direction} in ('in','out')`)]);

export const discountCodes = pgTable("discount_codes", {
  id: id(),
  code: text().notNull(),
  kind: discountKindEnum().notNull(),
  value: integer().notNull().default(0),
  minSubtotalIqd: integer().notNull().default(0),
  maxUses: integer(),
  perCustomer: integer(),
  uses: integer().notNull().default(0),
  startsAt: ts(),
  endsAt: ts(),
  isActive: boolean().notNull().default(true),
  /** Offered inside the account page of customers who agreed to receive offers. */
  showInAccount: boolean().notNull().default(false),
  campaign: text().notNull().default(""),
  noteEn: text().notNull().default(""),
  createdAt: createdAt(),
}, (t) => [
  uniqueIndex("discount_code_unique").on(sql`upper(${t.code})`),
  check("discount_value", sql`(${t.kind} = 'percent' and ${t.value} between 1 and 100) or (${t.kind} = 'fixed' and ${t.value} > 0) or ${t.kind} = 'free_delivery'`),
]);

export const boxSizes = pgTable("box_sizes", {
  id: id(),
  cans: integer().notNull(),
  isCustom: boolean().notNull().default(false),
  maxCans: integer(),
  discountPct: integer().notNull().default(0),
  isActive: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
}, (t) => [check("box_discount", sql`${t.discountPct} between 0 and 90 and ${t.cans} > 0`)]);

/* ---------------------------------------------------------------- retail */

export const retailers = pgTable("retailers", {
  id: id(),
  nameEn: text().notNull(),
  nameAr: text().notNull(),
  districtId: uuid().references(() => deliveryDistricts.id, { onDelete: "set null" }),
  areaEn: text().notNull().default(""),
  areaAr: text().notNull().default(""),
  addressEn: text().notNull().default(""),
  addressAr: text().notNull().default(""),
  lat: real(),
  lng: real(),
  phone: text(),
  hoursEn: text().notNull().default(""),
  hoursAr: text().notNull().default(""),
  photo: text(),
  logo: text(),
  isVerified: boolean().notNull().default(false),
  isPublished: boolean().notNull().default(false),
  contactPerson: text(),
  contactPhone: text(),
  terms: retailerTermsEnum().notNull().default("consignment"),
  nextDeliveryOn: date(),
  notes: text(),
  createdAt: createdAt(),
}, (t) => [check("retailers_publish_verified", sql`not ${t.isPublished} or (${t.isVerified} and ${t.lat} is not null and ${t.lng} is not null)`)]);

export const retailerStock = pgTable("retailer_stock", {
  retailerId: uuid().notNull().references(() => retailers.id, { onDelete: "cascade" }),
  variantId: uuid().notNull().references(() => productVariants.id, { onDelete: "cascade" }),
  qty: integer().notNull().default(0),
  wholesalePriceIqd: integer(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.retailerId, t.variantId] }), check("retailer_stock_qty", sql`${t.qty} >= 0`)]);

export const retailerDeliveries = pgTable("retailer_deliveries", {
  id: id(),
  retailerId: uuid().notNull().references(() => retailers.id, { onDelete: "restrict" }),
  /** delivered = stock out to the shop, sold = shop reports a sale, returned = stock back */
  kind: text().notNull().default("delivered"),
  variantId: uuid().notNull().references(() => productVariants.id, { onDelete: "restrict" }),
  qty: integer().notNull(),
  wholesalePriceIqd: integer().notNull(),
  unitCostIqd: integer(),
  occurredOn: date().notNull(),
  note: text(),
  userId: uuid().references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [index().on(t.retailerId, t.occurredOn), check("retailer_delivery_kind", sql`${t.kind} in ('delivered','sold','returned') and ${t.qty} > 0`)]);

export const retailerPayments = pgTable("retailer_payments", {
  id: id(),
  retailerId: uuid().notNull().references(() => retailers.id, { onDelete: "restrict" }),
  amountIqd: integer().notNull(),
  receivedOn: date().notNull(),
  note: text(),
  recordedBy: uuid().references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [check("retailer_payment_amount", sql`${t.amountIqd} > 0`)]);

export const wholesaleApplications = pgTable("wholesale_applications", {
  id: id(),
  status: pipelineEnum().notNull().default("new"),
  fullName: text().notNull(),
  company: text().notNull(),
  businessType: text().notNull(),
  phone: text().notNull(),
  email: text(),
  instagram: text(),
  city: text().notNull(),
  district: text().notNull().default(""),
  branches: integer(),
  monthlyDemand: text().notNull().default(""),
  hasRefrigeration: boolean().notNull().default(false),
  partnershipType: text().notNull(),
  message: text().notNull().default(""),
  internalNotes: text().notNull().default(""),
  locale: localeEnum().notNull().default("ar"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ---------------------------------------------------------------- subscriptions */

export const subscriptionPlans = pgTable("subscription_plans", {
  id: id(),
  slug: text().notNull().unique(),
  nameEn: text().notNull(),
  nameAr: text().notNull(),
  blurbEn: text().notNull().default(""),
  blurbAr: text().notNull().default(""),
  cansPerWeek: integer(),
  minCans: integer().notNull().default(3),
  maxCans: integer().notNull().default(21),
  discountPct: integer().notNull().default(0),
  isFeatured: boolean().notNull().default(false),
  isActive: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
}, (t) => [check("plan_discount", sql`${t.discountPct} between 0 and 90`)]);

export const subscriptions = pgTable("subscriptions", {
  id: id(),
  number: text().notNull().unique(),
  customerId: uuid().notNull().references(() => customers.id, { onDelete: "restrict" }),
  planId: uuid().references(() => subscriptionPlans.id, { onDelete: "set null" }),
  planName: text().notNull(),
  status: subscriptionStatusEnum().notNull().default("requested"),
  cansPerWeek: integer().notNull(),
  deliveryDays: smallint().array().notNull(),
  everyWeeks: smallint().notNull().default(1),
  weeks: integer().notNull(),
  startDate: date().notNull(),
  endDate: date().notNull(),
  discountPct: integer().notNull().default(0),
  name: text().notNull(),
  phone: text().notNull(),
  districtId: uuid().references(() => deliveryDistricts.id, { onDelete: "set null" }),
  neighborhood: text().notNull().default(""),
  street: text().notNull().default(""),
  landmark: text().notNull().default(""),
  house: text().notNull().default(""),
  slotLabel: text().notNull().default(""),
  weeklyIqd: integer().notNull(),
  deliveryFeeIqd: integer().notNull(),
  notes: text().notNull().default(""),
  adminNotes: text().notNull().default(""),
  renewalRequestedAt: ts(),
  pausedAt: ts(),
  confirmedAt: ts(),
  createdAt: createdAt(),
}, (t) => [index().on(t.customerId), index().on(t.status)]);

export const subscriptionItems = pgTable("subscription_items", {
  subscriptionId: uuid().notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
  variantId: uuid().notNull().references(() => productVariants.id, { onDelete: "restrict" }),
  qtyPerWeek: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.subscriptionId, t.variantId] }), check("sub_item_qty", sql`${t.qtyPerWeek} > 0`)]);

export const subscriptionDeliveries = pgTable("subscription_deliveries", {
  id: id(),
  subscriptionId: uuid().notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
  deliverOn: date().notNull(),
  cans: integer().notNull(),
  items: jsonb().$type<{ variantId: string; qty: number }[]>().notNull(),
  amountIqd: integer().notNull(),
  status: subDeliveryStatusEnum().notNull().default("scheduled"),
  orderId: uuid().references(() => orders.id, { onDelete: "set null" }),
}, (t) => [uniqueIndex("sub_delivery_day").on(t.subscriptionId, t.deliverOn), index().on(t.deliverOn, t.status)]);

/* ---------------------------------------------------------------- finance */

export const expenses = pgTable("expenses", {
  id: id(),
  category: expenseEnum().notNull(),
  amountIqd: integer().notNull(),
  spentOn: date().notNull(),
  vendor: text().notNull().default(""),
  note: text().notNull().default(""),
  recordedBy: uuid().references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [index().on(t.spentOn), check("expense_amount", sql`${t.amountIqd} > 0`)]);

/* ---------------------------------------------------------------- content */

export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: jsonb().$type<unknown>().notNull(),
  updatedAt: updatedAt(),
});

export const contentTranslations = pgTable("content_translations", {
  key: text().notNull(),
  locale: localeEnum().notNull(),
  value: text().notNull(),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.key, t.locale] })]);

export const pages = pgTable("pages", {
  slug: text().notNull(),
  locale: localeEnum().notNull(),
  title: text().notNull(),
  body: text().notNull(),
  needsReview: boolean().notNull().default(true),
  updatedAt: updatedAt(),
}, (t) => [primaryKey({ columns: [t.slug, t.locale] })]);

export const faqs = pgTable("faqs", {
  id: id(),
  category: text().notNull().default("general"),
  questionEn: text().notNull(),
  questionAr: text().notNull(),
  answerEn: text().notNull(),
  answerAr: text().notNull(),
  productId: uuid().references(() => products.id, { onDelete: "cascade" }),
  isPublished: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
});

export const banners = pgTable("banners", {
  id: id(),
  textEn: text().notNull(),
  textAr: text().notNull(),
  href: text().notNull().default(""),
  startsAt: ts(),
  endsAt: ts(),
  isActive: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
});

export const galleryItems = pgTable("gallery_items", {
  id: id(),
  image: text().notNull(),
  altEn: text().notNull().default(""),
  altAr: text().notNull().default(""),
  href: text().notNull().default(""),
  isActive: boolean().notNull().default(true),
  sort: integer().notNull().default(0),
});

export const mediaAssets = pgTable("media_assets", {
  id: id(),
  url: text().notNull(),
  storageKey: text().notNull(),
  mime: text().notNull(),
  bytes: integer().notNull(),
  width: integer(),
  height: integer(),
  uploadedBy: uuid().references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

/* ---------------------------------------------------------------- engagement */

export const favorites = pgTable("favorites", {
  customerId: uuid().notNull().references(() => customers.id, { onDelete: "cascade" }),
  productId: uuid().notNull().references(() => products.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, (t) => [primaryKey({ columns: [t.customerId, t.productId] })]);

export const stockAlerts = pgTable("stock_alerts", {
  id: id(),
  productId: uuid().notNull().references(() => products.id, { onDelete: "cascade" }),
  phone: text().notNull(),
  locale: localeEnum().notNull().default("ar"),
  createdAt: createdAt(),
  notifiedAt: ts(),
}, (t) => [uniqueIndex("stock_alert_once").on(t.productId, t.phone).where(sql`${t.notifiedAt} is null`)]);

export const loyaltyLedger = pgTable("loyalty_ledger", {
  id: id(),
  customerId: uuid().notNull().references(() => customers.id, { onDelete: "cascade" }),
  points: integer().notNull(),
  reason: text().notNull(),
  orderId: uuid().references(() => orders.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [index().on(t.customerId), uniqueIndex("loyalty_order_once").on(t.orderId, t.reason).where(sql`${t.orderId} is not null`)]);

export const contactMessages = pgTable("contact_messages", {
  id: id(),
  name: text().notNull(),
  phone: text().notNull(),
  topic: text().notNull().default(""),
  message: text().notNull(),
  createdAt: createdAt(),
  handledAt: ts(),
});

/* ---------------------------------------------------------------- operations */

export const notifications = pgTable("notifications", {
  id: id(),
  /** admin = in-dashboard alert, email = outbox row for the configured mail provider */
  channel: text().notNull().default("admin"),
  kind: text().notNull(),
  title: text().notNull(),
  body: text().notNull().default(""),
  href: text().notNull().default(""),
  recipient: text(),
  readAt: ts(),
  sentAt: ts(),
  error: text(),
  createdAt: createdAt(),
}, (t) => [index().on(t.channel, t.createdAt)]);

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  userId: uuid().references(() => users.id, { onDelete: "set null" }),
  userEmail: text(),
  action: text().notNull(),
  entity: text().notNull(),
  entityId: text(),
  detail: jsonb().$type<Record<string, unknown>>().notNull().default({}),
  ip: text(),
  createdAt: createdAt(),
}, (t) => [index().on(t.createdAt), index().on(t.entity, t.entityId)]);

export const rateLimits = pgTable("rate_limits", {
  key: text().primaryKey(),
  count: integer().notNull().default(0),
  resetAt: ts().notNull(),
});

/** First-party, cookie-free event counters. No customer identifiers are stored. */
export const analyticsEvents = pgTable("analytics_events", {
  id: id(),
  name: text().notNull(),
  locale: localeEnum(),
  props: jsonb().$type<Record<string, string | number>>().notNull().default({}),
  createdAt: createdAt(),
}, (t) => [index().on(t.name, t.createdAt)]);
