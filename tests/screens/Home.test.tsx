// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Home from '../../src/screens/Home'
import { fakeApi, item, show } from '../helpers'

test('shows today sales, month profit, low items and the backup reminder', async () => {
  show(<Home />, fakeApi({
    salesOn: vi.fn(async () => [{ id: 's', itemId: 'i1', qty: 3, unitPrice: 15, unitCost: 10, date: '2027-01-10', cancelled: false }]),
    monthReport: vi.fn(async () => ({ totalIncome: 0, profitOnSales: 0, expenses: 0, finalProfit: 200 })),
    items: vi.fn(async () => [item({ inStock: 2 })]),
  }))
  expect(await screen.findByText('₹45.00')).toBeInTheDocument()
  expect(await screen.findByText('₹200.00')).toBeInTheDocument()
  expect(await screen.findByText('Pen, Cello, Blue')).toBeInTheDocument()
  expect(await screen.findByText(/No backup in the last 7 days/)).toBeInTheDocument()
})

test('no reminder after a recent backup', async () => {
  const api = fakeApi({ lastBackupAt: vi.fn(async () => new Date().toISOString()) })
  show(<Home />, api)
  await screen.findByRole('button', { name: 'Download backup' })
  await vi.waitFor(() => expect(api.lastBackupAt).toHaveBeenCalled())
  expect(screen.queryByText(/No backup in the last 7 days/)).not.toBeInTheDocument()
})

test('backup counts only after the owner confirms the files', async () => {
  const api = fakeApi()
  URL.createObjectURL = () => 'blob:x'
  HTMLAnchorElement.prototype.click = () => {}
  show(<Home />, api)
  const { default: userEvent } = await import('@testing-library/user-event')
  await userEvent.click(await screen.findByRole('button', { name: 'Download backup' }))
  expect(api.markBackup).not.toHaveBeenCalled()
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, all 4 files are saved' }))
  expect(api.markBackup).toHaveBeenCalledTimes(1)
})

test('has a large button for each daily job', () => {
  show(<Home />, fakeApi())
  for (const [name, href] of [['Sell', '/sell'], ['Stock In', '/stock-in'], ['Expenses', '/expenses'], ['Report', '/report']])
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
})
