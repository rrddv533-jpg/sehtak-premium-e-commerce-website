# Testing report

22 December 2026, on the production build with PostgreSQL 16 and Chromium.

| Suite | Checks | Result |
|---|---|---|
| Rules: prices, phones, dates, schedules, profit, permissions, translations | 49 | All pass |
| Database: orders, stock, codes, payments, subscriptions, privacy | 26 | All pass |
| Real browser: shopping, forms, accounts, dashboard, roles, uploads, accessibility, screen sizes, links | 44 | All pass |
| Type check, production build | | Clean, no warnings |
| Known vulnerabilities in the packages the site runs on | | 0 |

Repeat with `npm test` and `npm run test:e2e`.

## What was checked

| Area | Checked |
|---|---|
| Navigation | Every internal link followed in both languages, with none broken or empty. Phone menu. Unknown addresses answer in the visitor's language. |
| Languages | Switching keeps the page and is remembered. Right-to-left layout. Every line exists in both languages with matching placeholders. |
| Shop and cart | Search, filter, sort, quantity, removal. Cart survives reloads and a language change. |
| Box | Exact size enforced, discount applied, wrong or switched-off boxes refused |
| Checkout | Missing fields named and focused. Fees, minimum, free delivery, codes (valid, unknown, expired, used up, once per person). Prices sent by the browser are ignored. |
| Duplicate orders | Six simultaneous submissions and a triple tap each made one order |
| WhatsApp | The message carries number, name, address, items, fee and total in the customer's language. The order stays *awaiting confirmation* and unpaid. |
| Delivery | Closed districts, past dates, dates too far ahead and full days refused |
| Stock | Earliest expiry first. Too-old and expired batches never sold. Two people racing for the last cans: one wins. Cancelling returns cans, returns count as waste. |
| Subscriptions | Request, confirm, skip, pause, resume. Two simultaneous runs create one order. |
| Money | Unpaid and cancelled orders never count as revenue. Part payments, refunds and overpayment. Overview equals the payments table. |
| Dashboard | Order from confirmation to cash, driver's own stops only, batch entry, editing website words, team accounts, one-time passwords |
| Uploads | Real photos are converted and stored. Scripts, SVG, web pages and fake videos disguised as media are refused. |
| Access | Each role opened its own pages and was refused the others, including exports. Strangers are refused everywhere. |
| Privacy | A customer's database role sees only that customer's rows and can't read costs, formulas, staff or expenses |
| Sign-in | Two-step codes, single-use recovery codes, encrypted secrets, attempt limits that can't be used to lock someone else out |
| Consent | No request leaves the site and no tracking cookie is set before consent |

## Accessibility and screens

19 store pages in both languages and 16 dashboard pages in both themes were scanned against WCAG 2.2 A and AA with axe: no violations. Automated scans find only part of what matters, so a check by someone using a screen reader in Arabic is still worthwhile.

The same pages were measured at 375, 390, 430, 768, 1024, 1440 and 1920 px: nothing spills sideways.

## Speed

Lighthouse, simulated mid-range phone on slow 4G, launch data:

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS |
|---|---|---|---|---|---|---|
| Home, English | 96 | 100 | 100 | 100 | 1.6 s | 0 |
| Home, Arabic | 91 | 100 | 100 | 100 | 1.7 s | 0.02 |
| Shop | 98 | 100 | 100 | 100 | 2.4 s | 0 |
| Product | 96 | 100 | 100 | 100 | 2.7 s | 0 |

The product page is slightly over the 2.5 s target in this simulation. Checkout scored 82 with an empty cart, which it draws after reading the cart from the phone. INP needs real visitors and can't be measured here. Total blocking time, the usual stand-in, was 80 to 340 ms.

## Fixed during testing

- Cached demo settings could carry over to a real database after a switch.
- Anyone could lock the owner out by guessing with the owner's email.
- Tight limits per network address could have blocked customers sharing a mobile network.
- Two simultaneous sign-ins could have used one recovery code.
- The forgotten-password page promised an email even when email wasn't connected.
- Screen-reader, contrast and heading errors, and tables that couldn't be scrolled by keyboard.
- Date controls spilled off small phones in the dashboard.
- "Subscriptions" was cut off at the edge of the English phone menu.

## Not tested

- Real email delivery, Supabase storage, GA4, Meta and Search Console: no credentials here.
- Online payment providers: not built, because each needs a merchant contract.
- Vercel itself. The build is standard Next.js, but the first deployment should be checked with one real order.
- Safari and Firefox, and physical phones. Try an iPhone and a mid-range Android before launch.
- Behaviour under heavy traffic.
