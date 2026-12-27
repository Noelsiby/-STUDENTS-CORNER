import { createClient } from '@supabase/supabase-js'
import { friendlyError } from './errors'
import type { Backend, Row } from './types'

export { friendlyError }

export function createSupabaseBackend(url: string, anonKey: string): Backend {
  const client = createClient(url, anonKey)
  const check = <T extends { error: { message: string } | null }>(r: T): T => {
    if (r.error) throw new Error(friendlyError(r.error.message))
    return r
  }
  return {
    demo: false,
    async signIn(email, password) { check(await client.auth.signInWithPassword({ email, password })) },
    // The current password is checked first, so someone at an unattended screen cannot change it.
    async changePassword(current, next) {
      const email = (await client.auth.getSession()).data.session?.user.email
      if (!email) throw new Error('Sign in again, then change the password.')
      const { error } = await client.auth.signInWithPassword({ email, password: current })
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'The current password is wrong' : friendlyError(error.message))
      check(await client.auth.updateUser({ password: next }))
    },
    async login() { return (await client.auth.getSession()).data.session?.user.email ?? '' },
    async staffAdmin(body) {
      const { data, error } = await client.functions.invoke('staff-admin', { body })
      if (error) throw new Error(error.name === 'FunctionsHttpError' ? 'Adding staff is not set up on the server yet.' : friendlyError(error.message))
      if (data.error) throw new Error(friendlyError(data.error))
    },
    // 'local' ends the session on this device only; the other device stays signed in.
    async signOut() { check(await client.auth.signOut({ scope: 'local' })) },
    async isSignedIn() {
      const { data, error } = await client.auth.getSession()
      // No internet while refreshing is not the same as being signed out.
      if (error?.name === 'AuthRetryableFetchError') throw new Error(friendlyError(error.message))
      return data.session != null
    },
    onSignedOut(callback) {
      const { data } = client.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') callback() })
      return () => data.subscription.unsubscribe()
    },
    async rpc(fn, params, range) {
      const args = typeof params.p_lines === 'string' ? { ...params, p_lines: JSON.parse(params.p_lines) } : params
      const call = client.rpc(fn, args)
      return check(await (range ? call.range(...range) : call)).data
    },
    async select(table, q) {
      let query = client.from(table).select('*')
      q.eq?.forEach(([c, v]) => { query = query.eq(c, v as string) })
      if (q.gte) query = query.gte(q.gte[0], q.gte[1])
      if (q.lt) query = query.lt(q.lt[0], q.lt[1])
      if (q.active) query = query.is('cancelled_at', null)
      q.order.forEach(c => { query = query.order(c) })
      return (check(await query.range(...q.range)).data ?? []) as Row[]
    },
    async upsert(table, values) { check(await client.from(table).upsert(values)) },
    async update(table, values, [col, id]) { check(await client.from(table).update(values).eq(col, id as string)) },
  }
}
