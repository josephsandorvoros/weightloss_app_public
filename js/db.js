const db = new Dexie('WeightLossApp')
let seedDataPromise = null

db.version(2).stores({
  profile: '++id',
  exercises: '++id, name, category, wristSafe, source, phase',
  plans: '++id, name, phase',
  workouts: '++id, date, type',
  measurements: '++id, date',
  photos: '++id, date, weekNumber',
  activity: '++id, date, type'
})

db.version(3).stores({
  profile: '++id',
  exercises: '++id, name, category, wristSafe, source, phase',
  plans: '++id, name, phase',
  workouts: '++id, date, type',
  measurements: '++id, date',
  photos: '++id, date, weekNumber',
  activity: '++id, date, type, workoutId'
})

db.version(4).stores({
  profile: '++id',
  exercises: '++id, name, category, wristSafe, source, phase',
  plans: '++id, name, phase',
  workouts: '++id, date, type',
  measurements: '++id, date',
  photos: '++id, date, weekNumber',
  activity: '++id, date, type, workoutId',
  food: '++id, date'
})

db.version(5).stores({
  workouts: '++id, date, type, &playlistDate',
  playlist: 'id, day, completedDate'
})

db.version(6).stores({
  habits: 'id, createdOn',
  habitEntries: 'id, habitId, date, &[habitId+date]',
  coachCheckins: 'id, date',
  healthRecords: 'id, date, kind'
})

const SYNC_TABLES = ['profile', 'exercises', 'plans', 'workouts', 'measurements', 'photos', 'activity', 'food', 'playlist', 'habits', 'habitEntries', 'coachCheckins', 'healthRecords']
const REMOTE_SNAPSHOT_ENDPOINT = '/api/snapshot'
const SYNC_METADATA_KEY = 'tracker-sync-metadata'
const SYNC_CHANGE_KEY = 'tracker-sync-change'

const syncState = {
  initialized: false,
  hooksRegistered: false,
  pushTimer: null,
  pushPromise: null,
  ready: false,
  enabled: typeof window !== 'undefined' && window.location && window.location.protocol !== 'file:'
}

function emptySnapshot () {
  const snapshot = {}
  for (const tableName of SYNC_TABLES) snapshot[tableName] = []
  return snapshot
}

function hasSnapshotData (snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return false
  return SYNC_TABLES.some(tableName => Array.isArray(snapshot[tableName]) && snapshot[tableName].length > 0)
}

async function buildLocalSnapshot () {
  return db.transaction('r', SYNC_TABLES.map(name => db[name]), async () => {
    const entries = await Promise.all(SYNC_TABLES.map(async tableName => {
      return [tableName, await db[tableName].toArray()]
    }))
    return Object.fromEntries(entries)
  })
}

function getSyncMetadata () {
  const raw = localStorage.getItem(SYNC_METADATA_KEY)
  if (!raw) return null
  const metadata = JSON.parse(raw)
  if (!metadata || typeof metadata.updatedAt !== 'string' ||
      !(metadata.changeId === null || typeof metadata.changeId === 'string')) {
    throw new Error('Invalid sync metadata. Export a backup before resetting browser storage.')
  }
  return metadata
}

function showSyncStatus (message = '') {
  let banner = document.getElementById('sync-status')
  if (!banner) {
    banner = document.createElement('div')
    banner.id = 'sync-status'
    banner.className = 'card'
    banner.setAttribute('role', 'status')
    document.getElementById('app').prepend(banner)
  }
  banner.hidden = !message
  banner.innerHTML = message ? `
    <div>${escapeHtml(message)}</div>
    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.5rem;">
      <button class="action-btn" data-action="retry-sync">Retry sync</button>
      <button class="action-btn" data-action="export-json">Export browser backup</button>
      <button class="action-btn" data-action="load-server-copy">Load server copy</button>
    </div>` : ''
}

function markLocalChange () {
  localStorage.setItem(SYNC_CHANGE_KEY, `${Date.now()}-${Math.random()}`)
}

function reportSyncError (error) {
  console.warn('Snapshot sync failed:', error)
  showSyncStatus(`${error.message} Local changes remain in this browser and are not synced. Export a backup before switching devices.`)
}

