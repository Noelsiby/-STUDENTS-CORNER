import { createShopApi } from './shopApi'
import { createSupabaseBackend } from './supabaseBackend'

export async function createApi() {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (url && key) return createShopApi(createSupabaseBackend(url, key))
  // Loaded only for the demo, so the online app stays small and fast.
  return (await import('./pgliteBackend')).createDemoApi('idb://students-corner-v2')
}
