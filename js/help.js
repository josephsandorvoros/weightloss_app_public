function handleImportBackupFile (input) {
  const file = input.files && input.files[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = async function (event) {
    await importData(event.target.result)
    input.value = ''
  }
  reader.readAsText(file)
}

async function renderHelp () {
  const el = document.getElementById('screen-help')
  if (!el) return

  const profile = await getProfile()
  const prefs = (profile && profile.preferences) || { units: 'imperial', theme: 'dark' }
  const isMetric = prefs.units === 'metric'
  const isLight = prefs.theme === 'light'

  el.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:0.5rem;">
        <button data-action="navigate" data-tab="dashboard" aria-label="Back to dashboard" style="width:1.7rem;height:1.7rem;border:1px solid var(--border);border-radius:0.45rem;background:transparent;color:var(--text-muted);font-size:1rem;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;">${appIcon('arrow-left')}</button>
        <div>
          <h1 style="font-size:1.2rem;">Help</h1>
          <div class="subtitle">How to use the app, add data, and keep backups</div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Getting Started</div>
      <div style="display:flex;flex-direction:column;gap:0.45rem;font-size:0.88rem;">
        <div>On desktop, use the grouped sidebar. On mobile, use <strong>Today</strong>, <strong>Train</strong>, <strong>Track</strong>, and <strong>More</strong>. More opens every section, including the playlist and settings.</div>
        <div>1. Open <strong>Measurements</strong> and set your starting and goal weight in the Goals section.</div>
        <div>2. Open <strong>Plans</strong> to set your active training phases and assign plans to phase slots.</div>
        <div>3. Open <strong>Workout</strong> to log strength or cardio sessions.</div>
        <div>4. Open <strong>Exercises</strong> to browse, search, and edit the exercise library.</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Habits, Coach & Health</div>
      <p>Habits supports custom daily actions, weekly corrections, current/best streaks, and archive/restore. Today has quick checkboxes.</p>
      <p>Lifestyle coach combines daily sleep/energy/stress check-ins with logged habits, workouts and meals. On-device suggestions work offline. When AI is configured, its numeric seven-day summary is sent automatically in the background while the app is open. Unchanged advice is reused; no preview or permission step is needed for each update.</p>
      <p>Health info separates general, source-linked learning from My records. Records support dated notes and up to two PDF/image attachments, 2 MB per file and 12 MB total.</p>
      <p>Records and attachments are excluded from coaching and AI. They are included, unencrypted, in server sync and JSON backups. Protect your device, connection and exported backups. This app is not a medical-record vault or a substitute for professional care.</p>
    </div>
    <div class="card">
      <div class="card-title">Logging Workouts</div>
      <div style="display:flex;flex-direction:column;gap:0.45rem;font-size:0.88rem;">
        <div><strong>Strength:</strong> choose exercises, enter sets/reps/weight, then save the workout.</div>
        <div><strong>Cardio:</strong> choose an activity, add duration and optional distance, incline, or calories.</div>
        <div><strong>Custom exercises:</strong> use the card modal to add your own movement with category and muscle tags.</div>
        <div><strong>Delete mistakes:</strong> use the delete control in recent workouts to remove bad entries.</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Workout Playlist</div>
      <div style="display:flex;flex-direction:column;gap:0.45rem;font-size:0.88rem;">
        <div>Open the playlist from Home or Workout. Add a video to get started, or choose a video from your configured catalog.</div>
        <div>Choose New playlist to create a separate queue. Add links or use Copy to on any video. Each copy starts unchecked and keeps its own progress.</div>
        <div>Check off a finished video to hide it from Remaining. Open Completed and uncheck it to undo.</div>
        <div>Everything completed on the same calendar date is logged as one video workout with the combined duration. It counts toward weekly workouts and Stats.</div>
        <div>Deleting a video workout returns its videos to the queue. Enter minutes first if a video has no duration.</div>
        <div>Add your own links with a title and duration. Videos open on their original site; the queue and checkmarks work offline.</div>
        <div>JSON backups include added videos and progress. Back up any separately installed starter catalog too.</div>
        <button class="action-btn" data-action="navigate" data-tab="playlist">Open workout playlist</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Plans & Phases</div>
      <div style="display:flex;flex-direction:column;gap:0.45rem;font-size:0.88rem;">
        <div>Tap a phase box to assign a plan to that slot.</div>
        <div>Drag phase boxes to reorder the assigned plans.</div>
        <div>The dot selector sets your current phase without changing plan assignments.</div>
        <div>New plans are <strong>unassigned by default</strong> unless you explicitly enter a phase when creating them.</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Exercises Library</div>
      <div style="display:flex;flex-direction:column;gap:0.45rem;font-size:0.88rem;">
        <div>Exercises are grouped by primary muscle focus.</div>
        <div>Use the search box and filters to narrow by name, category, or muscle group.</div>
        <div>Open any exercise to edit tags, wrist-safe status, and up to two reference photos.</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Photos & Measurements</div>
      <div style="display:flex;flex-direction:column;gap:0.45rem;font-size:0.88rem;">
        <div>Measurements support weekly logging, goal comparison, and BMI (set your height in Goals).</div>
        <div>Photos support front, side, and back views and before/after comparison.</div>
        <div>Photos are automatically compressed before they are stored, keeping the app fast.</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Settings</div>
      <div class="settings-row">
        <div>
          <div class="settings-label">Theme</div>
          <div class="settings-hint">Switch between dark and light appearance</div>
        </div>
        <button class="action-btn" data-action="toggle-theme" style="white-space:nowrap;">${appIcon(isLight ? 'moon' : 'sun')} ${isLight ? 'Dark' : 'Light'}</button>
      </div>
      <div class="settings-row">
        <div>
          <div class="settings-label">Units</div>
          <div class="settings-hint">Weights and measurements display unit</div>
        </div>
        <button class="action-btn" data-action="toggle-units" style="white-space:nowrap;">${appIcon('measure')} ${isMetric ? 'Imperial' : 'Metric'}</button>
      </div>
    </div>

    ${renderWeatherSettings()}
    ${renderFoodAiSettingsCard(prefs)}

    <div class="card">
      <div class="card-title">Backup & Restore</div>
      <div style="display:flex;flex-direction:column;gap:0.65rem;font-size:0.88rem;">
        <div>Your data is stored in this browser and synced to your server. A sync warning means local changes are not on the server yet. Conflicts preserve your browser copy: export it before choosing Load server copy.</div>
        <div>JSON backups include meals and all other data. Import adds missing IDs without replacing existing records or goals. Older backups still work, but cannot restore meals they never contained. Clearing browser storage removes unsynced data and sync tracking.</div>
        <button class="action-btn accent" data-action="export-json" style="width:100%;font-weight:600;">Export Backup (JSON)</button>
        <button class="action-btn" data-action="export-csv" style="width:100%;">Export Measurements (CSV)</button>
        <label class="action-btn" style="width:100%;cursor:pointer;">
          Import Backup
          <input type="file" accept="application/json" data-change="import-backup" style="display:none;">
        </label>
      </div>
    </div>
  `
}

async function toggleTheme () {
  const profile = await getProfile()
  const prefs = (profile && profile.preferences) || { units: 'imperial', theme: 'dark' }
  const next = prefs.theme === 'light' ? 'dark' : 'light'
  await updateProfile({ preferences: { ...prefs, theme: next } })
  renderHelp()
}

// Shared AI settings retain the existing aiFood preference key.

const FOOD_AI_PRESETS = [
  { label: 'Ollama (local)', baseUrl: 'http://localhost:11434/v1', model: 'llava' },
  { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o' },
  { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'meta-llama/llama-4-scout-17b-16e-instruct' }
]

let foodAiDraft = null

function defaultFoodAiConfig () {
  return { baseUrl: '', model: '', apiKey: '' }
}

function renderFoodAiSettingsCard (prefs) {
  const saved = prefs.aiFood || defaultFoodAiConfig()
  if (!foodAiDraft) foodAiDraft = { ...defaultFoodAiConfig(), ...saved }

  return `
    <div class="card">
      <div class="card-title">AI settings</div>
      <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:0.6rem;">
        Shared by food photo estimates and Lifestyle Coach. Food photos need a vision-capable model; coaching requires a private/local endpoint. Configuring an endpoint enables automatic background coaching from numeric summaries while the app is open; notes, images and health records are excluded. Runs through this server, so the endpoint must be reachable from it.
        These settings, including any API key, are saved in your synced profile and included in unencrypted JSON backups.
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.6rem;">
        ${FOOD_AI_PRESETS.map((p, i) => `
          <button class="action-btn" data-action="apply-food-ai-preset" data-index="${i}" style="font-size:0.75rem;padding:0.35rem 0.6rem;">${escapeHtml(p.label)}</button>
        `).join('')}
      </div>
      <label style="display:block;font-size:0.75rem;color:var(--text-muted);margin-bottom:0.2rem;">Base URL</label>
      <input type="text" data-input="food-ai-baseurl" value="${escapeAttr(foodAiDraft.baseUrl)}" placeholder="http://localhost:11434/v1" style="width:100%;margin-bottom:0.5rem;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
      <label style="display:block;font-size:0.75rem;color:var(--text-muted);margin-bottom:0.2rem;">Model</label>
      <input type="text" data-input="food-ai-model" value="${escapeAttr(foodAiDraft.model)}" placeholder="llava" style="width:100%;margin-bottom:0.5rem;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
      <label style="display:block;font-size:0.75rem;color:var(--text-muted);margin-bottom:0.2rem;">API Key (optional)</label>
      <input type="password" data-input="food-ai-apikey" value="${escapeAttr(foodAiDraft.apiKey)}" placeholder="only needed for cloud providers" style="width:100%;margin-bottom:0.6rem;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">      <button class="action-btn accent" data-action="save-food-ai-settings" style="width:100%;font-weight:600;">Save AI Settings</button>
    </div>
  `
}

function applyFoodAiPreset (index) {
  const preset = FOOD_AI_PRESETS[index]
  if (!preset) return
  foodAiDraft = { baseUrl: preset.baseUrl, model: preset.model, apiKey: foodAiDraft?.apiKey || '' }
  renderHelp()
}

function updateFoodAiDraftField (field, value) {
  if (!foodAiDraft) foodAiDraft = defaultFoodAiConfig()
  foodAiDraft[field] = value
}

async function saveFoodAiSettings () {
  const profile = await getProfile()
  const prefs = (profile && profile.preferences) || { units: 'imperial', theme: 'dark' }
  await updateProfile({ preferences: { ...prefs, aiFood: { ...defaultFoodAiConfig(), ...foodAiDraft } } })
  alert('AI settings saved for food photos and Lifestyle Coach.')
}

async function toggleUnits () {
  const profile = await getProfile()
  const prefs = (profile && profile.preferences) || { units: 'imperial', theme: 'dark' }
  const next = prefs.units === 'metric' ? 'imperial' : 'metric'
  await updateProfile({ preferences: { ...prefs, units: next } })
  // Re-render the current screen so unit-dependent values refresh.
  if (typeof currentTab !== 'undefined' && typeof navigate === 'function') {
    navigate(currentTab)
  } else {
    renderHelp()
  }
}

async function exportCsv () {
  try {
    const rows = await db.measurements.orderBy('date').toArray()
    if (rows.length === 0) {
      alert('No measurements to export yet.')
      return
    }
    const header = ['date', 'weight', 'bodyFat', 'chest', 'bicep', 'forearm', 'waist', 'hips', 'thigh', 'calf', 'notes']
    const data = rows.map(m => [
      m.date,
      m.weight ?? '',
      m.bodyFat ?? '',
      m.chest ?? '',
      m.bicep ?? '',
      m.forearm ?? '',
      m.waist ?? '',
      m.hips ?? '',
      m.thigh ?? '',
      m.calf ?? '',
      m.notes ?? ''
    ])
    const csv = toCsv([header, ...data])
    downloadTextFile(`measurements-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv')
  } catch (error) {
    console.error('CSV export failed:', error)
    alert('Failed to export CSV: ' + error.message)
  }
}