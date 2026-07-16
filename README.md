# PDF Komprimierung – Datenschutzkonform & Lokal

Eine benutzerfreundliche Web-App zum Komprimieren von PDFs, die **100% lokal im Browser läuft**. Keine Daten verlassen deinen Rechner.

## Features

✨ **Drag & Drop** — PDFs einfach reinziehen  
📦 **Batch-Verarbeitung** — Mehrere PDFs gleichzeitig  
🎚️ **4 Kompressionsstufen** — Von niedrig bis Maximum  
📊 **Größenvergleich** — Original vs. komprimierte Dateien sehen  
💾 **ZIP-Download** — Alle komprimierten PDFs auf einmal laden  
🔒 **100% Datenschutz** — Alles lokal, kein Server  

## Kompressionsstufen

| Stufe | Dateigröße | Qualität |
|-------|-----------|----------|
| **Niedrig** | ~10–30% kleiner | Höchste Qualität |
| **Mittel** | ~30–60% kleiner | Gute Qualität (empfohlen) |
| **Hoch** | ~60–80% kleiner | Mittlere Qualität |
| **Maximum** | ~80–90% kleiner | Niedrige Qualität |

## Technologie

- **PDF.js** — PDF-Rendering
- **pdf-lib** — PDF-Erstellung
- **Canvas API** — Bildkompression
- **JSZip** — Batch-Download

Alle Bibliotheken werden via CDN geladen. Die PDFs selbst werden **niemals** hochgeladen.

## Nutzung

1. `index.html` öffnen (Doppelklick oder im Browser)
2. PDFs per Drag & Drop hinzufügen
3. Kompressionsstufe wählen
4. „Alle komprimieren" klicken
5. Herunterladen (einzeln oder als ZIP)

## Datenschutz

Alle Verarbeitung erfolgt **lokal im Browser**. Es gibt:
- ✅ Keine Datenübertragung
- ✅ Keine Server-Verarbeitung
- ✅ Keine Speicherung
- ✅ Keine Tracking oder Cookies

## Browser-Kompatibilität

Modern browsers (Chrome, Firefox, Safari, Edge, etc.)

## Lizenz

MIT

---

Made with ❤️ for privacy-conscious users
