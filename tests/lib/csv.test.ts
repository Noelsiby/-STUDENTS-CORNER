import { expect, test } from 'vitest'
import { toCsv } from '../../src/lib/csv'

test('csv is safe to open in Excel', () => {
  const out = toCsv([{ name: 'a,"b"\nc', formula: '=1+1', amount: -5 }])
  expect(out.startsWith('\uFEFF')).toBe(true)
  expect(out.slice(1)).toBe('name,formula,amount\r\n"a,""b""\nc",\'=1+1,-5\r\n')
})
