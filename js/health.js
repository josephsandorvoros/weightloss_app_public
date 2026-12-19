const HEALTH_TOPICS = [
  { title: 'Movement that fits your day', category: 'Activity', text: 'Adult activity guidelines describe both aerobic movement and muscle-strengthening activity. Short bouts can count; adapt activity to your abilities and any advice from your clinician.', source: 'CDC / Adult activity guidelines', url: 'https://www.cdc.gov/physical-activity-basics/guidelines/adults.html' },
  { title: 'Sleep and recovery', category: 'Sleep', text: 'Sleep needs vary with age, and sleep quality matters alongside duration. A regular routine may help; persistent sleep problems deserve a conversation with a healthcare professional.', source: 'CDC / About sleep', url: 'https://www.cdc.gov/sleep/about/index.html' },
  { title: 'A varied eating pattern', category: 'Nutrition', text: 'A balanced eating pattern includes a variety of nutrient-dense foods. Individual needs differ, particularly with medical conditions; this library does not set calorie targets or prescribe a diet.', source: 'CDC / Healthy eating', url: 'https://www.cdc.gov/healthy-weight-growth/healthy-eating/index.html' },
  { title: 'Making room for stress', category: 'Wellbeing', text: 'Stress and anxiety can affect daily life in different ways. Small coping routines and support can help; seek professional support when symptoms persist or interfere with everyday activities.', source: 'NIMH / Stress and anxiety', url: 'https://www.nimh.nih.gov/health/publications/so-stressed-out-fact-sheet' },
  { title: 'Understanding lab reports', category: 'Records', text: 'A lab result is only one part of your health picture. Reference ranges and context matter; ask your clinician what a result means for you rather than treating an isolated number as a diagnosis.', source: 'MedlinePlus / Understanding lab results', url: 'https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/' },
  { title: 'Medicines and supplements', category: 'Records', text: 'Keep an up-to-date list to discuss with your clinician or pharmacist, including non-prescription medicines and supplements. Do not start, stop, or change a medicine based on this app.', source: 'MedlinePlus / Drugs, herbs and supplements', url: 'https://medlineplus.gov/druginformation.html' }
]
const HEALTH_KINDS = ['Appointment', 'Medication', 'Allergy', 'Condition', 'Test result', 'Other']
const HEALTH_FILE_LIMIT = 2 * 1024 * 1024
const HEALTH_ATTACHMENT_BUDGET = 12 * 1024 * 1024
let healthView = 'learn'
let healthSearch = ''
let healthDraft = null
let healthFilesPending = false

function validateHealthAttachment (file) {
  const extensions = { 'application/pdf': /\.pdf$/i, 'image/png': /\.png$/i, 'image/jpeg': /\.jpe?g$/i, 'image/webp': /\.webp$/i }
  if (!file || typeof file.name !== 'string' || file.name.length > 160 || /[/\\\x00-\x1f\x7f]/.test(file.name) ||
      typeof file.type !== 'string' || !Object.hasOwn(extensions, file.type) || !extensions[file.type].test(file.name) || !Number.isSafeInteger(file.size) || file.size < 1 || file.size > HEALTH_FILE_LIMIT ||
      typeof file.dataUrl !== 'string' || file.dataUrl.length > HEALTH_FILE_LIMIT * 1.4) {
    throw new Error('Use PDF, PNG, JPEG or WebP files up to 2 MB each, with matching file extensions.')
  }
  const prefix = `data:${file.type};base64,`
  if (!file.dataUrl.startsWith(prefix)) throw new Error('Attachment content does not match its file type.')
  const encoded = file.dataUrl.slice(prefix.length)
  if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) throw new Error('Attachment data is damaged.')
  let bytes
  try { bytes = atob(encoded) } catch { throw new Error('Attachment data is damaged.') }
  const starts = signature => signature.every((value, index) => bytes.charCodeAt(index) === value)
  const valid = file.type === 'application/pdf' ? bytes.startsWith('%PDF-') :
    file.type === 'image/png' ? starts([137, 80, 78, 71, 13, 10, 26, 10]) :
      file.type === 'image/jpeg' ? starts([255, 216, 255]) : bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP'
  if (bytes.length !== file.size || !valid) throw new Error('Attachment is damaged or is not the selected file type.')
}

