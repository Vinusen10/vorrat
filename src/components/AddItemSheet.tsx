import { useState } from 'react'
import { addItem } from '../db/ops'
import { CATEGORIES, STORAGE_LABEL, UNITS, categoryById, defaultStorage } from '../lib/categories'
import type { Storage, Unit } from '../db/schema'
import { shrinkToDataUrl } from '../lib/image'

export interface AddItemInitial {
  name: string
  categoryId: string
  /** Hinweistext, z. B. woher die Angaben stammen */
  note?: string
  /** Bild als Data-URL, falls vorhanden */
  image?: string
  /** true: Produkt wurde per Strichcode gefunden; fehlt das Bild, wird ein eigenes Foto angeboten */
  fromBarcode?: boolean
}

export default function AddItemSheet({ onClose, initial }: { onClose: () => void; initial?: AddItemInitial }) {
  const initCat = initial ? categoryById(initial.categoryId) : null
  const [name, setName] = useState(initial?.name ?? '')
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? 'obst')
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState<Unit>(initial ? 'Stk' : 'Stk')
  const [storage, setStorage] = useState<Storage>(initCat ? defaultStorage(initCat) : 'kuehlschrank')
  const [opened, setOpened] = useState(false)
  const [printedKind, setPrintedKind] = useState<'mhd' | 'verbrauchsdatum'>('mhd')
  const [printedDate, setPrintedDate] = useState('')
  const [error, setError] = useState('')
  const [image, setImage] = useState<string | undefined>(initial?.image)

  const onPhoto = async (file: File | undefined) => {
    if (!file) return
    try {
      setImage(await shrinkToDataUrl(file))
    } catch {
      setError('Das Foto konnte nicht verarbeitet werden.')
    }
  }

  const cat = categoryById(categoryId)

  const onCategory = (id: string) => {
    setCategoryId(id)
    const c = categoryById(id)
    setUnit(c.defaultUnit)
    setStorage(defaultStorage(c))
  }

  const save = async () => {
    const q = Number(quantity.replace(',', '.'))
    if (!name.trim()) return setError('Bitte einen Namen eingeben.')
    if (!(q > 0)) return setError('Die Menge muss größer als 0 sein.')
    await addItem({
      name,
      categoryId,
      quantity: q,
      unit,
      storage,
      opened,
      printedDate: printedDate || undefined,
      printedKind: printedDate ? printedKind : undefined,
      image,
    })
    onClose()
  }

  const field = 'mt-1 w-full rounded-xl border border-neutral-300 bg-white px-3 py-3'

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={onClose}>
      <div
        className="max-h-[92%] w-full overflow-y-auto rounded-t-2xl bg-neutral-50 p-4"
        style={{ paddingBottom: 'calc(1rem + var(--safe-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-3 text-lg font-semibold">Lebensmittel hinzufügen</h2>
        {initial?.note && <p className="mb-3 rounded-xl bg-green-50 p-3 text-sm text-green-900">{initial.note}</p>}
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-xl bg-white p-3">
            {image ? (
              <img src={image} alt="" className="h-20 w-20 shrink-0 rounded-lg object-contain" />
            ) : (
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-3xl" aria-hidden>
                {cat.emoji}
              </span>
            )}
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-neutral-600">
                {image
                  ? 'Produktbild'
                  : initial?.fromBarcode
                    ? 'Bei Open Food Facts gibt es kein Bild zu diesem Produkt. Möchtest du selbst ein Foto machen?'
                    : 'Foto (optional)'}
              </p>
              <div className="mt-1 flex gap-3">
                <label className="font-semibold text-green-800">
                  {image ? 'Neues Foto' : 'Foto aufnehmen'}
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onPhoto(e.target.files?.[0])} />
                </label>
                {image && (
                  <button type="button" className="text-red-700" onClick={() => setImage(undefined)}>
                    Entfernen
                  </button>
                )}
              </div>
            </div>
          </div>
          <label className="block text-sm text-neutral-600">
            Name
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Paprika rot" />
          </label>
          <label className="block text-sm text-neutral-600">
            Kategorie
            <select className={field} value={categoryId} onChange={(e) => onCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-3">
            <label className="block flex-1 text-sm text-neutral-600">
              Menge
              <input className={field} type="text" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </label>
            <label className="block w-28 text-sm text-neutral-600">
              Einheit
              <select className={field} value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm text-neutral-600">
            Lagerort
            <select className={field} value={storage} onChange={(e) => setStorage(e.target.value as Storage)}>
              {(Object.keys(STORAGE_LABEL) as Storage[]).map((s) => (
                <option key={s} value={s}>
                  {STORAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input type="checkbox" checked={opened} onChange={(e) => setOpened(e.target.checked)} />
            Bereits geöffnet
          </label>

          <div className="rounded-xl bg-white p-3">
            <p className="mb-2 text-sm font-medium">Aufgedrucktes Datum (optional)</p>
            <div className="flex gap-2">
              <select className={`${field} mt-0 w-40`} value={printedKind} onChange={(e) => setPrintedKind(e.target.value as 'mhd' | 'verbrauchsdatum')}>
                <option value="mhd">MHD</option>
                <option value="verbrauchsdatum">Verbrauchsdatum</option>
              </select>
              <input className={`${field} mt-0 flex-1`} type="date" value={printedDate} onChange={(e) => setPrintedDate(e.target.value)} />
            </div>
            <p className="mt-2 text-xs text-neutral-500">Ohne Datum schätzt die App die Haltbarkeit. Die Schätzung ist keine Sicherheitsfreigabe.</p>
          </div>

          {cat.perishableCritical && !printedDate && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Leicht verderbliches Lebensmittel: Das geschätzte Datum ist nur ein Richtwert. Maßgeblich ist das aufgedruckte
              Verbrauchsdatum. Im Zweifel nicht verzehren.
            </p>
          )}
          {error && <p className="text-sm text-red-700">{error}</p>}
          <button onClick={save} className="w-full rounded-xl bg-green-700 px-4 py-3 font-semibold text-white active:opacity-70">
            Hinzufügen
          </button>
        </div>
      </div>
    </div>
  )
}
