'use strict';

// ── PDF.js worker ─────────────────────────────────────────────────────────────
pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// ── Compression settings ──────────────────────────────────────────────────────
const LEVELS = {
  low:    { scale: 2.0, quality: 0.85 },
  medium: { scale: 1.5, quality: 0.70 },
  high:   { scale: 1.0, quality: 0.55 },
  max:    { scale: 0.75, quality: 0.40 },
};

// ── State ─────────────────────────────────────────────────────────────────────
let files = [];
let isProcessing = false;

// ── DOM references ────────────────────────────────────────────────────────────
const dropZone       = document.getElementById('dropZone');
const fileInput      = document.getElementById('fileInput');
const selectBtn      = document.getElementById('selectBtn');
const fileListCard   = document.getElementById('fileListCard');
const fileTableBody  = document.getElementById('fileTableBody');
const compressAllBtn = document.getElementById('compressAllBtn');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const clearBtn       = document.getElementById('clearBtn');
const fileCountLabel = document.getElementById('fileCountLabel');
const summaryText    = document.getElementById('summaryText');

// ── Drag & Drop ───────────────────────────────────────────────────────────────
dropZone.addEventListener('dragover', e => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', e => {
  if (!dropZone.contains(e.relatedTarget)) {
    dropZone.classList.remove('drag-over');
  }
});

dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  addFiles(e.dataTransfer.files);
});

dropZone.addEventListener('click', e => {
  if (e.target !== selectBtn) fileInput.click();
});

selectBtn.addEventListener('click', e => {
  e.stopPropagation();
  fileInput.click();
});

fileInput.addEventListener('change', () => {
  addFiles(fileInput.files);
  fileInput.value = '';
});

// ── Level selector ────────────────────────────────────────────────────────────
document.querySelectorAll('input[name="level"]').forEach(radio => {
  radio.addEventListener('change', () => {
    // Reset non-done files so they can be re-compressed at the new level
    files.forEach(f => {
      if (f.status === 'error') f.status = 'waiting';
    });
    renderTable();
  });
});

// ── Buttons ───────────────────────────────────────────────────────────────────
compressAllBtn.addEventListener('click', compressAll);
downloadAllBtn.addEventListener('click', downloadAll);
clearBtn.addEventListener('click', () => {
  if (isProcessing) return;
  files = [];
  renderTable();
});

// ── File management ───────────────────────────────────────────────────────────
function addFiles(fileList) {
  let added = 0;
  for (const file of fileList) {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) continue;
    const isDupe = files.some(f => f.name === file.name && f.originalSize === file.size);
    if (isDupe) continue;

    files.push({
      id: generateId(),
      file,
      name:           file.name,
      originalSize:   file.size,
      status:         'waiting',
      compressedSize: null,
      compressedBytes: null,
    });
    added++;
  }
  if (added > 0) renderTable();
}

function generateId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

// ── Rendering ─────────────────────────────────────────────────────────────────
function renderTable() {
  if (files.length === 0) {
    fileListCard.style.display = 'none';
    return;
  }

  fileListCard.style.display = 'block';

  const doneCount       = files.filter(f => f.status === 'done').length;
  const processingCount = files.filter(f => f.status === 'processing').length;
  const pendingCount    = files.filter(f => f.status === 'waiting' || f.status === 'error').length;

  fileCountLabel.textContent = `${files.length} Datei${files.length !== 1 ? 'en' : ''}`;
  compressAllBtn.disabled = isProcessing || pendingCount === 0;
  downloadAllBtn.disabled = doneCount === 0;

  if (doneCount > 0) {
    const totalOrig = files.filter(f => f.status === 'done').reduce((s, f) => s + f.originalSize, 0);
    const totalComp = files.filter(f => f.status === 'done').reduce((s, f) => s + f.compressedSize, 0);
    const pct = Math.round((1 - totalComp / totalOrig) * 100);
    summaryText.textContent = `${doneCount} komprimiert · ${formatBytes(totalOrig)} → ${formatBytes(totalComp)} (${pct}% gespart)`;
  } else {
    summaryText.textContent = '';
  }

  fileTableBody.innerHTML = files.map(f => rowHtml(f)).join('');
}

