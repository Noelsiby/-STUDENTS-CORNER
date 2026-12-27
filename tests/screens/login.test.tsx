// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import App from '../../src/App'
import Password from '../../src/screens/Password'
import SignIn from '../../src/screens/SignIn'
import Staff from '../../src/screens/Staff'
import { fakeApi, show } from '../helpers'

test('signing in with a mobile number', async () => {
  const api = fakeApi()
  show(<SignIn onSignedIn={() => {}} />, api)
  await userEvent.type(screen.getByLabelText('Mobile number or email'), '98765 43210')
  await userEvent.type(screen.getByLabelText('Password'), 'secret-one')
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(api.signIn).toHaveBeenCalledWith('9876543210@mobile.example.com', 'secret-one')
})

const fill = async (current: string, next: string, again: string) => {
  await userEvent.type(screen.getByLabelText('Current password'), current)
  await userEvent.type(screen.getByLabelText('New password'), next)
  await userEvent.type(screen.getByLabelText('New password again'), again)
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
}

test('changing the password needs the two new ones to match', async () => {
  const api = fakeApi()
  show(<Password />, api)
  await fill('old-password', 'new-password', 'new-passwore')
  expect(screen.getByRole('alert')).toHaveTextContent('do not match')
  expect(api.changePassword).not.toHaveBeenCalled()
})

test('the password is changed and the fields are emptied', async () => {
  const api = fakeApi()
  show(<Password />, api)
  await fill('old-password', 'new-password', 'new-password')
  expect(api.changePassword).toHaveBeenCalledWith('old-password', 'new-password')
  expect(await screen.findByText('Password changed')).toBeInTheDocument()
  expect(screen.getByLabelText('Current password')).toHaveValue('')
})

test('a wrong current password is explained', async () => {
  show(<Password />, fakeApi({ changePassword: vi.fn(async () => { throw new Error('The current password is wrong') }) }))
  await fill('bad', 'new-password', 'new-password')
  expect(await screen.findByRole('alert')).toHaveTextContent('current password is wrong')
})

test('staff and admin both have the Password screen', async () => {
  show(<App />, fakeApi(), '/', 'staff')
  expect((await screen.findAllByRole('link', { name: 'Password' })).length).toBeGreaterThan(0)
})

test('the Staff screen shows a mobile login as a number', async () => {
  show(<Staff />, fakeApi({ staff: vi.fn(async () => [{ userId: 'u', email: '9876543210@mobile.example.com', name: '', role: 'staff' as const, active: false }]) }))
  expect(await screen.findByLabelText('Name for 9876543210')).toHaveValue('')
})
