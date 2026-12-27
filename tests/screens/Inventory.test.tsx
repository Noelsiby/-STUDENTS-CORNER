// @vitest-environment jsdom
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { expect, test, vi } from 'vitest'
import Inventory from '../../src/screens/Inventory'
import ItemHistory from '../../src/screens/ItemHistory'
import { fakeApi, item, show } from '../helpers'

const two = () => fakeApi({ items: vi.fn(async () => [item(), item({ itemId: 'i2', category: 'Book', brand: 'Classmate', name: '200 pages', inStock: 5 })]) })

test('shows the paper-sheet columns and marks low stock in words', async () => {
  show(<Inventory />, two())
  await screen.findByRole('table')
  expect(screen.getAllByRole('columnheader').map(h => h.textContent)).toEqual(
    ['Category', 'Brand', 'Item', 'Pieces bought', 'Cost price', 'Selling price', 'Pieces sold', 'Pieces in stock', 'Total income', 'Profit'])
  expect(within(screen.getByRole('row', { name: /Classmate/ })).getByText('Running low')).toBeInTheDocument()
  expect(within(screen.getByRole('row', { name: /Cello/ })).queryByText('Running low')).not.toBeInTheDocument()
})

test('search and filters narrow the rows', async () => {
  show(<Inventory />, two())
  await screen.findByRole('table')
  await userEvent.selectOptions(screen.getByLabelText('Category'), 'Book')
  expect(screen.queryByRole('row', { name: /Cello/ })).not.toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('Category'), '')
  await userEvent.type(screen.getByLabelText('Search'), 'cello')
  expect(screen.queryByRole('row', { name: /Classmate/ })).not.toBeInTheDocument()
})

const history = () => fakeApi({ history: vi.fn(async () => ({
  entries: [{ id: 'e1', itemId: 'i1', qty: 10, costPrice: 10, sellPrice: 15, date: '2027-01-05', cancelled: false }],
  sales: [{ id: 's1', itemId: 'i1', qty: 2, unitPrice: 15, unitCost: 10, date: '2027-01-10', cancelled: false }],
})) })
const page = <Routes><Route path="/inventory/:itemId" element={<ItemHistory />} /></Routes>

test('editing a sale saves the new values', async () => {
  const api = history()
  show(page, api, '/inventory/i1')
  await userEvent.click(await screen.findByRole('button', { name: 'Edit sale of 2027-01-10' }))
  await userEvent.clear(screen.getByLabelText('Pieces'))
  await userEvent.type(screen.getByLabelText('Pieces'), '3')
  await userEvent.click(screen.getByRole('button', { name: 'Save change' }))
  expect(api.updateSale).toHaveBeenCalledWith('s1', { qty: 3, price: 15, date: '2027-01-10' })
})

test('cancel asks first', async () => {
  const api = history()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  show(page, api, '/inventory/i1')
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel stock entry of 2027-01-05' }))
  expect(confirm).toHaveBeenCalled()
  expect(api.cancelStockEntry).not.toHaveBeenCalled()
  confirm.mockRestore()
})
