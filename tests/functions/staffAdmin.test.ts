import { expect, test, vi } from 'vitest'
import { run } from '../../supabase/functions/staff-admin/index'
import { loginEmail } from '../../src/lib/login'

const setup = ({ isAdmin = true, role = 'staff' as string | null, setFails = false } = {}) => {
  const caller = {
    rpc: vi.fn(async (fn: string, _args?: object) => fn === 'is_admin' ? { data: isAdmin, error: null } : { error: setFails ? { message: 'boom' } : null }),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: role && { role }, error: null }) }) }) }),
  }
  const auth = {
    createUser: vi.fn(async () => ({ data: { user: { id: 'new' } }, error: null as { message: string; code?: string } | null })),
    deleteUser: vi.fn(async () => ({ error: null })),
    updateUserById: vi.fn(async () => ({ error: null })),
  }
  return { caller, auth, admin: { auth: { admin: auth } } }
}
const add = { action: 'add', name: ' Ravi ', mobile: '98765 43210', password: 'secret-pass' }

test('only an admin can add a login or set a password', async () => {
  for (const body of [add, { action: 'password', userId: 'u', password: 'secret-pass' }]) {
    const s = setup({ isAdmin: false })
    expect(await run(body, s.caller, s.admin)).toBe('Only the admin can do this')
    expect(s.auth.createUser).not.toHaveBeenCalled()
    expect(s.auth.updateUserById).not.toHaveBeenCalled()
  }
})

test('adding creates a confirmed mobile login and allows them as staff', async () => {
  const s = setup()
  expect(await run(add, s.caller, s.admin)).toBe('')
  expect(s.auth.createUser).toHaveBeenCalledWith({ email: loginEmail('9876543210'), password: 'secret-pass', email_confirm: true })
  expect(s.caller.rpc).toHaveBeenCalledWith('set_staff', { p_user: 'new', p_name: 'Ravi', p_role: 'staff', p_active: true })
})

test('a role sent by the browser is ignored', async () => {
  const s = setup()
  await run({ ...add, role: 'admin' }, s.caller, s.admin)
  expect(s.caller.rpc).toHaveBeenCalledWith('set_staff', expect.objectContaining({ p_role: 'staff' }))
})

test('bad input creates nothing', async () => {
  for (const [body, problem] of [[{ ...add, name: '  ' }, 'Type the name'], [{ ...add, mobile: '12345' }, 'Type a 10-digit mobile number'], [{ ...add, password: 'short' }, 'Use at least 8 characters'], [{ action: 'other' }, 'Unknown request']] as const) {
    const s = setup()
    expect(await run(body, s.caller, s.admin)).toBe(problem)
    expect(s.auth.createUser).not.toHaveBeenCalled()
  }
})

test('a number that already has a login is reported', async () => {
  const s = setup()
  s.auth.createUser.mockResolvedValueOnce({ data: { user: null as never }, error: { message: 'x', code: 'email_exists' } })
  expect(await run(add, s.caller, s.admin)).toBe('This mobile number already has a login')
})

test('if the new login cannot be allowed, it is removed so the admin can try again', async () => {
  const s = setup({ setFails: true })
  expect(await run(add, s.caller, s.admin)).toBe('boom')
  expect(s.auth.deleteUser).toHaveBeenCalledWith('new')
})

test('a new password can be set for staff, never for an admin', async () => {
  const s = setup()
  expect(await run({ action: 'password', userId: 'u', password: 'secret-pass' }, s.caller, s.admin)).toBe('')
  expect(s.auth.updateUserById).toHaveBeenCalledWith('u', { password: 'secret-pass' })
  for (const role of ['admin', null]) {
    const a = setup({ role })
    expect(await run({ action: 'password', userId: 'u', password: 'secret-pass' }, a.caller, a.admin)).toBe('Only a staff password can be set here')
    expect(a.auth.updateUserById).not.toHaveBeenCalled()
  }
})

test('removing a staff person deletes the login and hides them', async () => {
  const s = setup()
  expect(await run({ action: 'remove', userId: 'u' }, s.caller, s.admin)).toBe('')
  expect(s.auth.deleteUser).toHaveBeenCalledWith('u')
  expect(s.caller.rpc).toHaveBeenCalledWith('remove_staff', { p_user: 'u' })
})

test('an admin login is never deleted', async () => {
  for (const role of ['admin', null]) {
    const s = setup({ role })
    expect(await run({ action: 'remove', userId: 'u' }, s.caller, s.admin)).toBe('Only staff can be removed here')
    expect(s.auth.deleteUser).not.toHaveBeenCalled()
  }
})

test('a login already deleted can still be hidden; another failure hides nothing', async () => {
  const gone = setup()
  gone.auth.deleteUser.mockResolvedValueOnce({ error: { message: 'x', code: 'user_not_found' } as never })
  expect(await run({ action: 'remove', userId: 'u' }, gone.caller, gone.admin)).toBe('')
  const down = setup()
  down.auth.deleteUser.mockResolvedValueOnce({ error: { message: 'down' } as never })
  expect(await run({ action: 'remove', userId: 'u' }, down.caller, down.admin)).toBe('down')
  expect(down.caller.rpc).not.toHaveBeenCalledWith('remove_staff', expect.anything())
})