function scheduleRemoteSnapshotPush (reason = 'auto') {
  if (!syncState.enabled) return
  if (syncState.pushTimer) clearTimeout(syncState.pushTimer)
  syncState.pushTimer = setTimeout(() => {
    syncState.pushTimer = null
    pushSnapshotToServer(reason).catch(reportSyncError)
  }, 800)
}

async function pushSnapshotToServer (reason = 'auto') {
  if (!syncState.enabled) return
  if (syncState.pushPromise) return syncState.pushPromise
  syncState.pushPromise = (async () => {
    if (!syncState.ready) await reconcileRemoteSnapshot()
    // Capture the revision and change marker before reading a consistent snapshot.
    const metadata = getSyncMetadata()
    const changeId = localStorage.getItem(SYNC_CHANGE_KEY)
    if (changeId === metadata.changeId) return
    const snapshot = await buildLocalSnapshot()
    const response = await fetch(REMOTE_SNAPSHOT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snapshot, reason, baseUpdatedAt: metadata.updatedAt })
    })
    if (!response.ok) {
      if (response.status === 409) {
        syncState.ready = false
        throw new Error('Sync conflict: another device updated the server.')
      }
      throw new Error(`Snapshot push failed (${response.status}).`)
    }
    const result = await response.json()
    if (typeof result.updatedAt !== 'string') throw new Error('Invalid sync response.')
    localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify({ updatedAt: result.updatedAt, changeId }))
    showSyncStatus()
  })()
  try {
    await syncState.pushPromise
  } finally {
    syncState.pushPromise = null
  }
  if (localStorage.getItem(SYNC_CHANGE_KEY) !== getSyncMetadata().changeId) {
    scheduleRemoteSnapshotPush('pending-changes')
  }
}

async function fetchSnapshotFromServer () {
  if (!syncState.enabled) return null
  const response = await fetch(REMOTE_SNAPSHOT_ENDPOINT, { cache: 'no-store' })
  if (!response.ok) throw new Error(`Snapshot download failed (${response.status}).`)
  const payload = await response.json()
  if (!payload || typeof payload.updatedAt !== 'string' ||
      !payload.snapshot || typeof payload.snapshot !== 'object' || Array.isArray(payload.snapshot)) {
    throw new Error('Invalid server snapshot.')
  }
  for (const [name, rows] of Object.entries(payload.snapshot)) {
    if (!SYNC_TABLES.includes(name) || !Array.isArray(rows) ||
        rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
      throw new Error(`Invalid server snapshot table: ${name}`)
    }
  }
  return payload
}

async function applySnapshotToLocalDb (snapshot, expectedChangeId) {
  if (!snapshot || typeof snapshot !== 'object') return
  await db.transaction('rw', SYNC_TABLES.map(name => db[name]), async () => {
    Dexie.currentTransaction.isSnapshotHydration = true
    if (localStorage.getItem(SYNC_CHANGE_KEY) !== expectedChangeId) {
      throw new Error('Browser data changed during sync. Retry sync.')
    }
    for (const tableName of SYNC_TABLES) {
      const table = db[tableName]
      const rows = Array.isArray(snapshot[tableName]) ? snapshot[tableName] : []
      await table.clear()
      if (rows.length > 0) {
        await table.bulkAdd(rows)
      }
    }
  })
}

function registerSyncHooks () {
  if (syncState.hooksRegistered) return
  syncState.hooksRegistered = true

  for (const tableName of SYNC_TABLES) {
    const table = db[tableName]
    for (const event of ['creating', 'updating', 'deleting']) {
      table.hook(event, () => {
        if (!Dexie.currentTransaction.isSnapshotHydration) {
          markLocalChange()
          scheduleRemoteSnapshotPush(`${tableName}:${event}`)
        }
      })
    }
  }
}

