// Shared utilities — loaded first, used by every other module.

/**
 * Escape a value for safe interpolation into innerHTML.
 * All user-controlled strings MUST pass through this before rendering.
 */
function escapeHtml (value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Escape a value for use inside a double-quoted HTML attribute
 * (e.g. data-id="${escapeAttr(v)}"). Used by data-action event
 * delegation attributes rendered into innerHTML.
 */
function escapeAttr (value) {
  return escapeHtml(value)
}

function todayStr (date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isCalendarDay (value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    todayStr(parseCalendarDate(value)) === value
}

function offsetCalendarDay (day, offset) {
  const date = parseCalendarDate(day)
  date.setDate(date.getDate() + offset)
  return todayStr(date)
}

function wellnessId () {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
}

function reportWellnessError (error) {
  console.error('Wellness action failed:', error)
  alert(error.message || 'Could not save your changes. Try again or export a backup.')
}

// ── Units ─────────────────────────────────────────────────────────────
// Weights are stored in pounds (lbs) and lengths in inches (in) internally.
// These helpers convert for display based on the user's preferred units.

const LBS_PER_KG = 2.2046226218
const IN_PER_CM = 0.3937007874

/**
 * Return the current unit system from the profile, defaulting to imperial.
 * Safe to call before the profile is loaded.
 */
function getUnits () {
  try {
    const p = window.__profileCache
    if (p && p.preferences && p.preferences.units) return p.preferences.units
  } catch (e) { /* ignore */ }
  return 'imperial'
}

/**
 * Format a weight value (stored in lbs) for display in the active unit system.
 */
function formatWeight (lbsValue) {
  if (lbsValue === null || lbsValue === undefined || Number.isNaN(Number(lbsValue))) return '—'
  const v = Number(lbsValue)
  if (getUnits() === 'metric') {
    return (v / LBS_PER_KG).toFixed(1) + ' kg'
  }
  return v.toFixed(1) + ' lbs'
}

/**
 * Format a length value (stored in inches) for display in the active unit system.
 */
function formatLength (inValue) {
  if (inValue === null || inValue === undefined || Number.isNaN(Number(inValue))) return '—'
  const v = Number(inValue)
  if (getUnits() === 'metric') {
    return (v / IN_PER_CM).toFixed(1) + ' cm'
  }
  return v.toFixed(1) + ' in'
}

/**
 * Return the unit label for weight in the active unit system.
 */
function weightUnitLabel () {
  return getUnits() === 'metric' ? 'kg' : 'lbs'
}

/**
 * Return the unit label for length in the active unit system.
 */
function lengthUnitLabel () {
  return getUnits() === 'metric' ? 'cm' : 'in'
}

/**
 * Format a number for display, capped at 2 decimal places with trailing
 * zeros stripped (e.g. 422.6478 -> "422.65", 420 -> "420", 52.70 -> "52.7").
 * Use this for any raw number shown in the UI so nothing ever displays more
 * than 2 decimal places.
 */
function formatNum (value) {
  const n = Number(value)
  if (value === null || value === undefined || Number.isNaN(n)) return '—'
  return String(Math.round(n * 100) / 100)
}

/**
 * Convert a stored weight (lbs) to a number in the active display unit.
 */
function toDisplayWeight (lbsValue) {
  if (lbsValue === null || lbsValue === undefined || Number.isNaN(Number(lbsValue))) return null
  const v = Number(lbsValue)
  return getUnits() === 'metric' ? v / LBS_PER_KG : v
}

/**
 * Convert a weight entered in the active display unit back to stored lbs.
 */
function fromDisplayWeight (value) {
  const v = Number(value)
  if (Number.isNaN(v)) return NaN
  return getUnits() === 'metric' ? v * LBS_PER_KG : v
}

/**
 * Convert a stored length (inches) to a number in the active display unit.
 */
function toDisplayLength (inValue) {
  if (inValue === null || inValue === undefined || Number.isNaN(Number(inValue))) return null
  const v = Number(inValue)
  return getUnits() === 'metric' ? v / IN_PER_CM : v
}

/**
 * Convert a length entered in the active display unit back to stored inches.
 */
function fromDisplayLength (value) {
  const v = Number(value)
  if (Number.isNaN(v)) return NaN
  return getUnits() === 'metric' ? v * IN_PER_CM : v
}

/**
 * Format a date as MM/DD/YYYY.
 * Single source of truth — replaces the three conflicting
 * formatDateShort definitions that used to live in
 * measurements.js, photos.js and analytics.js.
 */
function parseCalendarDate (date) {
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return new Date(`${date}T00:00:00`)
  }
  return date instanceof Date ? date : new Date(date)
}

function formatDateShort (date) {
  const d = parseCalendarDate(date)
  if (isNaN(d.getTime())) return ''
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${mm}/${dd}/${d.getFullYear()}`
}

/**
 * Format a date as "Mon DD, YYYY" for headers.
 */
function formatDateLong (date) {
  const d = parseCalendarDate(date)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

/**
 * Downscale + recompress an image file for storage.
 * Keeps the largest side at MAX_EDGE px and encodes as JPEG at the
 * given quality. Returns a Promise<dataUrl>. Files that are already
 * small enough are returned as-is (original data URL).
 */
const IMAGE_MAX_EDGE = 1280
const IMAGE_QUALITY = 0.82

function compressImageFile (file, maxEdge = IMAGE_MAX_EDGE, quality = IMAGE_QUALITY) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read image file'))
    reader.onload = (event) => {
      const originalUrl = event.target.result
      const img = new Image()
      img.onerror = () => {
        // Not decodable as an image — fall back to the original data URL.
        resolve(originalUrl)
      }
      img.onload = () => {
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height))
        if (scale >= 1 && originalUrl.length < 400 * 1024) {
          // Already small enough — no need to re-encode.
          return resolve(originalUrl)
        }
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        try {
          resolve(canvas.toDataURL('image/jpeg', quality))
        } catch (err) {
          resolve(originalUrl)
        }
      }
      img.src = originalUrl
    }
    reader.readAsDataURL(file)
  })
}

/**
 * Read a file as a data URL (no compression).
 */
function readFileAsDataUrl (file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.onload = (event) => resolve(event.target.result)
    reader.readAsDataURL(file)
  })
}

/**
 * Trigger a client-side download of a text file.
 */
function downloadTextFile (filename, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Convert a 2D array of rows into a CSV string, quoting fields as needed.
 */
function toCsv (rows) {
  return rows
    .map(row => row.map(field => {
      const s = String(field ?? '')
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }).join(','))
    .join('\r\n')
}
