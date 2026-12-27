# Setting up STUDENTS CORNER

Do these once, on the computer. You create the accounts and type the passwords yourself.

## Try it first (no account)

1. Install Node.js (LTS) from nodejs.org.
2. In this folder run `npm install`, then `npm run dev`.
3. Open the address it shows. This is demo mode: records stay on this device only, and are not moved to the online database later.

## 1. Create the online database

1. Sign up at supabase.com and create a project. Pick a region near the shop (Mumbai, if offered). Save the database password somewhere safe.
2. Open **SQL Editor**, paste the whole of `supabase/migrations/001_shop.sql`, and press **Run**. Run it once only. The editor may warn about row level security; the script turns it on itself.
3. In **Authentication** settings, turn **off** "Allow new users to sign up". Only you should be able to make logins.
4. In **Authentication > Users**, add the **admin's** login first, with their email and a strong password. The first login created is the admin.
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

Each person signs in with their own email and password.

## Logging in with a mobile number

No SMS is sent. In **Authentication > Users**, type the 10-digit number followed by `@mobile.example.com` as the email, for example `9876543210@mobile.example.com`, choose a first password and keep **Auto Confirm User** ticked. In the app the person types only the number. An email address works too.

Each person can change their own password in the app under **More > Password**.

## Removing customers and staff (once)

In **SQL Editor**, paste the whole of `supabase/migrations/002_remove.sql` and press **Run**. Run it once only.

## The staff function (once)

In Supabase open **Edge Functions**, deploy a new function named `staff-admin` with the editor, and paste the whole of `supabase/functions/staff-admin/index.ts`. The function checks the signed-in admin itself; only if the app says it is not set up, turn **off** "Verify JWT with legacy secret" for it. After this the admin adds staff and sets their passwords on the **Staff** screen.

## Adding a staff person

In the app, sign in as admin, open **Staff**, type their name, mobile number and a first password, and press **Add staff**.

To stop someone, untick **Can use the app** and save. If they forget their password, type a new one under their name and press **Set new password**.

## Forgotten password

The app sends no reset messages. The admin sets staff passwords on the **Staff** screen; set the admin's own in Supabase under **Authentication > Users**. If you delete the admin's login and add it again, the new login becomes the admin.

## 5. Check before real use

Test with a real item that you have 1 piece of.

1. Add that item with 1 piece on the computer.
2. Open Inventory on the phone. The item should be there.
3. Open Sell on both, and save the sale of that last piece on both. One must succeed, and the other must say `Only 0 in stock`.
4. Cancel the test bill (**Bills**) and then the test stock entry (**Inventory**, tap the item).
5. Sign in on the phone as a staff person. Stock In, Expenses and Report must not appear.
6. Try the camera scanner and print one bill.

## Every week

Press **Download backup** on the Home screen, and keep the seven files on a pen drive or in online storage. The free database has no automatic backup, and may pause after about a week without use (you can restart it from the Supabase website).
