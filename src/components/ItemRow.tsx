import type { Item } from '../db/schema'
import { categoryById, STORAGE_LABEL } from '../lib/categories'
import { daysBetween, dueLabel, formatDE, todayISO } from '../lib/dates'
import { formatQty } from '../lib/units'

const SOURCE_LABEL = {
  geschaetzt: 'geschätzt',
  mhd: 'MHD',
  verbrauchsdatum: 'Verbrauchsdatum',
} as const

export default function ItemRow({ item, onClick }: { item: Item; onClick: () => void }) {
  const cat = categoryById(item.categoryId)
  const today = todayISO()
  const days = daysBetween(today, item.dueDate)
  const tone = days < 0 ? 'bg-red-100 text-red-800' : days <= 2 ? 'bg-amber-100 text-amber-900' : 'bg-green-100 text-green-900'

  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm active:opacity-70">
      {item.image ? (
        <img src={item.image} alt="" className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain" />
      ) : (
        <span className="text-2xl" aria-hidden>
          {cat.emoji}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{item.name}</span>
        <span className="block text-sm text-neutral-500">
          {formatQty(item.quantity, item.unit)} · {STORAGE_LABEL[item.storage]}
        </span>
        <span className="block text-xs text-neutral-500">
          {SOURCE_LABEL[item.dueSource]}: {formatDE(item.dueDate)}
        </span>
      </span>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{dueLabel(item.dueDate, today)}</span>
    </button>
  )
}