async function reconcileRemoteSnapshot () {
  const remote = await fetchSnapshotFromServer()
  const metadata = getSyncMetadata()
  const changeId = localStorage.getItem(SYNC_CHANGE_KEY)
  if (metadata && changeId !== metadata.changeId) {
    if (metadata.updatedAt !== remote.updatedAt) {
      throw new Error('Sync conflict: both this browser and the server have changes.')
    }
  } else if (!metadata) {
    const local = await buildLocalSnapshot()
    const normalizedRemote = { ...emptySnapshot(), ...remote.snapshot }
    if (hasSnapshotData(local) && hasSnapshotData(remote.snapshot) && JSON.stringify(local) !== JSON.stringify(normalizedRemote)) {
      throw new Error('Sync needs review: this browser has an older, unverified local copy.')
    }
    if (hasSnapshotData(local) && !hasSnapshotData(remote.snapshot)) {
      markLocalChange()
      localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify({ updatedAt: remote.updatedAt, changeId: null }))
    } else {
      await applySnapshotToLocalDb(remote.snapshot, changeId)
      localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify({ updatedAt: remote.updatedAt, changeId }))
    }
  } else {
    await applySnapshotToLocalDb(remote.snapshot, changeId)
    localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify({ updatedAt: remote.updatedAt, changeId }))
  }
  syncState.ready = true
}

async function retryRemoteSync () {
  try {
    await pushSnapshotToServer('manual-retry')
    showSyncStatus()
  } catch (error) {
    reportSyncError(error)
  }
}

async function loadServerCopy () {
  if (!confirm('Export your browser backup first. Loading the server copy replaces ALL local data, including unsynced edits. Continue?')) return
  if (syncState.pushPromise) {
    alert('A sync is still in progress. Try again after it finishes.')
    return
  }
  try {
    const changeId = localStorage.getItem(SYNC_CHANGE_KEY)
    const remote = await fetchSnapshotFromServer()
    await applySnapshotToLocalDb(remote.snapshot, changeId)
    localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify({ updatedAt: remote.updatedAt, changeId }))
    syncState.ready = true
    showSyncStatus()
    await getProfile()
    navigate(currentTab)
  } catch (error) {
    reportSyncError(error)
  }
}

async function initializeRemoteSyncIfNeeded () {
  if (!syncState.enabled || syncState.initialized) return
  syncState.initialized = true
  registerSyncHooks()

  try {
    await reconcileRemoteSnapshot()
  } catch (error) {
    reportSyncError(error)
  }
  window.addEventListener('online', () => scheduleRemoteSnapshotPush('online'))
}

function defaultMuscleGroupsForCategory (category) {
  const key = String(category || '').toLowerCase()
  if (key === 'upper') return ['upper body']
  if (key === 'lower') return ['lower body']
  if (key === 'core') return ['core']
  if (key === 'cardio') return ['cardio']
  return ['general fitness']
}

function normalizeMuscleGroups (muscleGroups, category) {
  const source = Array.isArray(muscleGroups)
    ? muscleGroups
    : String(muscleGroups || '')
      .split(',')
      .map(part => part.trim())
      .filter(Boolean)

  const cleaned = [...new Set(source.map(group => String(group).trim()).filter(Boolean))]
  return cleaned.length > 0 ? cleaned : defaultMuscleGroupsForCategory(category)
}

