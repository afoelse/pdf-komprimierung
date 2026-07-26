'use strict';

// ── Transformator: Format konvertieren ────────────────────────────────────────
// Drei Untermodi: Bildformat ändern · Bilder → PDF · PDF → Bilder
function initConvertTool() {
  initImageFormatConvert();
  initImagesToPdf();
  initPdfToImages();
}

// ── 1) Bildformat ändern ──────────────────────────────────────────────────────
function initImageFormatConvert() {
  function rowHtml(f) {
    const badge = {
      waiting:    `<span class="badge badge-waiting">Wartend</span>`,
      processing: `<span class="badge badge-processing"><span class="spinner"></span><span>Verarbeitung…</span></span>`,
      done:       `<span class="badge badge-done">✓ Fertig</span>`,
      error:      `<span class="badge badge-error" title="${Kompri.esc(f.error || '')}">✗ Fehler</span>`,
    }[f.status];

    const dlDisabled = f.status !== 'done' ? 'disabled' : '';
    const targetExt = f.outputExt || document.getElementById('conv-format').value;

    return `
      <tr data-id="${f.id}">
        <td><span class="fname" title="${Kompri.esc(f.name)}">${Kompri.esc(f.name)}</span></td>
        <td class="size-col">${Kompri.formatBytes(f.originalSize)}</td>
        <td class="size-col col-compressed">→ .${targetExt}</td>
        <td class="status-cell">${badge}</td>
        <td>
          <div class="row-actions">
            <button class="btn-dl" ${dlDisabled} onclick="Kompri.managers.imgconvert.downloadFile('${f.id}')">↓ Laden</button>
            <button class="btn-rm" onclick="Kompri.managers.imgconvert.removeFile('${f.id}')" title="Entfernen">×</button>
          </div>
        </td>
      </tr>`;
  }

  document.getElementById('conv-format').addEventListener('change', () => {
    manager.files.forEach(f => { if (f.status === 'error') f.status = 'waiting'; });
    manager.render();
  });

  const manager = new Kompri.FileManager({
    dropZone: document.getElementById('conv-dropZone'),
    fileInput: document.getElementById('conv-fileInput'),
    selectBtn: document.getElementById('conv-selectBtn'),
    listCard: document.getElementById('conv-listCard'),
    tableBody: document.getElementById('conv-tableBody'),
    countLabel: document.getElementById('conv-count'),
    summaryEl: null,
    processBtn: document.getElementById('conv-processBtn'),
    downloadAllBtn: document.getElementById('conv-downloadAllBtn'),
    clearBtn: document.getElementById('conv-clearBtn'),
    zipName: 'Kompri_Konvertiert.zip',
    accept: file => file.type.startsWith('image/'),
    outputName: f => `${f.name.replace(/\.[^.]+$/, '')}.${f.outputExt}`,
    renderRow: rowHtml,
    getSettings: () => ({ format: document.getElementById('conv-format').value, quality: 0.9 }),
    process: (file, settings) => Kompri.convertImageFile(file, { format: settings.format, quality: settings.quality, maxDim: 0 }),
  });

  Kompri.registerManager('imgconvert', manager);
}