function rowHtml(f) {
  const savings = f.compressedSize != null
    ? Math.round((1 - f.compressedSize / f.originalSize) * 100)
    : null;

  const savingsHtml = savings != null
    ? `<span class="${savings >= 0 ? 'savings-pos' : 'savings-neg'}">${savings >= 0 ? '-' : '+'}${Math.abs(savings)}%</span>`
    : '—';

  const badge = {
    waiting:    `<span class="badge badge-waiting">Wartend</span>`,
    processing: `<span class="badge badge-processing"><span class="spinner"></span><span class="badge-text">Verarbeitung…</span></span>`,
    done:       `<span class="badge badge-done">✓ Fertig</span>`,
    error:      `<span class="badge badge-error">✗ Fehler</span>`,
  }[f.status];

  const dlDisabled = f.status !== 'done' ? 'disabled' : '';

  return `
    <tr data-id="${f.id}">
      <td><span class="fname" title="${esc(f.name)}">${esc(f.name)}</span></td>
      <td class="size-col">${formatBytes(f.originalSize)}</td>
      <td class="size-col col-compressed">${f.compressedSize != null ? formatBytes(f.compressedSize) : '—'}</td>
      <td class="savings-col">${savingsHtml}</td>
      <td class="status-cell">${badge}</td>
      <td>
        <div class="row-actions">
          <button class="btn-dl" ${dlDisabled} onclick="downloadFile('${f.id}')">↓ Laden</button>
          <button class="btn-rm" onclick="removeFile('${f.id}')" title="Entfernen">×</button>
        </div>
      </td>
    </tr>`;
}

function updateRowStatus(id, badgeHtml, sizeHtml, savingsHtml) {
  const row = fileTableBody.querySelector(`tr[data-id="${id}"]`);
  if (!row) return;
  row.querySelector('.status-cell').innerHTML = badgeHtml;
  if (sizeHtml  !== undefined) row.querySelectorAll('.size-col')[1] && (row.querySelectorAll('.size-col')[1].textContent = sizeHtml);
  if (savingsHtml !== undefined) row.querySelector('.savings-col').innerHTML = savingsHtml;
}

// ── Public row actions ────────────────────────────────────────────────────────
window.removeFile = function(id) {
  const entry = files.find(f => f.id === id);
  if (!entry || entry.status === 'processing') return;
  files = files.filter(f => f.id !== id);
  renderTable();
};

window.downloadFile = function(id) {
  const entry = files.find(f => f.id === id);
  if (!entry || !entry.compressedBytes) return;
  triggerDownload(
    new Blob([entry.compressedBytes], { type: 'application/pdf' }),
    entry.name.replace(/\.pdf$/i, '') + '_komprimiert.pdf'
  );
};

// ── Compression pipeline ──────────────────────────────────────────────────────
async function compressAll() {
  const level   = document.querySelector('input[name="level"]:checked').value;
  const pending = files.filter(f => f.status === 'waiting' || f.status === 'error');
  if (pending.length === 0 || isProcessing) return;

  isProcessing = true;
  compressAllBtn.disabled = true;
  clearBtn.disabled = true;

  for (const entry of pending) {
    entry.status = 'processing';
    entry.compressedSize = null;
    entry.compressedBytes = null;

    updateRowStatus(entry.id,
      `<span class="badge badge-processing"><span class="spinner"></span><span class="badge-text">Verarbeitung…</span></span>`
    );

    try {
      const bytes = await compressPDF(entry.file, level, (page, total) => {
        updateRowStatus(entry.id,
          `<span class="badge badge-processing"><span class="spinner"></span><span class="badge-text">Seite ${page}/${total}</span></span>`
        );
      });

      entry.compressedBytes = bytes;
      entry.compressedSize  = bytes.byteLength;
      entry.status          = 'done';

      const savings = Math.round((1 - entry.compressedSize / entry.originalSize) * 100);
      updateRowStatus(
        entry.id,
        `<span class="badge badge-done">✓ Fertig</span>`,
        formatBytes(entry.compressedSize),
        `<span class="${savings >= 0 ? 'savings-pos' : 'savings-neg'}">${savings >= 0 ? '-' : '+'}${Math.abs(savings)}%</span>`
      );

      // Enable download button in this row
      const row = fileTableBody.querySelector(`tr[data-id="${entry.id}"]`);
      if (row) row.querySelector('.btn-dl').removeAttribute('disabled');

    } catch (err) {
      console.error('Fehler bei', entry.name, err);
      entry.status = 'error';
      updateRowStatus(
        entry.id,
        `<span class="badge badge-error" title="${esc(err.message)}">✗ Fehler</span>`
      );
    }

    // Update summary after each file
    const doneCount = files.filter(f => f.status === 'done').length;
    downloadAllBtn.disabled = doneCount === 0;
    if (doneCount > 0) {
      const totalOrig = files.filter(f => f.status === 'done').reduce((s, f) => s + f.originalSize, 0);
      const totalComp = files.filter(f => f.status === 'done').reduce((s, f) => s + f.compressedSize, 0);
      const pct = Math.round((1 - totalComp / totalOrig) * 100);
      summaryText.textContent = `${doneCount} komprimiert · ${formatBytes(totalOrig)} → ${formatBytes(totalComp)} (${pct}% gespart)`;
    }
  }

  isProcessing = false;
  compressAllBtn.disabled = false;
  clearBtn.disabled = false;

  const pendingLeft = files.filter(f => f.status === 'waiting' || f.status === 'error').length;
  compressAllBtn.disabled = pendingLeft === 0;
}

