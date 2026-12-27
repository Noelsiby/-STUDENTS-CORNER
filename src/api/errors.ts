// Database rule names turned into words the shop can act on.
const known: [RegExp, string][] = [
  [/items_identity/, 'An item with this category, brand and name already exists'],
  [/items_barcode/, 'This barcode is already on another item'],
  [/row-level security|permission denied/, 'This login is not allowed to do that'],
  [/violates check constraint|violates not-null|invalid input syntax/, 'Something is missing or not a valid number. Check the fields and try again.'],
  [/failed to fetch|networkerror|network request failed|load failed/i, 'Could not reach the internet. Try again; it will not be saved twice.'],
]
export const friendlyError = (message: string): string => known.find(([p]) => p.test(message))?.[1] ?? message
