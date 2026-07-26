'use strict';

// ── Kompri: gemeinsamer Namespace für alle Tools ──────────────────────────────
const Kompri = {};

Kompri.managers = {};
Kompri.registerManager = function (key, manager) {
  Kompri.managers[key] = manager;
};

// ── Basis-Utilities ────────────────────────────────────────────────────────────
Kompri.formatBytes = function (bytes) {
  if (bytes == null) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
};

Kompri.esc = function (str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
};

Kompri.generateId = function () {
  return (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
};

Kompri.triggerDownload = function (blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
};

Kompri.downloadZip = async function (entries, zipName) {
  const zip = new JSZip();
  for (const e of entries) zip.file(e.name, e.bytes);
  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  Kompri.triggerDownload(blob, zipName);
};

// ── Bild-Verarbeitung (genutzt von: Bilder komprimieren, Format konvertieren, Bilder→PDF) ──
Kompri.convertImageFile = async function (file, opts) {
  const { format = 'jpeg', quality = 0.8, maxDim = 0 } = opts;
  const bitmap = await createImageBitmap(file);
  let width = bitmap.width;
  let height = bitmap.height;

  if (maxDim && maxDim > 0 && (width > maxDim || height > maxDim)) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const mime = format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg';

  // JPEG kennt keine Transparenz -> weißer Hintergrund statt Schwarz
  if (mime === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const q = mime === 'image/png' ? undefined : quality;
  const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, q));
  const buf = await blob.arrayBuffer();

  canvas.width = 0;
  canvas.height = 0;

  return {
    bytes: new Uint8Array(buf),
    ext: mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg',
    width,
    height,
  };
};

// ── PDF-Verarbeitung (genutzt von: PDF komprimieren, PDF → Bilder) ────────────
Kompri.loadPdf = async function (file) {
  const buf = await file.arrayBuffer();
  return pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
};

Kompri.renderPdfPageToCanvas = async function (pdfDoc, pageNum, scale) {
  const page = await pdfDoc.getPage(pageNum);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  await page.render({ canvasContext: ctx, viewport }).promise;
  page.cleanup();
  return canvas;
};

