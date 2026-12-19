import { createWorker, type Worker } from 'tesseract.js'
import { parseReceipt, type ParsedReceipt } from './parser'

/**
 * OCR-Engine hinter einer kleinen Schnittstelle, damit sie später (z. B. gegen PaddleOCR) getauscht werden kann.
 * Alle Dateien (Worker, WASM-Kern, deutsches Sprachmodell) liegen unter /tesseract/ und werden selbst gehostet,
 * damit die Erkennung nach dem ersten Laden offline funktioniert.
 */
export interface OcrEngine {
  recognize(image: Blob | HTMLCanvasElement, onProgress?: (p: number) => void): Promise<string>
  terminate(): Promise<void>
}

const base = import.meta.env.BASE_URL + 'tesseract'

export async function createTesseractEngine(): Promise<OcrEngine> {
  let onProgress: ((p: number) => void) | undefined
  const worker: Worker = await createWorker('deu', 1, {
    workerPath: `${base}/worker.min.js`,
    corePath: `${base}/tesseract-core-lstm.wasm.js`,
    langPath: base,
    gzip: false,
    cacheMethod: 'none',
    logger: (m) => {
      if (m.status === 'recognizing text') onProgress?.(m.progress)
    },
  })
  await worker.setParameters({ tessedit_pageseg_mode: '6' as never, preserve_interword_spaces: '1' })
  return {
    async recognize(image, cb) {
      onProgress = cb
      const { data } = await worker.recognize(image)
      return data.text
    },
    terminate: async () => {
      await worker.terminate()
    },
  }
}

/** Skaliert das Foto, gleicht Beleuchtung aus und erhöht den Kontrast. Rein lokal per Canvas. */
export async function preprocess(file: Blob, targetWidth = 1600): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = targetWidth / bmp.width
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close?.()

  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  const gray = new Float32Array(w * h)
  for (let i = 0, p = 0; i < d.length; i += 4, p++) gray[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]

  // Hintergrund (Beleuchtung) grob schätzen: stark verkleinerte Kopie hochskaliert
  const bw = Math.max(8, Math.round(w / 24))
  const bh = Math.max(8, Math.round(h / 24))
  const small = new Float32Array(bw * bh)
  const cx = w / bw
  const cy = h / bh
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      let max = 0
      const x0 = Math.floor(bx * cx)
      const y0 = Math.floor(by * cy)
      for (let y = y0; y < Math.min(h, Math.floor((by + 1) * cy)); y += 2) {
        for (let x = x0; x < Math.min(w, Math.floor((bx + 1) * cx)); x += 2) {
          const v = gray[y * w + x]
          if (v > max) max = v
        }
      }
      small[by * bw + bx] = max || 255
    }
  }
  for (let y = 0; y < h; y++) {
    const fy = Math.min(bh - 1, y / cy)
    const y0 = Math.floor(fy)
    const y1 = Math.min(bh - 1, y0 + 1)
    const ty = fy - y0
    for (let x = 0; x < w; x++) {
      const fx = Math.min(bw - 1, x / cx)
      const x0 = Math.floor(fx)
      const x1 = Math.min(bw - 1, x0 + 1)
      const tx = fx - x0
      const bg =
        small[y0 * bw + x0] * (1 - tx) * (1 - ty) +
        small[y0 * bw + x1] * tx * (1 - ty) +
        small[y1 * bw + x0] * (1 - tx) * ty +
        small[y1 * bw + x1] * tx * ty
      let v = (gray[y * w + x] / Math.max(40, bg)) * 255
      v = Math.max(0, Math.min(255, (v - 110) * 1.7 + 110))
      const o = (y * w + x) * 4
      d[o] = d[o + 1] = d[o + 2] = v
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

export interface ScanResult {
  text: string
  parsed: ParsedReceipt
}

export async function scanReceipt(engine: OcrEngine, file: Blob, onProgress?: (p: number) => void): Promise<ScanResult> {
  const canvas = await preprocess(file)
  const text = await engine.recognize(canvas, onProgress)
  return { text, parsed: parseReceipt(text) }
}