async function compressPDF(file, levelKey, onPageProgress) {
  const { scale, quality } = LEVELS[levelKey];
  const arrayBuffer = await file.arrayBuffer();

  // Load PDF
  const pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  const totalPages = pdfDoc.numPages;

  // Create new PDF
  const newPdf = await PDFLib.PDFDocument.create();

  for (let i = 1; i <= totalPages; i++) {
    if (onPageProgress) onPageProgress(i, totalPages);

    const page     = await pdfDoc.getPage(i);
    const viewport = page.getViewport({ scale });
    const w        = Math.round(viewport.width);
    const h        = Math.round(viewport.height);

    // Render page to offscreen canvas
    const canvas  = document.createElement('canvas');
    canvas.width  = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    await page.render({ canvasContext: ctx, viewport }).promise;

    // Compress to JPEG
    const dataUrl  = canvas.toDataURL('image/jpeg', quality);
    const base64   = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const jpegBytes = base64ToUint8Array(base64);

    // Embed in new PDF
    const image   = await newPdf.embedJpg(jpegBytes);
    const newPage = newPdf.addPage([w, h]);
    newPage.drawImage(image, { x: 0, y: 0, width: w, height: h });

    // Free memory
    page.cleanup();
    ctx.clearRect(0, 0, w, h);
    canvas.width = 0;
    canvas.height = 0;
  }

  pdfDoc.destroy();
  return await newPdf.save();
}

// ── Bulk download ─────────────────────────────────────────────────────────────
async function downloadAll() {
  const done = files.filter(f => f.status === 'done' && f.compressedBytes);
  if (done.length === 0) return;

  downloadAllBtn.disabled = true;
  downloadAllBtn.innerHTML = '<span class="spinner" style="border-top-color:#1E293B"></span> ZIP wird erstellt…';

  const zip = new JSZip();
  for (const entry of done) {
    zip.file(
      entry.name.replace(/\.pdf$/i, '') + '_komprimiert.pdf',
      entry.compressedBytes
    );
  }

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 1 } });
  triggerDownload(blob, 'PDF_komprimiert.zip');

  downloadAllBtn.disabled = false;
  downloadAllBtn.innerHTML = `
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" width="16" height="16">
      <path d="M4 16h12M10 3v10M6 9l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    Alle als ZIP laden`;
}

// ── Utilities ─────────────────────────────────────────────────────────────────
function formatBytes(bytes) {
  if (bytes == null) return '—';
  if (bytes < 1024)        return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function esc(str) {
  return String(str)
    .replace(/&/g,  '&amp;')
    .replace(/</g,  '&lt;')
    .replace(/>/g,  '&gt;')
    .replace(/"/g,  '&quot;');
}

function base64ToUint8Array(base64) {
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a   = document.createElement('a');
  a.href     = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