// ── 2) Bilder → PDF zusammenfügen ─────────────────────────────────────────────
function initImagesToPdf() {
  const dropZone = document.getElementById('i2p-dropZone');
  const fileInput = document.getElementById('i2p-fileInput');
  const selectBtn = document.getElementById('i2p-selectBtn');
  const listEl = document.getElementById('i2p-list');
  const listCard = document.getElementById('i2p-listCard');
  const countLabel = document.getElementById('i2p-count');
  const createBtn = document.getElementById('i2p-createBtn');
  const resultEl = document.getElementById('i2p-result');
  const clearBtn = document.getElementById('i2p-clearBtn');

  let items = [];

  function render() {
    if (items.length === 0) {
      listCard.style.display = 'none';
      return;
    }
    listCard.style.display = 'block';
    countLabel.textContent = `${items.length} Bild${items.length !== 1 ? 'er' : ''}`;
    createBtn.disabled = false;

    listEl.innerHTML = items.map((it, idx) => `
      <div class="upload-item" data-id="${it.id}">
        <img class="upload-thumb" src="${it.url}" alt="">
        <span class="upload-name" title="${Kompri.esc(it.file.name)}">${Kompri.esc(it.file.name)}</span>
        <span class="upload-size">${Kompri.formatBytes(it.file.size)}</span>
        <div class="upload-order-btns">
          <button class="btn-order" data-action="up" ${idx === 0 ? 'disabled' : ''} title="Nach oben">↑</button>
          <button class="btn-order" data-action="down" ${idx === items.length - 1 ? 'disabled' : ''} title="Nach unten">↓</button>
        </div>
        <button class="btn-rm" data-action="remove" title="Entfernen">×</button>
      </div>
    `).join('');
  }

  listEl.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const row = e.target.closest('.upload-item');
    const id = row.dataset.id;
    const idx = items.findIndex(i => i.id === id);
    if (idx === -1) return;

    if (btn.dataset.action === 'remove') {
      URL.revokeObjectURL(items[idx].url);
      items.splice(idx, 1);
    } else if (btn.dataset.action === 'up' && idx > 0) {
      [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
    } else if (btn.dataset.action === 'down' && idx < items.length - 1) {
      [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
    }
    render();
  });

  function addFiles(fileList) {
    let added = false;
    for (const file of fileList) {
      if (!file.type.startsWith('image/')) continue;
      items.push({ id: Kompri.generateId(), file, url: URL.createObjectURL(file) });
      added = true;
    }
    if (added) render();
  }

  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragleave', e => { if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over'); });
  dropZone.addEventListener('drop', e => { e.preventDefault(); dropZone.classList.remove('drag-over'); addFiles(e.dataTransfer.files); });
  dropZone.addEventListener('click', e => { if (e.target !== selectBtn) fileInput.click(); });
  selectBtn.addEventListener('click', e => { e.stopPropagation(); fileInput.click(); });
  fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });

  clearBtn.addEventListener('click', () => {
    items.forEach(i => URL.revokeObjectURL(i.url));
    items = [];
    resultEl.innerHTML = '';
    render();
  });

  createBtn.addEventListener('click', async () => {
    if (items.length === 0) return;
    createBtn.disabled = true;
    const originalLabel = createBtn.textContent;
    createBtn.innerHTML = '<span class="spinner"></span> PDF wird erstellt…';

    try {
      const pdfDoc = await PDFLib.PDFDocument.create();
      for (const it of items) {
        const converted = await Kompri.convertImageFile(it.file, { format: 'jpeg', quality: 0.92, maxDim: 0 });
        const img = await pdfDoc.embedJpg(converted.bytes);
        const page = pdfDoc.addPage([converted.width, converted.height]);
        page.drawImage(img, { x: 0, y: 0, width: converted.width, height: converted.height });
      }
      const bytes = await pdfDoc.save();

      resultEl.innerHTML = `
        <div class="result-box">
          <div class="result-info"><strong>${items.length} Bilder</strong> → PDF (${Kompri.formatBytes(bytes.byteLength)})</div>
          <button class="btn-dl" id="i2p-download">↓ PDF herunterladen</button>
        </div>`;
      document.getElementById('i2p-download').addEventListener('click', () => {
        Kompri.triggerDownload(new Blob([bytes], { type: 'application/pdf' }), 'Kompri_Bilder.pdf');
      });
    } catch (err) {
      console.error(err);
      resultEl.innerHTML = `<div class="result-box result-error">Fehler: ${Kompri.esc(err.message)}</div>`;
    } finally {
      createBtn.disabled = false;
      createBtn.textContent = originalLabel;
    }
  });
}

