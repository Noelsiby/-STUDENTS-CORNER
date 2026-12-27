export type ExpenseType = 'rent' | 'electricity' | 'salary' | 'other'
export interface Item { itemId: string; category: string; brand: string; name: string; sellPrice: number; avgCost: number; lowStock: number; bought: number; sold: number; inStock: number; totalIncome: number; profit: number }
export interface StockEntry { id: string; itemId: string; qty: number; costPrice: number; sellPrice: number; date: string; cancelled: boolean }
export interface Sale { id: string; itemId: string; qty: number; unitPrice: number; unitCost: number; date: string; cancelled: boolean }
export interface Expense { id: string; date: string; type: ExpenseType; amount: number; note: string }
export interface StockInput { requestId: string; category: string; brand: string; name: string; qty: number; cost: number; sell: number; date: string }
export interface SaleInput { requestId: string; itemId: string; qty: number; price: number; date: string }
export interface SaleEdit { qty: number; price: number; date: string }
export interface EntryEdit { qty: number; cost: number; sell: number; date: string }
export interface ItemPatch { category: string; brand: string; name: string; sellPrice: number; lowStock: number }
export interface MonthReport { totalIncome: number; profitOnSales: number; expenses: number; finalProfit: number }
export interface BestSeller { itemId: string; category: string; brand: string; name: string; qty: number; income: number }
export interface Backup { items: Item[]; stockEntries: StockEntry[]; sales: Sale[]; expenses: (Expense & { cancelled: boolean })[] }

export interface ShopApi {
  demo: boolean
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  isSignedIn(): Promise<boolean>
  onSignedOut(callback: () => void): () => void
  items(): Promise<Item[]>
  history(itemId: string): Promise<{ entries: StockEntry[]; sales: Sale[] }>
  addStock(input: StockInput): Promise<string>
  recordSale(input: SaleInput): Promise<void>
  updateSale(id: string, input: SaleEdit): Promise<void>
  cancelSale(id: string): Promise<void>
  updateStockEntry(id: string, input: EntryEdit): Promise<void>
  cancelStockEntry(id: string): Promise<void>
  updateItem(id: string, patch: Partial<ItemPatch>): Promise<void>
  expenses(month: string): Promise<Expense[]>
  saveExpense(expense: Expense): Promise<void>
  cancelExpense(id: string): Promise<void>
  monthReport(month: string): Promise<MonthReport>
  bestSellers(month: string): Promise<BestSeller[]>
  salesOn(date: string): Promise<Sale[]>
  exportAll(): Promise<Backup>
  lastBackupAt(): Promise<string | null>
  markBackup(): Promise<void>
}

export type Row = Record<string, any>
export interface Query { eq?: [string, unknown][]; gte?: [string, string]; lt?: [string, string]; active?: boolean; order: string[]; range: [number, number] }
export interface Backend {
  demo: boolean
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  isSignedIn(): Promise<boolean>
  onSignedOut(callback: () => void): () => void
  rpc(fn: string, params: Row): Promise<Row[] | string | null>
  select(table: string, query: Query): Promise<Row[]>
  upsert(table: string, values: Row): Promise<void>
  update(table: string, values: Row, id: [string, unknown]): Promise<void>
}
