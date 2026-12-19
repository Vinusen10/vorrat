import { classifyName } from '../receipt/classify'

/** GS1-Prüfziffer für EAN-8, UPC-A (12), EAN-13, GTIN-14. */
export function isValidEan(code: string): boolean {
  if (!/^\d+$/.test(code) || ![8, 12, 13, 14].includes(code.length)) return false
  const digits = code.split('').map(Number)
  const check = digits.pop() as number
  let sum = 0
  digits.reverse().forEach((d, i) => {
    sum += d * (i % 2 === 0 ? 3 : 1)
  })
  return (10 - (sum % 10)) % 10 === check
}

export interface ProductInfo {
  ean: string
  name: string
  brand?: string
  /** Packungsgröße als Text, z. B. "500 ml" */
  size?: string
  categoryId: string
  /** Bild-Adresse bei Open Food Facts (Vorderseite), falls vorhanden */
  imageUrl?: string
  /** true, wenn die Kategorie sicher aus Open Food Facts stammt, sonst Vorschlag aus dem Namen */
  categoryFromTags: boolean
}

export type LookupResult =
  | { status: 'found'; product: ProductInfo }
  | { status: 'notfound' }
  | { status: 'error'; message: string }

// Reihenfolge wichtig: Spezifisches vor Allgemeinem.
const TAG_RULES: [RegExp, string][] = [
  [/frozen/, 'tiefkuehl'],
  [/sausage|cold-cuts|hams|charcuterie/, 'wurst'],
  [/minced|ground-meat/, 'hack'],
  [/fishes|seafood|fish-/, 'fisch'],
  [/meats|poultr|chicken|beef|pork/, 'fleisch'],
  [/cheeses/, 'kaese'],
  [/eggs/, 'eier'],
  [/dairies|milk|yogurt|yoghurt|quark|cream/, 'milch'],
  [/beverages|drinks|waters|juices|sodas|beers|wines|coffees|teas/, 'getraenke'],
  [/breads|bakery|viennoiseries/, 'brot'],
  [/canned|preserved|jars|sauces/, 'konserven'],
  [/pastas|rices|cereals|flours|legumes|dried/, 'trocken'],
  [/salads|herbs/, 'salat'],
  [/vegetables/, 'gemuese'],
  [/fruits/, 'obst'],
]

export function categoryFromTags(tags: string[] | undefined): string | null {
  if (!tags?.length) return null
  const joined = tags.join(' ')
  for (const [re, id] of TAG_RULES) if (re.test(joined)) return id
  return null
}

export function buildProduct(ean: string, p: Record<string, unknown>): ProductInfo | null {
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  const name = str(p.product_name_de) || str(p.product_name) || str(p.generic_name_de) || str(p.generic_name)
  if (!name) return null
  const brand = str(p.brands).split(',')[0]?.trim() || undefined
  const size = str(p.quantity) || undefined
  const fromTags = categoryFromTags(p.categories_tags as string[] | undefined)
  const fromName = classifyName(`${brand ?? ''} ${name}`)
  const categoryId = fromTags ?? (fromName && fromName.categoryId !== 'nonfood' && fromName.categoryId !== 'pfand' ? fromName.categoryId : 'sonstiges')
  const imageUrl = str(p.image_front_small_url) || str(p.image_front_url) || undefined
  return { ean, name, brand, size, categoryId, imageUrl, categoryFromTags: fromTags != null }
}

/** Anzeigename: Marke nicht doppeln, Packungsgröße anhängen. */
export function displayName(p: ProductInfo): string {
  let n = p.name
  if (p.brand && !n.toLowerCase().includes(p.brand.toLowerCase())) n = `${p.brand} ${n}`
  if (p.size && !n.includes(p.size)) n = `${n} (${p.size})`
  return n
}

export async function lookupProduct(ean: string, fetchImpl: typeof fetch = fetch): Promise<LookupResult> {
  const fields = 'product_name,product_name_de,generic_name,generic_name_de,brands,quantity,categories_tags,image_front_small_url,image_front_url'
  const url = `https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=${fields}`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 10000)
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal })
    if (res.status === 404) return { status: 'notfound' }
    if (!res.ok) return { status: 'error', message: `Server antwortet mit Status ${res.status}.` }
    const json = (await res.json()) as { status?: number; product?: Record<string, unknown> }
    if (json.status !== 1 || !json.product) return { status: 'notfound' }
    const product = buildProduct(ean, json.product)
    return product ? { status: 'found', product } : { status: 'notfound' }
  } catch {
    return { status: 'error', message: 'Keine Verbindung zu Open Food Facts. Internet prüfen oder Produkt von Hand eintragen.' }
  } finally {
    clearTimeout(timer)
  }
}
