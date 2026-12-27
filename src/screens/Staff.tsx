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
      <p>To add a person, create their login in Supabase (Authentication, then Users). For a mobile number, type it as the number followed by @mobile.example.com. They appear here, where you name them and allow them in.</p>
      {staff.data?.map(p => <Person key={p.userId} person={p} onSaved={staff.reload} />)}
    </>
  )
}
