import { db, type Item, type ConsumptionKind, type ShelfLifeSource, type Storage, type Unit } from './schema'
import { addDays, daysBetween, todayISO } from '../lib/dates'
import { baseDays, categoryById } from '../lib/categories'

export interface NewItemInput {
  name: string
  categoryId: string
  quantity: number
  unit: Unit
  storage: Storage
  opened?: boolean
  purchaseDate?: string
  /** Aufgedrucktes MHD / Verbrauchsdatum, falls vom Nutzer eingegeben */
  printedDate?: string
  printedKind?: Exclude<ShelfLifeSource, 'geschaetzt'>
  store?: string
  image?: string
}

export async function addItem(input: NewItemInput): Promise<number> {
  const purchaseDate = input.purchaseDate ?? todayISO()
  const opened = input.opened ?? false
  let dueDate: string
  let dueSource: ShelfLifeSource
  if (input.printedDate) {
    dueDate = input.printedDate
    dueSource = input.printedKind ?? 'mhd'
  } else {
    // Phase 5/7 ersetzt dies durch Wissensbasis + gelernte Anpassung.
    dueDate = addDays(purchaseDate, baseDays(categoryById(input.categoryId), input.storage, opened))
    dueSource = 'geschaetzt'
  }
  const item: Item = {
    name: input.name.trim(),
    categoryId: input.categoryId,
    quantity: input.quantity,
    initialQuantity: input.quantity,
    unit: input.unit,
    purchaseDate,
    storage: input.storage,
    opened,
    dueDate,
    dueSource,
    status: 'vorhanden',
    store: input.store,
    image: input.image,
    createdAt: Date.now(),
  }
  return (await db.items.add(item)) as number
}

/**
 * Verbrauch erfassen.
 * - verbraucht: Restmenge 0
 * - teilweise: Restmenge = remaining
 * - verdorben: Restmenge 0, Beobachtung für späteres Lernen
 */
export async function recordConsumption(item: Item, kind: ConsumptionKind, remaining?: number): Promise<void> {
  if (item.id == null) return
  const today = todayISO()
  let after = 0
  if (kind === 'teilweise') {
    const r = remaining ?? item.quantity
    if (!(r >= 0) || r > item.quantity) throw new Error('Restmenge ungültig')
    after = r
  }
  await db.transaction('rw', [db.items, db.consumption, db.observations], async () => {
    await db.consumption.add({
      itemId: item.id!,
      itemName: item.name,
      categoryId: item.categoryId,
      date: today,
      kind: after === 0 && kind === 'teilweise' ? 'verbraucht' : kind,
      quantityBefore: item.quantity,
      quantityAfter: after,
      unit: item.unit,
    })
    if (after === 0) {
      await db.items.update(item.id!, {
        quantity: 0,
        status: kind === 'verdorben' ? 'verdorben' : 'verbraucht',
      })
      // Beobachtung nur bei geschätztem Datum sinnvoll (MHD ist kein Erfahrungswert)
      if (item.dueSource === 'geschaetzt') {
        await db.observations.add({
          categoryId: item.categoryId,
          storage: item.storage,
          opened: item.opened,
          expectedDays: daysBetween(item.purchaseDate, item.dueDate),
          actualDays: Math.max(0, daysBetween(item.purchaseDate, today)),
          date: today,
        })
      }
    } else {
      await db.items.update(item.id!, { quantity: after })
    }
  })
}

export async function snoozeItem(item: Item, days = 1): Promise<void> {
  if (item.id == null) return
  await db.items.update(item.id, { snoozedUntil: addDays(todayISO(), days) })
}

export async function deleteItem(id: number): Promise<void> {
  await db.items.delete(id)
}
