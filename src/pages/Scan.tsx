import { useRef, useState } from 'react'
import { db } from '../db/schema'
import { addItem } from '../db/ops'
import { CATEGORIES, defaultStorage, categoryById } from '../lib/categories'
import { fold } from '../lib/receipt/classify'
import { createTesseractEngine, scanReceipt, type OcrEngine } from '../lib/receipt/ocr'
import type { ParsedReceipt } from '../lib/receipt/parser'
import { formatDE, todayISO } from '../lib/dates'
import type { Unit } from '../db/schema'

interface Row {
  key: number
  include: boolean
  name: string
  rawName: string
  categoryId: string
  quantity: string
  unit: Unit
  unsure: boolean
  priceCents: number
}

const STORE_LABEL: Record<string, string> = {
  edeka: 'Edeka',
  kaufland: 'Kaufland',
  aldi: 'Aldi',
  lidl: 'Lidl',
  netto: 'Netto',
  rewe: 'Rewe',
  hit: 'HIT',
  dm: 'dm',
  rossmann: 'Rossmann',
  woolworth: 'Woolworth',
  unbekannt: 'Unbekannt',
}

const euro = (c: number) => (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })

export default function Scan() {
  const engineRef = useRef<OcrEngine | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [parsed, setParsed] = useState<ParsedReceipt | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [date, setDate] = useState(todayISO())
  const [rawText, setRawText] = useState('')
  const [done, setDone] = useState('')

  const onFile = async (file: File) => {
    setError('')
    setDone('')
    setParsed(null)
    setBusy(true)
    setProgress(0)
    try {
      if (!engineRef.current) {
        setStatus('Texterkennung wird geladen (beim ersten Mal ca. 20 MB) …')
        engineRef.current = await createTesseractEngine()
      }
      setStatus('Bon wird gelesen …')
      const { text, parsed } = await scanReceipt(engineRef.current, file, setProgress)
      const mappings = await db.mappings.toArray()
      const map = new Map(mappings.map((m) => [m.rawText, m]))
      const next: Row[] = []
      parsed.lines.forEach((l, i) => {
        if (l.categoryId === 'pfand' || l.categoryId === 'rabatt') return
        const learned = map.get(fold(l.rawName))
        const cat = learned?.categoryId ?? l.categoryId
        const nonfood = cat === 'nonfood'
        const unsure = !learned && cat == null
        const categoryId = cat && cat !== 'nonfood' ? cat : nonfood ? 'sonstiges' : 'sonstiges'
        const c = categoryById(categoryId)
        next.push({
          key: i,
          include: !nonfood,
          name: learned?.displayName ?? l.displayName,
          rawName: l.rawName,
          categoryId,
          quantity: String(l.quantity),
          unit: l.unit === 'kg' ? 'kg' : c.defaultUnit === 'kg' || c.defaultUnit === 'g' ? 'Stk' : 'Stk',
          unsure,
          priceCents: l.totalCents,
        })
      })
      setParsed(parsed)
      setRows(next)
      setRawText(text)
      setDate(parsed.date ?? todayISO())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Der Bon konnte nicht gelesen werden.')
    } finally {
      setBusy(false)
      setStatus('')
    }
  }

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const save = async () => {
    const chosen = rows.filter((r) => r.include && r.name.trim())
    let n = 0
    for (const r of chosen) {
      const q = Number(r.quantity.replace(',', '.'))
      if (!(q > 0)) continue
      const cat = categoryById(r.categoryId)
      await addItem({
        name: r.name,
        categoryId: r.categoryId,
        quantity: q,
        unit: r.unit,
        storage: defaultStorage(cat),
        purchaseDate: date,
        store: parsed ? STORE_LABEL[parsed.store] : undefined,
      })
      // Zuordnung merken, damit dieselbe Bon-Zeile beim nächsten Mal direkt passt
      await db.mappings.put({ rawText: fold(r.rawName), categoryId: r.categoryId, displayName: r.name })
      n++
    }
    setDone(`${n} ${n === 1 ? 'Artikel' : 'Artikel'} zum Vorrat hinzugefügt.`)
    setParsed(null)
    setRows([])
  }

  const field = 'rounded-lg border border-neutral-300 bg-white px-2 py-2'

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Kassenbon scannen</h1>

      <section className="space-y-3 rounded-2xl bg-white p-4">
        <p className="text-sm text-neutral-600">
          Fotografiere den Bon möglichst nah, glatt und bei guter Beleuchtung, sodass er das Bild füllt. Die Erkennung läuft komplett auf
          deinem Gerät. Sie ist ein Vorschlag: Prüfe die Liste, bevor du sie übernimmst.
        </p>
        <label className="block w-full cursor-pointer rounded-xl bg-green-700 px-4 py-3 text-center font-semibold text-white active:opacity-70">
          {busy ? 'Bitte warten …' : 'Foto aufnehmen oder auswählen'}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onFile(f)
              e.target.value = ''
            }}
          />
        </label>
        {busy && (
          <div>
            <p className="text-sm text-neutral-600">{status}</p>
            <div className="mt-1 h-2 overflow-hidden rounded bg-neutral-200">
              <div className="h-full bg-green-600 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}
        {done && <p className="text-sm text-green-800">{done}</p>}
      </section>

      {parsed && (
        <section className="space-y-3 rounded-2xl bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="font-semibold">
              {STORE_LABEL[parsed.store]}
              {parsed.totalCents != null && <span className="font-normal text-neutral-500"> · Summe {euro(parsed.totalCents)}</span>}
            </p>
            <input type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Einkaufsdatum" />
          </div>

          {parsed.warnings.length > 0 && (
            <ul className="space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {parsed.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          {parsed.sumMatches && (
            <p className="rounded-xl bg-green-50 p-3 text-sm text-green-900">Die erkannten Preise ergeben die Bon-Summe. Das spricht für eine vollständige Erkennung, ersetzt aber nicht deine Prüfung.</p>
          )}

          {rows.length === 0 ? (
            <p className="text-sm text-neutral-600">Es wurden keine Artikelzeilen erkannt. Versuche ein schärferes, näheres Foto oder trage die Artikel von Hand im Reiter „Vorrat“ ein.</p>
          ) : (
            <ul className="space-y-2">
              {rows.map((r) => (
                <li key={r.key} className={`rounded-xl border p-2 ${r.unsure ? 'border-amber-300 bg-amber-50' : 'border-neutral-200'}`}>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={r.include} onChange={(e) => update(r.key, { include: e.target.checked })} aria-label="Übernehmen" />
                    <input className={`${field} min-w-0 flex-1`} value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} />
                    <span className="shrink-0 text-xs text-neutral-500">{euro(r.priceCents)}</span>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <select className={`${field} min-w-0 flex-1`} value={r.categoryId} onChange={(e) => update(r.key, { categoryId: e.target.value, unsure: false })}>
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.emoji} {c.label}
                        </option>
                      ))}
                    </select>
                    <input className={`${field} w-16`} inputMode="decimal" value={r.quantity} onChange={(e) => update(r.key, { quantity: e.target.value })} aria-label="Menge" />
                    <span className="self-center text-sm text-neutral-500">{r.unit === 'Stk' ? 'Stk.' : r.unit}</span>
                  </div>
                  {r.unsure && <p className="mt-1 text-xs text-amber-800">Kategorie nicht erkannt: bitte wählen.</p>}
                </li>
              ))}
            </ul>
          )}

          {rows.length > 0 && (
            <button onClick={save} className="w-full rounded-xl bg-green-700 px-4 py-3 font-semibold text-white active:opacity-70">
              Ausgewählte zum Vorrat hinzufügen
            </button>
          )}
          <p className="text-xs text-neutral-500">
            Haltbarkeit wird geschätzt (Einkauf am {formatDE(date)}). Das ist keine Sicherheitsfreigabe; bei Fleisch, Fisch und Hack gilt das aufgedruckte Verbrauchsdatum.
          </p>
          <details className="text-xs text-neutral-500">
            <summary>Erkannter Rohtext</summary>
            <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap">{rawText}</pre>
          </details>
        </section>
      )}
    </div>
  )
}
