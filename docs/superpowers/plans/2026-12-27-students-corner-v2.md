# Version 2 plan

Spec: `students-corner-design-v2.md`. The database script is rewritten (no real records exist).

1. Database: `staff` table filled by a trigger on `auth.users` (first user = active admin, later ones inactive);
   RLS so only admins read tables; staff read and write only through functions that check the role and never return cost.
   Bills (`bills` + `sales` lines), customers, payments, item removal, barcode.
2. Data layer: extend `ShopApi`; demo runs with a local `auth` stand-in and an Admin/Staff switch, with the same access rules.
3. Role-based menu and screens; Staff and Activity screens.
4. Sell with several lines, payment method, bill print/WhatsApp, barcode (typed, USB, camera).
5. Customers, day summary, reorder list, weekly chart, plain error messages, names in backup.

Review focus: staff reading cost through any table, view or function; a double-tapped bill; a bill partly saved;
two lines of one item exceeding stock together; removing the last admin; stopped login still acting.
