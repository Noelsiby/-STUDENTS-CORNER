// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import BillView from '../../src/components/BillView'
import Customers from '../../src/screens/Customers'
import Sell from '../../src/screens/Sell'
import { bill, fakeApi, item, show } from '../helpers'

const box = () => screen.getByLabelText('Search or scan item')
const add = async () => {
  await userEvent.type(box(), 'cel')
  await userEvent.click(await screen.findByRole('button', { name: /Cello/ }))
}
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save bill' }))

test('Enter in a bill field does not save; it returns to the search box', async () => {
  const api = fakeApi()
  show(<Sell />, api)
  await add()
  expect(box()).toHaveFocus()
  await userEvent.type(screen.getByLabelText('Pieces of Pen, Cello, Blue'), '{Enter}')
  expect(box()).toHaveFocus()
  await userEvent.type(screen.getByLabelText('Cash received'), '50{Enter}')
  expect(api.createBill).not.toHaveBeenCalled()
})

test('an unknown barcode adds nothing and clears the box for the next scan', async () => {
  show(<Sell />, fakeApi({ catalog: vi.fn(async () => [item({ barcode: '55123499' })]) }))
  await screen.findByRole('button', { name: 'Scan with camera' })
  await userEvent.type(box(), '1234{Enter}')
  expect(screen.queryByLabelText('Pieces of Pen, Cello, Blue')).not.toBeInTheDocument()
  expect(box()).toHaveValue('')
  expect(screen.getByRole('alert')).toHaveTextContent('No item has barcode 1234')
})

test('a changed bill after a lost reply is not saved a second time', async () => {
  const createBill = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('Could not reach the internet')).mockResolvedValue('b1')
  const getBill = vi.fn(async () => bill({ lines: [{ name: 'Pen, Cello, Blue', qty: 1, price: 15, listPrice: 15 }], total: 15 }))
  show(<Sell />, fakeApi({ createBill, getBill }))
  await add()
  await save()
  await userEvent.click(screen.getByLabelText('UPI'))
  await save()
  const ids = (createBill.mock.calls as unknown as [{ requestId: string }][]).map(c => c[0].requestId)
  expect(ids[1]).toBe(ids[0])
  expect(await screen.findByRole('alert')).toHaveTextContent('already saved as bill 7')
  expect(screen.getByLabelText('Pieces of Pen, Cello, Blue')).toHaveValue(1)
})

test('the bill is still there after leaving the screen', async () => {
  const api = fakeApi()
  const first = show(<Sell />, api)
  await add()
  first.unmount()
  show(<Sell />, api)
  expect(await screen.findByLabelText('Pieces of Pen, Cello, Blue')).toHaveValue(1)
})

test('printing puts only the receipt on the page', async () => {
  const print = vi.fn()
  window.print = print
  show(<BillView bill={bill()} />, fakeApi())
  await userEvent.click(screen.getByRole('button', { name: 'Print bill' }))
  expect(document.querySelector('body > #print')).toHaveTextContent('Bill 7')
  expect(print).toHaveBeenCalled()
  window.dispatchEvent(new Event('afterprint'))
  expect(document.querySelector('#print')).toBeNull()
})

test('the admin can correct a customer name and phone', async () => {
  const api = fakeApi({ customers: vi.fn(async () => [{ id: 'c1', name: 'Anu', phone: '111', owed: 0 }]) })
  show(<Customers />, api)
  await userEvent.click(await screen.findByRole('button', { name: /Anu/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Change name or phone' }))
  await userEvent.clear(screen.getByLabelText('Phone'))
  await userEvent.type(screen.getByLabelText('Phone'), '222')
  await userEvent.click(screen.getByRole('button', { name: 'Save customer' }))
  expect(api.updateCustomer).toHaveBeenCalledWith({ id: 'c1', name: 'Anu', phone: '222' })
})
