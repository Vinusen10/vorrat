import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import Home from './pages/Home'
import Inventory from './pages/Inventory'
import Scan from './pages/Scan'
import Settings from './pages/Settings'

type Tab = 'start' | 'scan' | 'vorrat' | 'einstellungen'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'start', label: 'Start', icon: '🏠' },
  { id: 'scan', label: 'Bon', icon: '🧾' },
  { id: 'vorrat', label: 'Vorrat', icon: '🥕' },
  { id: 'einstellungen', label: 'Einstellungen', icon: '⚙️' },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('start')
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  return (
    <div className="flex h-full flex-col">
      {needRefresh && (
        <button
          onClick={() => updateServiceWorker(true)}
          className="bg-green-700 px-4 py-2 text-sm font-medium text-white"
          style={{ paddingTop: 'calc(0.5rem + var(--safe-top))' }}
        >
          Update verfügbar. Tippen zum Aktualisieren.
        </button>
      )}
      <main className="flex-1 overflow-y-auto p-4" style={{ paddingTop: needRefresh ? undefined : 'calc(1rem + var(--safe-top))' }}>
        {tab === 'start' && <Home />}
        {tab === 'scan' && <Scan />}
        {tab === 'vorrat' && <Inventory />}
        {tab === 'einstellungen' && <Settings />}
      </main>
      <nav className="flex border-t border-neutral-200 bg-white" style={{ paddingBottom: 'var(--safe-bottom)' }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex flex-1 flex-col items-center py-2 text-xs ${tab === t.id ? 'font-semibold text-green-800' : 'text-neutral-500'}`}
          >
            <span className="text-xl" aria-hidden>
              {t.icon}
            </span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
