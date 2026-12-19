import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Item } from '../db/schema'
import { CATEGORIES, categoryById } from '../lib/categories'
import ItemRow from '../components/ItemRow'
import ConsumeSheet from '../components/ConsumeSheet'
import AddItemSheet from '../components/AddItemSheet'
import { deleteItem } from '../db/ops'

export default function Inventory() {
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState<Item | null>(null)
  const [filter, setFilter] = useState('alle')
  const items = useLiveQuery(() => db.items.where('status').equals('vorhanden').toArray(), [])

  if (!items) return null
  const shown = items.filter((i) => filter === 'alle' || i.categoryId === filter).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const usedCats = CATEGORIES.filter((c) => items.some((i) => i.categoryId === c.id))

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Vorrat</h1>
        <button onClick={() => setAdding(true)} className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white active:opacity-70">
          + Hinzufügen
        </button>
      </div>

      {usedCats.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {['alle', ...usedCats.map((c) => c.id)].map((id) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${filter === id ? 'bg-green-700 text-white' : 'bg-white text-neutral-700'}`}
            >
              {id === 'alle' ? 'Alle' : categoryById(id).label}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="rounded-2xl bg-white p-4 text-neutral-600">Keine Einträge.</p>
      ) : (
        shown.map((i) => <ItemRow key={i.id} item={i} onClick={() => setSelected(i)} />)
      )}

      {selected && (
        <>
          <ConsumeSheet item={selected} onClose={() => setSelected(null)} />
          <button
            className="fixed bottom-24 right-4 z-[60] rounded-full bg-white px-3 py-2 text-xs text-red-700 shadow"
            onClick={async () => {
              if (selected.id != null && confirm(`„${selected.name}“ endgültig löschen (ohne Verbrauchseintrag)?`)) {
                await deleteItem(selected.id)
                setSelected(null)
              }
            }}
          >
            Eintrag löschen
          </button>
        </>
      )}
      {adding && <AddItemSheet onClose={() => setAdding(false)} />}
    </div>
  )
}
