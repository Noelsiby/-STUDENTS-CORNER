# Setting up STUDENTS CORNER

Do these once, on the computer. You create the accounts and type the passwords yourself.

## Try it first (no account)

1. Install Node.js (LTS) from nodejs.org.
2. In this folder run `npm install`, then `npm run dev`.
3. Open the address it shows. This is demo mode: records stay on this device only, and are not moved to the online database later.

## 1. Create the online database

1. Sign up at supabase.com and create a project. Pick a region near the shop (Mumbai, if offered). Save the database password somewhere safe.
2. Open **SQL Editor**, paste the whole of `supabase/migrations/001_shop.sql`, and press **Run**. Run it once only. The editor may warn about row level security; the script turns it on itself.
3. In **Authentication** settings, turn **off** "Allow new users to sign up". This matters: anyone who can sign up could read and change the shop's records.
4. In **Authentication > Users**, add one user with the shop's email and a strong password.
5. From the project's API settings, copy the **Project URL** and the **anon** (publishable) key. Never use the `service_role` or secret key in this app.

## 2. Build the app with those values

1. If you skipped "Try it first", install Node.js (LTS) from nodejs.org and run `npm install` in this folder.
2. Copy `.env.example` to `.env.local`.
3. Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Run `npm run build`. The ready app is in the `dist` folder.

## 3. Put it online

1. Sign up at Cloudflare, and under **Workers & Pages** create a Pages project by uploading the `dist` folder.
2. Before relying on a free plan, check that its terms allow use by a business.
3. Note the web address it gives you.

## 4. Install on the computer and phone

- **Computer (Chrome or Edge):** open the address, then use the install icon in the address bar.
- **Android phone (Chrome):** open the address, menu, **Add to Home screen**.
- **iPhone (Safari):** open the address, Share, **Add to Home Screen**.

Sign in with the shop's email and password on each device.

## 5. Check before real use

Items cannot be deleted, so test with a real item that you have 1 piece of.

1. Add that item with 1 piece on the computer.
2. Open Inventory on the phone. The item should be there.
3. Open Sell on both, and save the sale of that last piece on both. One must succeed, and the other must say `Only 0 in stock`.
4. Cancel the test sale and then the test stock entry (Inventory, tap the item).

## Every week

Press **Download backup** on the Home screen, and keep the four files on a pen drive or in online storage. The free database has no automatic backup, and may pause after about a week without use (you can restart it from the Supabase website).
