// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import App from '../../src/App'
import Activity from '../../src/screens/Activity'
import Bills from '../../src/screens/Bills'
import Customers from '../../src/screens/Customers'
import Inventory from '../../src/screens/Inventory'
import Reorder from '../../src/screens/Reorder'
import Staff from '../../src/screens/Staff'
import { bill, fakeApi, item, profile, show } from '../helpers'

const staffApi = () => fakeApi({ profile: vi.fn(async () => profile('staff')) })

test('staff get a short menu and cannot open admin screens', async () => {
  const api = staffApi()
  show(<App />, api, '/report')
  expect((await screen.findAllByRole('link', { name: 'Sell' })).length).toBeGreaterThan(0)
  for (const name of ['Stock In', 'Expenses', 'Report', 'Staff', 'Activity'])
    expect(screen.queryByRole('link', { name })).not.toBeInTheDocument()
  expect(api.monthReport).not.toHaveBeenCalled()
})

test('admin sees every screen', async () => {
  show(<App />, fakeApi())
  for (const name of ['Stock In', 'Expenses', 'Report', 'Staff', 'Activity', 'Bills', 'Customers', 'Reorder'])
    expect((await screen.findAllByRole('link', { name })).length).toBeGreaterThan(0)
})

test('a login that is not active is told so', async () => {
  show(<App />, fakeApi({ profile: vi.fn(async () => ({ ...profile('staff'), active: false })) }))
  expect(await screen.findByText(/not active yet/)).toBeInTheDocument()
})

test('staff inventory has no cost or profit', async () => {
  show(<Inventory />, staffApi(), '/', 'staff')
  await screen.findByRole('table')
  expect(screen.getAllByRole('columnheader').map(h => h.textContent)).toEqual(['Category', 'Brand', 'Item', 'Selling price', 'Pieces in stock'])
})

test('bills show who made them; only the admin can cancel', async () => {
  const billsOn = vi.fn(async () => [bill()])
  const first = show(<Bills />, fakeApi({ billsOn }), '/', 'staff')
  expect(await screen.findByText(/by Helper/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Cancel bill 7' })).not.toBeInTheDocument()
  first.unmount()
  const api = fakeApi({ billsOn })
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  show(<Bills />, api)
  await userEvent.click(await screen.findByRole('button', { name: 'Cancel bill 7' }))
  expect(api.cancelBill).toHaveBeenCalledWith('b1')
})

test('money received from a customer is recorded', async () => {
  const api = fakeApi({ customers: vi.fn(async () => [{ id: 'c1', name: 'Anu', phone: '', owed: 40 }]) })
  show(<Customers />, api)
  await userEvent.click(await screen.findByRole('button', { name: /Anu/ }))
  await userEvent.type(screen.getByLabelText('Amount received'), '10')
  await userEvent.click(screen.getByRole('button', { name: 'Record payment' }))
  expect(api.addPayment).toHaveBeenCalledWith(expect.objectContaining({ customerId: 'c1', amount: 10, method: 'cash' }))
})

test('reorder list shares the low items with quantities', async () => {
  show(<Reorder />, fakeApi({ catalog: vi.fn(async () => [item({ inStock: 2 }), item({ itemId: 'i2', name: 'Red', inStock: 40 })]) }))
  expect(await screen.findByLabelText('Order Pen, Cello, Blue')).toHaveValue(8)
  const text = decodeURIComponent(screen.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href')!)
  expect(text).toContain('Pen, Cello, Blue: 8')
  expect(text).not.toContain('Red')
})

test('activity shows what each person did', async () => {
  show(<Activity />, fakeApi({ staffActivity: vi.fn(async () => [{ name: 'Helper', bills: 2, cash: 12, upi: 0, credit: 40, collected: 10, discounts: 1, cancelled: 0 }]) }))
  const row = await screen.findByRole('row', { name: /Helper/ })
  expect(row).toHaveTextContent('₹12.00')
  expect(row).toHaveTextContent('₹40.00')
})

test('the admin names and stops a staff login', async () => {
  const api = fakeApi({ staff: vi.fn(async () => [{ userId: 'u', email: 'h@shop', name: '', role: 'staff' as const, active: false }]) })
  show(<Staff />, api)
  await userEvent.type(await screen.findByLabelText('Name for h@shop'), 'Ravi')
  await userEvent.click(screen.getByLabelText('h@shop can sign in'))
  await userEvent.click(screen.getByRole('button', { name: 'Save h@shop' }))
  expect(api.setStaff).toHaveBeenCalledWith('u', 'Ravi', 'staff', true)
})

test('the admin adds a staff login with a name, mobile number and password', async () => {
  const api = fakeApi()
  show(<Staff />, api)
  await userEvent.type(screen.getByLabelText('Name of new staff'), 'Ravi')
  await userEvent.type(screen.getByLabelText('Mobile number'), '9876543210')
  await userEvent.type(screen.getByLabelText('First password'), 'secret-pass')
  await userEvent.click(screen.getByRole('button', { name: 'Add staff' }))
  expect(api.addStaff).toHaveBeenCalledWith('Ravi', '9876543210', 'secret-pass')
  expect(await screen.findByText('Staff added. They can sign in now.')).toBeInTheDocument()
  expect(screen.getByLabelText('First password')).toHaveValue('')
})

test('the admin sets a new password for staff, and not for an admin', async () => {
  const api = fakeApi({ staff: vi.fn(async () => [
    { userId: 'u', email: 'h@shop', name: 'Ravi', role: 'staff' as const, active: true },
    { userId: 'o', email: 'o@shop', name: 'Owner', role: 'admin' as const, active: true },
  ]) })
  show(<Staff />, api)
  await userEvent.type(await screen.findByLabelText('New password for h@shop'), 'another-pass')
  expect(screen.queryByLabelText('New password for o@shop')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Set new password for h@shop' }))
  expect(api.resetPassword).toHaveBeenCalledWith('u', 'another-pass')
  expect(await screen.findByText('Password changed')).toBeInTheDocument()
})

test('the admin removes a staff person after confirming; an admin has no Remove button', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true)
  const api = fakeApi({ staff: vi.fn(async () => [
    { userId: 'u', email: 'h@shop', name: 'Ravi', role: 'staff' as const, active: true },
    { userId: 'o', email: 'o@shop', name: 'Owner', role: 'admin' as const, active: true },
  ]) })
  show(<Staff />, api)
  const button = await screen.findByRole('button', { name: 'Remove h@shop' })
  expect(screen.queryByRole('button', { name: 'Remove o@shop' })).not.toBeInTheDocument()
  await userEvent.click(button)
  expect(api.removeStaff).not.toHaveBeenCalled()
  await userEvent.click(button)
  expect(api.removeStaff).toHaveBeenCalledWith('u')
  confirm.mockRestore()
})

test('only the admin can remove a customer', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
  const customers = vi.fn(async () => [{ id: 'c', name: 'Anu', phone: '', owed: 0 }])
  const api = fakeApi({ customers })
  const view = show(<Customers />, api)
  await userEvent.click(await screen.findByRole('button', { name: /Anu/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Remove customer' }))
  expect(api.removeCustomer).toHaveBeenCalledWith('c')
  view.unmount()
  show(<Customers />, fakeApi({ customers }), '/', 'staff')
  await userEvent.click(await screen.findByRole('button', { name: /Anu/ }))
  expect(screen.queryByRole('button', { name: 'Remove customer' })).not.toBeInTheDocument()
  confirm.mockRestore()
})
