# SEHTAK | صحتك

Bilingual (English and Arabic) online store and business dashboard for SEHTAK protein pudding, Baghdad.

- **Store:** `/en` and `/ar`: shop, box builder, subscriptions, nutrition, shops map, delivery areas, wholesale, accounts, order tracking, WhatsApp ordering.
- **Dashboard:** `/admin`: orders, delivery, stock by batch, shops, subscriptions, finance, marketing, customers, website content, team and permissions.

| Guide | For |
|---|---|
| [docs/INSTALL.md](docs/INSTALL.md) | Running it on a computer |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Putting it online (Vercel and Supabase) |
| [docs/ADMIN_SETUP.md](docs/ADMIN_SETUP.md) | First owner account, team, permissions |
| [docs/USER_MANUAL.md](docs/USER_MANUAL.md) · [بالعربية](docs/USER_MANUAL_AR.md) | Daily use of the dashboard |
| [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) | What was tested and the results |
| [docs/BEFORE_LAUNCH.md](docs/BEFORE_LAUNCH.md) | Missing information, credentials and approvals |

## Quick start

```bash
npm install
cp .env.example .env        # then set AUTH_SECRET
docker compose up -d        # or use your own PostgreSQL
npm run db:migrate
npm run db:seed:demo        # clearly labelled sample data
npm run admin:create -- you@example.com "Your Name"
npm run dev
```

Store: http://localhost:3000. Dashboard: http://localhost:3000/admin

## How it is built

Next.js (App Router), React, TypeScript, Tailwind CSS, GSAP and Motion, PostgreSQL through Drizzle.

| Folder | Contents |
|---|---|
| `src/app/[locale]` | Store pages |
| `src/app/admin` | Dashboard pages, server actions, exports, print views |
| `src/components` | Interface, grouped by `home`, `shop`, `account`, `admin`, `site` |
| `src/lib` | Business rules: pricing, stock, orders, subscriptions, finance, access |
| `src/content/dictionary.ts` | Every word on the store, in both languages (editable in the dashboard) |
| `src/db/schema.ts`, `drizzle/` | Database structure and migrations |
| `scripts/` | Migrate, seed, create an owner |
| `tests/` | Unit, database and browser tests |

Rules worth knowing before changing anything:

- The browser never sends a price. Every total is recalculated on the server from the database.
- Money is stored as whole Iraqi dinars. Days and cut-off times are Baghdad time.
- Stock leaves by earliest expiry date. Expired or too-old batches can't be sold.
- An order is confirmed only by a member of the team, never by opening WhatsApp.
- Formulas, costs and supplier details live in tables that public pages never read.
- Card numbers must never pass through this app. Use a provider's hosted page.
