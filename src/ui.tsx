import { AnimatePresence, motion } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useState, type InputHTMLAttributes } from 'react'
import type { Item, ShopApi } from './api/types'

export const ApiContext = createContext<ShopApi | null>(null)
export const useApi = () => useContext(ApiContext)!

export const itemLabel = (i: { category: string; brand: string; name: string }) => `${i.category}, ${i.brand}, ${i.name}`
export const isLow = (i: Item) => i.inStock <= i.lowStock
export const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let current = true
    setError('')
    load().then(d => { if (current) setData(d) }, e => { if (current) setError(message(e)) })
    return () => { current = false }
  }, [tick, ...deps])
  return { data, error, reload: useCallback(() => setTick(t => t + 1), []) }
}

export function Field({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="field"><span>{label}</span><input {...props} /></label>
}
export const count = { type: 'number', inputMode: 'numeric', min: 1, step: 1, required: true } as const
export const money = { type: 'number', inputMode: 'decimal', min: 0, step: '0.01', required: true } as const

export function Problem({ text }: { text: string }) {
  return text ? <p role="alert" className="problem">{text}</p> : null
}

export function Saved({ text }: { text: string }) {
  return (
    <div aria-live="polite" className="saved-space">
      <AnimatePresence>
        {text && <motion.p className="saved" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{text}</motion.p>}
      </AnimatePresence>
    </div>
  )
}
