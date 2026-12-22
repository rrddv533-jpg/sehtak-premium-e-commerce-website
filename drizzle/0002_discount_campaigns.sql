ALTER TABLE "discount_codes" ADD COLUMN "show_in_account" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "discount_codes" ADD COLUMN "campaign" text DEFAULT '' NOT NULL;