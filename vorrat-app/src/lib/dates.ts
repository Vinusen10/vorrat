export const todayISO = (): string => toISO(new Date())

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return toISO(new Date(y, m - 1, d + days))
}

export function daysBetween(fromISO: string, toISOStr: string): number {
  const [y1, m1, d1] = fromISO.split('-').map(Number)
  const [y2, m2, d2] = toISOStr.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

export function formatDE(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}.${m}.${y}`
}

export function dueLabel(dueISO: string, today = todayISO()): string {
  const n = daysBetween(today, dueISO)
  if (n < 0) return `seit ${-n} ${-n === 1 ? 'Tag' : 'Tagen'} überschritten`
  if (n === 0) return 'heute'
  if (n === 1) return 'morgen'
  return `in ${n} Tagen`
}
