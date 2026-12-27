# STUDENTS CORNER Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A stock, sales, expense and monthly profit app for the shop, used on a computer and a phone with the same records.

**Architecture:** A React single-page app talks to a `ShopApi` interface. All stock and money rules live in one PostgreSQL migration. `supabaseApi` runs it online; `pgliteApi` runs the same SQL inside the browser for tests and a demo that needs no account.

**Tech Stack:** React, TypeScript, Vite, React Router, `motion`, Supabase, `@electric-sql/pglite`, Vitest, Testing Library, `vite-plugin-pwa`, latest stable versions of each.

**Spec:** `students-corner-design.md` (project root)

## Global Constraints

- The app name shown everywhere is exactly `STUDENTS CORNER`.
- Money is in rupees, shown with `₹` and Indian grouping (`₹1,23,456.00`).
- Item identity is category + brand + item name, ignoring case and outer spaces.
- Low stock means pieces in stock `<= low_stock`; default `5`, editable per item.
- Total income = price charged × pieces sold. Profit on sales = income − cost of pieces sold. Final profit = profit on sales − month's expenses, and may be negative.
- Expense types: `rent`, `electricity`, `salary`, `other`.
- Usable at 360px wide (cards, bottom buttons) and on a desktop (tables).
- Not included: bills, GST, barcodes, customer credit, offline use.
- No passwords or secret keys in the code. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, read from `.env.local`, which is git-ignored.
- The project is its own git repository (`git init` in the project folder before the first commit).

## Review Focus

1. Sale button tapped twice, or retried after a network error: one sale only (Tasks 2, 7).
2. Sale entered between midnight and 5:30 a.m.: it belongs to the local date, not the UTC date (Task 1).
3. A wrong cost price corrected after pieces were sold: profit on those sales is corrected too (Task 3).
4. More than 1000 records: totals and backup include every row (Task 4).
5. Save fails because the internet drops: an error is shown and the typed values stay (Tasks 6, 7).

## Files

```
supabase/migrations/001_shop.sql    tables, views, functions, access rules
src/lib/format.ts                   rupees and local dates
src/lib/csv.ts                      backup file text
src/api/types.ts                    ShopApi and row types
src/api/pgliteApi.ts                demo and test backend
src/api/supabaseApi.ts              online backend
src/api/fetchAll.ts                 paging
src/App.tsx                         sign-in gate, routes, navigation
src/screens/{SignIn,Home,Sell,StockIn,Inventory,ItemHistory,Expenses,Report}.tsx
src/styles.css                      one set of design tokens and layout
tests/                              mirrors the above
docs/SETUP.md                       owner's step-by-step guide
```

---

### Task 1: Project setup, money and dates

**Files:** Create the Vite React-TS project in the project root, `src/lib/format.ts`, `tests/lib/format.test.ts`, `.gitignore`

**Interfaces — Produces:** `formatRupees(n: number): string`, `todayLocal(now?: Date): string` (`YYYY-MM-DD`), `monthStart(isoDate: string): string`

- [ ] Scaffold, install the stack including `motion`, add `npm test` (`vitest run`), `git init`.
- [ ] Write failing tests:
```ts
expect(formatRupees(123456)).toBe('₹1,23,456.00')
expect(formatRupees(-50.5)).toBe('-₹50.50')
expect(todayLocal(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01')
expect(monthStart('2027-02-28')).toBe('2027-02-01')
```
- [ ] Run `npm test`; expect FAIL. Implement with `Intl.NumberFormat('en-IN')` and local `Date` getters (never `toISOString`). Run again; expect PASS.
- [ ] Commit `chore: set up app with money and date helpers`.

### Task 2: Database — stock in and sales

**Files:** Create `supabase/migrations/001_shop.sql`, `tests/db/helpers.ts`, `tests/db/sales.test.ts`

**Interfaces — Produces:**
- Tables `items(id uuid, category, brand, name, sell_price, avg_cost, low_stock)`, `stock_entries(id, seq, request_id uuid unique, item_id, qty, cost_price, sell_price, entry_date, cancelled_at)`, `sales(id, seq, request_id uuid unique, item_id, qty, unit_price, unit_cost, sale_date, cancelled_at)`. `seq` comes from one sequence shared by both tables.
- View `item_summary(item_id, category, brand, name, sell_price, avg_cost, low_stock, bought, sold, in_stock, total_income, profit)`
- `add_stock(p_request_id uuid, p_category text, p_brand text, p_name text, p_qty int, p_cost numeric, p_sell numeric, p_date date) returns uuid` (item id)
- `record_sale(p_request_id uuid, p_item_id uuid, p_qty int, p_price numeric, p_date date) returns uuid` (sale id)
- `recalc_item(p_item_id uuid) returns void`
- `createTestDb(): Promise<PGlite>` creates roles `anon`, `authenticated`, then applies the migration.