async function seedData () {
  if (seedDataPromise) return seedDataPromise

  seedDataPromise = (async () => {
  try {
    await db.open()
    await initializeRemoteSyncIfNeeded()
    const exCount = await db.exercises.count()
    if (exCount === 0 && typeof EXERCISES !== 'undefined') {
      const normalizedExercises = EXERCISES.map(ex => {
        const muscleGroups = normalizeMuscleGroups(ex.muscleGroups, ex.category)
        return {
          ...ex,
          muscleGroups,
          primaryMuscle: ex.primaryMuscle || muscleGroups[0],
          source: ex.source || 'library'
        }
      })
      await db.exercises.bulkAdd(normalizedExercises)
    }

    if (typeof EXERCISES !== 'undefined') {
      const catalogByName = new Map(
        EXERCISES.map(ex => [String(ex.name || '').toLowerCase(), ex])
      )
      const existingExercises = await db.exercises.toArray()
      const existingNames = new Set(existingExercises.map(ex => String(ex.name || '').toLowerCase()))

      const missingCatalogExercises = EXERCISES
        .filter(ex => !existingNames.has(String(ex.name || '').toLowerCase()))
        .map(ex => {
          const muscleGroups = normalizeMuscleGroups(ex.muscleGroups, ex.category)
          return {
            ...ex,
            muscleGroups,
            primaryMuscle: ex.primaryMuscle || muscleGroups[0],
            source: ex.source || 'library'
          }
        })

      if (missingCatalogExercises.length > 0) {
        await db.exercises.bulkAdd(missingCatalogExercises)
      }

      for (const ex of existingExercises) {
        const catalogMatch = catalogByName.get(String(ex.name || '').toLowerCase())
        const muscleGroups = normalizeMuscleGroups(
          catalogMatch?.muscleGroups || ex.muscleGroups,
          ex.category
        )
        const nextPrimaryMuscle = ex.primaryMuscle || catalogMatch?.primaryMuscle || muscleGroups[0]

        const shouldUpdate =
          !Array.isArray(ex.muscleGroups) || ex.muscleGroups.length === 0 ||
          !ex.primaryMuscle || !ex.source

        if (shouldUpdate) {
          await db.exercises.update(ex.id, {
            muscleGroups,
            primaryMuscle: nextPrimaryMuscle,
            source: ex.source || catalogMatch?.source || 'library'
          })
        }
      }
    }

    if (typeof DEFAULT_PLANS === 'undefined') return
    for (const dp of DEFAULT_PLANS) {
      const exists = await db.plans.where('name').equals(dp.name).count()
      if (exists === 0) {
        await db.plans.add(dp)
      }
    }

    scheduleRemoteSnapshotPush('seed-data')
  } catch (error) {
    seedDataPromise = null
    console.error('Failed to seed data:', error)
    throw new Error('Failed to initialize app data')
  }
  })()

  return seedDataPromise
}

async function getProfile () {
  try {
    let profile = await db.profile.toArray()
    if (profile.length === 0) {
      // Use generic defaults, let user set their own values
      const id = await db.profile.add({
        startDate: new Date().toISOString(),
        startingWeight: null,     // Required - must be set by user
        goalWeight: null,         // Required - must be set by user
        height: null,             // Optional
        currentPhase: 1,
        phaseCount: 5,
        preferences: { units: 'imperial', theme: 'dark' }
      })
      profile = await db.profile.toArray()
    }
    const current = profile[0]
    // Cache for synchronous unit lookups and apply the saved theme.
    window.__profileCache = current
    applyTheme(current?.preferences?.theme)
    return current
  } catch (error) {
    console.error('Error getting profile:', error)
    throw new Error('Failed to load profile')
  }
}

/**
 * Apply the saved theme to the document. 'light' sets data-theme="light";
 * anything else (default) uses the dark theme.
 */
function applyTheme (theme) {
  const root = document.documentElement
  if (theme === 'light') {
    root.setAttribute('data-theme', 'light')
  } else {
    root.removeAttribute('data-theme')
  }
}

async function getCurrentPhase () {
  try {
    const p = await getProfile()
    return p?.currentPhase ?? 1
  } catch (error) {
    console.error('Error getting current phase:', error)
    return 1
  }
}

async function updateProfile (updates) {
  try {
    const profile = await getProfile()
    await db.profile.update(profile.id, updates)
    const updated = await getProfile()
    // If preferences changed, refresh the cache and re-apply the theme.
    if (updates.preferences) {
      window.__profileCache = updated
      applyTheme(updated?.preferences?.theme)
    }
    return updated
  } catch (error) {
    console.error('Error updating profile:', error)
    throw new Error('Failed to update profile')
  }
}

async function updatePhaseCount (phaseCount) {
  try {
    const profile = await getProfile()
    const nextPhaseCount = Math.max(1, parseInt(phaseCount) || 1)
    const nextCurrentPhase = Math.min(profile.currentPhase || 1, nextPhaseCount)
    await db.profile.update(profile.id, {
      phaseCount: nextPhaseCount,
      currentPhase: nextCurrentPhase
    })
    return await getProfile()
  } catch (error) {
    console.error('Error updating phase count:', error)
    throw new Error('Failed to update phase count')
  }
}

async function getMaxPlanPhase () {
  try {
    const plans = await db.plans.toArray()
    return plans.reduce((max, plan) => Math.max(max, parseInt(plan.phase) || 0), 0)
  } catch (error) {
    console.error('Failed to get max plan phase:', error)
    return 0
  }
}

function normalizePhaseName (name) {
  return String(name || '').replace(/^Phase\s+\d+\s*:\s*/i, '').trim()
}

