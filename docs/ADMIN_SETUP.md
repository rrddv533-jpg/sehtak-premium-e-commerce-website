# Dashboard setup

Address: `https://your-domain/admin`

## 1. The first owner

```bash
npm run admin:create -- owner@your-domain "Your Name"
```

A strong password is generated and shown once. Run the same command again if the owner is ever locked out: it sets a new password and switches off two-step sign-in for that account.

## 2. Two-step sign-in

Open **My account** (your name, at the bottom of the menu) → **Turn on**. Scan the code with Google or Microsoft Authenticator, type the six digits, and write down the recovery codes. Each works once.

Do this before entering real prices or customer data. Everyone who can see money or customers should do the same.

## 3. The team

**Team → Add person.** The password appears once: hand it over in person. They change it under **My account**.

| Role | Can use |
|---|---|
| Owner | Everything, including managing other owners |
| Administrator | Everything except creating, changing or removing owners |
| Order manager | Orders, payments on orders, customers, subscriptions, delivery, wholesale |
| Inventory manager | Products, stock, shops |
| Delivery staff | Only their own deliveries, on their phone |
| Marketing manager | Codes, banners, photos, website words |

Revenue, costs and profit are visible only to owners and administrators. So are formulas and supplier notes. The limits are enforced on the server, not just hidden from the menu.

When someone leaves, press **Switch off** next to their name. They are signed out everywhere immediately.

## 4. Before opening for orders

Work through these in order. The store stays safe if you stop halfway: products without a price can't be bought, and districts without a fee can't be chosen.

1. **Products:** open each flavour, set the price, shelf life, and check ingredients, allergens and nutrition against the final label.
2. **Inventory → Add batch:** code, production date, expiry date, quantity, unit cost. Cost is what makes profit figures correct.
3. **Delivery → Areas and fees:** for each district you really serve, set the fee, minimum order, days and daily limit, then switch it on. **Times** sets the delivery windows.
4. **Settings → Orders and delivery:** lead time, cut-off hour, how fresh a can must be on arrival.
5. **Website content → Contact and logo:** confirm the WhatsApp number. Send yourself a test order.
6. **Shops:** complete the address, location and hours, turn on **Details verified**, then **Shown on the website**.
7. **Website content → Policies:** have the drafts reviewed, edit, then tick **Reviewed by a lawyer**.

## 5. If someone can't sign in

| Problem | Fix |
|---|---|
| Forgot their password | **Team** → their name → **New password** |
| Lost their phone | A recovery code, or **Team** → their name → **Reset two-step sign-in** |
| "Too many attempts" | Wait 15 minutes. Only the device that was guessing is held up. |
| A customer forgot theirs | **Customers** → their page → **Password reset link** |