function validateHealthRecord (record) {
  if (!record || typeof record.id !== 'string' || !record.id || !HEALTH_KINDS.includes(record.kind) ||
      !isCalendarDay(record.date) || typeof record.title !== 'string' || !record.title.trim() || record.title.length > 120 ||
      typeof record.provider !== 'string' || record.provider.length > 120 || typeof record.notes !== 'string' || record.notes.length > 10000 ||
      !Array.isArray(record.attachments) || record.attachments.length > 2) throw new Error('Invalid health record. Add a title, date and record type; keep notes within 10,000 characters and attach at most two files.')
  record.attachments.forEach(validateHealthAttachment)
}

function validateHealthAttachmentBudget (records) {
  const bytes = records.reduce((sum, record) => sum + record.attachments.reduce((total, file) => total + file.size, 0), 0)
  if (bytes > HEALTH_ATTACHMENT_BUDGET) throw new Error('Health attachments exceed the 12 MB total limit. Keep a secure backup before removing older attachments.')
}

function healthMatches (record, query) {
  return [record.title, record.kind, record.provider, record.notes, ...(record.attachments || []).map(file => file.name)]
    .some(value => String(value || '').toLocaleLowerCase().includes(query.toLocaleLowerCase()))
}

function renderHealthForm () {
  const record = healthDraft || { title: '', date: todayStr(), kind: 'Appointment', provider: '', notes: '', attachments: [] }
  return `<section class="card"><h2 class="card-title">${healthDraft?.id ? 'Edit record' : 'Add a health record'}</h2><form id="health-record-form" class="wellness-form" data-submit="save-health-record">
    <div class="wellness-fields"><label>Title<input name="title" required maxlength="120" value="${escapeAttr(record.title)}" placeholder="Appointment, medicine or report"></label><label>Record date<input name="date" type="date" required value="${escapeAttr(record.date)}"></label></div>
    <div class="wellness-fields"><label>Type<select name="kind">${HEALTH_KINDS.map(kind => `<option ${kind === record.kind ? 'selected' : ''}>${kind}</option>`).join('')}</select></label><label>Clinician or provider (optional)<input name="provider" maxlength="120" value="${escapeAttr(record.provider)}"></label></div>
    <label>Notes<textarea name="notes" rows="4" maxlength="10000" placeholder="Keep the original wording, dates, units and reference ranges. This app does not interpret results or advise medicine changes.">${escapeHtml(record.notes)}</textarea></label>
    <label>Attachments<input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" multiple data-change="health-files" ${healthFilesPending ? 'disabled' : ''}></label>
    <p class="wellness-muted">PDF, PNG, JPEG or WebP. Two files per record, 2 MB per file, 12 MB total. Files are stored as supplied, not scanned or interpreted. Only open documents you trust.</p>
    <div>${record.attachments.map((file, index) => `<div class="wellness-heading"><span>${escapeHtml(file.name)} / ${formatNum(file.size / 1024)} KB</span><button type="button" class="icon-btn" data-action="remove-health-attachment" data-index="${index}" aria-label="Remove ${escapeAttr(file.name)}">${appIcon('close')}</button></div>`).join('')}</div>
    <div class="wellness-inline"><button class="action-btn accent" type="submit" ${healthFilesPending ? 'disabled' : ''}>${healthFilesPending ? 'Reading attachments...' : 'Save record'}</button>${healthDraft ? '<button class="action-btn" type="button" data-action="cancel-health-edit">Cancel</button>' : ''}</div>
  </form></section>`
}

