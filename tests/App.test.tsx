// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import App from '../src/App'
import { fakeApi, show } from './helpers'

test('signed out shows only the sign-in form', async () => {
  show(<App />, fakeApi({ isSignedIn: vi.fn(async () => false) }))
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

test('signed in shows the shop name and every screen', async () => {
  show(<App />, fakeApi())
  expect((await screen.findAllByText('STUDENTS CORNER')).length).toBeGreaterThan(0)
  for (const name of ['Home', 'Sell', 'Stock In', 'Inventory', 'Expenses', 'Report'])
    expect(screen.getAllByRole('link', { name }).length).toBeGreaterThan(0)
})
