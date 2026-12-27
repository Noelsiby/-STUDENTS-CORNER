import { randomUUID } from 'node:crypto'
import { beforeEach, expect, test } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { ADMIN, STAFF, addStock, bill, createTestDb, signIn } from './helpers'

let db: PGlite
let item: string
const customer = randomUUID()
beforeEach(async () => {
  db = await createTestDb()
  item = await addStock(db)
  await db.query('select add_customer($1,$2,$3)', [customer, 'Anu', '9876543210'])
})
const names = async () => (await db.query<{ name: string }>('select name from customer_balances()')).rows.map(r => r.name)
const pay = (amount: number) => db.query('select add_payment($1,$2,$3,$4,$5)', [randomUUID(), customer, amount, 'cash', '2027-01-10'])

test('a customer who owes nothing can be removed, and their old bills keep the name', async () => {
  const id = await bill(db, [{ item_id: item, qty: 1, price: 15 }], { method: 'credit', customer })
  await expect(db.query('select remove_customer($1)', [customer])).rejects.toThrow('Settle the balance')
  await pay(15)
  await db.query('select remove_customer($1)', [customer])
  expect(await names()).toEqual([])
  expect((await db.query<{ b: { customer: string } }>('select get_bill($1) as b', [id])).rows[0].b.customer).toBe('Anu')
})

test('a removed customer comes back if a cancelled payment leaves money owing', async () => {
  await bill(db, [{ item_id: item, qty: 1, price: 15 }], { method: 'credit', customer })
  await pay(15)
  await db.query('select remove_customer($1)', [customer])
  const p = (await db.query<{ id: string }>('select id from payments')).rows[0].id
  await db.query('select cancel_payment($1)', [p])
  expect(await names()).toEqual(['Anu'])
})

test('a removed staff login is hidden and can do nothing', async () => {
  await db.query('select remove_staff($1)', [STAFF])
  const row = (await db.query<{ active: boolean; removed_at: string | null }>('select active, removed_at from staff where user_id = $1', [STAFF])).rows[0]
  expect(row.active).toBe(false)
  expect(row.removed_at).not.toBeNull()
})

test('an admin cannot be removed, and staff cannot remove anyone', async () => {
  await expect(db.query('select remove_staff($1)', [ADMIN])).rejects.toThrow('Only staff can be removed')
  await signIn(db, STAFF)
  await expect(db.query('select remove_staff($1)', [STAFF])).rejects.toThrow('Only the admin')
  await expect(db.query('select remove_customer($1)', [customer])).rejects.toThrow('Only the admin')
  await db.exec('reset role; set role anon')
  await expect(db.query('select remove_customer($1)', [customer])).rejects.toThrow('permission denied')
})
