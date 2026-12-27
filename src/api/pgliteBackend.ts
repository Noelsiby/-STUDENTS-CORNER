// Demo backend: the same SQL and access rules as the online database, running inside this device.
import { PGlite } from '@electric-sql/pglite'
import migration from '../../supabase/migrations/001_shop.sql?raw'
import removal from '../../supabase/migrations/002_remove.sql?raw'
import localAuth from './localAuth.sql?raw'
import { createShopApi } from './shopApi'
import type { Backend, Role, Row } from './types'

const users: Record<Role, string> = { admin: '00000000-0000-0000-0000-00000000000a', staff: '00000000-0000-0000-0000-00000000000b' }
const signedInAs = (db: PGlite, role: Role) => db.exec(`reset role; set request.jwt.claim.sub = '${users[role]}'; set role authenticated`)

async function open(dataDir?: string) {
  const asText = (v: string) => v
  const db = await PGlite.create({ dataDir, parsers: { 1082: asText, 1184: asText } })
  const ready = await db.query<{ t: string | null }>("select to_regclass('public.items')::text as t")
  if (!ready.rows[0].t) {
    await db.exec(`begin; ${localAuth}; ${migration};
      insert into auth.users (id, email) values ('${users.admin}', 'admin@demo'); insert into auth.users (id, email) values ('${users.staff}', 'staff@demo');
      update staff set name = 'Demo admin' where user_id = '${users.admin}';
      update staff set name = 'Demo staff', active = true where user_id = '${users.staff}'; commit;`)
  }
  const upgraded = await db.query("select 1 from information_schema.columns where table_name = 'staff' and column_name = 'removed_at'")
  if (!upgraded.rows.length) await db.exec(`begin; ${removal}; commit;`)
  await signedInAs(db, 'admin')
  return db
}

export function createPgliteBackend(dataDir?: string): Backend {
  let opened: Promise<PGlite> | undefined
  const ready = () => (opened ??= open(dataDir))
  const run = async (sql: string, params: unknown[] = []) => (await ready()).query<Row>(sql, params)
  const single = new Set(['add_stock', 'create_bill', 'get_bill', 'bills_on', 'customer_history'])

  return {
    demo: true,
    async signIn() {},
    async signOut() {},
    async changePassword() { throw new Error('The demo has no passwords to change.') },
    async login() { return '' },
    async staffAdmin() { throw new Error('The demo cannot create logins.') },
    async isSignedIn() { return true },
    onSignedOut() { return () => {} },
    async switchDemoRole(role) { await signedInAs(await ready(), role) },
    async rpc(fn, params, range) {
      const keys = Object.keys(params)
      const args = keys.map((k, i) => `${k} => $${i + 1}`).join(', ')
      const page = range ? ` limit ${range[1] - range[0] + 1} offset ${range[0]}` : ''
      const { rows } = await run(`select * from ${fn}(${args})${page}`, keys.map(k => params[k]))
      return single.has(fn) ? rows[0][fn] : rows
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
