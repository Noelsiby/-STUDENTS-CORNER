import { expect, test, vi } from 'vitest'
import { createSupabaseBackend } from '../../src/api/supabaseBackend'

const auth = vi.hoisted(() => ({ getSession: vi.fn(), signOut: vi.fn(async () => ({ error: null })), onAuthStateChange: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }))

test('a network failure while reading the session is an error, a missing session is not', async () => {
  const db = createSupabaseBackend('https://x.test', 'k')
  auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch' } })
  await expect(db.isSignedIn()).rejects.toThrow('Could not reach the internet')
  auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null })
  expect(await db.isSignedIn()).toBe(false)
})

test('sign out ends only this device', async () => {
  await createSupabaseBackend('https://x.test', 'k').signOut()
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
})
