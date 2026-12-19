import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Item } from '../db/schema'
import { addDays, daysBetween, todayISO } from '../lib/dates'
import ItemRow from '../components/ItemRow'
import ConsumeSheet from '../components/ConsumeSheet'

export default function Home() {
  const [selected, setSelected] = useState<Item | null>(null)
  const items = useLiveQuery(() => db.items.where('status').equals('vorhanden').toArray(), [])

  if (!items) return null
  const today = todayISO()
  const horizon = addDays(today, 3)
  const due = items
    .filter((i) => i.dueDate <= horizon && !(i.snoozedUntil && i.snoozedUntil > today))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const expired = due.filter((i) => daysBetween(today, i.dueDate) < 0).length

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Heute verbrauchen</h1>
      {expired > 0 && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {expired} {expired === 1 ? 'Artikel hat' : 'Artikel haben'} das Datum überschritten. Bitte prüfen, nicht blind auf die Schätzung verlassen.
        </p>
      )}
      {due.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-neutral-600">
          {items.length === 0
            ? 'Noch nichts im Vorrat. Füge im Reiter „Vorrat“ dein erstes Lebensmittel hinzu oder scanne einen Kassenbon.'
            : 'Nichts muss in den nächsten 3 Tagen verbraucht werden.'}
        </p>
      ) : (
        due.map((i) => <ItemRow key={i.id} item={i} onClick={() => setSelected(i)} />)
      )}
      {selected && <ConsumeSheet item={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}
