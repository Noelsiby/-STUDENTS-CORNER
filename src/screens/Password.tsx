import { useState, type FormEvent } from 'react'
import { Field, message, Problem, Saved, useApi } from '../ui'

export default function Password() {
  const api = useApi()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaved('')
    if (next !== again) return setError('The two new passwords do not match')
    setError('')
    setBusy(true)
    try {
      await api.changePassword(current, next)
      setCurrent('')
      setNext('')
      setAgain('')
      setSaved('Password changed')
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1>Password</h1>
      <form className="form" onSubmit={submit}>
        <Field label="Current password" type="password" autoComplete="current-password" required value={current} onChange={e => setCurrent(e.target.value)} />
        <Field label="New password" type="password" autoComplete="new-password" required minLength={8} value={next} onChange={e => setNext(e.target.value)} />
        <Field label="New password again" type="password" autoComplete="new-password" required minLength={8} value={again} onChange={e => setAgain(e.target.value)} />
        <div className="wide"><Problem text={error} /><button className="primary" disabled={busy}>Change password</button><Saved text={saved} /></div>
      </form>
      <p>Use at least 8 characters.</p>
    </>
  )
}
