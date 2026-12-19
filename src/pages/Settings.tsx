import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { exportBackup, importBackup, requestPersistentStorage, storageEstimate } from '../db/backup'
import { formatDE, toISO } from '../lib/dates'

export default function Settings() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [est, setEst] = useState<{ usedMB: number; quotaMB: number } | null>(null)
  const last = useLiveQuery(() => db.settings.get('lastBackupAt'), [])

  useEffect(() => {
    void (async () => {
      setPersisted((await navigator.storage?.persisted?.()) ?? false)
      setEst(await storageEstimate())
    })()
  }, [])

  const doExport = async () => {
    const blob = await exportBackup()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `vorrat-backup-${toISO(new Date())}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    setMsg('Backup erstellt. Speichere die Datei in „Dateien“ oder iCloud Drive.')
  }

  const doImport = async (file: File) => {
    if (!confirm('Alle aktuellen Daten werden durch das Backup ersetzt. Fortfahren?')) return
    try {
      await importBackup(file)
      setMsg('Backup wiederhergestellt.')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Import fehlgeschlagen.')
    }
  }

  const lastTs = typeof last?.value === 'number' ? last.value : null
  const card = 'rounded-2xl bg-white p-4 space-y-3'
  const btn = 'w-full rounded-xl bg-green-700 px-4 py-3 font-semibold text-white active:opacity-70'

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-bold">Einstellungen</h1>

      <section className={card}>
        <h2 className="font-semibold">Datensicherung</h2>
        <p className="text-sm text-neutral-600">
          Alle Daten liegen nur auf diesem Gerät. Wenn Safari-Website-Daten gelöscht werden oder die App entfernt wird, gehen sie verloren.
          Erstelle deshalb regelmäßig ein Backup.
        </p>
        <p className="text-sm text-neutral-500">Letztes Backup: {lastTs ? formatDE(toISO(new Date(lastTs))) : 'noch nie'}</p>
        <button className={btn} onClick={doExport}>
          Backup exportieren
        </button>
        <button className={`${btn} !bg-neutral-200 !text-neutral-900`} onClick={() => fileRef.current?.click()}>
          Backup importieren
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void doImport(f)
            e.target.value = ''
          }}
        />
        {msg && <p className="text-sm text-green-800">{msg}</p>}
      </section>

      <section className={card}>
        <h2 className="font-semibold">Speicher</h2>
        <p className="text-sm text-neutral-600">
          Dauerhafter Speicher: {persisted === null ? '…' : persisted ? 'aktiv' : 'nicht zugesichert (iOS kann Daten bei Platzmangel entfernen)'}
        </p>
        {persisted === false && (
          <button className={`${btn} !bg-neutral-200 !text-neutral-900`} onClick={async () => setPersisted(await requestPersistentStorage())}>
            Dauerhaften Speicher anfragen
          </button>
        )}
        {est && (
          <p className="text-sm text-neutral-500">
            Belegt: {est.usedMB.toFixed(1)} MB von ca. {Math.round(est.quotaMB)} MB
          </p>
        )}
      </section>

      <section className={card}>
        <h2 className="font-semibold">Hinweis zur Haltbarkeit</h2>
        <p className="text-sm text-neutral-600">
          Geschätzte Haltbarkeitsdaten sind Richtwerte und keine Sicherheitsfreigabe. Bei Fleisch, Fisch, Hack und Eiern gilt immer das
          aufgedruckte Verbrauchsdatum.
        </p>
      </section>
    </div>
  )
}
