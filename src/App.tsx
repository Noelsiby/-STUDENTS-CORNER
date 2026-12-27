import { BookOpen, Boxes, ChartColumn, ClipboardList, House, KeyRound, Menu, Package, ReceiptIndianRupee, ReceiptText, ShoppingCart, Truck, UserCog, Users } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import type { Profile, Role } from './api/types'
import { showLogin } from './lib/login'
import Activity from './screens/Activity'
import Bills from './screens/Bills'
import Customers from './screens/Customers'
import Expenses from './screens/Expenses'
import Guide from './screens/Guide'
import Home from './screens/Home'
import Inventory from './screens/Inventory'
import ItemHistory from './screens/ItemHistory'
import Reorder from './screens/Reorder'
import Report from './screens/Report'
import Sell from './screens/Sell'
import SignIn from './screens/SignIn'
import Staff from './screens/Staff'
import Password from './screens/Password'
import StockIn from './screens/StockIn'
import { message, Problem, ProfileContext, useApi } from './ui'

// Each job keeps one color everywhere: its menu entry, Home button and screen.
const screen = {
  home: { to: '/', name: 'Home', tone: 'home', Icon: House },
  sell: { to: '/sell', name: 'Sell', tone: 'sell', Icon: ShoppingCart },
  stockIn: { to: '/stock-in', name: 'Stock In', tone: 'stock', Icon: Package },
  inventory: { to: '/inventory', name: 'Inventory', tone: 'inventory', Icon: Boxes },
  bills: { to: '/bills', name: 'Bills', tone: 'sell', Icon: ReceiptText },
  customers: { to: '/customers', name: 'Customers', tone: 'stock', Icon: Users },
  reorder: { to: '/reorder', name: 'Reorder', tone: 'expenses', Icon: Truck },
  expenses: { to: '/expenses', name: 'Expenses', tone: 'expenses', Icon: ReceiptIndianRupee },
  report: { to: '/report', name: 'Report', tone: 'report', Icon: ChartColumn },
  activity: { to: '/activity', name: 'Activity', tone: 'report', Icon: ClipboardList },
  staff: { to: '/staff', name: 'Staff', tone: 'home', Icon: UserCog },
  password: { to: '/password', name: 'Password', tone: 'home', Icon: KeyRound },
  guide: { to: '/guide', name: 'Guide', tone: 'home', Icon: BookOpen },
}
type Screen = (typeof screen)['home']
const menus: Record<Role, { main: Screen[]; more: Screen[] }> = {
  admin: {
    main: [screen.home, screen.sell, screen.stockIn, screen.inventory],
    more: [screen.bills, screen.customers, screen.reorder, screen.expenses, screen.report, screen.activity, screen.staff, screen.password, screen.guide],
  },
  staff: { main: [screen.home, screen.sell, screen.bills, screen.customers], more: [screen.inventory, screen.reorder, screen.password, screen.guide] },
}
// Who is signed in. A login with no name yet uses the login as its name, so it is shown once.
function SignedIn({ profile }: { profile: Profile }) {
  const login = showLogin(profile.login ?? '')
  const name = showLogin(profile.name)
  return (
    <div className="signed-in" role="group" aria-label="Signed in">
      <span className="initial" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
      <p><strong>{name}</strong><span>{profile.role === 'admin' ? 'Admin' : 'Staff'}</span>{login && login !== name && <span>{login.split('@')[0]}{login.includes('@') && <><wbr />@{login.split('@')[1]}</>}</span>}</p>
    </div>
  )
}
const links = (list: Screen[]) => list.map(({ to, name, tone, Icon }) => (
  <NavLink key={to} to={to} end={to === '/'} data-tone={tone}><Icon aria-hidden="true" />{name}</NavLink>
))

export default function App() {
  const api = useApi()
  const [signedIn, setSignedIn] = useState<boolean>()
  const [profile, setProfile] = useState<Profile | null>()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const path = useLocation().pathname
  const navigate = useNavigate()

  async function check() {
    setError('')
    try {
      const yes = await api.isSignedIn()
      if (yes) setProfile(await api.profile())
      setSignedIn(yes)
    } catch (e) {
      setError(message(e))
    }
  }
  useEffect(() => { check() }, [api])
  useEffect(() => api.onSignedOut(() => { setProfile(undefined); setSignedIn(false) }), [api])
  useEffect(() => setOpen(false), [path])

  const signOut = () => api.signOut().then(() => { setProfile(undefined); setSignedIn(false) }, e => setError(message(e)))

  if (signedIn === undefined && error) return <div className="sign-in"><Problem text={error} /><button className="primary" onClick={check}>Try again</button></div>
  if (signedIn === undefined) return <p className="loading">Opening the shop…</p>
  if (!signedIn) return <SignIn onSignedIn={() => { setSignedIn(undefined); check() }} />
  if (!profile?.active) return (
    <div className="sign-in">
      <p className="shop">STUDENTS CORNER</p>
      <p>This login is not active yet. Ask the admin to allow it.</p>
      <Problem text={error} />
      <button onClick={signOut}>Sign out</button>
    </div>
  )

  const admin = profile.role === 'admin'
  const { main, more } = menus[profile.role]
  const tone = [...main, ...more].find(x => x.to !== '/' && path.startsWith(x.to))?.tone ?? 'home'

  async function viewAs(role: Role) {
    await api.switchDemoRole!(role)
    navigate('/')
    setProfile(await api.profile())
  }

  return (
    <MotionConfig reducedMotion="user">
      <ProfileContext.Provider value={profile}>
        <div className="shell" data-tone={tone}>
          <header>
            <p className="shop">STUDENTS CORNER</p>
            <SignedIn profile={profile} />
            <nav>
              {links(main)}
              <button type="button" className="more-button" aria-expanded={open} onClick={() => setOpen(!open)}><Menu aria-hidden="true" />More</button>
              <div className={open ? 'more open' : 'more'}>
                {links(more)}
                {!api.demo && <button type="button" onClick={signOut}>Sign out</button>}
              </div>
            </nav>
          </header>
          <main>
            {api.demo && (
              <p className="demo">Demo mode. Records stay on this device only.{' '}
                <label>Viewing as <select value={profile.role} onChange={e => viewAs(e.target.value as Role)}><option value="admin">Admin</option><option value="staff">Staff</option></select></label>
              </p>
            )}
            <Problem text={error} />
            <Routes key={profile.role}>
              <Route path="/" element={<Home />} />
              <Route path="/sell" element={<Sell />} />
              <Route path="/bills" element={<Bills />} />
              <Route path="/customers" element={<Customers />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/reorder" element={<Reorder />} />
              <Route path="/password" element={<Password />} />
              <Route path="/guide" element={<Guide />} />
              {admin && <>
                <Route path="/stock-in" element={<StockIn />} />
                <Route path="/inventory/:itemId" element={<ItemHistory />} />
                <Route path="/expenses" element={<Expenses />} />
                <Route path="/report" element={<Report />} />
                <Route path="/activity" element={<Activity />} />
                <Route path="/staff" element={<Staff />} />
              </>}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </ProfileContext.Provider>
    </MotionConfig>
  )
}