async function renderHealthResults () {
  const el = document.getElementById('health-results')
  if (!el) return
  try {
    if (healthView === 'learn') {
      const topics = HEALTH_TOPICS.filter(topic => [topic.title, topic.category, topic.text].some(value => value.toLocaleLowerCase().includes(healthSearch.toLocaleLowerCase())))
      el.innerHTML = topics.length ? topics.map(topic => `<article class="card"><div class="page-kicker">${topic.category}</div><h2 class="wellness-title">${topic.title}</h2><p>${topic.text}</p><a href="${topic.url}" target="_blank" rel="noopener noreferrer">${topic.source}</a><p class="wellness-muted">Source checked December 7, 2026. Open the source for current guidance.</p></article>`).join('') : '<p class="card">No topics match. Try sleep, activity, nutrition, stress, lab reports, or medicines.</p>'
    } else {
      const records = (await db.healthRecords.toArray()).filter(record => healthMatches(record, healthSearch)).sort((a, b) => b.date.localeCompare(a.date))
      if (healthView !== 'records') return
      el.innerHTML = records.length ? records.map(record => `<article class="card"><div class="wellness-heading"><span class="page-kicker">${escapeHtml(record.kind)} / ${escapeHtml(formatDateShort(record.date))}</span><div class="wellness-inline"><button class="icon-btn" data-action="edit-health-record" data-id="${escapeAttr(record.id)}" aria-label="Edit ${escapeAttr(record.title)}">${appIcon('edit')}</button><button class="icon-btn" data-action="delete-health-record" data-id="${escapeAttr(record.id)}" aria-label="Delete ${escapeAttr(record.title)}">${appIcon('close')}</button></div></div><h2 class="wellness-title">${escapeHtml(record.title)}</h2>${record.provider ? `<p class="wellness-muted">${escapeHtml(record.provider)}</p>` : ''}<p class="wellness-notes">${escapeHtml(record.notes)}</p><div class="wellness-inline">${record.attachments.map((file, index) => `<button class="action-btn" data-action="download-health-attachment" data-id="${escapeAttr(record.id)}" data-index="${index}">${appIcon('save')} ${escapeHtml(file.name)}</button>`).join('')}</div></article>`).join('') : '<p class="card">No matching records. Add an entry above, or change your search.</p>'
    }
  } catch (error) {
    console.error('Health content could not load:', error)
    el.innerHTML = `<p class="card" role="alert">Could not load health content. ${escapeHtml(error.message)}</p>`
  }
}

