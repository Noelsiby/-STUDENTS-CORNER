import { AnimatePresence, motion } from 'motion/react'
import { createContext, useCallback, useContext, useEffect, useState, type InputHTMLAttributes } from 'react'
import type { Profile, ShopApi } from './api/types'

export const ApiContext = createContext<ShopApi | null>(null)
export const useApi = () => useContext(ApiContext)!
export const ProfileContext = createContext<Profile | null>(null)
// Only hides screens and buttons; the database enforces the same limits.
export const useIsAdmin = () => useContext(ProfileContext)?.role === 'admin'

export const itemLabel = (i: { category: string; brand: string; name: string }) => `${i.category}, ${i.brand}, ${i.name}`
export const isLow = (i: { inStock: number; lowStock: number }) => i.inStock <= i.lowStock
export const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

// Results belong to the values they were loaded for, so one month never shows under another.
// Loads again when the app comes back to the front, to pick up changes from the other device.
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const key = JSON.stringify(deps)
  const [result, setResult] = useState<{ key: string; data?: T; error: string }>({ key, error: '' })
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick(t => t + 1), [])
  useEffect(() => {
    let current = true
    load().then(
      data => { if (current) setResult({ key, data, error: '' }) },
      e => { if (current) setResult(old => ({ key, data: old.key === key ? old.data : undefined, error: message(e) })) })
    return () => { current = false }
  }, [tick, key])
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible') reload() }
    window.addEventListener('focus', back)
    document.addEventListener('visibilitychange', back)
    return () => { window.removeEventListener('focus', back); document.removeEventListener('visibilitychange', back) }
  }, [reload])
  const now = result.key === key
  return { data: now ? result.data : undefined, error: now ? result.error : '', reload }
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
