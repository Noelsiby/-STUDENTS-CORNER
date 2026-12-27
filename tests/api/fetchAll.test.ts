import { expect, test } from 'vitest'
import { fetchAll } from '../../src/api/fetchAll'

test('reads past the 1000-row limit', async () => {
  const data = Array.from({ length: 2500 }, (_, i) => i)
  const out = await fetchAll(async (from, to) => data.slice(from, Math.min(to + 1, from + 1000)))
  expect(out).toEqual(data)
})
