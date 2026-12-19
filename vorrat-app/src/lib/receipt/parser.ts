import { classifyName, fold } from './classify'

export type StoreId = 'edeka' | 'kaufland' | 'aldi' | 'lidl' | 'netto' | 'rewe' | 'hit' | 'dm' | 'rossmann' | 'woolworth' | 'unbekannt'

export interface ParsedLine {
  rawName: string
  displayName: string
  /** Kategorie-ID, 'nonfood' | 'pfand', oder null = unbekannt (Nutzer wählt) */
  categoryId: string | null
  quantity: number
  unit: 'Stk' | 'kg'
  /** Gesamtpreis der Position in Cent (kann negativ sein bei Rabatten) */
  totalCents: number
  unitCents?: number
  raw: string
}

export interface ParsedReceipt {
  store: StoreId
  /** ISO-Datum oder null */
  date: string | null
  lines: ParsedLine[]
  /** Positionen, die in den Vorrat sollen (Lebensmittel, ohne Pfand/Rabatt/Nonfood) */
  foodLines: ParsedLine[]
  totalCents: number | null
  /** true, wenn die Summe der erkannten Positionen zur Bon-Summe passt */
  sumMatches: boolean
  warnings: string[]
}

const STORE_KEYS: [StoreId, RegExp][] = [
  // Reihenfolge: spezifischere zuerst
  ['kaufland', /kaufland/i],
  ['edeka', /e\s?deka|frischecenter|e center/i],
  ['hit', /\bhit\b.*(sankt|echte vielfalt|handelsgruppe)|hit handelsgruppe|hit \d{3}/i],
  ['rewe', /rewe/i],
  ['aldi', /\baldi\b/i],
  ['lidl', /\blidl\b/i],
  ['netto', /netto marken|netto-marken|netto\s*discount/i],
  ['dm', /\bdm[- ]drogerie|\bdm\b.*markt/i],
  ['rossmann', /rossmann/i],
  ['woolworth', /woolworth/i],
]

const DROGERIE: StoreId[] = ['dm', 'rossmann', 'woolworth']

export function detectStore(text: string): StoreId {
  const head = text.split('\n').slice(0, 25).join('\n')
  for (const [id, re] of STORE_KEYS) if (re.test(head)) return id
  for (const [id, re] of STORE_KEYS) if (re.test(text)) return id
  return 'unbekannt'
}

/** Korrigiert typische OCR-Verwechslungen innerhalb eines Betrags */
function fixAmount(tok: string): string {
  return tok.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/\s/g, '').replace(/\./g, ',')
}

export function toCents(tok: string): number | null {
  const m = fixAmount(tok).match(/^(-?)(\d{1,4}),(\d{2})$/)
  if (!m) return null
  const c = parseInt(m[2], 10) * 100 + parseInt(m[3], 10)
  return m[1] ? -c : c
}

export function parseDate(text: string): string | null {
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})[T ]/)
  if (iso && valid(+iso[1], +iso[2], +iso[3])) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const de = text.match(/\b(\d{2})\.(\d{2})\.(20\d{2}|\d{2})\b/)
  if (de) {
    const y = de[3].length === 2 ? 2000 + +de[3] : +de[3]
    if (valid(y, +de[2], +de[1])) return `${y}-${de[2]}-${de[1]}`
  }
  return null
}

function valid(y: number, m: number, d: number): boolean {
  return y >= 2015 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31
}

