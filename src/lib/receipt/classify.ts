import Fuse from 'fuse.js'

export type ClassResult = { categoryId: string; display: string } | { categoryId: 'nonfood' | 'pfand'; display: string }

/** Umlaute/Sonderzeichen vereinheitlichen, damit OCR-Varianten (ae/ä, ß/ss) gleich matchen */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Abkürzungen, wie sie auf deutschen Bons vorkommen (Schlüssel = gefaltet, Teilstring-Match) */
const ABBREV: [string, string][] = [
  ['scheib pfef chil', 'Pfeffer-Chili-Scheiben'],
  ['snack wuerfel', 'Snack-Würfel (Käse)'],
  ['hs pumpkin sp', 'Pumpkin Spice'],
  ['haehnchen high', 'Hähnchen High-Protein'],
  ['coconut chicken', 'Coconut Chicken'],
  ['ja buttergemues', 'ja! Buttergemüse'],
  ['ja sk schb ches', 'ja! Schmelzkäse-Scheiben'],
  ['clement', 'Clementinen'],
  ['pommersche high pro', 'Pommersche High Protein'],
]

interface Rule {
  cat: string
  words: string[]
}

// Reihenfolge = Priorität. Wörter sind gefaltet; Match per Teilstring auf Wortanfang.
const RULES: Rule[] = [
  { cat: 'pfand', words: ['pfand', 'leergut'] },
  {
    cat: 'nonfood',
    words: [
      'muellbeutel', 'deo ', 'deo cr', 'zahncreme', 'zahnpasta', 'shampoo', 'duschgel', 'duschsch', 'seife', 'kuechenseife', 'gallseife',
      'feuchte', 'bodentuecher', 'textilerfr', 'allzweck', 'luftfrisch', 'alufolie', 'fairy', 'spuelmittel', 'waschmittel', 'kosmetik',
      'naegel', 'schnupfenspray', 'waerme gel', 'waerme-gel', 'kreatin', 'babylove', 'kodak', 'tuecher', 'zewa', 'kuero', 'palette',
      'wund und', 'wund-', 'odol', 'ajona', 'balea', 'denkmit', 'rexona', 'voltaren', 'mivolis', 'tetesept', 'dove', 'artikel sofort',
      'batterie', 'tasche', 'toilettenpapier', 'kuechenrolle',
    ],
  },
  { cat: 'sonstiges', words: ['haribo', 'milka', 'ferrero', 'kinder', 'barebells', 'paradiso', 'pingui', 'weihn'] },
  { cat: 'gemuese', words: ['salatgurke', 'gurke'] },
  { cat: 'hack', words: ['hack', 'gehackt', 'mett'] },
  { cat: 'fisch', words: ['lachs', 'thunfisch pizza_nicht', 'forelle', 'garnele', 'hering', 'fischstaeb', 'matjes', 'makrele'] },
  { cat: 'wurst', words: ['salami', 'bacon', 'schinken', 'aufschnitt', 'wurst', 'mortadella', 'leberwurst', 'speck', 'lyoner', 'bratwurst', 'pfeffer chil', 'pfeffer-chil'] },
  { cat: 'tiefkuehl', words: ['pizza', 'tiefkuehl', 'ofenfrische', 'pommes', 'eiscreme', 'eis ', 'mochi', 'nugget', 'schoel', 'wagner', 'ristorante', 'tonno', 'margherita', 'fischstaebchen', 'coconut chicken', 'tasty bites', 'rahmspinat'] },
  { cat: 'fleisch', words: ['haehnchen', 'huehnchen', 'hahnchen', 'pute', 'schnitzel', 'steak', 'lamm', 'rind', 'schwein', 'gefluegel', 'bratwurst', 'high pro', 'chicken'] },
  { cat: 'eier', words: ['eier', ' ei '] },
  { cat: 'milch', words: ['skyr', 'joghurt', 'jogurt', 'milch', 'quark', 'butter ', 'sahne', 'kefir', 'buttermilch', 'frischkaese', 'creme fraiche', 'pudding', 'hafer drink', 'haferdr', 'haferdrink', 'sojadr', 'alpro', 'arla'] },
  { cat: 'kaese', words: ['kaese', 'grana', 'padano', 'gouda', 'edamer', 'mozzarella', 'parmesan', 'feta', 'camembert', 'snack wuerfel', 'schmelzkaese', 'sk schb', 'gervais', 'gervai', 'huett', 'schb ches', 'simply v', 'butterkaese', 'emmentaler'] },
  { cat: 'salat', words: ['salat', 'rucola', 'basilikum', 'petersilie', 'schnittlauch', 'kraeuter', 'spinat'] },
  { cat: 'obst', words: ['banane', 'apfel', 'aepfel', 'birne', 'clement', 'mandarin', 'orange', 'zitrone', 'trauben', 'erdbeer', 'himbeer', 'heidelbeer', 'mango', 'ananas', 'kiwi', 'melone', 'pfirsich', 'nektarine', 'avocado'] },
  { cat: 'gemuese', words: ['zucchini', 'zwiebel', 'gurke', 'salatgurke', 'tomate', 'paprika', 'kartoffel', 'moehre', 'karotte', 'brokkoli', 'blumenkohl', 'pilz', 'champignon', 'knoblauch', 'lauch', 'kohl', 'aubergine', 'mais', 'country mix', 'buttergemues', 'gemuese', 'ingwer'] },
  { cat: 'brot', words: ['brot', 'broetchen', 'toast', 'brezel', 'croissant', 'kuchen', 'baguette', 'wrap', 'tortilla', 'brioche', 'toastbrot'] },
  { cat: 'trocken', words: ['nudel', 'pasta', 'penne', 'spaghetti', 'reis', 'reisnudeln', 'mehl', 'zucker', 'haferflock', 'muesli', 'cornflakes', 'linsen', 'couscous', 'mueesli', 'cerealien'] },
  { cat: 'konserven', words: ['dose', 'konserve', 'passierte', 'ketchup', 'senf', 'mayo', 'sauce', 'sosse', 'marmelade', 'konfituere', 'honig', 'nutella', 'erdnussbutter', 'oliven', 'essig', 'oel', 'the jam', 'aufstrich', 'bohnen', 'kichererbsen', 'thunfisch'] },
  { cat: 'getraenke', words: ['cola', 'pepsi', 'fanta', 'sprite', 'spezi', 'limo', 'saft', 'wasser', 'tee', 'kaffee', 'bier', 'wein', 'sekt', 'gerol', 'trinkm', 'trinki', 'drink', 'smoothie', 'energy', 'cc creamy', 'ibons'] },
  { cat: 'sonstiges', words: ['schoko', 'milka', 'ferrero', 'kinder', 'haribo', 'fruchtgummi', 'gummi', 'chips', 'riegel', 'keks', 'snack', 'paradiso', 'pingui', 'bonbon', 'praline', 'weihn', 'lebkuchen', 'nuss', 'erdnuss', 'popcorn', 'barebells', 'makrone', 'eatlean', 'luflee', 'kraft'] },
]

