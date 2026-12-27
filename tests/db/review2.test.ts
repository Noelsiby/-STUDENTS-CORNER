import { expect, test } from 'vitest'
import { ADMIN, STAFF, addStock, bill, createTestDb, signIn } from './helpers'

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const admins = async (db: Awaited<ReturnType<typeof createTestDb>>) => {
  await db.exec('reset role')
  return (await db.query<{ email: string }>("select email from staff where role = 'admin' and active")).rows.map(r => r.email)
}

test('a recreated admin login becomes admin again', async () => {
  const db = await createTestDb()
  await db.exec(`reset role; delete from auth.users where id = '${ADMIN}';
    insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000c', 'owner@shop')`)
  expect(await admins(db)).toEqual(['owner@shop'])
  expect((await db.query<{ active: boolean }>(`select active from staff where user_id = '${ADMIN}'`)).rows[0].active).toBe(false)
})

test('staff records are dated today by the server; the admin may pick the day', async () => {
  const db = await createTestDb()
  const item = await addStock(db)
  await bill(db, [{ item_id: item, qty: 1, price: 15 }], { date: '2019-01-01' })
  await signIn(db, STAFF)
  await bill(db, [{ item_id: item, qty: 1, price: 15 }], { date: '2019-01-01' })
  await db.query("select add_customer('00000000-0000-0000-0000-0000000000c1','Anu','')")
  await db.query("select add_payment(gen_random_uuid(),'00000000-0000-0000-0000-0000000000c1',5,'cash','2030-01-01')")
  await signIn(db, ADMIN)
  const dates = (await db.query<{ d: string }>('select bill_date::text as d from bills order by number')).rows.map(r => r.d)
  expect(dates).toEqual(['2019-01-01', today()])
  expect((await db.query<{ d: string }>('select pay_date::text as d from payments')).rows[0].d).toBe(today())
})

test('cancelling a bill brings a removed item back to the lists', async () => {
  const db = await createTestDb()
  const item = await addStock(db, { qty: 1 })
  const id = await bill(db, [{ item_id: item, qty: 1, price: 15 }])
  await db.query('select remove_item($1)', [item])
  await db.query('select cancel_bill($1)', [id])
  expect((await db.query('select * from catalog()')).rows).toHaveLength(1)
})

test('only the admin can correct a customer', async () => {
  const db = await createTestDb()
  const c = '00000000-0000-0000-0000-0000000000c1'
  await db.query(`select add_customer('${c}','Anu','111')`)
  await db.query(`select update_customer('${c}',' Anu K ','222')`)
  expect((await db.query('select name, phone from customer_balances()')).rows[0]).toEqual({ name: 'Anu K', phone: '222' })
  await signIn(db, STAFF)
  await expect(db.query(`select update_customer('${c}','X','1')`)).rejects.toThrow('Only the admin')
})

test('logins made before the script runs: the oldest is the admin', async () => {
  const { PGlite } = await import('@electric-sql/pglite')
  const { readFileSync } = await import('node:fs')
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8')
  const db = new PGlite()
  await db.exec(read('../../src/api/localAuth.sql'))
  await db.exec(`insert into auth.users values ('${ADMIN}', 'owner@shop', '2026-01-01'); insert into auth.users values ('${STAFF}', 'asha@shop', '2026-02-01')`)
  await db.exec(read('../../supabase/migrations/001_shop.sql'))
  expect((await db.query("select email from staff where role = 'admin'")).rows).toEqual([{ email: 'owner@shop' }])
})
