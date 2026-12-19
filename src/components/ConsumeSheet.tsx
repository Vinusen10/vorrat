import { useState } from 'react'
import type { Item } from '../db/schema'
import { recordConsumption, snoozeItem } from '../db/ops'
import { formatQty } from '../lib/units'

interface Props {
  item: Item
  onClose: () => void
}

export default function ConsumeSheet({ item, onClose }: Props) {
  const [mode, setMode] = useState<'menu' | 'partial'>('menu')
  const [remaining, setRemaining] = useState(String(item.quantity))
  const [error, setError] = useState('')

  const done = async (fn: () => Promise<void>) => {
    try {
      await fn()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fehler')
    }
  }

  const btn = 'w-full rounded-xl px-4 py-3 text-left text-base font-medium active:opacity-70'

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={onClose}>
      <div
        className="w-full rounded-t-2xl bg-white p-4"
        style={{ paddingBottom: 'calc(1rem + var(--safe-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="mb-1 text-lg font-semibold">
          Du hast noch {formatQty(item.quantity, item.unit)} {item.name}.
        </p>
        <p className="mb-3 text-sm text-neutral-500">Wie viel ist noch vorhanden?</p>

        {mode === 'menu' ? (
          <div className="space-y-2">
            <button className={`${btn} bg-green-100 text-green-900`} onClick={() => done(async () => {})}>
              Alles noch vorhanden
            </button>
            <button className={`${btn} bg-neutral-100`} onClick={() => setMode('partial')}>
              Teilweise verbraucht
            </button>
            <button className={`${btn} bg-neutral-100`} onClick={() => done(() => recordConsumption(item, 'verbraucht'))}>
              Komplett verbraucht
            </button>
            <button className={`${btn} bg-red-50 text-red-800`} onClick={() => done(() => recordConsumption(item, 'verdorben'))}>
              Verdorben / weggeworfen
            </button>
            <button className={`${btn} bg-neutral-100`} onClick={() => done(() => snoozeItem(item, 1))}>
              Morgen erinnern
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <label className="block text-sm text-neutral-600">
              Verbleibende Menge ({item.unit})
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={item.quantity}
                step="any"
                value={remaining}
                onChange={(e) => setRemaining(e.target.value.replace(',', '.'))}
                className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-3"
              />
            </label>
            <button
              className={`${btn} bg-green-700 text-white`}
              onClick={() => done(() => recordConsumption(item, 'teilweise', Number(remaining)))}
            >
              Speichern
            </button>
            <button className={`${btn} bg-neutral-100`} onClick={() => setMode('menu')}>
              Zurück
            </button>
          </div>
        )}
        {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      </div>
    </div>
  )
}