async function getPhaseDisplayName (phase) {
  try {
    const plan = await db.plans.where('phase').equals(phase).first()
    if (plan?.name) return normalizePhaseName(plan.name)
    return `Phase ${phase}`
  } catch (error) {
    console.error('Failed to get phase display name:', error)
    return `Phase ${phase}`
  }
}

async function getEffectivePhaseCount () {
  try {
    const profile = await getProfile()
    return Math.max(1, parseInt(profile.phaseCount) || 5)
  } catch (error) {
    console.error('Failed to get effective phase count:', error)
    return 5
  }
}

async function isProfileComplete () {
  try {
    const profile = await getProfile()
    return profile.startingWeight !== null && profile.goalWeight !== null
  } catch (error) {
    return false
  }
}

async function getThisWeekWorkouts () {
  try {
    const now = new Date()
    const startOfWeek = new Date(now)
    startOfWeek.setDate(now.getDate() - now.getDay())
    startOfWeek.setHours(0, 0, 0, 0)
    return await db.workouts
      .where('date')
      .aboveOrEqual(startOfWeek.toISOString())
      .toArray()
  } catch (error) {
    console.error('Failed to get this week workouts:', error)
    return []
  }
}

async function getRecentActivity (limit = 5) {
  try {
    const [workouts, measurements, photos, activities] = await Promise.all([
      db.workouts.toArray(),
      db.measurements.toArray(),
      db.photos.toArray(),
      db.activity.toArray()
    ])

    const feed = []

    for (const workout of workouts) {
      const exerciseNames = Array.isArray(workout.exercises)
        ? workout.exercises.map(ex => ex.name).slice(0, 3).join(', ')
        : ''
      const text = workout.type === 'video'
        ? `Videos: ${workout.videos.length} completed — ${formatNum(workout.duration)} min`
        : (workout.type === 'cardio' || workout.cardioType)
        ? `Cardio: ${workout.cardioType} — ${workout.duration} min${workout.distance ? `, ${workout.distance} mi` : ''}`
        : `Strength: ${exerciseNames}`
      feed.push({
        date: workout.date,
        type: workout.type || (workout.cardioType ? 'cardio' : 'strength'),
        text,
        workoutId: workout.id,
        source: 'workout'
      })
    }

    for (const measurement of measurements) {
      feed.push({
        date: measurement.date,
        type: 'measurement',
        text: `Measurements logged${measurement.weight ? ` (Weight: ${measurement.weight} lbs)` : ''}`,
        source: 'measurement'
      })
    }

    for (const photo of photos) {
      feed.push({
        date: photo.date,
        type: 'photo',
        text: `Progress photo - Week ${photo.weekNumber}`,
        source: 'photo'
      })
    }

    for (const activity of activities) {
      if (activity.workoutId) continue
      if (activity.type === 'workout' || activity.type === 'strength' || activity.type === 'cardio') continue
      if (activity.type === 'food') continue
      feed.push({ ...activity, source: 'activity' })
    }

    // Exclude anything mis-dated in the future (e.g. an accidental date-picker
    // slip) — it would otherwise camp at the top of "recent" forever and hide
    // genuinely recent entries.
    const now = Date.now()
    return feed
      .filter(item => parseCalendarDate(item.date).getTime() <= now)
      .sort((a, b) => parseCalendarDate(b.date).getTime() - parseCalendarDate(a.date).getTime())
      .slice(0, limit)
  } catch (error) {
    console.error('Failed to get recent activity:', error)
    return []
  }
}

async function getLatestMeasurement () {
  try {
    return await db.measurements
      .orderBy('date')
      .reverse()
      .filter(measurement => Number.isFinite(measurement.weight) && measurement.weight > 0)
      .first()
  } catch (error) {
    console.error('Failed to get latest measurement:', error)
    return null
  }
}

// ── Data Export/Import ──

async function exportAllData () {
  try {
    const { activity, ...tables } = await buildLocalSnapshot()
    const data = {
      version: '1.3',
      exportedAt: new Date().toISOString(),
      ...tables,
      activities: activity
    }

    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fitness-backup-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    alert(`Backup created! Workouts, measurements, photos, food, playlist, habits, coach check-ins, and health records with attachments exported. This unencrypted file contains private health information; store it securely.`)
  } catch (error) {
    console.error('Export failed:', error)
    alert('Failed to export data: ' + error.message)
  }
}

