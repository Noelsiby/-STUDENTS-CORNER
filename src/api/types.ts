export type ExpenseType = 'rent' | 'electricity' | 'salary' | 'other'
export type Method = 'cash' | 'upi' | 'credit'
export type Role = 'admin' | 'staff'
export interface Profile { userId: string; name: string; role: Role; active: boolean; login?: string }
export interface StaffMember extends Profile { email: string }
export interface CatalogItem { itemId: string; category: string; brand: string; name: string; barcode: string; sellPrice: number; lowStock: number; inStock: number }
export interface Item extends CatalogItem { avgCost: number; bought: number; sold: number; totalIncome: number; profit: number }
export interface StockEntry { id: string; itemId: string; qty: number; costPrice: number; sellPrice: number; date: string; cancelled: boolean }
export interface Sale { id: string; billId: string; itemId: string; qty: number; unitPrice: number; unitCost: number; date: string; cancelled: boolean }
export interface BillLine { name: string; qty: number; price: number; listPrice: number }
export interface Bill { id: string; number: number; date: string; time: string; method: Method; received: number | null; cancelled: boolean; by: string; cancelledBy: string; customer: string; phone: string; lines: BillLine[]; total: number }
export interface BillInput { requestId: string; lines: { itemId: string; qty: number; price: number }[]; method: Method; customerId?: string; received?: number; date: string }
export interface Customer { id: string; name: string; phone: string; owed: number }
export interface Payment { id: string; date: string; amount: number; method: 'cash' | 'upi'; by: string; cancelled: boolean }
export interface PaymentInput { id: string; customerId: string; amount: number; method: 'cash' | 'upi'; date: string }
export interface DaySummary { cash: number; upi: number; credit: number; paidCash: number; paidUpi: number }
export interface Activity { name: string; bills: number; cash: number; upi: number; credit: number; collected: number; discounts: number; cancelled: number }
export interface Expense { id: string; date: string; type: ExpenseType; amount: number; note: string }
export interface StockInput { requestId: string; category: string; brand: string; name: string; qty: number; cost: number; sell: number; date: string; barcode?: string }
export interface EntryEdit { qty: number; cost: number; sell: number; date: string }
export interface ItemPatch { category: string; brand: string; name: string; barcode: string; sellPrice: number; lowStock: number }
export interface MonthReport { totalIncome: number; profitOnSales: number; expenses: number; finalProfit: number; unpaidCredit: number }
export interface BestSeller { itemId: string; category: string; brand: string; name: string; qty: number; income: number }
export type Backup = Record<'items' | 'stockEntries' | 'sales' | 'bills' | 'customers' | 'payments' | 'expenses', object[]>

export interface ShopApi {
  demo: boolean
  signIn(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  changePassword(current: string, next: string): Promise<void>
  isSignedIn(): Promise<boolean>
  onSignedOut(callback: () => void): () => void
  switchDemoRole?(role: Role): Promise<void>
  profile(): Promise<Profile | null>
  staff(): Promise<StaffMember[]>
  setStaff(userId: string, name: string, role: Role, active: boolean): Promise<void>
  addStaff(name: string, mobile: string, password: string): Promise<void>
  resetPassword(userId: string, password: string): Promise<void>
  removeStaff(userId: string): Promise<void>
  removeCustomer(id: string): Promise<void>
  catalog(): Promise<CatalogItem[]>
  items(): Promise<Item[]>
  history(itemId: string): Promise<{ entries: StockEntry[]; sales: Sale[] }>
  addStock(input: StockInput): Promise<string>
  updateStockEntry(id: string, input: EntryEdit): Promise<void>
  cancelStockEntry(id: string): Promise<void>
  updateItem(id: string, patch: Partial<ItemPatch>): Promise<void>
  removeItem(id: string): Promise<void>
  createBill(input: BillInput): Promise<string>
  getBill(id: string): Promise<Bill>
  billsOn(date: string): Promise<Bill[]>
  cancelBill(id: string): Promise<void>
  updateSale(id: string, qty: number, price: number): Promise<void>
  customers(): Promise<Customer[]>
  addCustomer(c: { id: string; name: string; phone: string }): Promise<void>
  updateCustomer(c: { id: string; name: string; phone: string }): Promise<void>
  customerHistory(id: string): Promise<{ bills: Bill[]; payments: Payment[] }>
  addPayment(p: PaymentInput): Promise<void>
  cancelPayment(id: string): Promise<void>
  daySummary(date: string): Promise<DaySummary>
  staffActivity(date: string): Promise<Activity[]>
  expenses(month: string): Promise<Expense[]>
  saveExpense(expense: Expense): Promise<void>
  cancelExpense(id: string): Promise<void>
  monthReport(month: string): Promise<MonthReport>
  bestSellers(month: string): Promise<BestSeller[]>
  dailySales(from: string, to: string): Promise<{ date: string; total: number }[]>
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
  changePassword(current: string, next: string): Promise<void>
  staffAdmin(body: Row): Promise<void>
  login(): Promise<string>
  isSignedIn(): Promise<boolean>
  onSignedOut(callback: () => void): () => void
  switchDemoRole?(role: Role): Promise<void>
  rpc(fn: string, params: Row, range?: [number, number]): Promise<any>
  select(table: string, query: Query): Promise<Row[]>
  upsert(table: string, values: Row): Promise<void>
  update(table: string, values: Row, id: [string, unknown]): Promise<void>
}
