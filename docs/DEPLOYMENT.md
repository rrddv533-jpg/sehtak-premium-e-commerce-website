# Deployment

Recommended: **Vercel** for the site and **Supabase** (Frankfurt) for the database and photos. Any host that runs Node.js with PostgreSQL also works.

## 1. Database

1. Create a Supabase project in `eu-central-1` (Frankfurt), the same region as the site (`fra1` in `vercel.json`).
2. From **Connect**, copy two addresses:
   - *Transaction pooler* (port 6543) → `DATABASE_URL`, with `DATABASE_PREPARE=false`
   - *Direct* or *session* (port 5432) → `DIRECT_DATABASE_URL`
3. From your computer, with those values in `.env`:

   ```bash
   npm run db:migrate
   ```

   ```bash
   npm run db:seed
   ```

   ```bash
   npm run admin:create -- owner@your-domain "Your Name"
   ```

   Use `db:seed`, never `db:seed:demo`.

Row-level security is on for every table, so Supabase's public API key can't read any of them. The site connects from the server only.

## 2. Photos

In Supabase **Storage**, create a **public** bucket called `media`. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The service key is a full-access secret: it belongs only in the host's settings.

Vercel accepts uploads up to about 4.5 MB. Photos are resized in the browser first, so they fit. Upload long videos directly to the bucket and paste their address.

## 3. Site

1. Import this Git repository in Vercel. Keys, customer data, costs, formulas and unconfirmed shops never belong in it: they go in the host's settings or the dashboard.
2. Add the variables from `.env.example`. Required: `DATABASE_URL`, `DATABASE_PREPARE=false`, `DATABASE_POOL_MAX=3`, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`, and the three `SUPABASE_` values.
3. Deploy, then connect your domain. Changing the domain later means changing `NEXT_PUBLIC_SITE_URL` and deploying again.

Give preview deployments their own database. A preview pointed at the real one can change real orders.

## 4. The daily job

`vercel.json` calls `/api/cron/daily` at 06:00 Baghdad time. It takes expired batches off sale, turns subscription deliveries due in the next two days into orders, adds birthday points if the club is on, and raises low-stock alerts. It can safely run twice.

Elsewhere, call it once a day:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/cron/daily
```

If it doesn't run, expired batches still can't be sold (every order checks dates), but subscription orders must be created by hand from **Subscriptions**.

## 5. Email, measurement, search

- **Email:** verify your domain at resend.com, then set `RESEND_API_KEY` and `MAIL_FROM`.
- **Google Analytics and Meta Pixel:** enter their IDs in **Settings → Measurement**. They load only after a visitor agrees.
- **Meta Conversions API:** set `META_CAPI_TOKEN`. A purchase is reported only when the order is **confirmed** by the team and the customer agreed to advertising measurement. WhatsApp clicks are never counted as purchases.
- **Search Console:** enter the verification code in **Settings → Measurement**, then submit `https://your-domain/sitemap.xml`.

## 6. Backups

- Turn on daily backups, and point-in-time recovery if the budget allows, in Supabase.
- Keep a copy of `AUTH_SECRET` in a password manager. Without it, everyone using two-step sign-in must set it up again.
- Before each update, make a copy:

  ```bash
  pg_dump "$DIRECT_DATABASE_URL" -Fc -f sehtak-$(date +%F).dump
  ```

- Practise restoring once before launch.

## 7. Updating

Run `npm run db:migrate` before deploying a version that contains a new file in `drizzle/`.

## On your own server

`npm ci && npm run build && npm start` behind a reverse proxy with HTTPS. The proxy must **replace** the `X-Forwarded-For` header with the visitor's address, because attempt limits rely on it. Back up `UPLOAD_DIR` along with the database.

## Adding an online payment provider

Write its `start` and `verify` functions in `src/lib/payments`, using the provider's own hosted page, and add its credentials. **Settings → Ways to pay** then allows switching it on. Customers can't see a provider until all three are done. Card details must never be typed into this site.
