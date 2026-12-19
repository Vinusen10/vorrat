import Dexie, { type EntityTable } from 'dexie'

export type Unit = 'Stk' | 'g' | 'kg' | 'ml' | 'l'
export type Storage = 'kuehlschrank' | 'raumtemperatur' | 'tiefkuehl'
export type ItemStatus = 'vorhanden' | 'verbraucht' | 'verdorben'
export type ShelfLifeSource = 'geschaetzt' | 'mhd' | 'verbrauchsdatum'

export interface Item {
  id?: number
  name: string
  categoryId: string
  quantity: number
  initialQuantity: number
  unit: Unit
  purchaseDate: string // ISO yyyy-mm-dd
  storage: Storage
  opened: boolean
  /** Datum, bis zu dem verbraucht werden sollte */
  dueDate: string
  /** Woher stammt dueDate: Schätzung oder aufgedrucktes Datum */
  dueSource: ShelfLifeSource
  status: ItemStatus
  store?: string
  snoozedUntil?: string
  /** Kleines Produktbild als JPEG-Data-URL (Open Food Facts oder eigenes Foto) */
  image?: string
  createdAt: number
}

export type ConsumptionKind = 'verbraucht' | 'teilweise' | 'verdorben'

export interface ConsumptionEvent {
  id?: number
  itemId: number
  itemName: string
  categoryId: string
  date: string
  kind: ConsumptionKind
  quantityBefore: number
  quantityAfter: number
  unit: Unit
}

export interface ShelfLifeObservation {
  id?: number
  categoryId: string
  storage: Storage
  opened: boolean
  expectedDays: number
  actualDays: number
  date: string
}

export interface ShoppingItem {
  id?: number
  name: string
  categoryId?: string
  quantity: number
  unit: Unit
  done: boolean
  auto: boolean
  createdAt: number
}

export interface ReceiptMapping {
  rawText: string // normalisierter Bon-Text
  categoryId: string
  displayName: string
}

export interface Setting {
  key: string
  value: unknown
}

export class VorratDB extends Dexie {
  items!: EntityTable<Item, 'id'>
  consumption!: EntityTable<ConsumptionEvent, 'id'>
  observations!: EntityTable<ShelfLifeObservation, 'id'>
  shopping!: EntityTable<ShoppingItem, 'id'>
  mappings!: EntityTable<ReceiptMapping, 'rawText'>
  settings!: EntityTable<Setting, 'key'>

  constructor() {
    super('vorrat')
    this.version(1).stores({
      items: '++id, categoryId, status, dueDate, purchaseDate',
      consumption: '++id, itemId, categoryId, date',
      observations: '++id, categoryId, date',
      shopping: '++id, done, name',
      mappings: 'rawText, categoryId',
      settings: 'key',
    })
  }
}

export const db = new VorratDB()