const fuseWords = RULES.flatMap((r) => r.words.filter((w) => w.length >= 5 && !w.includes('_')).map((w) => ({ w: w.trim(), cat: r.cat })))
const fuse = new Fuse(fuseWords, { keys: ['w'], threshold: 0.22, includeScore: true, ignoreLocation: true })

/**
 * Ordnet einen Bon-Namen einer Kategorie zu.
 * Reihenfolge: gelernte Zuordnung (Aufrufer) > Regeln > Fuzzy > null (unbekannt).
 */
export function classifyName(raw: string, drogerie = false): { categoryId: string; display: string } | null {
  const f = ' ' + fold(raw) + ' '
  let display = prettify(raw)
  for (const [k, v] of ABBREV) {
    if (f.includes(' ' + k) || f.includes(k)) {
      display = v
      break
    }
  }
  for (const r of RULES) {
    for (const w of r.words) {
      if (w.includes('_')) continue
      const needle = w.endsWith(' ') || w.startsWith(' ') ? w : w
      if (f.includes(needle.startsWith(' ') ? needle : ' ' + needle) || f.includes(needle)) {
        return { categoryId: r.cat, display }
      }
    }
  }
  // Fuzzy auf einzelne Wörter (OCR-Fehler, z. B. "Aepfel" -> "Apfel")
  for (const token of fold(raw).split(' ')) {
    if (token.length < 5) continue
    const hit = fuse.search(token, { limit: 1 })[0]
    if (hit && (hit.score ?? 1) < 0.2) return { categoryId: hit.item.cat, display }
  }
  return drogerie ? { categoryId: 'nonfood', display } : null
}

export function prettify(raw: string): string {
  const s = raw.replace(/\s+/g, ' ').trim()
  const letters = s.replace(/[^A-Za-zÄÖÜäöüß]/g, '')
  const mostlyUpper = letters.length > 0 && letters === letters.toUpperCase()
  if (!mostlyUpper) return s
  return s
    .toLowerCase()
    .replace(/(^|[\s\-./])([a-zäöüß])/g, (_, p, c) => p + c.toUpperCase())
}
