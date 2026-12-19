import { describe, it, expect } from 'vitest'
import { addDays, daysBetween, dueLabel, formatDE } from './dates'
import { toBase, formatQty } from './units'
import { baseDays, categoryById } from './categories'

describe('dates', () => {
  it('addDays über Monats- und Jahresgrenze', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-02-27', 2)).toBe('2026-03-01')
  })
  it('daysBetween und Sommerzeit', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysBetween('2026-11-04', '2026-11-01')).toBe(-3)
  })
  it('Labels', () => {
    expect(dueLabel('2026-11-04', '2026-11-04')).toBe('heute')
    expect(dueLabel('2026-11-03', '2026-11-04')).toBe('seit 1 Tag überschritten')
    expect(formatDE('2026-11-04')).toBe('04.11.2026')
  })
})

describe('units', () => {
  it('Basiseinheiten', () => {
    expect(toBase(1.5, 'kg')).toEqual({ value: 1500, base: 'g' })
    expect(toBase(2, 'l')).toEqual({ value: 2000, base: 'ml' })
    expect(formatQty(3, 'Stk')).toBe('3 Stk.')
  })
})

describe('categories', () => {
  it('geöffnet verkürzt, Tiefkühl nicht', () => {
    expect(baseDays(categoryById('milch'), 'kuehlschrank', true)).toBe(3)
    expect(baseDays(categoryById('fleisch'), 'tiefkuehl', true)).toBe(180)
  })
})