const AMOUNT = String.raw`-?\d{1,4}[.,]\d{2}`
// Position: Name ... Preis [Steuerkennzeichen] [*|F]
const ITEM_RE = new RegExp(String.raw`^(.*?\S)\s+(${AMOUNT})\s*(?:[ABab]W?|[12])?\s*[*F]?\s*$`)
// Mengenzeile: "2 * 1,50", "2 Stk x 3,29", "8 x 1,49 EUR", "0,334 kg x 1,11 EUR/kg"
const QTY_RE = new RegExp(String.raw`^\s*(\d+(?:[.,]\d{1,3})?)\s*(kg|Stk\.?)?\s*[x*×]\s*(${AMOUNT})\s*(?:EUR|€)?(?:/kg)?\s*$`, 'i')
// Mengenzeile mit Gesamtpreis in derselben Zeile (Kaufland): "Eatlean Chili 2 * 1,50 3,00 B"
const INLINE_QTY_RE = new RegExp(String.raw`^(.*?\S)\s+(\d+)\s*[x*×]\s*(${AMOUNT})\s+(${AMOUNT})\s*(?:[ABab]W?|[12])?\s*[*F]?\s*$`)
// dm: "3x 1,30 Barebells ..." gefolgt von Gesamtpreis
const PREFIX_QTY_RE = new RegExp(String.raw`^(\d+)\s*x\s+(${AMOUNT})\s+(.*?\S)\s+(${AMOUNT})\s*(?:[12])?\s*$`, 'i')

const SKIP_RE =
  /(kartenzahlung|ec-karte|visa|girocard|mastercard|terminal|ta-nr|bnr|emv|pan\b|genehmigung|datum|uhr|kundenbeleg|tse|signatur|seriennummer|steuer|netto|brutto|mwst|ust|bon-nr|kasse|filiale|payback|punkte|bonus|guthaben|vielen dank|öffnungszeiten|oeffnungszeiten|treuepunkt|www\.|tel\.|telefon|aktion|discount preis|gesamtbetrag|zahlung|beleg|barcode|coupon:|posten|artikel\s+\d{6,})/i

const SUM_RE = /^\s*(?:zwischen)?s[ua]m{1,2}e\b.*?(-?\d{1,4}[.,]\d{2})\s*(?:€|eur)?\s*$/i
const SUM_LOOSE_RE = /\b(s[ua]m{1,2}e|zu zahlender betrag)\b/i
const PAY_RE = /^(?:geg\.?\s*)?(?:visa|mastercard|ec-karte|girocard|bar)\b.*?(\d{1,4},\d{2})\s*$/i

