// Runs on Supabase, not in the app: creating logins needs the service role key, which must never reach a browser.
// One file, so it can be pasted into the Supabase dashboard editor.
import { createClient } from 'npm:@supabase/supabase-js@2'

// The same rule as src/lib/login.ts; a test keeps the two in step.
const mobileEmail = (typed: string) => {
  const number = /^(?:91|0)?(\d{10})$/.exec(typed.replace(/[\s()+-]/g, ''))?.[1]
  return number ? `${number}@mobile.example.com` : ''
}

// `caller` acts as the signed-in person, so the database rules apply to it. `admin` holds the service role.
export async function run(body: any, caller: any, admin: any): Promise<string> {
  const check = await caller.rpc('is_admin')
  if (check.error || check.data !== true) return 'Only the admin can do this'
  if (!['add', 'password', 'remove'].includes(body?.action)) return 'Unknown request'
  const password = String(body.password ?? '')

  if (body.action === 'add') {
    const name = String(body.name ?? '').trim()
    const email = mobileEmail(String(body.mobile ?? ''))
    if (!name) return 'Type the name'
    if (!email) return 'Type a 10-digit mobile number'
    if (password.length < 8) return 'Use at least 8 characters'
    const made = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (made.error) return made.error.code === 'email_exists' ? 'This mobile number already has a login' : made.error.message
    const allowed = await caller.rpc('set_staff', { p_user: made.data.user.id, p_name: name, p_role: 'staff', p_active: true })
    if (!allowed.error) return ''
    await admin.auth.admin.deleteUser(made.data.user.id)
    return allowed.error.message
  }

  const userId = String(body.userId ?? '')
  const target = await caller.from('staff').select('role').eq('user_id', userId).maybeSingle()
  // Never another admin: that would let one admin take over, or delete, the owner's login.
  const isStaff = target.data?.role === 'staff'

  if (body.action === 'remove') {
    if (!isStaff) return 'Only staff can be removed here'
    const gone = await admin.auth.admin.deleteUser(userId)
    if (gone.error && gone.error.code !== 'user_not_found') return gone.error.message
    return (await caller.rpc('remove_staff', { p_user: userId })).error?.message ?? ''
  }

  if (password.length < 8) return 'Use at least 8 characters'
  if (!isStaff) return 'Only a staff password can be set here'
  return (await admin.auth.admin.updateUserById(userId, { password })).error?.message ?? ''
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const deno = (globalThis as any).Deno
deno?.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const url = deno.env.get('SUPABASE_URL')
  const options = { auth: { persistSession: false, autoRefreshToken: false } }
  let error: string
  try {
    const caller = createClient(url, deno.env.get('SUPABASE_ANON_KEY'), { ...options, global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    error = await run(await req.json(), caller, createClient(url, deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), options))
  } catch (e) {
    error = e instanceof Error ? e.message : 'Something went wrong'
  }
  return Response.json({ error }, { headers: cors })
})
