// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import Sell from '../../src/screens/Sell'
import { fakeApi, item, show } from '../helpers'

const two = () => vi.fn(async () => [item({ barcode: '111' }), item({ itemId: 'i2', brand: 'Natraj', name: 'Pencil', sellPrice: 5 })])
const add = async (text: string, brand: RegExp) => {
  await userEvent.type(screen.getByLabelText('Search or scan item'), text)
  await userEvent.click(await screen.findByRole('button', { name: brand }))
}
const save = () => screen.getByRole('button', { name: 'Save bill' })
const sent = (fn: unknown) => (fn as { mock: { calls: any[][] } }).mock.calls.map(c => c[0])

test('several items make one bill with total and change', async () => {
  const api = fakeApi({ catalog: two() })
  show(<Sell />, api)
  await add('cel', /Cello/)
  await add('natraj', /Natraj/)
  await userEvent.clear(screen.getByLabelText('Pieces of Pen, Natraj, Pencil'))
  await userEvent.type(screen.getByLabelText('Pieces of Pen, Natraj, Pencil'), '3')
  expect(screen.getByText('Total ₹30.00')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Cash received'), '50')
  expect(screen.getByText('Change ₹20.00')).toBeInTheDocument()
  await userEvent.click(save())
  expect(sent(api.createBill)[0]).toMatchObject({ method: 'cash', received: 50, lines: [{ itemId: 'i1', qty: 1, price: 15 }, { itemId: 'i2', qty: 3, price: 5 }] })
  expect(await screen.findByText('Bill 7')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Print bill' })).toBeInTheDocument()
})

test('a typed or scanned barcode adds the item, and again adds one more', async () => {
  show(<Sell />, fakeApi({ catalog: two() }))
  await screen.findByRole('button', { name: 'Scan with camera' })
  await userEvent.type(screen.getByLabelText('Search or scan item'), '111{Enter}')
  await userEvent.type(screen.getByLabelText('Search or scan item'), '111{Enter}')
  expect(screen.getByLabelText('Pieces of Pen, Cello, Blue')).toHaveValue(2)
})

test('double click saves one bill', async () => {
  let done = (_: string) => {}
  const createBill = vi.fn(() => new Promise<string>(r => { done = r }))
  show(<Sell />, fakeApi({ createBill }))
  await add('cel', /Cello/)
  await userEvent.dblClick(save())
  expect(createBill).toHaveBeenCalledTimes(1)
  done('b1')
  expect(await screen.findByText('Bill 7')).toBeInTheDocument()
})

test('credit needs a customer and saves a new one first', async () => {
  const api = fakeApi()
  show(<Sell />, api)
  await add('cel', /Cello/)
  await userEvent.click(screen.getByLabelText('Credit'))
  await userEvent.click(save())
  expect(screen.getByRole('alert')).toHaveTextContent('Choose a customer')
  await userEvent.type(screen.getByLabelText('New customer name'), 'Anu')
  await userEvent.click(save())
  expect(sent(api.createBill)[0].customerId).toBe(sent(api.addCustomer)[0].id)
})

test('a failed save keeps the bill and reuses the request', async () => {
  const createBill = vi.fn(async () => { throw new Error('Only 0 in stock of Cello Blue') })
  show(<Sell />, fakeApi({ createBill }))
  await add('cel', /Cello/)
  await userEvent.click(save())
  expect(await screen.findByRole('alert')).toHaveTextContent('Only 0 in stock')
  await userEvent.click(save())
  expect(sent(createBill)[1].requestId).toBe(sent(createBill)[0].requestId)
  expect(screen.getByLabelText('Pieces of Pen, Cello, Blue')).toHaveValue(1)
})
