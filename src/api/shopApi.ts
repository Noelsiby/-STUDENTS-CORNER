import { showLogin } from '../lib/login'
import { friendlyError } from './errors'
import { fetchAll } from './fetchAll'
import type { Backend, Bill, Query, Row, ShopApi } from './types'

const n = Number
const toCatalog = (r: Row) => ({ itemId: r.item_id, category: r.category, brand: r.brand, name: r.name, barcode: r.barcode ?? '', sellPrice: n(r.sell_price), lowStock: n(r.low_stock), inStock: n(r.in_stock) })
const toItem = (r: Row) => ({ ...toCatalog(r), avgCost: n(r.avg_cost), bought: n(r.bought), sold: n(r.sold), totalIncome: n(r.total_income), profit: n(r.profit) })
const toEntry = (r: Row) => ({ id: r.id, itemId: r.item_id, qty: n(r.qty), costPrice: n(r.cost_price), sellPrice: n(r.sell_price), date: r.entry_date, cancelled: r.cancelled_at != null })
const toSale = (r: Row) => ({ id: r.id, billId: r.bill_id, itemId: r.item_id, qty: n(r.qty), unitPrice: n(r.unit_price), unitCost: n(r.unit_cost), date: r.sale_date, cancelled: r.cancelled_at != null })
const toExpense = (r: Row) => ({ id: r.id, date: r.expense_date, type: r.type, amount: n(r.amount), note: r.note })
const toBill = (b: Row): Bill => {
  const lines = (b.lines as Row[]).map(l => ({ name: l.name, qty: n(l.qty), price: n(l.price), listPrice: n(l.listPrice) }))
  return { ...(b as Bill), by: showLogin(b.by ?? ''), cancelledBy: showLogin(b.cancelledBy ?? ''), number: n(b.number), received: b.received == null ? null : n(b.received), customer: b.customer ?? '', phone: b.phone ?? '', lines,
    total: Math.round(lines.reduce((s, l) => s + l.qty * l.price, 0) * 100) / 100 }
}

const nextMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
}

