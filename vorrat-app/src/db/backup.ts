import { db } from './schema'

const FORMAT = 'vorrat-backup'
const VERSION = 1

export async function exportBackup(): Promise<Blob> {
  const data = {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    items: await db.items.toArray(),
    consumption: await db.consumption.toArray(),
    observations: await db.observations.toArray(),
    shopping: await db.shopping.toArray(),
    mappings: await db.mappings.toArray(),
    settings: await db.settings.toArray(),
  }
  await db.settings.put({ key: 'lastBackupAt', value: Date.now() })
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
}

export async function importBackup(file: File): Promise<void> {
  let parsed: any
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new Error('Die Datei ist keine gültige JSON-Datei.')
  }
  if (parsed?.format !== FORMAT || typeof parsed.version !== 'number') {
    throw new Error('Das ist keine Backup-Datei dieser App.')
  }
  if (parsed.version > VERSION) {
    throw new Error('Das Backup stammt aus einer neueren App-Version.')
  }
  const arr = (v: unknown) => (Array.isArray(v) ? v : [])
  await db.transaction(
    'rw',
    [db.items, db.consumption, db.observations, db.shopping, db.mappings, db.settings],
    async () => {
      await Promise.all([
        db.items.clear(),
        db.consumption.clear(),
        db.observations.clear(),
        db.shopping.clear(),
        db.mappings.clear(),
        db.settings.clear(),
      ])
      await db.items.bulkAdd(arr(parsed.items))
      await db.consumption.bulkAdd(arr(parsed.consumption))
      await db.observations.bulkAdd(arr(parsed.observations))
      await db.shopping.bulkAdd(arr(parsed.shopping))
      await db.mappings.bulkAdd(arr(parsed.mappings))
      await db.settings.bulkAdd(arr(parsed.settings))
    },
  )
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist()
  } catch {
    /* ignorieren */
  }
  return false
}

export async function storageEstimate(): Promise<{ usedMB: number; quotaMB: number } | null> {
  try {
    if (!navigator.storage?.estimate) return null
    const e = await navigator.storage.estimate()
    return { usedMB: (e.usage ?? 0) / 1048576, quotaMB: (e.quota ?? 0) / 1048576 }
  } catch {
    return null
  }
}
