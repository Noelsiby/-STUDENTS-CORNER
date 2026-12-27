// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import Expenses from '../../src/screens/Expenses'
import Report from '../../src/screens/Report'
import { fakeApi, show } from '../helpers'

test('saving an expense calls saveExpense and updates the month total', async () => {
  const list: any[] = []
  const api = fakeApi({ expenses: vi.fn(async () => [...list]), saveExpense: vi.fn(async e => { list.push(e) }) })
  show(<Expenses />, api)
  await userEvent.type(screen.getByLabelText('Amount'), '100')
  await userEvent.click(screen.getByRole('button', { name: 'Add expense' }))
  expect(api.saveExpense).toHaveBeenCalledWith(expect.objectContaining({ type: 'rent', amount: 100 }))
  expect(await screen.findByText('Month total ₹100.00')).toBeInTheDocument()
})

test('zero or negative amount is refused', async () => {
  const api = fakeApi()
  show(<Expenses />, api)
  await userEvent.type(screen.getByLabelText('Amount'), '0')
  await userEvent.click(screen.getByRole('button', { name: 'Add expense' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Amount must be more than zero')
  expect(api.saveExpense).not.toHaveBeenCalled()
})

test('report shows the four figures and words a loss', async () => {
  show(<Report />, fakeApi({ monthReport: vi.fn(async () => ({ totalIncome: 60, profitOnSales: 20, expenses: 100, finalProfit: -80, unpaidCredit: 0 })) }))
  expect(await screen.findByText('Loss ₹80.00')).toBeInTheDocument()
  for (const t of ['Total income', 'Profit on sales', 'Expenses', 'Final profit']) expect(screen.getByText(t)).toBeInTheDocument()
})

test('an empty month shows zeros', async () => {
  show(<Report />, fakeApi())
  expect(await screen.findAllByText('₹0.00')).toHaveLength(5)
})
