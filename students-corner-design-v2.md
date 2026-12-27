# STUDENTS CORNER: version 2 (design)

Date: 27 December 2026. Status: waiting for approval. Adds to `students-corner-design.md`.

## Why
The owner wants helpers to run the counter while one main person (the admin) sees everything, and wants faster selling, bills, payment tracking and reorder help before the app goes online.

## Two kinds of login

| Can do | Admin | Staff |
|---|---|---|
| Sell, take payment, print or send a bill | Yes | Yes |
| See stock and selling price | Yes | Yes |
| Record credit and money received from customers | Yes | Yes |
| Make the reorder list | Yes | Yes |
| See cost price and profit | Yes | No |
| Stock In, edit items and prices, remove items | Yes | No |
| Cancel or correct a bill | Yes | No |
| Expenses, Monthly Report, backup, sales chart | Yes | No |
| See what each person did | Yes | No |
| Add or stop a staff login | Yes | No |

- Each staff person has their own login, so every bill and payment shows who made it.
- The admin has a **Staff activity** screen: bills, money taken (cash, UPI, credit) and cancellations, by person and day.
- The database enforces these limits, so staff cannot read cost or profit even outside the screens.
- There is at least one active admin at all times. A stopped login can no longer read or change anything.

## Additions
1. **Several items in one sale.** A bill with many lines, one total, cash received and change. The whole bill saves or none of it. A double tap saves one bill.
2. **Cash, UPI or credit** on each bill. A day summary shows each total. The app records the method only; it does not take payments or check that UPI money arrived.
3. **Small problems fixed.** Items can be removed from the lists (history is kept), error messages are in plain words, backup files include item names, errors appear next to the button pressed.
4. **Bill.** Numbered, printable, or opened as a WhatsApp message that the person sends.
5. **Staff logins**, as above.
6. **Customer credit.** Name, phone, amount owed, payments received, full history. A credit sale counts as income on the day of sale; the report also shows how much is still unpaid.
7. **Reorder list.** Low items with an editable quantity, shared as a WhatsApp message.
8. **Barcode.** An optional code per item. Scan with the phone camera or a USB scanner. Camera scanning needs the online (https) address.
9. **Weekly sales chart** on the admin's Home.

## Not included
GST or tax invoices, automatic UPI confirmation, working without internet, other languages.

## Approach
Extend the current app and rewrite the database script. There are no real records yet, so nothing needs converting. A separate billing app or a paid billing service was not considered worthwhile: it would not share this stock.

## Build order
Each stage is tested before the next.
1. Logins and permissions
2. Bills with several items, payment method, printing and WhatsApp
3. Customer credit and day summary
4. Small fixes, reorder list, sales chart
5. Barcode
6. Online setup

## Builder's choices
- The admin creates staff logins in the Supabase website, then sets their name and role in the app. This keeps secret keys out of the app.
- Demo mode has an Admin/Staff switch for testing.
- Staff may give a different price on a bill line (discount); the admin sees it in Staff activity.
