// @vitest-environment jsdom
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { expect, test, vi } from 'vitest'
import App from '../../src/App'
import Expenses from '../../src/screens/Expenses'
import ItemHistory from '../../src/screens/ItemHistory'
import Report from '../../src/screens/Report'
import Sell from '../../src/screens/Sell'
import StockIn from '../../src/screens/StockIn'
import { fakeApi, item, show } from '../helpers'

const calls = <T,>(fn: unknown) => (fn as { mock: { calls: T[][] } }).mock.calls.map(c => c[0])
const offline = async () => { throw new Error('Could not reach the internet.') }

test('saving an item sends only what was changed', async () => {
  const api = fakeApi()
  show(<Routes><Route path="/inventory/:itemId" element={<ItemHistory />} /></Routes>, api, '/inventory/i1')
  const low = await screen.findByLabelText('Running low at')
  await userEvent.clear(low)
  await userEvent.type(low, '2')
  await userEvent.click(screen.getByRole('button', { name: 'Save item' }))
  expect(api.updateItem).toHaveBeenCalledWith('i1', { lowStock: 2 })
})

test('a different expense after a failed save does not reuse the id', async () => {
  const saveExpense = vi.fn(offline)
  show(<Expenses />, fakeApi({ saveExpense }))
  await userEvent.type(screen.getByLabelText('Amount'), '5000')
  await userEvent.click(screen.getByRole('button', { name: 'Add expense' }))
  await userEvent.selectOptions(screen.getByLabelText('Type'), 'electricity')
  await userEvent.click(screen.getByRole('button', { name: 'Add expense' }))
  const [a, b] = calls<{ id: string }>(saveExpense)
  expect(b.id).not.toBe(a.id)
})

test('editing an expense can be closed without saving', async () => {
  show(<Expenses />, fakeApi({ expenses: vi.fn(async () => [{ id: 'x', date: '2027-01-01', type: 'rent' as const, amount: 9, note: '' }]) }))
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.getByRole('button', { name: 'Add expense' })).toBeInTheDocument()
  expect(screen.getByLabelText('Amount')).toHaveValue(null)
})

test('sell refreshes stock and price when the app is opened again', async () => {
  let current = item({ inStock: 0 })
  const api = fakeApi({ catalog: vi.fn(async () => [current]) })
  show(<Sell />, api)
  await userEvent.type(screen.getByLabelText('Search or scan item'), 'cel')
  await userEvent.click(await screen.findByRole('button', { name: /Cello/ }))
  current = item({ inStock: 50, sellPrice: 20 })
  await act(async () => { window.dispatchEvent(new Event('focus')) })
  expect(screen.getByText('50 in stock')).toBeInTheDocument()
  expect(screen.getByLabelText('Price of Pen, Cello, Blue')).toHaveValue(20)
})

test('a month that fails to load does not show the previous month', async () => {
  const monthReport = vi.fn()
    .mockResolvedValueOnce({ totalIncome: 60, profitOnSales: 20, expenses: 0, finalProfit: 20, unpaidCredit: 0 })
    .mockImplementation(offline)
  show(<Report />, fakeApi({ monthReport }))
  await screen.findByText('₹60.00')
  const { fireEvent } = await import('@testing-library/react')
  fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2020-01' } })
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  expect(screen.queryByText('₹60.00')).not.toBeInTheDocument()
})

test('no expense total is shown when the month did not load', async () => {
  show(<Expenses />, fakeApi({ expenses: vi.fn(offline) }))
  await screen.findByRole('alert')
  expect(screen.queryByText(/Month total/)).not.toBeInTheDocument()
})

test('no internet at opening is not treated as signed out', async () => {
  const isSignedIn = vi.fn().mockRejectedValueOnce(new Error('Could not reach the internet.')).mockResolvedValue(true)
  show(<App />, fakeApi({ isSignedIn }))
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
  expect((await screen.findAllByRole('link', { name: 'Sell' })).length).toBeGreaterThan(0)
})

test('a lost session returns to sign in, and a failed sign out is shown', async () => {
  let lose = () => {}
  show(<App />, fakeApi({ signOut: vi.fn(offline), onSignedOut: cb => { lose = cb; return () => {} } }))
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach')
  act(() => lose())
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
})

test('changing the stock date makes a new request', async () => {
  const addStock = vi.fn(offline)
  show(<StockIn />, fakeApi({ addStock }))
  await screen.findByRole('option', { name: 'Pen, Cello, Blue' })
  await userEvent.selectOptions(screen.getByLabelText('Existing item'), 'i1')
  await userEvent.type(screen.getByLabelText('Pieces'), '5')
  await userEvent.click(screen.getByRole('button', { name: 'Add stock' }))
  const { fireEvent } = await import('@testing-library/react')
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2020-01-01' } })
  await userEvent.click(screen.getByRole('button', { name: 'Add stock' }))
  const [a, b] = calls<{ requestId: string }>(addStock)
  expect(b.requestId).not.toBe(a.requestId)
})