export function createShopApi(db: Backend): ShopApi {
  const plain = async <T>(work: Promise<T>): Promise<T> => {
    try { return await work } catch (e) { throw new Error(friendlyError(e instanceof Error ? e.message : String(e))) }
  }
  const all = (table: string, query: Omit<Query, 'range'>) =>
    fetchAll((from, to) => plain(db.select(table, { ...query, range: [from, to] })))
  const rpc = (fn: string, params: Row = {}) => plain(db.rpc(fn, params))
  const rows = (fn: string, params: Row = {}) => fetchAll((from, to) => plain<Row[]>(db.rpc(fn, params, [from, to])))
  const call = async (fn: string, params: Row) => { await rpc(fn, params) }
  const update = (table: string, values: Row, id: [string, unknown]) => plain(db.update(table, values, id))
  const items = async () => (await all('item_summary', { order: ['category', 'brand', 'name', 'item_id'] })).filter(r => r.removed_at == null).map(toItem)

  return {
    demo: db.demo,
    signIn: (e, p) => plain(db.signIn(e, p)),
    signOut: () => plain(db.signOut()),
    changePassword: (current, next) => plain(db.changePassword(current, next)),
    isSignedIn: () => plain(db.isSignedIn()),
    onSignedOut: cb => db.onSignedOut(cb),
    switchDemoRole: db.switchDemoRole,
    async profile() {
      const [r] = await rows('my_profile')
      return r ? { userId: r.user_id, name: r.name, role: r.role, active: r.active, login: await plain(db.login()) } : null
    },
    staff: async () => (await all('staff', { order: ['email', 'user_id'] })).filter(r => r.removed_at == null).map(r => ({ userId: r.user_id, email: r.email, name: r.name, role: r.role, active: r.active })),
    addStaff: (name, mobile, password) => plain(db.staffAdmin({ action: 'add', name, mobile, password })),
    resetPassword: (userId, password) => plain(db.staffAdmin({ action: 'password', userId, password })),
    removeStaff: userId => plain(db.staffAdmin({ action: 'remove', userId })),
    removeCustomer: id => call('remove_customer', { p_id: id }),
    setStaff: (id, name, role, active) => call('set_staff', { p_user: id, p_name: name, p_role: role, p_active: active }),
    catalog: async () => (await rows('catalog')).map(toCatalog),
    items,
    async history(itemId) {
      const q = { eq: [['item_id', itemId]] as [string, unknown][], active: true, order: ['seq'] }
      return { entries: (await all('stock_entries', q)).map(toEntry), sales: (await all('sales', q)).map(toSale) }
    },
    addStock: async i => String(await rpc('add_stock', { p_request_id: i.requestId, p_category: i.category, p_brand: i.brand, p_name: i.name, p_qty: i.qty, p_cost: i.cost, p_sell: i.sell, p_date: i.date, p_barcode: i.barcode || null })),
    updateStockEntry: (id, i) => call('update_stock_entry', { p_id: id, p_qty: i.qty, p_cost: i.cost, p_sell: i.sell, p_date: i.date }),
    cancelStockEntry: id => call('cancel_stock_entry', { p_id: id }),
    async updateItem(id, p) {
      const values: Row = { category: p.category?.trim(), brand: p.brand?.trim(), name: p.name?.trim(), sell_price: p.sellPrice, low_stock: p.lowStock,
        barcode: p.barcode === undefined ? undefined : p.barcode.trim() || null }
      const changed = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined))
      if (Object.keys(changed).length) await update('items', changed, ['id', id])
    },
    removeItem: id => call('remove_item', { p_id: id }),
    createBill: async i => String(await rpc('create_bill', { p_request_id: i.requestId, p_lines: JSON.stringify(i.lines.map(l => ({ item_id: l.itemId, qty: l.qty, price: l.price }))),
      p_method: i.method, p_customer: i.customerId ?? null, p_received: i.received ?? null, p_date: i.date })),
    getBill: async id => toBill(await rpc('get_bill', { p_id: id })),
    billsOn: async date => (await rpc('bills_on', { p_date: date }) as Row[]).map(toBill),
    cancelBill: id => call('cancel_bill', { p_id: id }),
    updateSale: (id, qty, price) => call('update_sale', { p_id: id, p_qty: qty, p_price: price }),
    customers: async () => (await rows('customer_balances')).map(r => ({ id: r.id, name: r.name, phone: r.phone, owed: n(r.owed) })),
    addCustomer: c => call('add_customer', { p_id: c.id, p_name: c.name, p_phone: c.phone }),
    updateCustomer: c => call('update_customer', { p_id: c.id, p_name: c.name, p_phone: c.phone }),
    async customerHistory(id) {
      const h = await rpc('customer_history', { p_customer: id }) as { bills: Row[]; payments: Row[] }
      return { bills: h.bills.map(toBill), payments: h.payments.map(p => ({ id: p.id, date: p.date, amount: n(p.amount), method: p.method, by: showLogin(p.by), cancelled: p.cancelled })) }
    },
    addPayment: p => call('add_payment', { p_id: p.id, p_customer: p.customerId, p_amount: p.amount, p_method: p.method, p_date: p.date }),
    cancelPayment: id => call('cancel_payment', { p_id: id }),
    async daySummary(date) {
      const [r] = await rows('day_summary', { p_date: date })
      return { cash: n(r.cash), upi: n(r.upi), credit: n(r.credit), paidCash: n(r.paid_cash), paidUpi: n(r.paid_upi) }
    },
    staffActivity: async date => (await rows('staff_activity', { p_date: date })).map(r => ({ name: showLogin(r.name), bills: n(r.bills), cash: n(r.cash), upi: n(r.upi), credit: n(r.credit), collected: n(r.collected), discounts: n(r.discounts), cancelled: n(r.cancelled) })),
    async expenses(month) {
      return (await all('expenses', { active: true, gte: ['expense_date', month], lt: ['expense_date', nextMonth(month)], order: ['expense_date', 'id'] })).map(toExpense)
    },
    saveExpense: e => plain(db.upsert('expenses', { id: e.id, expense_date: e.date, type: e.type, amount: e.amount, note: e.note })),
    cancelExpense: id => update('expenses', { cancelled_at: new Date().toISOString() }, ['id', id]),
    async monthReport(month) {
      const [r] = await rows('month_report', { p_month: month })
      return { totalIncome: n(r.total_income), profitOnSales: n(r.profit_on_sales), expenses: n(r.expenses), finalProfit: n(r.final_profit), unpaidCredit: n(r.unpaid_credit) }
    },
    bestSellers: async month => (await rows('best_sellers', { p_month: month })).map(r => ({ itemId: r.item_id, category: r.category, brand: r.brand, name: r.name, qty: n(r.qty), income: n(r.income) })),
    dailySales: async (from, to) => (await rows('daily_sales', { p_from: from, p_to: to })).map(r => ({ date: r.day, total: n(r.total) })),
    async exportAll() {
      const summary = await all('item_summary', { order: ['category', 'brand', 'name', 'item_id'] })
      const names = new Map(summary.map(r => [r.item_id, `${r.category}, ${r.brand}, ${r.name}`]))
      const named = (r: Row) => ({ item: names.get(r.item_id) ?? '', ...r })
      const table = (name: string, order: string[]) => all(name, { order })
      return {
        items: summary,
        stockEntries: (await table('stock_entries', ['seq'])).map(named),
        sales: (await table('sales', ['seq'])).map(named),
        bills: await table('bills', ['number']),
        customers: await table('customers', ['id']),
        payments: await table('payments', ['pay_date', 'id']),
        expenses: await table('expenses', ['expense_date', 'id']),
      }
    },
    async lastBackupAt() {
      const [r] = await all('shop_settings', { order: ['id'] })
      return r?.last_backup_at ?? null
    },
    markBackup: () => update('shop_settings', { last_backup_at: new Date().toISOString() }, ['id', 1]),
  }
}
