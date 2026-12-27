// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Home from '../../src/screens/Home'
import { fakeApi, item, show } from '../helpers'

test('shows today sales, month profit, low items and the backup reminder', async () => {
  show(<Home />, fakeApi({
    daySummary: vi.fn(async () => ({ cash: 20, upi: 25, credit: 0, paidCash: 0, paidUpi: 0 })),
    monthReport: vi.fn(async () => ({ totalIncome: 0, profitOnSales: 0, expenses: 0, finalProfit: 200, unpaidCredit: 0 })),
    catalog: vi.fn(async () => [item({ inStock: 2 })]),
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
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, all 7 files are saved' }))
  expect(api.markBackup).toHaveBeenCalledTimes(1)
})

test('has a large button for each daily job', () => {
  show(<Home />, fakeApi())
  for (const [name, href] of [['Sell', '/sell'], ['Stock In', '/stock-in'], ['Expenses', '/expenses'], ['Report', '/report']])
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
})

test('staff see today and their jobs, not profit or backup', async () => {
  const api = fakeApi()
  show(<Home />, api, '/', 'staff')
  expect(await screen.findByRole('link', { name: 'Customers' })).toBeInTheDocument()
  expect(screen.queryByText('This month after expenses')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Download backup' })).not.toBeInTheDocument()
  expect(api.monthReport).not.toHaveBeenCalled()
})

test('the admin sees sales for the last 7 days in figures', async () => {
  show(<Home />, fakeApi({ dailySales: vi.fn(async () => [{ date: '2027-01-09', total: 0 }, { date: '2027-01-10', total: 150 }]) }))
  expect(await screen.findByRole('img', { name: /Sun ₹150.00/ })).toBeInTheDocument()
})
