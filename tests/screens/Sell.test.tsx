// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import Sell from '../../src/screens/Sell'
import { fakeApi, item, show } from '../helpers'

const pick = async () => {
  await userEvent.type(screen.getByLabelText('Search item'), 'cel')
  await userEvent.click(await screen.findByRole('button', { name: /Cello/ }))
}

test('search finds the item and fills the price', async () => {
  show(<Sell />, fakeApi({ items: vi.fn(async () => [item(), item({ itemId: 'i2', brand: 'Natraj', name: 'Pencil' })]) }))
  await pick()
  expect(screen.queryByRole('button', { name: /Natraj/ })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Price per piece')).toHaveValue(15)
  expect(screen.getByLabelText('Pieces')).toHaveValue(1)
})

test('double click saves one sale', async () => {
  let done = () => {}
  const recordSale = vi.fn(() => new Promise<void>(r => { done = r }))
  show(<Sell />, fakeApi({ recordSale }))
  await pick()
  await userEvent.dblClick(screen.getByRole('button', { name: 'Save sale' }))
  expect(recordSale).toHaveBeenCalledTimes(1)
  done()
  expect(await screen.findByText('Sale saved')).toBeInTheDocument()
})

test('more than the stock is stopped', async () => {
  const recordSale = vi.fn(async () => { throw new Error('Only 8 in stock') })
  show(<Sell />, fakeApi({ recordSale }))
  await pick()
  await userEvent.clear(screen.getByLabelText('Pieces'))
  await userEvent.type(screen.getByLabelText('Pieces'), '9')
  await userEvent.click(screen.getByRole('button', { name: 'Save sale' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Only 8 in stock')
})

test('a failed save keeps the values and reuses the request', async () => {
  const recordSale = vi.fn(async () => { throw new Error('Could not reach the internet.') })
  show(<Sell />, fakeApi({ recordSale }))
  await pick()
  await userEvent.click(screen.getByRole('button', { name: 'Save sale' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach')
  await userEvent.click(screen.getByRole('button', { name: 'Save sale' }))
  const calls = recordSale.mock.calls as unknown as [{ requestId: string; price: number }][]
  expect(calls[1][0].requestId).toBe(calls[0][0].requestId)
  expect(calls[1][0].price).toBe(15)
})
