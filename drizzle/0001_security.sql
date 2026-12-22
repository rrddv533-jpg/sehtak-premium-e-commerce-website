-- Order and subscription numbers
CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1;
--> statement-breakpoint
CREATE SEQUENCE IF NOT EXISTS subscription_number_seq START 1;
--> statement-breakpoint
-- Inventory is always derived from batches, so it can never drift from them.
CREATE VIEW inventory AS
SELECT v.id AS variant_id, v.product_id,
  COALESCE(SUM(b.qty_on_hand) FILTER (WHERE b.status = 'available' AND b.expires_on > (now() AT TIME ZONE 'Asia/Baghdad')::date), 0)::int AS on_hand,
  COALESCE(SUM(b.qty_reserved) FILTER (WHERE b.status = 'available' AND b.expires_on > (now() AT TIME ZONE 'Asia/Baghdad')::date), 0)::int AS reserved,
  COALESCE(SUM(b.qty_on_hand - b.qty_reserved) FILTER (WHERE b.status = 'available' AND b.expires_on > (now() AT TIME ZONE 'Asia/Baghdad')::date), 0)::int AS sellable,
  MIN(b.expires_on) FILTER (WHERE b.status = 'available' AND b.qty_on_hand > 0) AS next_expiry
FROM product_variants v LEFT JOIN production_batches b ON b.variant_id = v.id
GROUP BY v.id, v.product_id;
--> statement-breakpoint
-- Last line of defence: expired or quarantined stock can never be allocated to an order.
CREATE FUNCTION assert_batch_sellable() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE b production_batches%ROWTYPE;
BEGIN
  SELECT * INTO b FROM production_batches WHERE id = NEW.batch_id;
  IF b.status <> 'available' OR b.expires_on <= (now() AT TIME ZONE 'Asia/Baghdad')::date THEN
    RAISE EXCEPTION 'batch % is expired or not available for sale', b.code USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER order_allocations_sellable BEFORE INSERT ON order_allocations FOR EACH ROW EXECUTE FUNCTION assert_batch_sellable();
--> statement-breakpoint
-- Audit history is append-only.
CREATE FUNCTION forbid_delete() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'audit_logs is append-only'; END $$;
--> statement-breakpoint
CREATE TRIGGER audit_logs_no_delete BEFORE DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION forbid_delete();
--> statement-breakpoint
-- Row-level security. Every table is locked: Supabase's anon/authenticated API roles
-- get nothing, because no policy grants them anything. The server connects as the
-- table owner. Customer account reads drop to sehtak_customer, which can only see
-- rows belonging to the customer id set for that transaction.
DO $$ DECLARE t record; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sehtak_customer') THEN CREATE ROLE sehtak_customer NOLOGIN; END IF;
  EXECUTE format('GRANT sehtak_customer TO %I', current_user);
EXCEPTION WHEN insufficient_privilege OR duplicate_object THEN RAISE NOTICE 'sehtak_customer role exists or could not be granted: %', SQLERRM;
END $$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO sehtak_customer;
--> statement-breakpoint
GRANT SELECT ON orders, order_items, order_events, payments, subscriptions, subscription_items, subscription_deliveries, addresses, favorites, loyalty_ledger, customers TO sehtak_customer;
--> statement-breakpoint
CREATE FUNCTION current_customer() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.customer_id', true), '')::uuid $$;
--> statement-breakpoint
CREATE POLICY own_customer ON customers FOR SELECT TO sehtak_customer USING (id = current_customer());
--> statement-breakpoint
CREATE POLICY own_orders ON orders FOR SELECT TO sehtak_customer USING (customer_id = current_customer());
--> statement-breakpoint
CREATE POLICY own_order_items ON order_items FOR SELECT TO sehtak_customer USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.customer_id = current_customer()));
--> statement-breakpoint
CREATE POLICY own_order_events ON order_events FOR SELECT TO sehtak_customer USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.customer_id = current_customer()));
--> statement-breakpoint
CREATE POLICY own_payments ON payments FOR SELECT TO sehtak_customer USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND o.customer_id = current_customer()));
--> statement-breakpoint
CREATE POLICY own_subscriptions ON subscriptions FOR SELECT TO sehtak_customer USING (customer_id = current_customer());
--> statement-breakpoint
CREATE POLICY own_subscription_items ON subscription_items FOR SELECT TO sehtak_customer USING (EXISTS (SELECT 1 FROM subscriptions s WHERE s.id = subscription_id AND s.customer_id = current_customer()));
--> statement-breakpoint
CREATE POLICY own_subscription_deliveries ON subscription_deliveries FOR SELECT TO sehtak_customer USING (EXISTS (SELECT 1 FROM subscriptions s WHERE s.id = subscription_id AND s.customer_id = current_customer()));
--> statement-breakpoint
CREATE POLICY own_addresses ON addresses FOR SELECT TO sehtak_customer USING (customer_id = current_customer());
--> statement-breakpoint
CREATE POLICY own_favorites ON favorites FOR SELECT TO sehtak_customer USING (customer_id = current_customer());
--> statement-breakpoint
CREATE POLICY own_loyalty ON loyalty_ledger FOR SELECT TO sehtak_customer USING (customer_id = current_customer());
