import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import { ApiContext } from '../src/ui'
import type { Item, ShopApi } from '../src/api/types'

export const item = (o: Partial<Item> = {}): Item => ({ itemId: 'i1', category: 'Pen', brand: 'Cello', name: 'Blue', sellPrice: 15, avgCost: 10, lowStock: 5, bought: 10, sold: 2, inStock: 8, totalIncome: 30, profit: 10, ...o })

export function fakeApi(o: Partial<ShopApi> = {}): ShopApi {
  const none = () => vi.fn(async () => {})
  return {
    demo: false,
    onSignedOut: () => () => {},
    signIn: none(), signOut: none(), isSignedIn: vi.fn(async () => true),
    items: vi.fn(async () => [item()]),
    history: vi.fn(async () => ({ entries: [], sales: [] })),
    addStock: vi.fn(async () => 'i1'), recordSale: none(), updateSale: none(), cancelSale: none(),
    updateStockEntry: none(), cancelStockEntry: none(), updateItem: none(),
    expenses: vi.fn(async () => []), saveExpense: none(), cancelExpense: none(),
    monthReport: vi.fn(async () => ({ totalIncome: 0, profitOnSales: 0, expenses: 0, finalProfit: 0 })),
    bestSellers: vi.fn(async () => []), salesOn: vi.fn(async () => []),
    exportAll: vi.fn(async () => ({ items: [], stockEntries: [], sales: [], expenses: [] })),
    lastBackupAt: vi.fn(async () => null), markBackup: none(),
    ...o,
  }
}

export const show = (ui: React.ReactElement, api: ShopApi, path = '/') =>
  render(<ApiContext.Provider value={api}><MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter></ApiContext.Provider>)
