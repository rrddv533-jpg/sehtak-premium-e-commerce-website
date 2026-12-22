# Installation

You need Node.js 20.9 or newer and PostgreSQL 15 or newer (or Docker, which can run it for you).

1. Install the packages.

   ```bash
   npm install
   ```

2. Create your settings file, then put a random value in `AUTH_SECRET` (`openssl rand -base64 48` makes one).

   ```bash
   cp .env.example .env
   ```

3. Start a database. With Docker:

   ```bash
   docker compose up -d
   ```

   With your own PostgreSQL, create an empty database and put its address in `DATABASE_URL`. The database user needs permission to create roles (`CREATEROLE`), because the first migration adds a restricted role for customer data.

4. Create the tables.

   ```bash
   npm run db:migrate
   ```

5. Load **one** kind of data.

   | Command | What it loads |
   |---|---|
   | `npm run db:seed:demo` | Sample prices, stock, orders, shops and money, to try everything. It refuses any database whose name doesn't contain `demo`, `preview` or `test`, and labels the store and dashboard as a demonstration. |
   | `npm run db:seed` | The real starting point: products, district list, plans, box sizes and draft policies, with **no** prices, fees, stock or published shops. |

   Demo and real data never share a database. To go live, use a new database and `db:seed`.

6. Create the owner account. The password is shown once.

   ```bash
   npm run admin:create -- you@example.com "Your Name"
   ```

7. Start.

   ```bash
   npm run dev
   ```

To run the production version locally: `npm run build`, then `npm start`.

## Without credentials

| Missing | What happens |
|---|---|
| Email (Resend) | Password resets can't be sent, and the account page says so. Team alerts appear in the dashboard. |
| Supabase storage | Uploaded photos are saved in `storage/uploads` on this computer. |
| GA4, Meta | Nothing is loaded and no visitor data leaves the site. |
| Payment providers | Only cash on delivery is offered. |

## Tests

```bash
npm test             # rules, and the database tests
npm run test:e2e     # builds the site and drives it in a real browser
```

They use separate databases named `sehtak_test` and `sehtak_e2e_test` on the same server as `DATABASE_URL`, and they erase those two each time. Create them once:

```bash
createdb sehtak_test && createdb sehtak_e2e_test
```

Browser tests need a browser once: `npx playwright install chromium`.

## If something goes wrong

| Message | Cause |
|---|---|
| `DATABASE_URL is not set` | `.env` is missing or in the wrong folder. |
| `permission denied to create role` | See step 3. |
| Can't stay signed in with `npm start` on another device over plain `http://` | Sign-in cookies need HTTPS in production mode. For a trusted local network only, set `ALLOW_INSECURE_COOKIES=1`. |
| Web address changed but links still show the old one | `NEXT_PUBLIC_SITE_URL` is read at build time. Build again. |
