import { useState, type FormEvent } from 'react'
import { loginEmail } from '../lib/login'
import { Field, message, Problem, useApi } from '../ui'

export default function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const api = useApi()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.signIn(loginEmail(email), password)
      onSignedIn()
    } catch (err) {
      setError(message(err))
      setBusy(false)
    }
  }

  return (
    <form className="sign-in" onSubmit={submit}>
      <h1 className="shop">STUDENTS CORNER</h1>
      <Field label="Mobile number or email" type="text" autoComplete="username" autoCapitalize="none" required value={email} onChange={e => setEmail(e.target.value)} />
      <Field label="Password" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} />
      <Problem text={error} />
      <button className="primary" disabled={busy}>Sign in</button>
    </form>
  )
}
