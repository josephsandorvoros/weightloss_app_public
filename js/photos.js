let photosView = 'gallery'

async function renderPhotos () {
  const el = document.getElementById('screen-photos')
  if (photosView === 'gallery') return renderGallery(el)
  if (photosView === 'compare') return renderCompare(el)
}

function getWeekNumber (date) {
  // Use ISO 8601 week date system for consistency across timezones
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7 // Monday = 1, Sunday = 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const weekNumber = Math.ceil((((d - yearStart) / 86400000) + 1) / 7)
  return weekNumber
}

async function renderGallery (el) {
  const all = await db.photos.orderBy('date').reverse().toArray()
  const latest = all[0]

  el.innerHTML = `
    <div class="page-header">
      <h1>Progress Photos</h1>
      <div class="subtitle">Front, side, back — weekly</div>
    </div>

    <div class="card">
      <div class="card-title">${latest ? 'Update' : 'First Photos'}
        <span style="font-weight:400;color:var(--text-muted);font-size:0.7rem;"> — ${todayStr()}</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:0.5rem;">
        ${['front','side','back'].map(view => `
          <div>
            <div style="font-size:0.7rem;color:var(--text-muted);text-transform:capitalize;margin-bottom:0.25rem;">${view}</div>
            <label style="display:block;aspect-ratio:3/4;background:var(--surface-alt);border:1px dashed var(--border);border-radius:var(--radius);cursor:pointer;overflow:hidden;text-align:center;">
              <img id="preview-${view}" style="width:100%;height:100%;object-fit:cover;display:${latest && latest[view] ? 'block' : 'none'};" src="${latest && latest[view] ? latest[view] : ''}">
              <div id="placeholder-${view}" style="display:${latest && latest[view] ? 'none' : 'flex'};align-items:center;justify-content:center;height:100%;font-size:1.5rem;color:var(--text-muted);">${appIcon('photos')}</div>
              <input type="file" accept="image/*" data-change="preview-photo" data-view="${view}" style="display:none;">
            </label>
            <div style="font-size:0.62rem;color:var(--text-muted);margin-top:0.2rem;text-align:center;">Tap to take or choose saved photo</div>
          </div>
        `).join('')}
      </div>
      <button class="action-btn accent" data-action="save-photo-set" style="width:100%;margin-top:0.75rem;font-weight:600;">${appIcon('save')} Save This Week</button>
    </div>

    ${all.length > 0 ? `
      <div class="card">
        <div class="card-title">All Entries (${all.length})</div>
        ${all.slice(0, 10).map(p => `
          <div style="display:flex;align-items:center;gap:0.75rem;padding:0.5rem 0;border-bottom:1px solid var(--border);">
            <div style="display:flex;gap:0.25rem;flex:1;">
              ${['front','side','back'].map(v => p[v] ? `
                <img src="${p[v]}" style="width:48px;height:64px;object-fit:cover;border-radius:4px;cursor:pointer;" data-action="view-photo" data-id="${p.id}" data-view="${v}" alt="${escapeAttr(v)} photo from ${escapeAttr(p.date)}">
              ` : `
                <div style="width:48px;height:64px;background:var(--surface-alt);border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:0.8rem;color:var(--text-muted);">—</div>
              `).join('')}
            </div>
            <div style="text-align:right;">
              <div style="font-size:0.8rem;">${formatDateShort(p.date)}</div>
              <div style="font-size:0.65rem;color:var(--text-muted);">Week ${p.weekNumber}</div>
            </div>
            <button class="icon-btn" data-action="delete-photo-set" data-id="${p.id}" aria-label="Delete photo set">${appIcon('close')}</button>
          </div>
        `).join('')}
      </div>

      <button class="action-btn" data-action="photos-compare" style="width:100%;border-color:var(--accent-dim);color:var(--accent);">
        ${appIcon('refresh')} Before / After Comparison
      </button>
    ` : '<div style="text-align:center;padding:2rem 0;color:var(--text-muted);">No photos yet. Take your first set above!</div>'}
  `
}

let pendingPhotos = {}

async function previewPhoto (view, input) {
  const file = input.files[0]
  if (!file) return
  try {
    // Downscale + re-encode before storing (keeps IndexedDB and sync payloads small)
    const dataUrl = await compressImageFile(file, 1280, 0.82)
    pendingPhotos[view] = dataUrl
    const preview = document.getElementById(`preview-${view}`)
    const placeholder = document.getElementById(`placeholder-${view}`)
    if (preview) {
      preview.src = dataUrl
      preview.style.display = 'block'
    }
    if (placeholder) placeholder.style.display = 'none'
  } catch (error) {
    console.error('Failed to process photo:', error)
    alert('Could not process that photo. Try a different image.')
  }
}

async function savePhotoSet () {
  const keys = Object.keys(pendingPhotos)
  if (keys.length === 0) { alert('Take at least one photo first.'); return }
  const date = todayStr()
  const entry = { date, weekNumber: getWeekNumber(new Date()) }
  for (const v of ['front', 'side', 'back']) {
    if (pendingPhotos[v]) entry[v] = pendingPhotos[v]
  }
  try {
    await db.photos.add(entry)
    await db.activity.add({
      date: new Date().toISOString(),
      type: 'photo',
      text: `Progress photos taken (${keys.join(', ')})`
    })
    pendingPhotos = {}
    renderPhotos()
  } catch (error) {
    console.error('Failed to save photos:', error)
    alert('Failed to save photos: ' + error.message)
  }
}