// ── FileManager: wiederverwendbare Warteschlange + Tabelle + Verarbeitung ────
// Treibt die "Bilder komprimieren" / "PDF komprimieren" / "PDF → Bilder" Tools an.
// Jedes Tool konfiguriert accept/renderRow/process/outputName – der Rest
// (Drag&Drop, Status, Batch-Verarbeitung, ZIP-Download) ist gemeinsam.
Kompri.FileManager = class {
  constructor(opts) {
    this.dropZone = opts.dropZone;
    this.fileInput = opts.fileInput;
    this.selectBtn = opts.selectBtn;
    this.listCard = opts.listCard;
    this.tableBody = opts.tableBody;
    this.countLabel = opts.countLabel;
    this.summaryEl = opts.summaryEl;
    this.processBtn = opts.processBtn;
    this.downloadAllBtn = opts.downloadAllBtn;
    this.clearBtn = opts.clearBtn;
    this.zipName = opts.zipName || 'Kompri_Ergebnis.zip';

    this.accept = opts.accept || (() => true);
    this.outputName = opts.outputName;
    this.renderRow = opts.renderRow;
    this.process = opts.process;
    this.getSettings = opts.getSettings || (() => ({}));
    this.onChange = opts.onChange || (() => {});

    this.files = [];
    this.isProcessing = false;

    this._wireEvents();
  }

  _wireEvents() {
    const dz = this.dropZone;
    if (dz) {
      dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag-over'); });
      dz.addEventListener('dragleave', e => { if (!dz.contains(e.relatedTarget)) dz.classList.remove('drag-over'); });
      dz.addEventListener('drop', e => {
        e.preventDefault();
        dz.classList.remove('drag-over');
        this.addFiles(e.dataTransfer.files);
      });
      dz.addEventListener('click', e => {
        if (e.target !== this.selectBtn) this.fileInput.click();
      });
    }
    if (this.selectBtn) {
      this.selectBtn.addEventListener('click', e => { e.stopPropagation(); this.fileInput.click(); });
    }
    if (this.fileInput) {
      this.fileInput.addEventListener('change', () => {
        this.addFiles(this.fileInput.files);
        this.fileInput.value = '';
      });
    }
    if (this.processBtn) this.processBtn.addEventListener('click', () => this.processAll());
    if (this.downloadAllBtn) this.downloadAllBtn.addEventListener('click', () => this.downloadAll());
    if (this.clearBtn) {
      this.clearBtn.addEventListener('click', () => {
        if (this.isProcessing) return;
        this.files = [];
        this.render();
      });
    }
  }

  addFiles(fileList) {
    let added = 0;
    for (const file of fileList) {
      if (!this.accept(file)) continue;
      const isDupe = this.files.some(f => f.name === file.name && f.originalSize === file.size);
      if (isDupe) continue;
      this.files.push({
        id: Kompri.generateId(),
        file,
        name: file.name,
        originalSize: file.size,
        status: 'waiting',
        outputSize: null,
        outputBytes: null,
        outputExt: null,
        meta: null,
        progressMsg: null,
        error: null,
      });
      added++;
    }
    if (added > 0) this.render();
  }

  removeFile(id) {
    const e = this.files.find(f => f.id === id);
    if (!e || e.status === 'processing') return;
    this.files = this.files.filter(f => f.id !== id);
    this.render();
  }

  render() {
    if (!this.listCard) return;
    if (this.files.length === 0) {
      this.listCard.style.display = 'none';
      this.onChange(this);
      return;
    }
    this.listCard.style.display = 'block';

    const doneCount = this.files.filter(f => f.status === 'done').length;
    const pendingCount = this.files.filter(f => f.status === 'waiting' || f.status === 'error').length;

    if (this.countLabel) this.countLabel.textContent = `${this.files.length} Datei${this.files.length !== 1 ? 'en' : ''}`;
    if (this.processBtn) this.processBtn.disabled = this.isProcessing || pendingCount === 0;
    if (this.downloadAllBtn) this.downloadAllBtn.disabled = doneCount === 0;

    if (this.summaryEl) {
      if (doneCount > 0) {
        const totalOrig = this.files.filter(f => f.status === 'done').reduce((s, f) => s + f.originalSize, 0);
        const totalOut = this.files.filter(f => f.status === 'done').reduce((s, f) => s + f.outputSize, 0);
        const pct = Math.round((1 - totalOut / totalOrig) * 100);
        const label = pct >= 0 ? `${pct}% gespart` : `${Math.abs(pct)}% größer`;
        this.summaryEl.textContent = `${doneCount} fertig · ${Kompri.formatBytes(totalOrig)} → ${Kompri.formatBytes(totalOut)} (${label})`;
      } else {
        this.summaryEl.textContent = '';
      }
    }

    this.tableBody.innerHTML = this.files.map(f => this.renderRow(f)).join('');
    this.onChange(this);
  }

  updateRow(id) {
    const entry = this.files.find(f => f.id === id);
    if (!entry || !this.tableBody) return;
    const row = this.tableBody.querySelector(`tr[data-id="${id}"]`);
    if (row) {
      const tmp = document.createElement('tbody');
      tmp.innerHTML = this.renderRow(entry);
      row.replaceWith(tmp.firstElementChild);
    }
  }

  async processAll() {
    if (this.isProcessing) return;
    const pending = this.files.filter(f => f.status === 'waiting' || f.status === 'error');
    if (pending.length === 0) return;

    this.isProcessing = true;
    if (this.processBtn) this.processBtn.disabled = true;
    if (this.clearBtn) this.clearBtn.disabled = true;

    const settings = this.getSettings();

    for (const entry of pending) {
      entry.status = 'processing';
      entry.outputSize = null;
      entry.outputBytes = null;
      entry.error = null;
      entry.progressMsg = null;
      this.updateRow(entry.id);

      try {
        const result = await this.process(entry.file, settings, (msg) => {
          entry.progressMsg = msg;
          this.updateRow(entry.id);
        });
        const bytes = result instanceof Uint8Array ? result : result.bytes;
        entry.outputBytes = bytes;
        entry.outputSize = bytes.byteLength;
        entry.outputExt = (result && result.ext) || entry.outputExt;
        entry.meta = (result && result.meta) || null;
        entry.status = 'done';
      } catch (err) {
        console.error('Fehler bei', entry.name, err);
        entry.status = 'error';
        entry.error = err.message;
      }
      this.updateRow(entry.id);
      this.render();
    }

    this.isProcessing = false;
    if (this.clearBtn) this.clearBtn.disabled = false;
    this.render();
  }

  downloadFile(id) {
    const e = this.files.find(f => f.id === id);
    if (!e || !e.outputBytes) return;
    const filename = this.outputName ? this.outputName(e) : e.name;
    Kompri.triggerDownload(new Blob([e.outputBytes]), filename);
  }

  async downloadAll() {
    const done = this.files.filter(f => f.status === 'done' && f.outputBytes);
    if (done.length === 0) return;

    let originalHtml;
    if (this.downloadAllBtn) {
      this.downloadAllBtn.disabled = true;
      originalHtml = this.downloadAllBtn.innerHTML;
      this.downloadAllBtn.innerHTML = '<span class="spinner" style="border-top-color:#1E293B"></span> ZIP wird erstellt…';
    }

    const entries = done.map(e => ({ name: this.outputName ? this.outputName(e) : e.name, bytes: e.outputBytes }));
    await Kompri.downloadZip(entries, this.zipName);

    if (this.downloadAllBtn) {
      this.downloadAllBtn.disabled = false;
      this.downloadAllBtn.innerHTML = originalHtml;
    }
  }
};
