// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import App from '../../src/App'
import { fakeApi, profile, show } from '../helpers'

const signedIn = async () => within(await screen.findByRole('group', { name: 'Signed in' }))

test('the menu shows the name, role and login of who is signed in', async () => {
  show(<App />, fakeApi({ profile: vi.fn(async () => ({ ...profile('admin'), name: 'George', login: 'shop@example.com' })) }))
  const box = await signedIn()
  expect(box.getByText('George')).toBeInTheDocument()
  expect(box.getByText('Admin')).toBeInTheDocument()
  expect(box.getByText('shop@example.com')).toBeInTheDocument()
})

test('a mobile login shows as the number, and only once when there is no name', async () => {
  show(<App />, fakeApi({ profile: vi.fn(async () => ({ ...profile('staff'), name: '9876543210@mobile.example.com', login: '9876543210@mobile.example.com' })) }))
  const box = await signedIn()
  expect(box.getAllByText('9876543210')).toHaveLength(1)
  expect(box.getByText('Staff')).toBeInTheDocument()
})
