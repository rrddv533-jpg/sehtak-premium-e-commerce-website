# Before launch

What is missing, what was assumed, and what needs your approval. Nothing on this list was invented to fill a gap: the store hides or labels what isn't known.

## 1. Please confirm about the product

| Question | What the site does now |
|---|---|
| **Is the nutrition label you sent for Chocolate Malt?** | Its values (341 kcal, 25.1 g protein, 44 g carbs, 7.2 g fat, 4.2 g saturated, 4 g fibre per 230 g) are shown for Chocolate Malt only. |
| **Banana Cream and Choco Coco nutrition** | They show 25 g protein, as printed on the front, and say the rest is being confirmed. |
| **Full ingredients and allergens per flavour** | The label lists oats, milk, whey protein and dates, with milk and gluten. It doesn't mention cocoa, malt, banana or coconut. If any flavour contains barley malt, coconut or nuts, the allergen line must say so **before you sell it**. |
| **"Choco Coco" or "Chocolate Dream"** | The brief says Chocolate Dream, the pack says Choco Coco. The site follows the pack. Chocolate Dream exists as a hidden draft. |
| **"No added sugar"** | Printed on the pack, so it appears where the pack text is quoted. Make sure you can support it under local labelling rules. |
| **Shelf life in days** | Not known, so not shown. It also decides how often subscriptions must be delivered. |

## 2. Information only you have

- Selling prices, and the unit cost of each batch
- Districts you deliver to, with fees, minimums, days and times
- Shops: unconfirmed names are not in this repository. Add them in the dashboard under Shops, or list them in `scripts/retailers.private.json` (ignored by git) before `npm run db:seed`. Each needs an address, location, hours and their permission.
- Discounts for boxes and plans (all 0% until you set them)
- The founding story, if you want one on the About page. Nothing was made up.
- **WhatsApp number.** The site uses the phone number printed on the label, +964 776 468 7700. Confirm it is on WhatsApp.

## 3. Brand files

| File | Now | Replace under |
|---|---|---|
| Logo master (SVG or PDF) | Traced from your pack artwork. Very close, but not the original drawing. | Website content → Contact and logo |
| Pack photos at full resolution, on a plain background | Cut out from the images you sent and enlarged | Products → Photos |
| Lifestyle photography | Rendered scenes using your real pack image, plus the in-car image you sent. The second car image is cropped, because the text on its label is garbled. | Website content → Photos |
| Ingredient photos | Generated pictures, labelled "Illustrative image" on the site | Products → Ingredients |

No people, customers or reviews were invented.

## 4. Accounts and credentials

| Needed for | What | Required? |
|---|---|---|
| Going online | Domain, Vercel account, Supabase project | Yes |
| Photo uploads | Supabase service key and a public `media` bucket | Yes |
| Password reset emails | Resend account and a verified domain | Recommended. Until then the team sends reset links over WhatsApp. |
| Visitor statistics | GA4 ID | Optional |
| Advertising | Meta Pixel ID and Conversions API token | Optional |
| Google Search | Search Console verification code | Recommended |
| ZainCash, AsiaPay, cards | A merchant contract and technical documents from each provider | Not at launch. The dashboard lists them as not connected, and customers never see them. |
| Automatic WhatsApp messages | WhatsApp Business Platform account | Optional. Ordering uses normal WhatsApp links and needs no account. |

## 5. Approvals

- **Policies** (privacy, terms, delivery and refunds) are working drafts. A lawyer in Iraq should review them.
- **SEHTAK CLUB** is built and off. Point values and rules are your decision.
- **Arabic copy:** marketing lines use Iraqi dialect, and nutrition and policies use standard Arabic. A native copywriter on your team should read them once.
