import { createDemoApi } from './pgliteBackend'
import { createShopApi } from './shopApi'
import { createSupabaseBackend } from './supabaseBackend'

export function createApi() {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  return url && key ? createShopApi(createSupabaseBackend(url, key)) : createDemoApi('idb://students-corner')
}
