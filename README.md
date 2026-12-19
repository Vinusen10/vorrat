# Vorrat – Lebensmittel-PWA fürs iPhone

Kostenlose, lokale Vorrats-App (React, TypeScript, Vite, Tailwind, Dexie, Tesseract.js). Alle Daten bleiben auf dem Gerät.

## Stand

| Phase | Status |
|---|---|
| 1 Gerüst, PWA, Deployment-Workflow | fertig |
| 2 Datenbank, Backup (Export/Import), Speicherwarnung | fertig |
| 3 Vorrat, Mengen, Verbrauchsdialog | fertig (Grundfunktionen) |
| 4 Kassenbon-Scanner (OCR, Parser, Prüfbildschirm) | **erste Version, siehe „Grenzen der Bon-Erkennung“** |
| 4b Strichcode-Scan (Kamera/Foto/Eingabe) + Open Food Facts, MHD von Hand | fertig, im Browser getestet, noch nicht auf dem iPhone |
| 5 bis 8 | offen |

Die Haltbarkeitswerte in `src/lib/categories.ts` sind vorläufige Richtwerte (`verified: false`) und werden in Phase 5 gegen
Bundeszentrum für Ernährung und Verbraucherzentrale geprüft.

## Grenzen der Bon-Erkennung (ehrlich)

- Die Erkennung ist ein **Vorschlag**. Jede Zeile wird auf dem Prüfbildschirm bestätigt oder korrigiert.
- Die App vergleicht die Summe der erkannten Preise mit der Bon-Summe und zeigt, ob sie zusammenpassen. Das ist ein Plausibilitätstest, kein Beweis.
- Tesseract liest saubere, nahe Fotos gut. Dunkle, schiefe, zerknitterte oder weit entfernte Fotos (besonders blaue Edeka-Bons) oft nicht. Foto möglichst nah, glatt und hell machen.
- Drogerie-Bons (dm, Rossmann, Woolworth) werden als „kein Lebensmittel“ vorausgewählt abgewählt.
- Kategorien kommen aus Stichwortregeln und einer lernenden Zuordnung (deine Korrekturen werden gespeichert).
- Aldi, Lidl und Netto sind ungetestet (keine Beispiel-Bons vorhanden).

## Strichcode-Scan

Vorrat → „Scannen“. Die Kamera liest EAN-13/EAN-8/UPC-A lokal (zxing). Alternativ Foto vom Code oder Nummer eintippen.
Nur die Nummer geht an Open Food Facts (kostenlos, ohne Konto); dafür ist Internet nötig. Name, Menge und Kategorie sind Vorschläge aus
Community-Daten. Das MHD steht nicht im Code und wird von Hand eingegeben; ohne Datum bleibt die Haltbarkeit „geschätzt“.
Fehlt ein Produkt, trägst du es von Hand ein.
Das Produktbild kommt ebenfalls von Open Food Facts und wird verkleinert (ca. 240 px, wenige KB) lokal gespeichert und im Backup mitgesichert.
Gibt es dort kein Bild, bietet die App ein eigenes Foto an (optional).

## Lokal starten

```bash
npm install
npm run dev        # Entwicklung
npm test           # Unit-Tests
npm run build      # Produktions-Build (mit Typprüfung)
```

## Kostenlos hosten (GitHub Pages)

1. Auf github.com ein kostenloses Konto anlegen und ein **öffentliches** Repository erstellen (z. B. `vorrat`).
2. Den Inhalt dieses Ordners (ohne `node_modules` und `dist`) in das Repository hochladen, Branch `main`.
3. Im Repository: Settings → Pages → Source: **GitHub Actions**.
4. Der Workflow `.github/workflows/deploy.yml` baut und veröffentlicht automatisch (ca. 2 Minuten, Reiter „Actions“).
   Die Adresse lautet `https://<nutzername>.github.io/<repo-name>/`.

Hinweis: Das Repository ist öffentlich, enthält aber nur den App-Code, keine Daten von dir. Lade keine Bon-Fotos hoch.

## Installation auf dem iPhone (Safari)

1. Die Adresse **in Safari** öffnen (nicht in einem anderen Browser).
2. Teilen-Symbol → **Zum Home-Bildschirm**. Unter iOS 26 ggf. „Als Web-App öffnen“ aktiviert lassen → Hinzufügen.
3. Die App **vom Home-Bildschirm aus** starten und einmal mit WLAN den Reiter „Bon“ öffnen und ein Foto auslösen: Dabei lädt die Texterkennung (ca. 12 MB) und ist danach offline verfügbar.

Wichtig: Die installierte App hat einen eigenen Speicher, getrennt von Safari-Tabs. Erst installieren, dann nutzen.

## Datensicherheit

- Daten liegen in IndexedDB auf dem Gerät. Werden Website-Daten gelöscht oder die App entfernt, sind sie weg.
- Einstellungen → Backup exportieren (JSON) und in „Dateien“ oder iCloud Drive ablegen.

## Haltbarkeit und Lebensmittelsicherheit

Geschätzte Daten sind keine Sicherheitsfreigabe. Bei Fleisch, Fisch, Hack und Eiern gilt das aufgedruckte Verbrauchsdatum.
In der Oberfläche ist „geschätzt“, „MHD“ und „Verbrauchsdatum“ getrennt gekennzeichnet.

## Web Push (geplant, optional)

Auf iOS nur für die installierte Web-App und nur nach Tipp auf einen Button. Lokal geplante Benachrichtigungen ohne Server gibt es nicht,
daher ist ein kleiner Sender nötig (geplant: Cloudflare Worker mit Cron-Trigger im kostenlosen Tarif, VAPID-Schlüssel).
Es würden nur Subscription-Endpunkt und Zeitpunkte das Gerät verlassen, keine Produktnamen. Zustellung hängt von iOS-Einstellungen ab
und wird nicht als garantiert dargestellt. Ein gemeldeter WebKit-Fehler mit IndexedDB nach dem Push-Abo unter iOS 26 wird vorher auf dem Gerät getestet.