// In-app lightbox (replaces window.open, which is blocked by the CSP)
function viewPhoto (dataUrl, caption) {
  const existing = document.getElementById('photo-lightbox')
  if (existing) existing.remove()

  const box = document.createElement('div')
  box.id = 'photo-lightbox'
  box.className = 'lightbox'
  box.setAttribute('role', 'dialog')
  box.setAttribute('aria-label', 'Photo viewer')

  const img = document.createElement('img')
  img.src = dataUrl
  img.alt = caption || 'Progress photo'

  const bar = document.createElement('div')
  bar.className = 'lightbox-bar'

  if (caption) {
    const cap = document.createElement('div')
    cap.className = 'lightbox-caption'
    cap.textContent = caption
    box.appendChild(cap)
  }

  const closeBtn = document.createElement('button')
  closeBtn.className = 'action-btn'
  closeBtn.textContent = 'Close'
  closeBtn.setAttribute('aria-label', 'Close photo viewer')
  closeBtn.onclick = () => box.remove()
  bar.appendChild(closeBtn)

  box.appendChild(img)
  box.appendChild(bar)
  box.addEventListener('click', e => { if (e.target === box) box.remove() })
  document.addEventListener('keydown', function esc (e) {
    if (e.key === 'Escape') { box.remove(); document.removeEventListener('keydown', esc) }
  })
  document.body.appendChild(box)
  return box
}

async function viewPhotoById (id, view) {
  const p = await db.photos.get(id)
  if (!p || !p[view]) return
  viewPhoto(p[view], `${view} — ${formatDateShort(p.date)}`)
}

async function deletePhotoSet (id) {
  if (!confirm('Delete this photo set? This cannot be undone.')) return
  try {
    await db.photos.delete(id)
    await db.activity.add({
      date: new Date().toISOString(),
      type: 'photo',
      text: 'Photo set deleted'
    })
    renderPhotos()
  } catch (error) {
    console.error('Failed to delete photo set:', error)
    alert('Failed to delete photo set: ' + error.message)
  }
}

// ── Comparison ──

async function renderCompare (el) {
  const all = await db.photos.orderBy('date').toArray()
  const first = all[0]
  const latest = all[all.length - 1]

  if (!first) {
    photosView = 'gallery'
    return renderPhotos()
  }

  const hasBoth = first && latest && first !== latest

  el.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:0.5rem;">
        <button data-action="photos-gallery" aria-label="Back to gallery" style="width:1.7rem;height:1.7rem;border:1px solid var(--border);border-radius:0.45rem;background:transparent;color:var(--text-muted);font-size:1rem;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;">${appIcon('arrow-left')}</button>
        <div>
          <h1 style="font-size:1.2rem;">Before / After</h1>
          <div class="subtitle">Slide to compare</div>
        </div>
      </div>
    </div>

    ${hasBoth ? ['front','side','back'].map(view => `
      <div class="card">
        <div class="card-title" style="text-transform:capitalize;">${view}</div>
        ${first[view] && latest[view] ? `
          <div style="position:relative;width:100%;aspect-ratio:3/4;overflow:hidden;border-radius:var(--radius);user-select:none;touch-action:none;" id="compare-${view}">
            <img src="${latest[view]}" style="width:100%;height:100%;object-fit:cover;display:block;">
            <div style="position:absolute;top:0;left:0;width:50%;height:100%;overflow:hidden;border-right:2px solid white;" id="clip-${view}">
              <img src="${first[view]}" style="width:100%;height:100%;object-fit:cover;display:block;max-width:none;position:absolute;left:0;top:0;">
            </div>
            <div style="position:absolute;top:0;bottom:0;left:50%;width:2px;background:white;transform:translateX(-1px);cursor:ew-resize;z-index:2;" id="handle-${view}"></div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:0.7rem;color:var(--text-muted);margin-top:0.25rem;">
            <span>Before: ${formatDateShort(first.date)}</span>
            <span>After: ${formatDateShort(latest.date)}</span>
          </div>
        ` : '<div style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0;">No ${view} photos for comparison.</div>'}
      </div>
    `).join('') : `
      <div class="card" style="text-align:center;padding:2rem 1rem;color:var(--text-muted);">
        <div style="margin-bottom:0.5rem;">${appIcon('photos')}</div>
        <div>Need at least 2 photo sets to compare.</div>
      </div>
    `}

    <button class="action-btn" data-action="photos-gallery" style="width:100%;display:flex;align-items:center;justify-content:center;gap:0.5rem;">
      <span aria-hidden="true" style="width:1.35rem;height:1.35rem;border:1px solid var(--border);border-radius:0.4rem;color:var(--text-muted);font-size:0.9rem;display:flex;align-items:center;justify-content:center;">${appIcon('arrow-left')}</span>
      <span>Back to Gallery</span>
    </button>
  `

  // Wire up sliders
  if (hasBoth) {
    for (const view of ['front','side','back']) {
      const container = document.getElementById(`compare-${view}`)
      const clip = document.getElementById(`clip-${view}`)
      if (!container || !clip) continue
      setupSlider(container, clip)
    }
  }
}

function setupSlider (container, clip) {
  function move (x) {
    const rect = container.getBoundingClientRect()
    let pct = ((x - rect.left) / rect.width) * 100
    pct = Math.max(0, Math.min(100, pct))
    clip.style.width = pct + '%'
  }

  container.addEventListener('mousemove', e => {
    if (e.buttons !== 1) return
    move(e.clientX)
  })
  container.addEventListener('touchmove', e => {
    move(e.touches[0].clientX)
  }, { passive: true })
}