// ── 3) PDF → Bilder ────────────────────────────────────────────────────────────
function initPdfToImages() {
  async function pdfToImagesZip(file, settings, onProgress) {
    const { format, quality, scale } = settings;
    const pdfDoc = await Kompri.loadPdf(file);
    const total = pdfDoc.numPages;
    const zip = new JSZip();
    const baseName = file.name.replace(/\.pdf$/i, '');

    for (let i = 1; i <= total; i++) {
      if (onProgress) onProgress(`Seite ${i}/${total}`);
      const canvas = await Kompri.renderPdfPageToCanvas(pdfDoc, i, scale);
      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const blob = await new Promise(r => canvas.toBlob(r, mime, format === 'png' ? undefined : quality));
      const buf = await blob.arrayBuffer();
      const ext = format === 'png' ? 'png' : 'jpg';
      zip.file(`${baseName}_seite_${String(i).padStart(2, '0')}.${ext}`, buf);
      canvas.width = 0;
      canvas.height = 0;
    }

    pdfDoc.destroy();
    const zipBytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    return { bytes: zipBytes, ext: 'zip', meta: { pages: total } };
  }

  function rowHtml(f) {
    const badge = {
      waiting:    `<span class="badge badge-waiting">Wartend</span>`,
      processing: `<span class="badge badge-processing"><span class="spinner"></span><span>${f.progressMsg || 'Verarbeitung…'}</span></span>`,
      done:       `<span class="badge badge-done">✓ Fertig</span>`,
      error:      `<span class="badge badge-error" title="${Kompri.esc(f.error || '')}">✗ Fehler</span>`,
    }[f.status];

    const dlDisabled = f.status !== 'done' ? 'disabled' : '';
    const pagesInfo = f.meta && f.meta.pages ? `${f.meta.pages} Seiten` : '—';

    return `
      <tr data-id="${f.id}">
        <td><span class="fname" title="${Kompri.esc(f.name)}">${Kompri.esc(f.name)}</span></td>
        <td class="size-col">${Kompri.formatBytes(f.originalSize)}</td>
        <td class="size-col col-compressed">${pagesInfo}</td>
        <td class="status-cell">${badge}</td>
        <td>
          <div class="row-actions">
            <button class="btn-dl" ${dlDisabled} onclick="Kompri.managers.pdf2img.downloadFile('${f.id}')">↓ ZIP</button>
            <button class="btn-rm" onclick="Kompri.managers.pdf2img.removeFile('${f.id}')" title="Entfernen">×</button>
          </div>
        </td>
      </tr>`;
  }

  document.getElementById('p2i-format').addEventListener('change', () => {
    manager.files.forEach(f => { if (f.status === 'error') f.status = 'waiting'; });
    manager.render();
  });

  const manager = new Kompri.FileManager({
    dropZone: document.getElementById('p2i-dropZone'),
    fileInput: document.getElementById('p2i-fileInput'),
    selectBtn: document.getElementById('p2i-selectBtn'),
    listCard: document.getElementById('p2i-listCard'),
    tableBody: document.getElementById('p2i-tableBody'),
    countLabel: document.getElementById('p2i-count'),
    summaryEl: null,
    processBtn: document.getElementById('p2i-processBtn'),
    downloadAllBtn: document.getElementById('p2i-downloadAllBtn'),
    clearBtn: document.getElementById('p2i-clearBtn'),
    zipName: 'Kompri_PDF_Seiten.zip',
    accept: file => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'),
    outputName: f => `${f.name.replace(/\.pdf$/i, '')}_seiten.zip`,
    renderRow: rowHtml,
    getSettings: () => ({
      format: document.getElementById('p2i-format').value,
      quality: 0.85,
      scale: Number(document.getElementById('p2i-scale').value) || 1.5,
    }),
    process: (file, settings, onProgress) => pdfToImagesZip(file, settings, onProgress),
  });

  Kompri.registerManager('pdf2img', manager);
}
