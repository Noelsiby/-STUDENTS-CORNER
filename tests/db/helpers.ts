import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

const migration = readFileSync(new URL('../../supabase/migrations/001_shop.sql', import.meta.url), 'utf8')

export async function createTestDb() {
  const db = new PGlite()
  await db.exec('create role anon; create role authenticated;')
  await db.exec(migration)
  return db
}

export async function addStock(db: PGlite, o: Partial<{ req: string; category: string; brand: string; name: string; qty: number; cost: number; sell: number; date: string }> = {}) {
  const v = { req: randomUUID(), category: 'Pen', brand: 'Cello', name: 'Blue', qty: 10, cost: 10, sell: 15, date: '2027-01-05', ...o }
  const r = await db.query<{ id: string }>('select add_stock($1,$2,$3,$4,$5,$6,$7,$8) as id',
    [v.req, v.category, v.brand, v.name, v.qty, v.cost, v.sell, v.date])
  return r.rows[0].id
}

export async function sell(db: PGlite, item: string, qty: number, price = 15, date = '2027-01-10', req: string = randomUUID()) {
  const r = await db.query<{ id: string }>('select record_sale($1,$2,$3,$4,$5) as id', [req, item, qty, price, date])
  return r.rows[0].id
}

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
