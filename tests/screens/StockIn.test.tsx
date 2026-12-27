// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import StockIn from '../../src/screens/StockIn'
import { todayLocal } from '../../src/lib/format'
import { fakeApi, show } from '../helpers'

const fill = async () => {
  await userEvent.type(screen.getByLabelText('Category'), 'Book')
  await userEvent.type(screen.getByLabelText('Brand'), 'Classmate')
  await userEvent.type(screen.getByLabelText('Item name'), '200 pages')
  await userEvent.type(screen.getByLabelText('Pieces'), '5')
  await userEvent.type(screen.getByLabelText('Cost price per piece'), '10')
  await userEvent.type(screen.getByLabelText('Selling price per piece'), '8')
}

test('choosing an existing item fills its details', async () => {
  show(<StockIn />, fakeApi())
  await screen.findByRole('option', { name: 'Pen, Cello, Blue' })
  await userEvent.selectOptions(screen.getByLabelText('Existing item'), 'i1')
  expect(screen.getByLabelText('Category')).toHaveValue('Pen')
  expect(screen.getByLabelText('Selling price per piece')).toHaveValue(15)
})

test('saves once with numbers and today, warning when below cost', async () => {
  const api = fakeApi()
  show(<StockIn />, api)
  await fill()
  expect(screen.getByText('Selling price is below cost')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Add stock' }))
  expect(api.addStock).toHaveBeenCalledTimes(1)
  expect(api.addStock).toHaveBeenCalledWith(expect.objectContaining({ category: 'Book', brand: 'Classmate', name: '200 pages', qty: 5, cost: 10, sell: 8, date: todayLocal() }))
  expect(await screen.findByText('Stock added')).toBeInTheDocument()
})

test('a failed save keeps the fields and retries with the same request', async () => {
  const addStock = vi.fn(async () => { throw new Error('Could not reach the internet.') })
  show(<StockIn />, fakeApi({ addStock }))
  await fill()
  await userEvent.click(screen.getByRole('button', { name: 'Add stock' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the internet.')
  expect(screen.getByLabelText('Brand')).toHaveValue('Classmate')
  await userEvent.click(screen.getByRole('button', { name: 'Add stock' }))
  const calls = addStock.mock.calls as unknown as [{ requestId: string }][]
  expect(calls[1][0].requestId).toBe(calls[0][0].requestId)
})

test('nothing can be typed while a save is still running, so it is not wiped', async () => {
  let finish = () => {}
  const addStock = vi.fn(() => new Promise<string>(resolve => { finish = () => resolve('i1') }))
  show(<StockIn />, fakeApi({ addStock }))
  await fill()
  await userEvent.click(screen.getByRole('button', { name: 'Add stock' }))
  expect(screen.getByLabelText('Item name')).toBeDisabled()
  expect(screen.getByLabelText('Existing item')).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled()
  finish()
  expect(await screen.findByText('Stock added')).toBeInTheDocument()
  expect(screen.getByLabelText('Item name')).toBeEnabled()
})
