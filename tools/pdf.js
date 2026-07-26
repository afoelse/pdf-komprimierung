'use strict';

// ── PDF komprimieren ───────────────────────────────────────────────────────────
function initPdfTool() {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const LEVELS = {
    low:    { scale: 2.0, quality: 0.85 },
    medium: { scale: 1.5, quality: 0.70 },
    high:   { scale: 1.0, quality: 0.55 },
    max:    { scale: 0.75, quality: 0.40 },
  };

  async function compressPDF(file, levelKey, onProgress) {
    const { scale, quality } = LEVELS[levelKey];
    const pdfDoc = await Kompri.loadPdf(file);
    const totalPages = pdfDoc.numPages;
    const newPdf = await PDFLib.PDFDocument.create();

    for (let i = 1; i <= totalPages; i++) {
      if (onProgress) onProgress(`Seite ${i}/${totalPages}`);

      const canvas = await Kompri.renderPdfPageToCanvas(pdfDoc, i, scale);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      const buf = await blob.arrayBuffer();

      const image = await newPdf.embedJpg(new Uint8Array(buf));
      const page = newPdf.addPage([canvas.width, canvas.height]);
      page.drawImage(image, { x: 0, y: 0, width: canvas.width, height: canvas.height });

      canvas.width = 0;
      canvas.height = 0;
    }

    pdfDoc.destroy();
    const bytes = await newPdf.save();
    return { bytes, ext: 'pdf' };
  }

  function rowHtml(f) {
    const savings = f.outputSize != null
      ? Math.round((1 - f.outputSize / f.originalSize) * 100)
      : null;
    const savingsHtml = savings != null
      ? `<span class="${savings >= 0 ? 'savings-pos' : 'savings-neg'}">${savings >= 0 ? '-' : '+'}${Math.abs(savings)}%</span>`
      : '—';

    const badge = {
      waiting:    `<span class="badge badge-waiting">Wartend</span>`,
      processing: `<span class="badge badge-processing"><span class="spinner"></span><span>${f.progressMsg || 'Verarbeitung…'}</span></span>`,
      done:       `<span class="badge badge-done">✓ Fertig</span>`,
      error:      `<span class="badge badge-error" title="${Kompri.esc(f.error || '')}">✗ Fehler</span>`,
    }[f.status];

    const dlDisabled = f.status !== 'done' ? 'disabled' : '';

    return `
      <tr data-id="${f.id}">
        <td><span class="fname" title="${Kompri.esc(f.name)}">${Kompri.esc(f.name)}</span></td>
        <td class="size-col">${Kompri.formatBytes(f.originalSize)}</td>
        <td class="size-col col-compressed">${f.outputSize != null ? Kompri.formatBytes(f.outputSize) : '—'}</td>
        <td class="savings-col">${savingsHtml}</td>
        <td class="status-cell">${badge}</td>
        <td>
          <div class="row-actions">
            <button class="btn-dl" ${dlDisabled} onclick="Kompri.managers.pdf.downloadFile('${f.id}')">↓ Laden</button>
            <button class="btn-rm" onclick="Kompri.managers.pdf.removeFile('${f.id}')" title="Entfernen">×</button>
          </div>
        </td>
      </tr>`;
  }

  document.querySelectorAll('input[name="pdf-level"]').forEach(radio => {
    radio.addEventListener('change', () => {
      manager.files.forEach(f => { if (f.status === 'error') f.status = 'waiting'; });
      manager.render();
    });
  });

  const manager = new Kompri.FileManager({
    dropZone: document.getElementById('pdf-dropZone'),
    fileInput: document.getElementById('pdf-fileInput'),
    selectBtn: document.getElementById('pdf-selectBtn'),
    listCard: document.getElementById('pdf-listCard'),
    tableBody: document.getElementById('pdf-tableBody'),
    countLabel: document.getElementById('pdf-count'),
    summaryEl: document.getElementById('pdf-summary'),
    processBtn: document.getElementById('pdf-processBtn'),
    downloadAllBtn: document.getElementById('pdf-downloadAllBtn'),
    clearBtn: document.getElementById('pdf-clearBtn'),
    zipName: 'Kompri_PDFs.zip',
    accept: file => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'),
    outputName: f => f.name.replace(/\.pdf$/i, '') + '_komprimiert.pdf',
    renderRow: rowHtml,
    getSettings: () => document.querySelector('input[name="pdf-level"]:checked').value,
    process: (file, level, onProgress) => compressPDF(file, level, onProgress),
  });

  Kompri.registerManager('pdf', manager);
}