- [ ] Write failing tests:
  - `average cost`: add 10 at cost 10 sell 15, then 10 at cost 20 sell 25 → `avg_cost` 15, `sell_price` 25, `in_stock` 20.
  - `sale keeps its cost`: add 10 at 10, sell 4 at 15, add 10 at 20 → that sale's `unit_cost` stays 10; `total_income` 60, `profit` 20.
  - `oversell refused`: with 3 in stock, selling 4 rejects with `Only 3 in stock`; stock stays 3.
  - `same item ignores case and spaces`: `('Pen','Cello','Blue')` then `(' pen ','CELLO','blue ')` → one row in `items`.
  - `repeat request`: `record_sale` twice with one `p_request_id` → same id, one row; same for `add_stock`.
  - `bad values`: qty 0, qty -1, negative price, blank category, brand or name are each rejected.
- [ ] Run `npm test`; expect FAIL.
- [ ] Implement. Money is `numeric(12,2)`, `unit_cost` and `avg_cost` `numeric(12,4)`. Unique index on `lower(trim(...))` of the three names. Both functions lock the item row (`for update`) before checking stock. `recalc_item` replays active rows in `seq` order:

```
stock := 0; avg := cost of first active entry
for each row:
  entry: avg := (greatest(stock,0)*avg + qty*cost) / (greatest(stock,0)+qty); stock += qty
  sale:  set sale.unit_cost := avg; stock -= qty
save items.avg_cost := avg
raise 'Stock cannot go below zero' if final stock < 0
```
- [ ] Run tests; expect PASS. Commit `feat: stock and sale rules`.

### Task 3: Database — corrections, expenses, report, access rules

**Files:** Modify `001_shop.sql`; create `tests/db/corrections.test.ts`, `tests/db/report.test.ts`, `tests/db/security.test.ts`

**Interfaces — Produces:**
- `update_sale(p_id uuid, p_qty int, p_price numeric, p_date date)`, `cancel_sale(p_id uuid)`
- `update_stock_entry(p_id uuid, p_qty int, p_cost numeric, p_sell numeric, p_date date)`, `cancel_stock_entry(p_id uuid)`
- Table `expenses(id, expense_date, type, amount, note, cancelled_at)`; table `shop_settings(id int primary key, last_backup_at timestamptz)` with one row, id 1
- `month_report(p_month date) returns table(total_income numeric, profit_on_sales numeric, expenses numeric, final_profit numeric)`
- `best_sellers(p_month date) returns table(item_id uuid, category text, brand text, name text, qty bigint, income numeric)` (top 10 by qty)

- [ ] Write failing tests:
  - `correcting cost fixes sold profit`: add 10 at cost 500 sell 60, sell 2 at 60, correct cost to 50 → `profit` 20.
  - `cancel sale returns stock`; `cancel stock entry that is already sold is refused` with `Stock cannot go below zero` and nothing changes.
  - `cancelling the latest entry restores the earlier selling price`.
  - `report`: in January one sale of 4 at 15 (cost 10) and rent 100 → income 60, profit 20, expenses 100, final -80. A February sale and a cancelled expense are not counted.
  - `empty month` returns four zeros, not nulls.
  - `security`: as `anon`, every table, view and function is refused. As `authenticated`, direct insert or update on `sales` and `stock_entries` is refused, while the functions work.
- [ ] Run; expect FAIL.
- [ ] Implement. Updates lock the item and end with `recalc_item`. Enable row level security on all tables. `authenticated` gets select on all; insert and update on `expenses`; update of `category, brand, name, sell_price, low_stock` on `items`; update on `shop_settings`. Stock and sale functions are `security definer set search_path = public`, with execute revoked from `public` and granted to `authenticated`. Views use `security_invoker = true`.
- [ ] Run; expect PASS. Commit `feat: corrections, expenses, monthly report, access rules`.

### Task 4: App data layer

**Files:** Create `src/api/{types,fetchAll,pgliteApi,supabaseApi}.ts`, `tests/api/{fetchAll,pgliteApi}.test.ts`, `.env.example`

**Interfaces — Produces:** `ShopApi`, all methods returning promises:
```ts
signIn(email, password); signOut(); isSignedIn(): boolean
items(): Item[]                       // item_summary rows
history(itemId): { entries: StockEntry[]; sales: Sale[] }
addStock(input); recordSale(input); updateSale(id, input); cancelSale(id)
updateStockEntry(id, input); cancelStockEntry(id); updateItem(id, patch)
expenses(month); saveExpense(expense); cancelExpense(id)
monthReport(month); bestSellers(month); salesOn(date): Sale[]
exportAll(): { items; stockEntries; sales; expenses }
lastBackupAt(): string | null; markBackup()
```
`fetchAll<T>(page: (from: number, to: number) => Promise<T[]>): Promise<T[]>`, page size 1000. Input types use camelCase of the SQL parameters, with `requestId`.

- [ ] Write failing tests: `fetchAll` over 2500 fake rows returns 2500 in order; `pgliteApi` add stock → sell → `items()` shows `inStock` reduced and numbers typed as `number`, not strings.
- [ ] Run; FAIL. Implement. `supabaseApi` uses `fetchAll` with a stable order for every list. Database error messages pass through; network errors become `No internet. Nothing was saved. Try again.` The demo backend is chosen when the two `VITE_` values are absent, stores data in IndexedDB, and the app shows a `Demo mode — records stay on this device` banner.
- [ ] Run; PASS. Commit `feat: data layer`.

