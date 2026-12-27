import { Boxes, ChartColumn, House, Menu, Package, ReceiptIndianRupee, ShoppingCart } from 'lucide-react'
import { MotionConfig } from 'motion/react'
import { useEffect, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import Expenses from './screens/Expenses'
import Home from './screens/Home'
import Inventory from './screens/Inventory'
import ItemHistory from './screens/ItemHistory'
import Report from './screens/Report'
import Sell from './screens/Sell'
import SignIn from './screens/SignIn'
import StockIn from './screens/StockIn'
import { message, Problem, useApi } from './ui'

// Each job keeps one color everywhere: its menu entry, Home button and screen.
const main = [
  { to: '/', name: 'Home', tone: 'home', Icon: House },
  { to: '/sell', name: 'Sell', tone: 'sell', Icon: ShoppingCart },
  { to: '/stock-in', name: 'Stock In', tone: 'stock', Icon: Package },
  { to: '/inventory', name: 'Inventory', tone: 'inventory', Icon: Boxes },
]
const more = [
  { to: '/expenses', name: 'Expenses', tone: 'expenses', Icon: ReceiptIndianRupee },
  { to: '/report', name: 'Report', tone: 'report', Icon: ChartColumn },
]
const links = (list: typeof main) => list.map(({ to, name, tone, Icon }) => (
  <NavLink key={to} to={to} end={to === '/'} data-tone={tone}><Icon aria-hidden="true" />{name}</NavLink>
))

export default function App() {
  const api = useApi()
  const [signedIn, setSignedIn] = useState<boolean>()
  const [open, setOpen] = useState(false)
  const path = useLocation().pathname

  const [error, setError] = useState('')
  const check = () => { setError(''); api.isSignedIn().then(setSignedIn, e => setError(message(e))) }
  useEffect(check, [api])
  useEffect(() => api.onSignedOut(() => setSignedIn(false)), [api])
  useEffect(() => setOpen(false), [path])

  const tone = [...main, ...more].find(x => x.to !== '/' && path.startsWith(x.to))?.tone ?? 'home'

  if (signedIn === undefined && error) return <div className="sign-in"><Problem text={error} /><button className="primary" onClick={check}>Try again</button></div>
  if (signedIn === undefined) return <p className="loading">Opening the shop…</p>
  if (!signedIn) return <SignIn onSignedIn={() => setSignedIn(true)} />

  return (
    <MotionConfig reducedMotion="user">
      <div className="shell" data-tone={tone}>
        <header>
          <p className="shop">STUDENTS CORNER</p>
          <nav>
            {links(main)}
            <button type="button" className="more-button" aria-expanded={open} onClick={() => setOpen(!open)}><Menu aria-hidden="true" />More</button>
            <div className={open ? 'more open' : 'more'}>
              {links(more)}
              {!api.demo && <button type="button" onClick={() => api.signOut().then(() => setSignedIn(false), e => setError(message(e)))}>Sign out</button>}
            </div>
          </nav>
        </header>
        <main>
          {api.demo && <p className="demo">Demo mode. Records stay on this device only.</p>}
          <Problem text={error} />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/sell" element={<Sell />} />
            <Route path="/stock-in" element={<StockIn />} />
            <Route path="/inventory" element={<Inventory />} />
            <Route path="/inventory/:itemId" element={<ItemHistory />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/report" element={<Report />} />
          </Routes>
        </main>
      </div>
    </MotionConfig>
  )
}
