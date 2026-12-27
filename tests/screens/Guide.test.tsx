// @vitest-environment jsdom
import { existsSync } from 'node:fs'
import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import App from '../../src/App'
import Guide from '../../src/screens/Guide'
import { fakeApi, profile, show } from '../helpers'

const services = ['Supabase', 'Cloudflare', 'GitHub', 'WhatsApp']

test('both roles can open the guide from the menu', async () => {
  for (const role of ['admin', 'staff'] as const) {
    const view = show(<App />, fakeApi({ profile: vi.fn(async () => profile(role)) }), '/guide')
    expect(await screen.findByRole('heading', { level: 1, name: 'Guide' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Guide' })).toBeInTheDocument()
    view.unmount()
  }
})

test('the admin gets every topic and the services the app uses', () => {
  show(<Guide />, fakeApi())
  for (const name of ['Sell: make a bill', 'Stock In: add items you bought', 'Expenses', 'Staff: who can use the app'])
    expect(screen.getByText(name)).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Services this app uses' })).toBeInTheDocument()
  for (const s of services) expect(screen.getByText(s, { selector: 'dt' })).toBeInTheDocument()
})

test('staff are not shown admin topics, but still see the services', () => {
  show(<Guide />, fakeApi(), '/guide', 'staff')
  expect(screen.getByText('Sell: make a bill')).toBeInTheDocument()
  for (const name of ['Stock In: add items you bought', 'Expenses', 'Monthly report', 'Staff: who can use the app'])
    expect(screen.queryByText(name)).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Services this app uses' })).toBeInTheDocument()
})

test('every picture the guide shows is in the app', () => {
  for (const role of ['admin', 'staff'] as const) {
    const view = show(<Guide />, fakeApi(), '/guide', role)
    const pictures = [...view.container.querySelectorAll('img')].map(i => i.getAttribute('src')!)
    expect(pictures.length).toBeGreaterThan(5)
    for (const src of pictures) expect(existsSync(`public${src}`), src).toBe(true)
    view.unmount()
  }
})