async function renderHealth () {
  const el = document.getElementById('screen-health')
  el.innerHTML = `<div class="page-header"><div class="page-kicker">Knowledge and your own records</div><h1>Health info</h1><p class="subtitle">Education, not personalized coaching or medical advice.</p></div>
    <div class="wellness-inline wellness-tabs" role="group" aria-label="Health sections"><button class="action-btn ${healthView === 'learn' ? 'accent' : ''}" data-action="health-view" data-view="learn" aria-pressed="${healthView === 'learn'}">Learn</button><button class="action-btn ${healthView === 'records' ? 'accent' : ''}" data-action="health-view" data-view="records" aria-pressed="${healthView === 'records'}">My records</button></div>
    ${healthView === 'records' ? `<section class="card privacy-notice"><h2 class="card-title">Private health information</h2><p>This is a personal organizer, not a medical-record vault or a provider's official record. Records and attachments are unencrypted in this browser, server sync and JSON backups. Use a trusted device and secure connection; protect exported backups.</p><p>Records and attachments are never included in coaching or AI requests. Deleting a record also deletes its attachments after sync, but does not remove copies from old backups.</p></section><div id="health-form">${renderHealthForm()}</div>` : '<p class="card wellness-muted">General educational summaries from public-health sources. These pages do not use your records, interpret test results, or diagnose conditions. Discuss personal decisions with your healthcare professional; seek urgent care for urgent symptoms.</p>'}
    <label class="wellness-search">Search ${healthView === 'learn' ? 'topics' : 'records'}<input type="search" data-input="health-search" value="${escapeAttr(healthSearch)}" placeholder="${healthView === 'learn' ? 'Sleep, food, activity, lab reports...' : 'Title, provider, notes or filename...'}"></label>
    <div id="health-results" class="wellness-cards"></div>`
  await renderHealthResults()
}

function captureHealthDraft () {
  const form = document.getElementById('health-record-form')
  if (!form) return
  const values = new FormData(form)
  healthDraft = { ...healthDraft, title: String(values.get('title')).trim(), date: String(values.get('date')), kind: String(values.get('kind')), provider: String(values.get('provider')).trim(), notes: String(values.get('notes')).trim(), attachments: healthDraft?.attachments || [] }
}

async function addHealthFiles (input) {
  if (healthFilesPending) return reportWellnessError(new Error('Wait for the selected files to finish loading.'))
  healthFilesPending = true
  input.disabled = true
  const saveButton = document.querySelector('#health-record-form [type="submit"]')
  if (saveButton) saveButton.disabled = true
  try {
    captureHealthDraft()
    const draft = healthDraft
    const files = Array.from(input.files)
    if (files.length + healthDraft.attachments.length > 2) throw new Error('A record can have at most two attachments.')
    const additions = await Promise.all(files.map(file => new Promise((resolve, reject) => {
      if (file.size > HEALTH_FILE_LIMIT) return reject(new Error('Each attachment must be 2 MB or smaller.'))
      const reader = new FileReader()
      reader.onerror = () => reject(new Error('The selected file could not be read.'))
      reader.onabort = () => reject(new Error('Attachment reading was interrupted. Select the file again.'))
      reader.onload = () => resolve({ name: file.name, type: file.type, size: file.size, dataUrl: reader.result })
      reader.readAsDataURL(file)
    })))
    additions.forEach(validateHealthAttachment)
    if (healthDraft !== draft || currentTab !== 'health' || healthView !== 'records') throw new Error('The record changed while files loaded. Select the attachments again on the intended record.')
    captureHealthDraft()
    healthDraft.attachments.push(...additions)
    document.getElementById('health-form').innerHTML = renderHealthForm()
  } catch (error) { reportWellnessError(error) } finally {
    healthFilesPending = false
    input.disabled = false
    document.querySelectorAll('#health-record-form [type="submit"], #health-record-form [type="file"]').forEach(control => {
      control.disabled = false
      if (control.type === 'submit') control.textContent = 'Save record'
    })
  }
}

async function saveHealthRecord (event) {
  event.preventDefault()
  try {
    if (healthFilesPending) throw new Error('Wait for the selected files to finish loading before saving.')
    captureHealthDraft()
    const record = { ...healthDraft, id: healthDraft.id || wellnessId() }
    validateHealthRecord(record)
    await db.transaction('rw', db.healthRecords, async () => {
      const records = await db.healthRecords.toArray()
      validateHealthAttachmentBudget([...records.filter(current => current.id !== record.id), record])
      await db.healthRecords.put(record)
    })
    healthDraft = null
    await renderHealth()
  } catch (error) { reportWellnessError(error) }
}

async function editHealthRecord (id) {
  try {
    const record = await db.healthRecords.get(id)
    if (!record) throw new Error('This record no longer exists.')
    healthDraft = record
    document.getElementById('health-form').innerHTML = renderHealthForm()
    document.querySelector('#health-record-form input').focus()
  } catch (error) { reportWellnessError(error) }
}

async function deleteHealthRecord (id) {
  if (!confirm('Delete this health record and its attachments? Old backups will still contain their copies.')) return
  try {
    await db.healthRecords.delete(id)
    if (healthDraft?.id === id) healthDraft = null
    await renderHealth()
  } catch (error) { reportWellnessError(error) }
}

async function downloadHealthAttachment (id, index) {
  try {
    const record = await db.healthRecords.get(id)
    const file = record?.attachments[index]
    validateHealthAttachment(file)
    const bytes = Uint8Array.from(atob(file.dataUrl.split(',')[1]), value => value.charCodeAt(0))
    const url = URL.createObjectURL(new Blob([bytes], { type: file.type }))
    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (error) { reportWellnessError(error) }
}
