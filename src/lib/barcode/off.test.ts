import { describe, expect, it } from 'vitest'
import { buildProduct, categoryFromTags, displayName, isValidEan, lookupProduct } from './off'

describe('EAN', () => {
  it('prüft Prüfziffern', () => {
    expect(isValidEan('4006381333931')).toBe(true) // Stabilo
    expect(isValidEan('4006381333932')).toBe(false)
    expect(isValidEan('96385074')).toBe(true) // EAN-8
    expect(isValidEan('12345')).toBe(false)
    expect(isValidEan('abcdefghijklm')).toBe(false)
  })
})

describe('Kategorie aus Tags', () => {
  it('Spezifisches vor Allgemeinem', () => {
    expect(categoryFromTags(['en:frozen-foods', 'en:meats'])).toBe('tiefkuehl')
    expect(categoryFromTags(['en:dairies', 'en:cheeses'])).toBe('kaese')
    expect(categoryFromTags(['en:beverages', 'en:waters'])).toBe('getraenke')
    expect(categoryFromTags(['en:snacks'])).toBeNull()
    expect(categoryFromTags(undefined)).toBeNull()
  })
})

describe('Produkt bauen', () => {
  it('nutzt Tags, sonst Namensregeln', () => {
    const a = buildProduct('1', { product_name: 'Drink Schoko', brands: 'YFood', quantity: '500 ml', categories_tags: ['en:beverages'] })
    expect(a?.categoryId).toBe('getraenke')
    expect(a && displayName(a)).toBe('YFood Drink Schoko (500 ml)')
    const b = buildProduct('2', { product_name: 'Gouda jung', brands: 'Edeka' })
    expect(b?.categoryFromTags).toBe(false)
    expect(b?.categoryId).toBe('kaese')
  })
  it('übernimmt Bild-Adresse', () => {
    expect(buildProduct('4', { product_name: 'X', image_front_small_url: 'https://images.openfoodfacts.org/a.jpg' })?.imageUrl).toBe('https://images.openfoodfacts.org/a.jpg')
    expect(buildProduct('5', { product_name: 'X' })?.imageUrl).toBeUndefined()
  })
  it('ohne Namen kein Produkt', () => {
    expect(buildProduct('3', { brands: 'X' })).toBeNull()
  })
})

describe('Abfrage', () => {
  const mk = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch
  it('gefunden', async () => {
    const r = await lookupProduct('1', mk(200, { status: 1, product: { product_name: 'Milch', brands: 'Weihenstephan' } }))
    expect(r.status).toBe('found')
  })
  it('nicht gefunden', async () => {
    expect((await lookupProduct('1', mk(200, { status: 0 }))).status).toBe('notfound')
    expect((await lookupProduct('1', mk(404, {}))).status).toBe('notfound')
  })
  it('Netzfehler', async () => {
    const f = (async () => { throw new Error('x') }) as unknown as typeof fetch
    expect((await lookupProduct('1', f)).status).toBe('error')
  })
})
