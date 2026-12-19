import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType, NotFoundException } from '@zxing/library'
import { fetchImageAsDataUrl } from '../lib/image'
import { isValidEan, lookupProduct, type ProductInfo } from '../lib/barcode/off'

type Phase = 'scan' | 'lookup' | 'notfound' | 'error'

const hints = new Map<DecodeHintType, unknown>([
  [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]],
  [DecodeHintType.TRY_HARDER, true],
])

/**
 * Strichcode erfassen (Kamera live, Foto oder Eingabe von Hand) und Produkt bei Open Food Facts nachschlagen.
 * Es wird nur die Strichcode-Nummer gesendet.
 */
export default function BarcodeSheet({
  onClose,
  onProduct,
  onManual,
}: {
  onClose: () => void
  onProduct: (p: ProductInfo, imageData?: string) => void
  onManual: (note?: string) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [phase, setPhase] = useState<Phase>('scan')
  const [camError, setCamError] = useState('')
  const [message, setMessage] = useState('')
  const [manualEan, setManualEan] = useState('')
  const [lastEan, setLastEan] = useState('')
  const handled = useRef(false)

  const resolve = async (raw: string) => {
    const ean = raw.trim()
    if (!isValidEan(ean)) {
      setMessage('Die Nummer ist keine gültige Strichcode-Nummer. Bitte erneut versuchen.')
      handled.current = false
      return
    }
    setLastEan(ean)
    setPhase('lookup')
    const r = await lookupProduct(ean)
    if (r.status === 'found') {
      const img = r.product.imageUrl ? await fetchImageAsDataUrl(r.product.imageUrl) : null
      onProduct(r.product, img ?? undefined)
    }
    else if (r.status === 'notfound') setPhase('notfound')
    else {
      setMessage(r.message)
      setPhase('error')
    }
  }

  useEffect(() => {
    if (phase !== 'scan') return
    let controls: { stop: () => void } | undefined
    let cancelled = false
    const reader = new BrowserMultiFormatReader(hints)
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Die Kamera ist hier nicht verfügbar. Nutze Foto oder Eingabe von Hand.')
      return
    }
    reader
      .decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } }, audio: false }, videoRef.current!, (result, err) => {
        if (result && !handled.current) {
          handled.current = true
          navigator.vibrate?.(60)
          void resolve(result.getText())
        } else if (err && !(err instanceof NotFoundException)) {
          // Frame-Fehler (Checksum/Format) sind normal beim Scannen
        }
      })
      .then((c) => {
        if (cancelled) c.stop()
        else controls = c
      })
      .catch(() => setCamError('Kein Zugriff auf die Kamera. In den iPhone-Einstellungen für die App erlauben, oder Foto bzw. Eingabe von Hand nutzen.'))
    return () => {
      cancelled = true
      controls?.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const onPhoto = async (file: File | undefined) => {
    if (!file) return
    setMessage('')
    const url = URL.createObjectURL(file)
    try {
      const r = await new BrowserMultiFormatReader(hints).decodeFromImageUrl(url)
      handled.current = true
      await resolve(r.getText())
    } catch {
      setMessage('Auf dem Foto wurde kein Strichcode erkannt. Näher, gerade und mit guter Beleuchtung fotografieren.')
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  const btn = 'w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-center font-medium active:opacity-70'

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/40" onClick={onClose}>
      <div
        className="max-h-[92%] w-full overflow-y-auto rounded-t-2xl bg-neutral-50 p-4"
        style={{ paddingBottom: 'calc(1rem + var(--safe-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-3 text-lg font-semibold">Strichcode scannen</h2>

        {phase === 'scan' && (
          <div className="space-y-3">
            {!camError ? (
              <div className="relative overflow-hidden rounded-xl bg-black">
                <video ref={videoRef} className="h-56 w-full object-cover" playsInline muted autoPlay />
                <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 bg-red-500/80" />
              </div>
            ) : (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{camError}</p>
            )}
            <p className="text-sm text-neutral-600">Strichcode mittig ins Bild halten, mit etwas Abstand und gutem Licht.</p>
            <label className={`${btn} block`}>
              Foto vom Strichcode aufnehmen
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onPhoto(e.target.files?.[0])} />
            </label>
            <div className="flex gap-2">
              <input
                className="flex-1 rounded-xl border border-neutral-300 bg-white px-3 py-3"
                inputMode="numeric"
                placeholder="Nummer unter dem Code"
                value={manualEan}
                onChange={(e) => setManualEan(e.target.value.replace(/\D/g, ''))}
              />
              <button className="rounded-xl bg-green-700 px-4 font-semibold text-white active:opacity-70" onClick={() => void resolve(manualEan)}>
                Suchen
              </button>
            </div>
            {message && <p className="text-sm text-red-700">{message}</p>}
            <button className={btn} onClick={() => onManual()}>
              Ohne Strichcode von Hand eintragen
            </button>
          </div>
        )}

        {phase === 'lookup' && <p className="py-8 text-center text-neutral-600">Suche Produkt {lastEan} und Bild bei Open Food Facts …</p>}

        {phase === 'notfound' && (
          <div className="space-y-3">
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Zu {lastEan} gibt es bei Open Food Facts keinen Eintrag. Du kannst das Produkt von Hand eintragen.
            </p>
            <button className={`${btn} bg-green-700 text-white`} onClick={() => onManual()}>
              Von Hand eintragen
            </button>
            <button className={btn} onClick={() => { handled.current = false; setMessage(''); setPhase('scan') }}>
              Anderen Code scannen
            </button>
          </div>
        )}

        {phase === 'error' && (
          <div className="space-y-3">
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{message}</p>
            <button className={btn} onClick={() => void resolve(lastEan)}>
              Erneut versuchen
            </button>
            <button className={btn} onClick={() => onManual()}>
              Von Hand eintragen
            </button>
          </div>
        )}
      </div>
    </div>
  )
}


