import { fetchAll } from './fetchAll'
import type { Backend, Query, Row, ShopApi } from './types'

const toItem = (r: Row) => ({
  itemId: r.item_id, category: r.category, brand: r.brand, name: r.name,
  sellPrice: Number(r.sell_price), avgCost: Number(r.avg_cost), lowStock: Number(r.low_stock),
  bought: Number(r.bought), sold: Number(r.sold), inStock: Number(r.in_stock),
  totalIncome: Number(r.total_income), profit: Number(r.profit),
})
const toEntry = (r: Row) => ({ id: r.id, itemId: r.item_id, qty: Number(r.qty), costPrice: Number(r.cost_price), sellPrice: Number(r.sell_price), date: r.entry_date, cancelled: r.cancelled_at != null })
const toSale = (r: Row) => ({ id: r.id, itemId: r.item_id, qty: Number(r.qty), unitPrice: Number(r.unit_price), unitCost: Number(r.unit_cost), date: r.sale_date, cancelled: r.cancelled_at != null })
const toExpense = (r: Row) => ({ id: r.id, date: r.expense_date, type: r.type, amount: Number(r.amount), note: r.note, cancelled: r.cancelled_at != null })

const nextMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
}

export function createShopApi(db: Backend): ShopApi {
  const all = (table: string, query: Omit<Query, 'range'>) =>
    fetchAll((from, to) => db.select(table, { ...query, range: [from, to] }))
  const call = async (fn: string, params: Row) => { await db.rpc(fn, params) }
  const items = async () => (await all('item_summary', { order: ['category', 'brand', 'name', 'item_id'] })).map(toItem)

  return {
    demo: db.demo,
    signIn: (e, p) => db.signIn(e, p),
    signOut: () => db.signOut(),
    isSignedIn: () => db.isSignedIn(),
    onSignedOut: cb => db.onSignedOut(cb),
    items,
    async history(itemId) {
      const q = { eq: [['item_id', itemId]] as [string, unknown][], active: true, order: ['seq'] }
      return { entries: (await all('stock_entries', q)).map(toEntry), sales: (await all('sales', q)).map(toSale) }
    },
    addStock: async i => String(await db.rpc('add_stock', {
      p_request_id: i.requestId, p_category: i.category, p_brand: i.brand, p_name: i.name,
      p_qty: i.qty, p_cost: i.cost, p_sell: i.sell, p_date: i.date,
    })),
    recordSale: i => call('record_sale', { p_request_id: i.requestId, p_item_id: i.itemId, p_qty: i.qty, p_price: i.price, p_date: i.date }),
    updateSale: (id, i) => call('update_sale', { p_id: id, p_qty: i.qty, p_price: i.price, p_date: i.date }),
    cancelSale: id => call('cancel_sale', { p_id: id }),
    updateStockEntry: (id, i) => call('update_stock_entry', { p_id: id, p_qty: i.qty, p_cost: i.cost, p_sell: i.sell, p_date: i.date }),
    cancelStockEntry: id => call('cancel_stock_entry', { p_id: id }),
    async updateItem(id, p) {
      const values: Row = { category: p.category?.trim(), brand: p.brand?.trim(), name: p.name?.trim(), sell_price: p.sellPrice, low_stock: p.lowStock }
      const changed = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined))
      if (Object.keys(changed).length) await db.update('items', changed, ['id', id])
    },
    async expenses(month) {
      return (await all('expenses', { active: true, gte: ['expense_date', month], lt: ['expense_date', nextMonth(month)], order: ['expense_date', 'id'] }))
        .map(toExpense).map(({ cancelled, ...e }) => e)
    },
    saveExpense: e => db.upsert('expenses', { id: e.id, expense_date: e.date, type: e.type, amount: e.amount, note: e.note }),
    cancelExpense: id => db.update('expenses', { cancelled_at: new Date().toISOString() }, ['id', id]),
    async monthReport(month) {
      const [r] = await db.rpc('month_report', { p_month: month }) as Row[]
      return { totalIncome: Number(r.total_income), profitOnSales: Number(r.profit_on_sales), expenses: Number(r.expenses), finalProfit: Number(r.final_profit) }
    },
    async bestSellers(month) {
      const rows = await db.rpc('best_sellers', { p_month: month }) as Row[]
      return rows.map(r => ({ itemId: r.item_id, category: r.category, brand: r.brand, name: r.name, qty: Number(r.qty), income: Number(r.income) }))
    },
    salesOn: async date => (await all('sales', { active: true, eq: [['sale_date', date]], order: ['seq'] })).map(toSale),
    async exportAll() {
      return {
        items: await items(),
        stockEntries: (await all('stock_entries', { order: ['seq'] })).map(toEntry),
        sales: (await all('sales', { order: ['seq'] })).map(toSale),
        expenses: (await all('expenses', { order: ['expense_date', 'id'] })).map(toExpense),
      }
    },
    async lastBackupAt() {
      const [r] = await db.select('shop_settings', { order: ['id'], range: [0, 0] })
      return r?.last_backup_at ?? null
    },
    markBackup: () => db.update('shop_settings', { last_backup_at: new Date().toISOString() }, ['id', 1]),
  }
}
