# Kompri – Komprimieren & Konvertieren, 100% lokal

Ein freundliches Multi-Tool für den Browser: Bilder und PDFs komprimieren, Formate konvertieren und beliebige Dateien zippen – **alles läuft lokal**, nichts verlässt deinen Rechner.

## Tools

### 🖼️ Bilder komprimieren
JPG, PNG, WebP, GIF, BMP verkleinern. Qualität, Zielformat und maximale Kantenlänge frei einstellbar.

### 📄 PDF komprimieren
4 Kompressionsstufen (Niedrig bis Maximum) – von hoher Qualität bis maximaler Größenreduktion.

### 🔄 Format konvertieren (Transformator)
- **Bildformat ändern** – JPEG ↔ PNG ↔ WebP
- **Bilder → PDF** – mehrere Bilder zu einem PDF bündeln, Reihenfolge frei sortierbar
- **PDF → Bilder** – jede PDF-Seite als JPEG/PNG exportieren (als ZIP)

### 📦 Dateien zippen
Beliebige Dateiformate (Dokumente, Tabellen, Archive, …) zu einem komprimierten ZIP-Archiv bündeln.

## Technologie

- **PDF.js** — PDF-Rendering
- **pdf-lib** — PDF-Erstellung
- **Canvas API** — Bildverarbeitung & -kompression
- **JSZip** — ZIP-Erstellung

Alle Bibliotheken werden via CDN geladen (nur JS-Code). Deine Dateien selbst werden **niemals** hochgeladen.

## Nutzung

1. `index.html` öffnen (Doppelklick oder im Browser)
2. Gewünschtes Tool in der Seitenleiste wählen
3. Dateien per Drag & Drop hinzufügen
4. Einstellungen anpassen und verarbeiten
5. Einzeln herunterladen oder als ZIP

## Datenschutz

Alle Verarbeitung erfolgt **lokal im Browser**:
- ✅ Keine Datenübertragung
- ✅ Keine Server-Verarbeitung
- ✅ Keine Speicherung
- ✅ Kein Tracking, keine Cookies

## Browser-Kompatibilität

Alle modernen Browser (Chrome, Firefox, Safari, Edge)

## Lizenz

MIT
