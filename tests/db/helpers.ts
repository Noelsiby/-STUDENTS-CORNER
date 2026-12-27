import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
export const ADMIN = '00000000-0000-0000-0000-00000000000a'
export const STAFF = '00000000-0000-0000-0000-00000000000b'

export async function createTestDb() {
  const db = new PGlite()
  await db.exec(read('../../src/api/localAuth.sql'))
  await db.exec(read('../../supabase/migrations/001_shop.sql'))
  await db.exec(read('../../supabase/migrations/002_remove.sql'))
  await db.exec(`insert into auth.users values ('${ADMIN}', 'owner@shop'); insert into auth.users values ('${STAFF}', 'helper@shop');
    update staff set active = true, name = 'Helper' where user_id = '${STAFF}';`)
  await signIn(db, ADMIN)
  return db
}

/** Act as this login, with the same access rules as the online database. */
export async function signIn(db: PGlite, user: string) {
  await db.exec(`reset role; set request.jwt.claim.sub = '${user}'; set role authenticated`)
}

export async function addStock(db: PGlite, o: Partial<{ req: string; category: string; brand: string; name: string; qty: number; cost: number; sell: number; date: string; barcode: string }> = {}) {
  const v = { req: randomUUID(), category: 'Pen', brand: 'Cello', name: 'Blue', qty: 10, cost: 10, sell: 15, date: '2027-01-05', barcode: null, ...o }
  const r = await db.query<{ id: string }>('select add_stock($1,$2,$3,$4,$5,$6,$7,$8,$9) as id',
    [v.req, v.category, v.brand, v.name, v.qty, v.cost, v.sell, v.date, v.barcode])
  return r.rows[0].id
}

export async function bill(db: PGlite, lines: { item_id: string; qty: number; price: number }[], o: Partial<{ method: string; customer: string; received: number; date: string; req: string }> = {}) {
  const v = { method: 'cash', customer: null, received: null, date: '2027-01-10', req: randomUUID(), ...o }
  const r = await db.query<{ id: string }>('select create_bill($1,$2,$3,$4,$5,$6) as id',
    [v.req, JSON.stringify(lines), v.method, v.customer, v.received, v.date])
  return r.rows[0].id
}

/** One-line bill; returns the sale line id. */
export async function sell(db: PGlite, item: string, qty: number, price = 15, date = '2027-01-10', req: string = randomUUID()) {
  const id = await bill(db, [{ item_id: item, qty, price }], { date, req })
  return (await db.query<{ id: string }>('select id from sales where bill_id = $1', [id])).rows[0].id
}

export const billOf = async (db: PGlite, line: string) =>
  (await db.query<{ bill_id: string }>('select bill_id from sales where id = $1', [line])).rows[0].bill_id

export async function summary(db: PGlite, item: string) {
  const r = await db.query<Record<string, string>>('select * from item_summary where item_id = $1', [item])
  const s = r.rows[0]
  return {
    avgCost: Number(s.avg_cost), sellPrice: Number(s.sell_price), bought: Number(s.bought), sold: Number(s.sold),
    inStock: Number(s.in_stock), totalIncome: Number(s.total_income), profit: Number(s.profit),
  }
}

export async function count(db: PGlite, table: string) {
  return Number((await db.query<{ n: string }>(`select count(*) as n from ${table}`)).rows[0].n)
}
