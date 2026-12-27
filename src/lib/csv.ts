function cell(value: unknown): string {
  let text = value == null ? '' : String(value)
  // A leading = + - @ would run as a formula in Excel.
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv(rows: object[]): string {
  if (!rows.length) return '\uFEFF'
  const keys = Object.keys(rows[0])
  const lines = [keys.join(','), ...rows.map(r => keys.map(k => cell((r as Record<string, unknown>)[k])).join(','))]
  return `\uFEFF${lines.join('\r\n')}\r\n`
}
