import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, vi } from 'vitest'
import { ApiContext, ProfileContext } from '../src/ui'
import type { Bill, CatalogItem, Item, Profile, Role, ShopApi } from '../src/api/types'

beforeEach(() => globalThis.sessionStorage?.clear())

export const item = (o: Partial<Item> = {}): Item => ({ itemId: 'i1', category: 'Pen', brand: 'Cello', name: 'Blue', barcode: '', sellPrice: 15, avgCost: 10, lowStock: 5, bought: 10, sold: 2, inStock: 8, totalIncome: 30, profit: 10, ...o })
export const bill = (o: Partial<Bill> = {}): Bill => ({ id: 'b1', number: 7, date: '2027-01-10', time: '2027-01-10T10:00:00Z', method: 'cash', received: 50, cancelled: false, by: 'Helper', cancelledBy: '', customer: '', phone: '', lines: [{ name: 'Pen, Cello, Blue', qty: 2, price: 15, listPrice: 15 }], total: 30, ...o })
export const profile = (role: Role): Profile => ({ userId: role, name: role === 'admin' ? 'Owner' : 'Helper', role, active: true })

export function fakeApi(o: Partial<ShopApi> = {}): ShopApi {
  const none = () => vi.fn(async () => {})
  const list = () => vi.fn(async () => [])
  const catalog: CatalogItem[] = [item()]
  return {
    demo: false,
    signIn: none(), signOut: none(), changePassword: none(), isSignedIn: vi.fn(async () => true), onSignedOut: () => () => {},
    profile: vi.fn(async () => profile('admin')), staff: list(), setStaff: none(), addStaff: none(), resetPassword: none(), removeStaff: none(), removeCustomer: none(),
    catalog: vi.fn(async () => catalog), items: vi.fn(async () => [item()]),
    history: vi.fn(async () => ({ entries: [], sales: [] })),
    addStock: vi.fn(async () => 'i1'), updateStockEntry: none(), cancelStockEntry: none(), updateItem: none(), removeItem: none(),
    createBill: vi.fn(async () => 'b1'), getBill: vi.fn(async () => bill()), billsOn: list(), cancelBill: none(), updateSale: none(),
    customers: list(), addCustomer: none(), updateCustomer: none(), customerHistory: vi.fn(async () => ({ bills: [], payments: [] })), addPayment: none(), cancelPayment: none(),
    daySummary: vi.fn(async () => ({ cash: 0, upi: 0, credit: 0, paidCash: 0, paidUpi: 0 })), staffActivity: list(),
    expenses: list(), saveExpense: none(), cancelExpense: none(),
    monthReport: vi.fn(async () => ({ totalIncome: 0, profitOnSales: 0, expenses: 0, finalProfit: 0, unpaidCredit: 0 })),
    bestSellers: list(), dailySales: list(),
    exportAll: vi.fn(async () => ({ items: [], stockEntries: [], sales: [], bills: [], customers: [], payments: [], expenses: [] })),
    lastBackupAt: vi.fn(async () => null), markBackup: none(),
    ...o,
  }
}

export const show = (ui: React.ReactElement, api: ShopApi, path = '/', role: Role = 'admin') =>
  render(<ApiContext.Provider value={api}><ProfileContext.Provider value={profile(role)}><MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter></ProfileContext.Provider></ApiContext.Provider>)
