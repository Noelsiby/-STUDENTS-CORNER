import { beforeEach, expect, test } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { addStock, createTestDb, sell } from './helpers'

let db: PGlite
beforeEach(async () => { db = await createTestDb() })

const report = async (month: string) => {
  const r = (await db.query<Record<string, string>>('select * from month_report($1)', [month])).rows[0]
  return [r.total_income, r.profit_on_sales, r.expenses, r.final_profit].map(Number)
}

test('report counts only that month and ignores cancelled expenses', async () => {
  const id = await addStock(db, { qty: 10, cost: 10 })
  await sell(db, id, 4, 15, '2027-01-31')
  await sell(db, id, 1, 15, '2027-02-01')
  await db.exec(`insert into expenses (expense_date, type, amount) values ('2027-01-03','rent',100), ('2027-02-03','rent',7);
    insert into expenses (expense_date, type, amount, cancelled_at) values ('2027-01-04','other',999, now());`)
  expect(await report('2027-01-01')).toEqual([60, 20, 100, -80])
})

test('empty month returns four zeros', async () => {
  expect(await report('2027-03-01')).toEqual([0, 0, 0, 0])
})

test('best sellers are ordered by pieces', async () => {
  const blue = await addStock(db, { name: 'Blue' })
  const red = await addStock(db, { name: 'Red' })
  await sell(db, blue, 2)
  await sell(db, red, 5)
  const r = await db.query<{ name: string; qty: string }>('select * from best_sellers($1)', ['2027-01-01'])
  expect(r.rows.map(x => [x.name, Number(x.qty)])).toEqual([['Red', 5], ['Blue', 2]])
})

test('bad expenses are rejected', async () => {
  for (const [type, amount] of [['rent', 0], ['rent', -5], ['food', 5]])
    await expect(db.query('insert into expenses (expense_date, type, amount) values ($1,$2,$3)', ['2027-01-01', type, amount])).rejects.toThrow()
})
