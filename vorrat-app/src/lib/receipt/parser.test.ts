import { describe, it, expect } from 'vitest'
import { parseReceipt, parseDate, toCents, normalizeRow } from './parser'
import { classifyName } from './classify'

// Gekürzte Texte echter Bons (ohne Zahlungs- und Kartendaten)
const KAUFLAND = `Kaufland - Wilhelm-Ostwald-Straße 1 F
53721 Siegburg
Preis EUR
Kinder Paradiso 1,79 B
K Card XTRA Rabatt -0,30
Eatlean Chili 2 * 1,50 3,00 B
K.XXL Räucherlachs 3,99 B
Ferrero Pingui 2,15 B
Summe 10,63
Kartenzahlung 10,63
Datum 05.10.26 19:18 Uhr`

const REWE = `PETZ-REWE GmbH
53721 Siegburg
EUR
TASTY BITES 3,29 B
SNACK WUERFEL 2,49 B
TRINKI. MANGO 3,99 B
PFAND 0,25 EURO 0,25 B *
HS PUMPKIN SP 2,49 A
SCHOKOTROEPFCHEN 1,89 B
GRAFS. GOLDSAFT 1,19 B
MILKA LUFLEE 90G 0,99 B
SUMME EUR 16,58
Geg. VISA EUR 16,58
TSE-Start: 2026-10-12T19:34:57.000`

const REWE_MENGE = `REWE
EUR
GRANA PADANO 6,58 B
2 Stk x 3,29
SALATGURKE 1,98 B
2 Stk x 0,99
ZUCCHINI GRUEN 0,37 B
0,334 kg x 1,11 EUR/kg
SUMME EUR 8,93
Geg. VISA EUR 8,93`

const EDEKA_RABATT = `EDEKA
Frischecenter Hemmersbach GmbH
EUR
Gervai.Hütt.Käse 1,29 AW
Coupon Kaese -0,06
Gurken 0,59 AW
Summe 1,82
Coupon Mitarbeiterr -0,09
SUMME € 1,73
Visa 1,73`

describe('parseReceipt', () => {
  it('Kaufland: Händler, Datum, Inline-Menge, Rabatt, Summenprüfung', () => {
    const r = parseReceipt(KAUFLAND)
    expect(r.store).toBe('kaufland')
    expect(r.date).toBe('2026-10-05')
    expect(r.totalCents).toBe(1063)
    expect(r.sumMatches).toBe(true)
    const chili = r.lines.find((l) => /chili/i.test(l.rawName))!
    expect(chili.quantity).toBe(2)
    expect(chili.totalCents).toBe(300)
    expect(chili.unitCents).toBe(150)
    // Rabatt ist keine Vorratsposition
    expect(r.foodLines.some((l) => /rabatt/i.test(l.rawName))).toBe(false)
    expect(r.foodLines.length).toBe(4)
  })

  it('Rewe: Pfand wird nicht in den Vorrat übernommen, Summe stimmt', () => {
    const r = parseReceipt(REWE)
    expect(r.store).toBe('rewe')
    expect(r.date).toBe('2026-10-12')
    expect(r.sumMatches).toBe(true)
    expect(r.lines.find((l) => /pfand/i.test(l.rawName))!.categoryId).toBe('pfand')
    expect(r.foodLines.length).toBe(7)
  })

  it('Rewe: Mengenzeilen "2 Stk x 3,29" und Gewichtsware', () => {
    const r = parseReceipt(REWE_MENGE)
    expect(r.sumMatches).toBe(true)
    const grana = r.lines.find((l) => /grana/i.test(l.rawName))!
    expect(grana.quantity).toBe(2)
    const zuc = r.lines.find((l) => /zucchini/i.test(l.rawName))!
    expect(zuc.unit).toBe('kg')
    expect(zuc.quantity).toBeCloseTo(0.334)
  })

  it('Edeka: Rabattzeilen nach der Zwischensumme', () => {
    const r = parseReceipt(EDEKA_RABATT)
    expect(r.store).toBe('edeka')
    expect(r.totalCents).toBe(173)
    expect(r.sumMatches).toBe(true)
  })

  it('Drogerieartikel landen nicht im Vorrat', () => {
    const r = parseReceipt(`dm-drogerie markt
SUMME EUR 9,19
Rexona Deo Cr.MaxPro. Invi. 5,95 1
Kodak Artikel Sofort 3,24 1
SUMME EUR 9,19
VISA EUR -9,19`)
    expect(r.store).toBe('dm')
    expect(r.foodLines.length).toBe(0)
  })

  it('markiert unplausible Erkennung statt sie zu verschweigen', () => {
    const r = parseReceipt(`REWE\nBROT 2,00 B\nSUMME EUR 50,00\nGeg. VISA EUR 50,00`)
    expect(r.sumMatches).toBe(false)
    expect(r.warnings.join(' ')).toMatch(/passt nicht/)
  })
})

describe('Hilfsfunktionen', () => {
  it('Datumsformate', () => {
    expect(parseDate('Datum: 05.10.26')).toBe('2026-10-05')
    expect(parseDate('06.10.2026 20:46')).toBe('2026-10-06')
    expect(parseDate('2026-10-06T20:46:08')).toBe('2026-10-06')
    expect(parseDate('kein datum')).toBeNull()
  })
  it('Beträge und OCR-Fehler', () => {
    expect(toCents('10,63')).toBe(1063)
    expect(toCents('-0,30')).toBe(-30)
    expect(toCents('1O,63')).toBe(1063)
    expect(normalizeRow('TASTY BITES 3, 29 8')).toBe('TASTY BITES 3,29 B')
  })
})

describe('Kategorisierung', () => {
  it.each([
    ['SKYR DRINK', 'milch'],
    ['BACON-STREIFEN', 'wurst'],
    ['Pfeffer Salami', 'wurst'],
    ['PIZZA THUNFISCH', 'tiefkuehl'],
    ['K.XXL Räucherlachs', 'fisch'],
    ['SALATGURKE', 'gemuese'],
    ['Bananen Banderole', 'obst'],
    ['Clement. 750g NZ', 'obst'],
    ['SNACK WUERFEL', 'kaese'],
    ['Haribo Pasta Penne', 'sonstiges'],
  ])('%s -> %s', (name, cat) => {
    expect(classifyName(name)!.categoryId).toBe(cat)
  })
  it('Drogerie-Standard ist Nicht-Lebensmittel', () => {
    expect(classifyName('Dove Duschsch.B&M Lav.&Hafer', true)!.categoryId).toBe('nonfood')
  })
})
