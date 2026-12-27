// Demo backend: the same SQL as the online database, running inside this device.
import { PGlite } from '@electric-sql/pglite'
import migration from '../../supabase/migrations/001_shop.sql?raw'
import { createShopApi } from './shopApi'
import type { Backend, Row } from './types'

async function open(dataDir?: string) {
  const asText = (v: string) => v
  const db = await PGlite.create({ dataDir, parsers: { 1082: asText, 1184: asText } })
  const ready = await db.query<{ t: string | null }>("select to_regclass('public.items')::text as t")
  if (!ready.rows[0].t) await db.exec(`begin; create role anon; create role authenticated; ${migration}; commit;`)
  return db
}

export function createPgliteBackend(dataDir?: string): Backend {
  let opened: Promise<PGlite> | undefined
  const run = async (sql: string, params: unknown[] = []) => (await (opened ??= open(dataDir))).query<Row>(sql, params)
  const scalar = new Set(['add_stock', 'record_sale'])

  return {
    demo: true,
    async signIn() {},
    async signOut() {},
    async isSignedIn() { return true },
    onSignedOut() { return () => {} },
    async rpc(fn, params) {
      const keys = Object.keys(params)
      const args = keys.map((k, i) => `${k} => $${i + 1}`).join(', ')
      const { rows } = await run(`select * from ${fn}(${args})`, keys.map(k => params[k]))
      return scalar.has(fn) ? String(rows[0][fn]) : rows
    },
    async select(table, q) {
      const where: string[] = []
      const params: unknown[] = []
      const add = (col: string, op: string, v: unknown) => { params.push(v); where.push(`${col} ${op} $${params.length}`) }
      q.eq?.forEach(([c, v]) => add(c, '=', v))
      if (q.gte) add(q.gte[0], '>=', q.gte[1])
      if (q.lt) add(q.lt[0], '<', q.lt[1])
      if (q.active) where.push('cancelled_at is null')
      const [from, to] = q.range
      const sql = `select * from ${table}${where.length ? ` where ${where.join(' and ')}` : ''} order by ${q.order.join(', ')} limit ${to - from + 1} offset ${from}`
      return (await run(sql, params)).rows
    },
    async upsert(table, values) {
      const keys = Object.keys(values)
      await run(`insert into ${table} (${keys.join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')})
        on conflict (id) do update set ${keys.filter(k => k !== 'id').map(k => `${k} = excluded.${k}`).join(', ')}`, keys.map(k => values[k]))
    },
    async update(table, values, [col, id]) {
      const keys = Object.keys(values)
      await run(`update ${table} set ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} where ${col} = $${keys.length + 1}`, [...keys.map(k => values[k]), id])
    },
  }
}

export const createDemoApi = (dataDir?: string) => createShopApi(createPgliteBackend(dataDir))
