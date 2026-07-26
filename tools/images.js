'use strict';

// ── Bilder komprimieren ────────────────────────────────────────────────────────
function initImagesTool() {
  const thumbUrls = new Map();

  function rowHtml(f) {
    if (!thumbUrls.has(f.id)) {
      thumbUrls.set(f.id, URL.createObjectURL(f.file));
    }
    const thumb = thumbUrls.get(f.id);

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
        <td>
          <div class="fname-with-thumb">
            <img class="row-thumb" src="${thumb}" alt="">
            <span class="fname" title="${Kompri.esc(f.name)}">${Kompri.esc(f.name)}</span>
          </div>
        </td>
        <td class="size-col">${Kompri.formatBytes(f.originalSize)}</td>
        <td class="size-col col-compressed">${f.outputSize != null ? Kompri.formatBytes(f.outputSize) : '—'}</td>
        <td class="savings-col">${savingsHtml}</td>
        <td class="status-cell">${badge}</td>
        <td>
          <div class="row-actions">
            <button class="btn-dl" ${dlDisabled} onclick="Kompri.managers.images.downloadFile('${f.id}')">↓ Laden</button>
            <button class="btn-rm" onclick="Kompri.managers.images.removeFile('${f.id}')" title="Entfernen">×</button>
          </div>
        </td>
      </tr>`;
  }

  const qualitySlider = document.getElementById('img-quality');
  const qualityValue = document.getElementById('img-quality-value');
  qualitySlider.addEventListener('input', () => {
    qualityValue.textContent = qualitySlider.value + '%';
  });

  document.getElementById('img-format').addEventListener('change', () => {
    manager.files.forEach(f => { if (f.status === 'error') f.status = 'waiting'; });
    manager.render();
  });

  const manager = new Kompri.FileManager({
    dropZone: document.getElementById('img-dropZone'),
    fileInput: document.getElementById('img-fileInput'),
    selectBtn: document.getElementById('img-selectBtn'),
    listCard: document.getElementById('img-listCard'),
    tableBody: document.getElementById('img-tableBody'),
    countLabel: document.getElementById('img-count'),
    summaryEl: document.getElementById('img-summary'),
    processBtn: document.getElementById('img-processBtn'),
    downloadAllBtn: document.getElementById('img-downloadAllBtn'),
    clearBtn: document.getElementById('img-clearBtn'),
    zipName: 'Kompri_Bilder.zip',
    accept: file => file.type.startsWith('image/'),
    outputName: f => {
      const base = f.name.replace(/\.[^.]+$/, '');
      return `${base}_komprimiert.${f.outputExt || 'jpg'}`;
    },
    renderRow: rowHtml,
    getSettings: () => ({
      quality: Number(qualitySlider.value) / 100,
      format: document.getElementById('img-format').value,
      maxDim: Number(document.getElementById('img-maxdim').value) || 0,
    }),
    process: async (file, settings) => {
      let format = settings.format;
      if (format === 'original') {
        format = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpeg';
      }
      return Kompri.convertImageFile(file, { format, quality: settings.quality, maxDim: settings.maxDim });
    },
    onChange: (mgr) => {
      // Aufräumen: Thumbnail-URLs entfernter Dateien freigeben
      const activeIds = new Set(mgr.files.map(f => f.id));
      for (const [id, url] of thumbUrls) {
        if (!activeIds.has(id)) {
          URL.revokeObjectURL(url);
          thumbUrls.delete(id);
        }
      }
    },
  });

  Kompri.registerManager('images', manager);
}
