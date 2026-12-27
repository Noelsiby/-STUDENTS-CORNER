import { randomUUID } from 'node:crypto'
import { beforeEach, expect, test } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { ADMIN, STAFF, addStock, bill, createTestDb, sell, signIn } from './helpers'

let db: PGlite
let item: string
beforeEach(async () => { db = await createTestDb(); item = await addStock(db) })

const tables = ['staff', 'items', 'stock_entries', 'customers', 'bills', 'sales', 'payments', 'expenses', 'shop_settings', 'item_summary']
const rows = async (sql: string, p: unknown[] = []) => (await db.query<Record<string, any>>(sql, p)).rows

test('not signed in: everything is refused', async () => {
  await db.exec('reset role; set role anon')
  for (const t of tables) await expect(db.query(`select * from ${t}`)).rejects.toThrow('permission denied')
  await expect(db.query('select * from catalog()')).rejects.toThrow('permission denied')
  await expect(sell(db, item, 1)).rejects.toThrow('permission denied')
})

test('staff read no table and never see cost', async () => {
  await sell(db, item, 1)
  await signIn(db, STAFF)
  for (const t of tables) expect(await rows(`select * from ${t}`)).toHaveLength(0)
  const seen = JSON.stringify([await rows('select * from catalog()'), await rows('select bills_on($1)', ['2027-01-10']), await rows('select * from day_summary($1)', ['2027-01-10'])])
  expect(seen).not.toMatch(/cost|profit/i)
})

test('staff can sell and take credit, and nothing reserved for the admin', async () => {
  await signIn(db, STAFF)
  const customer = randomUUID()
  await db.query('select add_customer($1,$2,$3)', [customer, 'Anu', '9876543210'])
  await bill(db, [{ item_id: item, qty: 1, price: 15 }], { method: 'credit', customer })
  await db.query('select add_payment($1,$2,5,$3,$4)', [randomUUID(), customer, 'upi', '2027-01-10'])
  expect(Number((await rows('select owed from customer_balances()'))[0].owed)).toBe(10)
  const id = randomUUID()
  for (const sql of [`select add_stock('${id}','a','b','c',1,1,1,'2027-01-01')`, `select cancel_bill('${id}')`, `select update_sale('${id}',1,1)`,
    `select remove_item('${item}')`, `select cancel_stock_entry('${id}')`, `select cancel_payment('${id}')`, `select set_staff('${STAFF}','x','admin',true)`,
    `select * from month_report('2027-01-01')`, `select * from best_sellers('2027-01-01')`, `select * from staff_activity('2027-01-01')`, `select * from daily_sales('2027-01-01','2027-01-02')`])
    await expect(db.query(sql), sql).rejects.toThrow('Only the admin')
  await expect(db.query(`insert into expenses (expense_date, type, amount) values ('2027-01-01','rent',1)`)).rejects.toThrow('row-level security')
  await db.query('update items set sell_price = 1')
  await signIn(db, ADMIN)
  expect(Number((await rows('select sell_price from items'))[0].sell_price)).toBe(15)
})

test('direct writes to stock, bills and staff are refused even for the admin', async () => {
  for (const sql of ['update sales set unit_price = 0', 'delete from bills', 'update stock_entries set qty = 99', 'update items set avg_cost = 0', `update staff set role = 'admin'`])
    await expect(db.query(sql), sql).rejects.toThrow('permission denied')
})

test('a stopped or new login can do nothing', async () => {
  await db.query('select set_staff($1,$2,$3,false)', [STAFF, 'Helper', 'staff'])
  await signIn(db, STAFF)
  await expect(db.query('select * from catalog()')).rejects.toThrow('not active')
  await expect(sell(db, item, 1)).rejects.toThrow('not active')
  await db.exec(`reset role; insert into auth.users values ('00000000-0000-0000-0000-00000000000c','new@shop')`)
  await signIn(db, '00000000-0000-0000-0000-00000000000c')
  await expect(db.query('select * from catalog()')).rejects.toThrow('not active')
})

test('the last admin cannot be removed', async () => {
  await expect(db.query('select set_staff($1,$2,$3,true)', [ADMIN, 'Owner', 'staff'])).rejects.toThrow('at least one active admin')
  await expect(db.query('select set_staff($1,$2,$3,false)', [ADMIN, 'Owner', 'admin'])).rejects.toThrow('at least one active admin')
})
