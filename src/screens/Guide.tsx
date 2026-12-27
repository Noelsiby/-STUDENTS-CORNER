import { useIsAdmin } from '../ui'

// Pictures are of practice items; their red numbers match the steps. Retake them when a screen changes.
type Topic = { title: string; picture: string; steps: string[]; tip?: string; adminOnly?: boolean }

const topics = (admin: boolean): Topic[] => [
  { title: 'Open the app and sign in', picture: 'signin', steps: ['Type your mobile number (10 digits).', 'Type your password.', 'Press Sign in.'],
    tip: 'To put the app on the home screen: on Android, open the Chrome menu and press Add to Home screen. On iPhone, open it in Safari, press Share, then Add to Home Screen.' },
  { title: 'Home screen', picture: 'home', adminOnly: true, steps: ['Use the bar at the bottom to move between screens.'], tip: 'Once a week, press Download backup at the bottom of Home and keep the files safe.' },
  { title: 'The More button', picture: admin ? 'more' : 'staffmore', steps: ['Press More, then the screen you want.'] },
  { title: 'Stock In: add items you bought', picture: 'stockin', adminOnly: true,
    steps: ['Type the category, brand and item name.', 'Type how many pieces came.', 'Type what you paid for one piece.', 'Type what you sell one piece for.', 'Press Add stock.'],
    tip: 'For more pieces of an old item, choose it under Existing item. Wait for "Stock added" before the next item.' },
  { title: 'Sell: make a bill', picture: 'sell',
    steps: ['Type the item name and press it in the list, or scan the barcode.', 'Change the number of pieces if more than one.', 'Choose Cash, UPI or Credit.', 'For cash, type the money received. The app shows the change.', 'Press Save bill.'] },
  { title: 'After the bill is saved', picture: 'billsaved', steps: ['Press Print bill to print it.', 'Press Send on WhatsApp to send it to the customer.'] },
  { title: 'Sell on credit (pay later)', picture: 'credit', steps: ['Choose Credit.', 'Choose the customer, or type a new name and phone number.', 'Press Save bill.'] },
  { title: 'Customers: money they owe', picture: 'customer', steps: ['Send a reminder on WhatsApp.', 'When the customer pays, type the amount and choose Cash or UPI.', 'Press Record payment.'],
    tip: admin ? 'A customer who owes nothing can be removed with Remove customer, at the bottom.' : undefined },
  { title: 'Bills: the day’s sales', picture: 'bills', steps: ['Choose the date.', 'Press Show to see, print or send a bill.', 'Cancel removes a wrong bill and puts the items back in stock (admin only).'],
    tip: 'At closing time, count the drawer against "Cash to have in the drawer".' },
  { title: 'Inventory: what is in stock', picture: admin ? 'inventory' : 'staffinventory', steps: ['Type in Search to find an item.'],
    tip: admin ? 'Press an item name to correct its details, price or stock.' : undefined },
  { title: 'Reorder: what to buy', picture: 'reorder', steps: ['Press Send on WhatsApp to send the list to a supplier.'] },
  { title: 'Expenses', picture: 'expenses', adminOnly: true, steps: ['Choose the type.', 'Type the amount.', 'Press Add expense.'] },
  { title: 'Monthly report', picture: 'report', adminOnly: true, steps: ['Choose the month. You see income, profit, expenses, unpaid credit and best-selling items.'] },
  { title: 'Staff activity', picture: 'activity', adminOnly: true, steps: ['Choose the date. You see what each person sold and cancelled.'] },
  { title: 'Staff: who can use the app', picture: 'staff', adminOnly: true, steps: ['To add a person, type their name, mobile number and a first password, then press Add staff.', 'To stop someone for a while, remove the tick on "Can use the app" and press Save. To delete them, press Remove staff.', 'If staff forget their password, type a new one and press Set new password.'],
    tip: 'Tell the person their first password. They can change it under More, then Password.' },
  { title: 'Change your password', picture: 'password', steps: ['Type the current password, then the new one twice, and press Change password.'],
    tip: 'Forgot it? Staff can ask the admin to set a new one. If the admin forgets, the person who looks after Supabase sets it.' },
]

const services = [
  ['Supabase', 'The online database. It keeps the shop records and the logins (server in Mumbai).'],
  ['Cloudflare', 'Puts the app on the internet at students-corner.pages.dev.'],
  ['GitHub', 'Keeps the program code of the app. No shop records are kept there.'],
  ['WhatsApp', 'Opens only when you press a WhatsApp button. You send the message from your own WhatsApp.'],
]

export default function Guide() {
  const admin = useIsAdmin()
  return (
    <>
      <h1>Guide</h1>
      <p>Press a topic to open it. The red numbers on each picture match the steps.</p>
      <div className="guide">
        {topics(admin).filter(t => admin || !t.adminOnly).map(t => (
          <details key={t.title}>
            <summary>{t.title}</summary>
            <ol>{t.steps.map(s => <li key={s}>{s}</li>)}</ol>
            {t.tip && <p className="warn">{t.tip}</p>}
            <img src={`/guide/${t.picture}.webp`} alt={`${t.title} screen`} loading="lazy" />
          </details>
        ))}
      </div>
      <h2>Services this app uses</h2>
      <dl className="services">
        {services.map(([name, use]) => <div key={name}><dt>{name}</dt><dd>{use}</dd></div>)}
      </dl>
      <p>The app needs internet. The camera is used only when you press Scan with camera.</p>
      {admin && <p className="warn">Supabase is on its free plan: it makes no automatic backup and may pause after about a week without use. Download a backup every week. If it pauses, restart it on the Supabase website.</p>}
    </>
  )
}
