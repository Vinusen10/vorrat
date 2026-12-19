import type { Unit } from '../db/schema'

export function formatQty(q: number, unit: Unit): string {
  const n = Number.isInteger(q) ? String(q) : q.toLocaleString('de-DE', { maximumFractionDigits: 2 })
  return `${n} ${unit === 'Stk' ? 'Stk.' : unit}`
}

/** Normalisiert auf Basiseinheit (g, ml, Stk) für Vergleiche */
export function toBase(q: number, unit: Unit): { value: number; base: 'g' | 'ml' | 'Stk' } {
  switch (unit) {
    case 'kg':
      return { value: q * 1000, base: 'g' }
    case 'l':
      return { value: q * 1000, base: 'ml' }
    case 'g':
      return { value: q, base: 'g' }
    case 'ml':
      return { value: q, base: 'ml' }
    default:
      return { value: q, base: 'Stk' }
  }
}
