import type { Storage, Unit } from '../db/schema'

export interface Category {
  id: string
  label: string
  emoji: string
  defaultUnit: Unit
  /** Besonders verderblich: Schätzung ist nie eine Sicherheitsfreigabe */
  perishableCritical: boolean
  /** Richtwerte in Tagen je Lagerort (ungeöffnet). Phase 5 prüft diese gegen BZfE/Verbraucherzentrale. */
  days: Partial<Record<Storage, number>>
  /** Richtwert nach dem Öffnen im Kühlschrank (Tage), falls abweichend */
  openedDays?: number
  verified: boolean
}

// ACHTUNG: Werte sind vorläufige Richtwerte (verified: false) und werden in Phase 5
// gegen Quellen (Bundeszentrum für Ernährung, Verbraucherzentrale) geprüft und mit Link versehen.
export const CATEGORIES: Category[] = [
  { id: 'obst', label: 'Obst', emoji: '🍎', defaultUnit: 'Stk', perishableCritical: false, days: { kuehlschrank: 10, raumtemperatur: 5 }, verified: false },
  { id: 'gemuese', label: 'Gemüse', emoji: '🥕', defaultUnit: 'Stk', perishableCritical: false, days: { kuehlschrank: 7, raumtemperatur: 3 }, verified: false },
  { id: 'salat', label: 'Salat / Kräuter', emoji: '🥬', defaultUnit: 'Stk', perishableCritical: false, days: { kuehlschrank: 4 }, verified: false },
  { id: 'milch', label: 'Milch / Joghurt', emoji: '🥛', defaultUnit: 'Stk', perishableCritical: false, days: { kuehlschrank: 7 }, openedDays: 3, verified: false },
  { id: 'kaese', label: 'Käse', emoji: '🧀', defaultUnit: 'g', perishableCritical: false, days: { kuehlschrank: 21 }, openedDays: 7, verified: false },
  { id: 'eier', label: 'Eier', emoji: '🥚', defaultUnit: 'Stk', perishableCritical: true, days: { kuehlschrank: 21 }, verified: false },
  { id: 'fleisch', label: 'Fleisch / Geflügel', emoji: '🍗', defaultUnit: 'g', perishableCritical: true, days: { kuehlschrank: 2, tiefkuehl: 180 }, verified: false },
  { id: 'hack', label: 'Hackfleisch', emoji: '🥩', defaultUnit: 'g', perishableCritical: true, days: { kuehlschrank: 1, tiefkuehl: 90 }, verified: false },
  { id: 'fisch', label: 'Fisch', emoji: '🐟', defaultUnit: 'g', perishableCritical: true, days: { kuehlschrank: 1, tiefkuehl: 90 }, verified: false },
  { id: 'wurst', label: 'Wurst / Aufschnitt', emoji: '🥓', defaultUnit: 'g', perishableCritical: true, days: { kuehlschrank: 5 }, openedDays: 3, verified: false },
  { id: 'brot', label: 'Brot / Backwaren', emoji: '🍞', defaultUnit: 'Stk', perishableCritical: false, days: { raumtemperatur: 4, tiefkuehl: 90 }, verified: false },
  { id: 'trocken', label: 'Nudeln / Reis / Trockenware', emoji: '🍝', defaultUnit: 'g', perishableCritical: false, days: { raumtemperatur: 365 }, verified: false },
  { id: 'konserven', label: 'Konserven / Gläser', emoji: '🥫', defaultUnit: 'Stk', perishableCritical: false, days: { raumtemperatur: 540 }, openedDays: 3, verified: false },
  { id: 'getraenke', label: 'Getränke', emoji: '🧃', defaultUnit: 'l', perishableCritical: false, days: { raumtemperatur: 180 }, openedDays: 5, verified: false },
  { id: 'tiefkuehl', label: 'Tiefkühlkost', emoji: '🧊', defaultUnit: 'Stk', perishableCritical: false, days: { tiefkuehl: 180 }, verified: false },
  { id: 'sonstiges', label: 'Sonstiges', emoji: '🛒', defaultUnit: 'Stk', perishableCritical: false, days: { kuehlschrank: 7, raumtemperatur: 30 }, verified: false },
]

export const categoryById = (id: string): Category =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1]

export const STORAGE_LABEL: Record<Storage, string> = {
  kuehlschrank: 'Kühlschrank',
  raumtemperatur: 'Raumtemperatur',
  tiefkuehl: 'Tiefkühler',
}

export const UNITS: Unit[] = ['Stk', 'g', 'kg', 'ml', 'l']

/** Standard-Lagerort: erster definierter Lagerort der Kategorie */
export function defaultStorage(cat: Category): Storage {
  return (Object.keys(cat.days)[0] as Storage) ?? 'kuehlschrank'
}

export function baseDays(cat: Category, storage: Storage, opened: boolean): number {
  if (opened && cat.openedDays && storage !== 'tiefkuehl') return cat.openedDays
  return cat.days[storage] ?? cat.days[defaultStorage(cat)] ?? 7
}
