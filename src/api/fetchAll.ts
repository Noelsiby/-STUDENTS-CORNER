export async function fetchAll<T>(page: (from: number, to: number) => Promise<T[]>, size = 1000): Promise<T[]> {
  const out: T[] = []
  for (;;) {
    const rows = await page(out.length, out.length + size - 1)
    out.push(...rows)
    if (rows.length < size) return out
  }
}
