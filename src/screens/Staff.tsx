import { useState, type FormEvent } from 'react'
import type { Role, StaffMember } from '../api/types'
import { showLogin } from '../lib/login'
import { Field, message, Problem, Saved, useApi, useLoad } from '../ui'

function Person({ person, onSaved }: { person: StaffMember; onSaved: () => void }) {
  const api = useApi()
  const login = showLogin(person.email)
  const [name, setName] = useState(person.name === person.email ? '' : person.name)
  const [role, setRole] = useState<Role>(person.role)
  const [active, setActive] = useState(person.active)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [password, setPassword] = useState('')
  const [changed, setChanged] = useState('')
  const [problem, setProblem] = useState('')

  async function remove() {
    if (!window.confirm(`Remove ${person.name || login}? They can no longer sign in. Their old bills stay.`)) return
    setError('')
    try {
      await api.removeStaff(person.userId)
      onSaved()
    } catch (err) {
      setError(message(err))
    }
  }

  async function newPassword() {
    setProblem('')
    setChanged('')
    if (password.length < 8) return setProblem('Use at least 8 characters')
    try {
      await api.resetPassword(person.userId, password)
      setPassword('')
      setChanged('Password changed')
    } catch (err) {
      setProblem(message(err))
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setSaved('')
    try {
      await api.setStaff(person.userId, name, role, active)
      setSaved('Saved')
      onSaved()
    } catch (err) {
      setError(message(err))
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <p className="picked wide">{login}</p>
      <Field label="Name" aria-label={`Name for ${login}`} required value={name} onChange={e => setName(e.target.value)} />
      <label className="field"><span>Role</span>
        <select aria-label={`Role of ${login}`} value={role} onChange={e => setRole(e.target.value as Role)}>
          <option value="staff">Staff</option><option value="admin">Admin</option>
        </select>
      </label>
      <label className="check wide"><input type="checkbox" aria-label={`${login} can sign in`} checked={active} onChange={e => setActive(e.target.checked)} />Can use the app</label>
      <div className="wide"><Problem text={error} /><button className="primary" aria-label={`Save ${login}`}>Save</button><Saved text={saved} /></div>
      {person.role === 'staff' && <>
        <Field label="New password" aria-label={`New password for ${login}`} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); newPassword() } }} />
        <div className="wide"><Problem text={problem} /><button type="button" aria-label={`Set new password for ${login}`} onClick={newPassword}>Set new password</button><Saved text={changed} /></div>
        <div className="wide"><button type="button" className="danger" aria-label={`Remove ${login}`} onClick={remove}>Remove staff</button></div>
      </>}
    </form>
  )
}

function AddStaff({ onAdded }: { onAdded: () => void }) {
  const api = useApi()
  const empty = { name: '', mobile: '', password: '' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)
  const bind = (key: keyof typeof empty) => ({ required: true, disabled: busy, value: form[key], onChange: (e: { target: { value: string } }) => { setSaved(''); setForm(f => ({ ...f, [key]: e.target.value })) } })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api.addStaff(form.name, form.mobile, form.password)
      setForm(empty)
      setSaved('Staff added. They can sign in now.')
      onAdded()
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <p className="picked wide">Add staff</p>
      <Field label="Name" aria-label="Name of new staff" {...bind('name')} />
      <Field label="Mobile number" type="tel" inputMode="numeric" autoComplete="off" {...bind('mobile')} />
      <Field label="First password" type="password" autoComplete="new-password" minLength={8} {...bind('password')} />
      <div className="wide"><Problem text={error} /><button className="primary" disabled={busy}>{busy ? 'Adding…' : 'Add staff'}</button><Saved text={saved} /></div>
    </form>
  )
}

export default function Staff() {
  const api = useApi()
  const staff = useLoad(() => api.staff())
  return (
    <>
      <h1>Staff</h1>
      <Problem text={staff.error} />
      <AddStaff onAdded={staff.reload} />
      <p>Tell the person their first password. They can change it under More, then Password.</p>
      {staff.data?.map(p => <Person key={p.userId} person={p} onSaved={staff.reload} />)}
    </>
  )
}