/** Behebt typische OCR-Fehler in einer Zeile (Leerzeichen im Betrag, 8 statt B, Punkt statt Komma) */
export function normalizeRow(l: string): string {
  return l
    .replace(/[|\\_~`´']+/g, ' ')
    .replace(/(\d)\s*[,.]\s+(\d{2})(?!\d)/g, '$1,$2')
    .replace(/(\d)\.(\d{2})(?!\d)/g, '$1,$2')
    .replace(/(\d,\d{2})\s*8\s*(\*?)$/, '$1 B$2')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parseReceipt(text: string): ParsedReceipt {
  const store = detectStore(text)
  const date = parseDate(text)
  const drogerie = DROGERIE.includes(store)
  const lines: ParsedLine[] = []
  const warnings: string[] = []
  const totals: { cents: number; atRunning: number; zwischen: boolean }[] = []

  let running = 0
  const rows = text
    .split('\n')
    .map(normalizeRow)
    .filter(Boolean)

  let ended = false // nach Zahlungsabschnitt keine Positionen mehr
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]

    const sm = row.match(SUM_RE)
    if (sm || (SUM_LOOSE_RE.test(row) && /\d[.,]\d{2}/.test(row))) {
      const amts = row.match(new RegExp(AMOUNT, 'g'))
      const cents = amts ? toCents(amts[0]) : null
      if (cents != null && !/steuer|netto|brutto|mwst/i.test(row)) {
        const zwischen = /zwischensumme/i.test(row)
        totals.push({ cents, atRunning: running, zwischen })
        continue
      }
    }
    const pm = row.match(PAY_RE)
    if (pm && !totals.length) {
      const c = toCents(pm[1])
      if (c != null) totals.push({ cents: c, atRunning: running, zwischen: false })
    }
    if (/^(kartenzahlung|geg\.?\s*visa|visa|ec-karte|bezahlung)/i.test(row) && totals.length) ended = true
    if (ended) continue

    // Mengenzeile (eigene Zeile) -> vorherige Position anreichern
    const q = row.match(QTY_RE)
    if (q && lines.length) {
      const prev = lines[lines.length - 1]
      const qty = parseFloat(q[1].replace(',', '.'))
      const unitCents = toCents(q[3])
      if (qty > 0 && unitCents != null) {
        const kg = /kg/i.test(row)
        prev.quantity = qty
        prev.unit = kg ? 'kg' : 'Stk'
        prev.unitCents = unitCents
      }
      continue
    }

    let name: string | null = null
    let cents: number | null = null
    let qty = 1
    let unitCents: number | undefined

    const iq = row.match(INLINE_QTY_RE)
    const pq = row.match(PREFIX_QTY_RE)
    if (iq) {
      name = iq[1]
      qty = +iq[2]
      unitCents = toCents(iq[3]) ?? undefined
      cents = toCents(iq[4])
    } else if (pq) {
      qty = +pq[1]
      unitCents = toCents(pq[2]) ?? undefined
      name = pq[3]
      cents = toCents(pq[4])
    } else {
      const m = row.match(ITEM_RE)
      if (m) {
        name = m[1]
        cents = toCents(m[2])
      }
    }
    if (name == null || cents == null) continue
    if (SKIP_RE.test(name) && !/rabatt|coupon|pfand/i.test(name)) continue

    // Warengruppen-/Zierzeilen und Codes im Namen entfernen
    name = name
      .replace(/\(\d{2,4}\)/g, '')
      .replace(/^\s*\d{8,14}\s+/, '') // EAN vor dem Namen (Rossmann)
      .replace(/\s+[*]+\s*$/, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
    if (name.length < 2) continue

    const isDiscount = cents < 0 || /rabatt|coupon/i.test(name)
    const isPfand = /pfand|leergut/i.test(name)
    let cat: string | null
    let display = name
    if (isDiscount) {
      cat = 'rabatt'
    } else if (isPfand) {
      cat = 'pfand'
    } else {
      const c = classifyName(name, drogerie)
      cat = c ? c.categoryId : null
      if (c) display = c.display
    }
    lines.push({
      rawName: name,
      displayName: display,
      categoryId: cat,
      quantity: qty,
      unit: 'Stk',
      totalCents: cents,
      unitCents,
      raw: row,
    })
    running += cents
  }

  const food = (l: ParsedLine) => l.categoryId !== 'nonfood' && l.categoryId !== 'pfand' && l.categoryId !== 'rabatt'
  // Preise von Rabatten gehören zur Vorposition; sie bleiben nur für die Summenprüfung relevant.
  const foodLines = lines.filter(food)

  // Summenprüfung: passt die laufende Summe zu einer der Summenzeilen?
  const sumOf = (list: ParsedLine[]) => list.reduce((a, l) => a + l.totalCents, 0)
  const allSum = sumOf(lines)
  let sumMatches = false
  let totalCents: number | null = null
  if (totals.length) {
    const finalT = totals[totals.length - 1]
    totalCents = finalT.cents
    sumMatches = totals.some((t) => t.cents === t.atRunning && t.atRunning !== 0) || Math.abs(allSum - finalT.cents) <= 1
    // Edeka: Positionen + Rabatte nach der ersten Summe
    if (!sumMatches) sumMatches = totals.some((t) => Math.abs(t.cents - allSum) <= 1)
  } else {
    warnings.push('Keine Summenzeile erkannt.')
  }
  if (!sumMatches && totals.length) warnings.push('Die Summe der erkannten Positionen passt nicht zur Bon-Summe. Bitte Liste prüfen.')
  if (!date) warnings.push('Kein Einkaufsdatum erkannt.')
  if (store === 'unbekannt') warnings.push('Händler nicht erkannt.')

  return { store, date, lines, foodLines, totalCents, sumMatches, warnings }
}

export { fold }
