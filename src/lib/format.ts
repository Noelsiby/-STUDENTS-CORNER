const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })

export function formatRupees(n: number): string {
  return rupees.format(n)
}

// Local calendar date, never toISOString (that is UTC and shifts the day in India).
export function todayLocal(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`
}

export function monthStart(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`
}
