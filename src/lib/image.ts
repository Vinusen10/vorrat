/** Bild verkleinern und als JPEG-Data-URL liefern (klein genug für IndexedDB und JSON-Backup). */
export async function shrinkToDataUrl(blob: Blob, max = 240, quality = 0.8): Promise<string> {
  const bmp = await createImageBitmap(blob)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const w = Math.max(1, Math.round(bmp.width * scale))
  const h = Math.max(1, Math.round(bmp.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close?.()
  return canvas.toDataURL('image/jpeg', quality)
}

/** Fremdes Bild laden und lokal speichern; null bei Fehler (offline, blockiert, kein Bild). */
export async function fetchImageAsDataUrl(url: string, timeoutMs = 8000): Promise<string | null> {
  if (!/^https:\/\//.test(url)) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) return null
    const blob = await res.blob()
    if (!blob.type.startsWith('image/')) return null
    return await shrinkToDataUrl(blob)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