function parseBackupData (jsonFile) {
  const data = JSON.parse(jsonFile)
  if (!data || !Array.isArray(data.profile) || !Array.isArray(data.workouts)) {
    throw new Error('Invalid backup file format')
  }
  const snapshot = emptySnapshot()
  for (const name of SYNC_TABLES) {
    const rows = (name === 'activity' ? data.activities ?? data.activity : data[name]) ?? []
    if (!Array.isArray(rows)) throw new Error(`Backup table ${name} must be an array`)
    const ids = new Set()
    for (const row of rows) {
      const validId = ['playlist', 'habits', 'habitEntries', 'coachCheckins', 'healthRecords'].includes(name)
        ? typeof row?.id === 'string' && row.id.length > 0 && row.id.length <= (name === 'playlist' ? 4096 : 2048)
        : Number.isSafeInteger(row?.id) && row.id > 0
      if (!row || typeof row !== 'object' || Array.isArray(row) ||
          !validId || ids.has(row.id)) {
        throw new Error(`Backup table ${name} has an invalid or duplicate record ID`)
      }
      if (name === 'playlist') validatePlaylistRecord(row)
      if (name === 'habits') validateHabit(row)
      if (name === 'habitEntries') validateHabitEntry(row)
      if (name === 'coachCheckins') validateCoachCheckin(row)
      if (name === 'healthRecords') validateHealthRecord(row)
      ids.add(row.id)
    }
    snapshot[name] = rows
  }
  const playlistIds = new Set(snapshot.playlist.filter(row => row.kind === 'list').map(row => row.id))
  if (snapshot.playlist.some(row => row.listId != null && row.listId !== '' && !playlistIds.has(row.listId))) {
    throw new Error('Backup has a video without its playlist.')
  }
  for (const entry of snapshot.habitEntries) {
    if (!snapshot.habits.some(habit => habit.id === entry.habitId)) throw new Error('Backup has a habit check-in without its habit')
  }
  validateHealthAttachmentBudget(snapshot.healthRecords)
  return snapshot
}

async function importData (jsonFile) {
  try {
    const snapshot = parseBackupData(jsonFile)
    const count = Object.values(snapshot).reduce((sum, rows) => sum + rows.length, 0)
    if (!confirm(`Import up to ${count} records? Records that already exist (same id) are skipped, so importing the same backup twice will not create duplicates.`)) {
      return
    }

    let imported = 0
    await db.transaction('rw', SYNC_TABLES.map(name => db[name]), async () => {
      const currentRecords = await db.healthRecords.toArray()
      validateHealthAttachmentBudget([...currentRecords, ...snapshot.healthRecords.filter(record => !currentRecords.some(current => current.id === record.id))])
      const playlistDates = new Set()
      for (const name of SYNC_TABLES) {
        const table = db[name]
        let rows = snapshot[name]
        if (snapshot.playlist.length && (name === 'workouts' || name === 'activity')) {
          rows = rows.filter(row => row.type !== 'video')
        }
        if (name === 'profile') {
          rows = await table.count() ? [] : rows.slice(0, 1)
        }
        const existing = await table.bulkGet(rows.map(row => row.id))
        const missing = rows.filter((row, index) => !existing[index])
        if (missing.length) {
          await table.bulkAdd(missing)
          imported += missing.length
          if (name === 'playlist') {
            for (const video of missing) if (video.completedDate) playlistDates.add(video.completedDate)
          }
        }
      }
      for (const date of playlistDates) await rebuildPlaylistSession(date)
    })
    await getProfile()
    navigate(currentTab)
    try {
      await pushSnapshotToServer('manual-import')
      alert(`Import complete. ${imported} records imported; existing IDs and goals kept.${snapshot.playlist.length ? ' Video sessions rebuilt from playlist progress.' : ''}`)
    } catch (error) {
      reportSyncError(error)
      alert(`Import saved in this browser (${imported} records), but server sync failed: ${error.message}`)
    }
  } catch (error) {
    console.error('Import failed:', error)
    alert('Failed to import data: ' + error.message)
  }
}