### Task 5: App shell and sign in

**Files:** Create `src/App.tsx`, `src/screens/SignIn.tsx`, `src/styles.css`, `tests/App.test.tsx`

**Interfaces — Produces:** `useApi(): ShopApi`; routes `/`, `/sell`, `/stock-in`, `/inventory`, `/inventory/:itemId`, `/expenses`, `/report`.

- [ ] Use the `frontend-design` skill for the visual direction before writing styles.
- [ ] Failing tests: signed out shows only the sign-in form; signed in shows `STUDENTS CORNER` and links Home, Sell, Stock In, Inventory, Expenses, Report.
- [ ] Implement: side navigation on desktop; on phones, bottom bar with Home, Sell, Stock In, Inventory and a `More` menu. Honour reduced-motion. No sign-up link.
- [ ] Tests PASS. Commit `feat: app shell and sign in`.

### Task 6: Stock In screen

**Files:** Create `src/screens/StockIn.tsx`, `tests/screens/StockIn.test.tsx`
**Consumes:** `items()`, `addStock()`

- [ ] Failing tests: choosing an existing item fills category, brand, name and prices; saving calls `addStock` once with the typed numbers and today's local date; a rejected save shows the message and keeps every field; a selling price below cost shows `Selling price is below cost` but still allows saving.
- [ ] Implement with suggestion lists for category and brand. Make one `requestId` per filled form; keep it for retries and renew it after success. Disable Save while saving.
- [ ] Tests PASS. Commit `feat: stock in screen`.

### Task 7: Sell screen

**Files:** Create `src/screens/Sell.tsx`, `tests/screens/Sell.test.tsx`
**Consumes:** `items()`, `recordSale()`, `salesOn()`, `cancelSale()`

- [ ] Failing tests: typing `cel` finds a Cello item; price is pre-filled and editable; double click on Save calls `recordSale` once; quantity above stock shows `Only N in stock`; a rejected save keeps item, quantity and price; retry reuses the same `requestId`.
- [ ] Implement: search box focused on open, Enter saves, today's sales listed below with `Cancel` (asks to confirm).
- [ ] Tests PASS. Commit `feat: sell screen`.

### Task 8: Inventory and corrections

**Files:** Create `src/screens/{Inventory,ItemHistory}.tsx`, matching tests

- [ ] Failing tests: the columns are Category, Brand, Item, Pieces bought, Cost price, Selling price, Pieces sold, Pieces in stock, Total income, Profit; search and category/brand filters narrow rows; items at or below `low_stock` are labelled `Running low` in words, not colour alone; editing a sale calls `updateSale`; cancel asks first.
- [ ] Implement: table on desktop, cards on phone. Item page edits names and low-stock level, and lists stock entries and sales with Edit and Cancel.
- [ ] Tests PASS. Commit `feat: inventory and corrections`.

### Task 9: Expenses and Monthly Report

**Files:** Create `src/screens/{Expenses,Report}.tsx`, matching tests

- [ ] Failing tests: saving an expense calls `saveExpense` and updates the month total; zero or negative amount is refused; the report shows Total income, Profit on sales, Expenses and Final profit for the chosen month; a negative result reads `Loss ₹80.00`; an empty month shows zeros.
- [ ] Implement with a month picker (default current month) and best-selling items.
- [ ] Tests PASS. Commit `feat: expenses and monthly report`.

### Task 10: Home and backup

**Files:** Create `src/screens/Home.tsx`, `src/lib/csv.ts`, matching tests

**Interfaces — Produces:** `toCsv(rows: Record<string, unknown>[]): string`

- [ ] Failing tests: `toCsv` starts with a UTF-8 BOM, quotes commas, quotes and new lines, and prefixes `'` to text (not numbers) starting with `= + - @`; Home shows today's sales total, this month's final profit and low items; the reminder appears when `lastBackupAt` is null or over 7 days old.
- [ ] Implement. `Download backup` saves `items`, `stock-entries`, `sales`, `expenses` as CSV files with the date in the name, then calls `markBackup()`.
- [ ] Tests PASS. Commit `feat: home and backup`.

### Task 11: Install, check and setup guide

**Files:** Modify `vite.config.ts`; create icons in `public/`, `docs/SETUP.md`

- [ ] Add `vite-plugin-pwa` (name `STUDENTS CORNER`, installable; no offline data). `npm run build` succeeds and `npm test` passes.
- [ ] In the browser, demo mode, at 360×740 and 1366×768: add stock, sell, correct a sale, add an expense, read the report, download a backup. No sideways scrolling, no console errors.
- [ ] Write `docs/SETUP.md`: create the Supabase project, run `001_shop.sql`, turn public sign-up off, create the one shop user, set the two values, deploy (check the host's free plan allows business use), install on phone and computer. The owner does every account and password step.
- [ ] After the owner's setup, confirm a sale made on the phone appears on the computer, and that two devices selling the last piece leaves stock at 0 with one refusal.
- [ ] Commit `feat: installable app and setup guide`.
