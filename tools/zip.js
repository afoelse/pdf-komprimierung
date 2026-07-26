'use strict';

// ── Beliebige Dateien komprimieren (ZIP) ──────────────────────────────────────
function initZipTool() {
  const dropZone = document.getElementById('zip-dropZone');
  const fileInput = document.getElementById('zip-fileInput');
  const selectBtn = document.getElementById('zip-selectBtn');
  const listEl = document.getElementById('zip-list');
  const listCard = document.getElementById('zip-listCard');
  const countLabel = document.getElementById('zip-count');
  const createBtn = document.getElementById('zip-createBtn');
  const resultEl = document.getElementById('zip-result');
  const clearBtn = document.getElementById('zip-clearBtn');
  const levelSelect = document.getElementById('zip-level');

  let items = [];

  function render() {
    if (items.length === 0) {
      listCard.style.display = 'none';
      return;
    }
    listCard.style.display = 'block';
    const total = items.reduce((s, i) => s + i.file.size, 0);
    countLabel.textContent = `${items.length} Datei${items.length !== 1 ? 'en' : ''} · ${Kompri.formatBytes(total)}`;
    createBtn.disabled = false;

    listEl.innerHTML = items.map(it => `
      <div class="upload-item" data-id="${it.id}">
        <span class="upload-file-icon">📄</span>
        <span class="upload-name" title="${Kompri.esc(it.file.name)}">${Kompri.esc(it.file.name)}</span>
        <span class="upload-size">${Kompri.formatBytes(it.file.size)}</span>
        <button class="btn-rm" data-action="remove" title="Entfernen">×</button>
      </div>
    `).join('');
  }

  listEl.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = e.target.closest('.upload-item').dataset.id;
    items = items.filter(i => i.id !== id);
    render();
  });

  function addFiles(fileList) {
    let added = false;
    for (const file of fileList) {
      items.push({ id: Kompri.generateId(), file });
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
    items = [];
    resultEl.innerHTML = '';
    render();
  });

  createBtn.addEventListener('click', async () => {
    if (items.length === 0) return;
    createBtn.disabled = true;
    const originalLabel = createBtn.textContent;
    createBtn.innerHTML = '<span class="spinner"></span> ZIP wird erstellt…';

    try {
      const zip = new JSZip();
      for (const it of items) zip.file(it.file.name, it.file);

      const levelMap = { store: 0, fast: 1, normal: 6, max: 9 };
      const level = levelMap[levelSelect.value] ?? 6;
      const blob = await zip.generateAsync({
        type: 'blob',
        compression: level === 0 ? 'STORE' : 'DEFLATE',
        compressionOptions: level === 0 ? undefined : { level },
      });

      const totalOrig = items.reduce((s, i) => s + i.file.size, 0);
      const pct = Math.round((1 - blob.size / totalOrig) * 100);
      const savingsHtml = pct > 0
        ? `<span class="savings-pos">(-${pct}%)</span>`
        : `<span class="savings-neg">(${Math.abs(pct)}% größer)</span>`;

      resultEl.innerHTML = `
        <div class="result-box">
          <div class="result-info">
            <strong>${Kompri.formatBytes(totalOrig)}</strong> → <strong>${Kompri.formatBytes(blob.size)}</strong> ${savingsHtml}
          </div>
          <button class="btn-dl" id="zip-download">↓ ZIP herunterladen</button>
        </div>`;
      document.getElementById('zip-download').addEventListener('click', () => {
        Kompri.triggerDownload(blob, 'Kompri_Dateien.zip');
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
