# STUDENTS CORNER: stock and sales app (design)

Date: 27 December 2026. Status: waiting for approval.

## Why
The shop now plans its records on a paper table. The app should show at any time what is in stock, what has sold, and whether the month made a profit. It must be fast, easy to use, and keep the records safe in a good database.

## Goals
- Record stock coming in: category, brand, pieces, cost price, selling price.
- Record each sale, and reduce stock automatically.
- Show the inventory table from the paper sheet.
- Show monthly total income, profit on sales, expenses and final profit.
- Work on both a computer and a phone, with the same records.

## Not included
Printed bills, GST or tax reports, barcode scanning, customer credit accounts, working without internet. Each can be added later.

## Approaches considered
| Approach | Good | Not so good |
|---|---|---|
| **Online app (chosen)** | Same records everywhere; safe if a device breaks | Needs internet |
| Shop computer holds the records | No online service | Only near the shop; computer must stay on |
| Works offline and syncs | Survives internet cuts | Much more work; counts can disagree |

The online app was chosen because the shop can use the internet.

## Screens
1. **Sign in.** Stays signed in on each device.
2. **Home.** Today's sales, this month's profit, items running low.
3. **Sell.** Search an item, enter the number of pieces, save. The price is filled in and can be changed for a discount.
4. **Stock In.** Pick an existing item or add a new one, then enter pieces, cost price and selling price.
5. **Inventory.** Category, Brand, Item, Pieces bought, Cost price, Selling price, Pieces sold, Pieces in stock, Total income, Profit. Search and filter by category or brand.
6. **Expenses.** Date, type (rent, electricity, salary, other), amount, note.
7. **Monthly Report.** Choose a month: total income, profit on sales, expenses, final profit, best-selling items.

On a phone, tables become a list of cards and the main buttons sit at the bottom.

## Rules
- An item is one **category + brand + item name**. The item name (for example "200-page notebook") is an addition to the paper sheet, because one brand can sell several items at different prices.
- Total income = price charged × pieces sold.
- Profit on sales = total income − cost of the pieces sold.
- Final monthly profit = profit on sales − that month's expenses. It can be negative.
- If new stock arrives at a different cost, the cost per piece becomes the average of old and new stock. The new selling price applies from then on.
- Each sale keeps the price and cost from the day it was made, so past months do not change.
- A sale cannot be larger than the stock. This holds even if the phone and computer sell the same item at the same moment.
- A wrong sale, stock entry or expense can be corrected or cancelled, and stock and totals follow. A cancellation that would make stock negative is refused.
- "Running low" means 5 pieces or fewer, and the number can be changed per item.
- Money is in rupees (₹).

## How it will be built (builder's choices)
- **App:** React with TypeScript and Vite, with `motion` for small animations. It can be added to the phone home screen and the computer desktop.
- **Database and sign-in:** Supabase (PostgreSQL). One shop account, created by the owner. Database access rules block anyone who is not signed in. Public sign-up is off.
- **Tables:** `items`, `stock_entries`, `sales`, `expenses`. Stock and totals are calculated from the entries. Sales and stock changes go through database functions that lock the item and check the stock.
- **Hosting:** a free plan that allows business use, such as Cloudflare Pages. Its terms are to be checked at setup.
- **Backup:** a button downloads all records as files that open in Excel. The home screen reminds the owner if none was downloaded for 7 days.
- **Testing:** the calculations and stock rules get automated tests. The screens are checked at phone and computer sizes.

## Limits to know
- Anyone with the shop password can see cost price and profit.
- The free database plan has no automatic backup and may pause after about a week without use. A paid plan removes this.
- The owner creates the database and hosting accounts and types their own passwords, with step-by-step guidance.
