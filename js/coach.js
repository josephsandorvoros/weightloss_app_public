let coachDate = ''
const COACH_AI_CACHE_KEY = 'tracker-coach-ai-result'
const coachAiState = { cached: null, answer: '', message: '', configured: false, pending: false, queued: false, timer: null, initialized: false }

function validateCoachCheckin (entry) {
  if (!entry || !isCalendarDay(entry.date) || entry.id !== entry.date || entry.date > todayStr() ||
      !(entry.sleepHours === null || (Number.isFinite(entry.sleepHours) && entry.sleepHours >= 0 && entry.sleepHours <= 24)) ||
      ![1, 2, 3, 4, 5].includes(entry.energy) || ![1, 2, 3, 4, 5].includes(entry.stress) ||
      typeof entry.note !== 'string' || entry.note.length > 2000) throw new Error('Choose a valid past or current date, energy and stress levels from 1 to 5, and optional sleep from 0 to 24 hours.')
}

async function getCoachContext (today = todayStr()) {
  const [habits, entries, workouts, meals, checkins] = await Promise.all([
    db.habits.toArray(), db.habitEntries.toArray(), db.workouts.toArray(), db.food.toArray(), db.coachCheckins.toArray()
  ])
  const start = offsetCalendarDay(today, -6)
  const inWindow = value => {
    const date = todayStr(parseCalendarDate(value))
    return date >= start && date <= today
  }
  const active = habits.filter(habit => !habit.archivedOn && habit.createdOn <= today)
  const completed = new Set(entries.map(entry => entry.id))
  let opportunities = 0
  let completions = 0
  for (const habit of active) {
    for (let date = start; date <= today; date = offsetCalendarDay(date, 1)) {
      if (date < habit.createdOn) continue
      opportunities++
      if (completed.has(`${habit.id}:${date}`)) completions++
    }
  }
  const recentWorkouts = workouts.filter(row => inWindow(row.date))
  const recentCheckins = checkins.filter(row => inWindow(row.date)).sort((a, b) => b.date.localeCompare(a.date))
  const latest = recentCheckins[0]
  return {
    days: 7, activeHabits: active.length, habitCompletions: completions, habitOpportunities: opportunities,
    workoutDays: new Set(recentWorkouts.map(row => todayStr(parseCalendarDate(row.date)))).size,
    workoutSessions: recentWorkouts.length,
    timedWorkoutMinutes: Math.round(recentWorkouts.filter(row => ['cardio', 'video'].includes(row.type) && Number.isFinite(row.duration) && row.duration > 0).reduce((sum, row) => sum + row.duration, 0) * 100) / 100,
    mealLogDays: new Set(meals.filter(row => inWindow(row.date)).map(row => todayStr(parseCalendarDate(row.date)))).size,
    checkInDays: recentCheckins.length,
    latestSleepHours: latest?.sleepHours ?? null, latestEnergy: latest?.energy ?? null, latestStress: latest?.stress ?? null
  }
}

function localCoachSuggestions (context) {
  const tips = []
  if (!context.checkInDays) tips.push({ title: 'Start with how today feels', text: 'Add a check-in below to give these suggestions more context. Nothing here assumes missing logs mean you skipped an activity.', reason: 'No check-ins recorded in the last seven days.', topic: 'Sleep' })
  if ((context.latestEnergy !== null && context.latestEnergy <= 2) || (context.latestSleepHours !== null && context.latestSleepHours < 7)) tips.push({ title: 'Make today manageable', text: 'Consider a lighter plan and one small wind-down step tonight. Adjust activity to how you feel; persistent fatigue or sleep concerns are worth discussing with a clinician.', reason: `Latest check-in: energy ${context.latestEnergy ?? 'not recorded'}/5; sleep ${context.latestSleepHours ?? 'not recorded'} hours.`, topic: 'Sleep' })
  if (context.latestStress !== null && context.latestStress >= 4) tips.push({ title: 'Create a little breathing room', text: 'Choose one non-essential task to postpone, or take a short quiet pause. Reach out for support if stress feels persistent or overwhelming.', reason: `Latest recorded stress: ${context.latestStress}/5.`, topic: 'stress' })
  tips.push(context.activeHabits ? {
    title: 'Choose one easy next action', text: context.habitCompletions < context.habitOpportunities ? 'Pick one unchecked habit and make its first step smaller. A missed day does not undo earlier effort.' : 'Your active habits are checked in for the eligible days so far. Keep the routine manageable rather than automatically adding more.',
    reason: `${context.habitCompletions} of ${context.habitOpportunities} eligible daily check-ins across ${context.activeHabits} active habits.`, topic: 'Wellbeing'
  } : { title: 'Give one small action a home', text: 'Add a daily habit with a clear cue, such as a short comfortable walk after lunch. Start with something realistic for you.', reason: 'No active custom habits yet.', topic: 'Activity' })
  tips.push(context.workoutDays ? {
    title: 'Leave room for recovery', text: 'Look over your recent sessions and choose a manageable next step. Logged cardio/video minutes are not a complete measure of your activity or exercise intensity.',
    reason: `${context.workoutSessions} sessions on ${context.workoutDays} days; ${context.timedWorkoutMinutes} cardio/video minutes logged in the last seven days.`, topic: 'Activity'
  } : { title: 'Plan a comfortable movement break', text: 'If it fits your abilities and any clinician advice, consider a short movement break. Log sessions you want to track; an empty log is not evidence that you were inactive.', reason: 'No workouts logged in the last seven days.', topic: 'Activity' })
  tips.push({ title: 'Use food logs for reflection', text: context.mealLogDays ? 'Review one logged meal for variety, enjoyment and how it fit your day. These suggestions do not set a calorie deficit or judge individual foods.' : 'If meal logging is useful for you, start with one meal rather than trying to capture everything.', reason: `Meals logged on ${context.mealLogDays} of the last seven days.`, topic: 'Nutrition' })
  return tips.slice(0, 4)
}

async function readCoachAiConfig () {
  const profile = await getProfile()
  const config = profile?.preferences?.aiFood || {}
  return { baseUrl: config.baseUrl || '', model: config.model || '', apiKey: config.apiKey || '' }
}

async function getCoachAiInput () {
  const [summary, config] = await Promise.all([getCoachContext(), readCoachAiConfig()])
  return { summary, config, key: JSON.stringify({ date: todayStr(), summary, baseUrl: config.baseUrl, model: config.model }) }
}

function renderCoachAiOutput () {
  return `${coachAiState.message ? `<p role="status" class="wellness-muted">${escapeHtml(coachAiState.message)}</p>` : ''}
    ${coachAiState.answer ? `<div class="coach-answer"><h3>Your AI suggestions</h3><p class="wellness-muted">Updated ${escapeHtml(new Date(coachAiState.cached.updatedAt).toLocaleString())}. May be inaccurate; not medical advice.</p><p class="wellness-notes">${escapeHtml(coachAiState.answer)}</p></div>` : ''}`
}

function updateCoachAiOutput () {
  const output = document.getElementById('coach-ai-output')
  if (output) output.innerHTML = renderCoachAiOutput()
  const button = document.getElementById('refresh-coach-ai')
  if (button) button.disabled = coachAiState.pending || !coachAiState.configured
}

function scheduleCoachAi () {
  clearTimeout(coachAiState.timer)
  coachAiState.timer = setTimeout(refreshCoachAi, 1500)
}

function initCoachAi () {
  if (coachAiState.initialized) return
  coachAiState.initialized = true
  try {
    const saved = localStorage.getItem(COACH_AI_CACHE_KEY)
    if (saved) {
      const cached = JSON.parse(saved)
      if (!cached || typeof cached.key !== 'string' || typeof cached.answer !== 'string' ||
          !cached.answer.trim() || cached.answer.length > 6000 || typeof cached.updatedAt !== 'string' || !Number.isFinite(Date.parse(cached.updatedAt))) {
        throw new Error('Invalid saved AI suggestions.')
      }
      coachAiState.cached = cached
    }
  } catch (error) {
    console.warn('Saved coach suggestions could not load:', error)
    coachAiState.message = 'Saved AI suggestions could not load. The coach will request fresh advice.'
  }
  Dexie.liveQuery(getCoachAiInput).subscribe({
    next: () => scheduleCoachAi(),
    error: error => {
      console.warn('Background coach could not read logs:', error)
      coachAiState.message = 'Background coaching could not read your logs. Reload the app to retry. On-device suggestions still work.'
      updateCoachAiOutput()
    }
  })
  window.addEventListener('online', scheduleCoachAi)
  window.addEventListener('focus', scheduleCoachAi)
}

async function renderCoach () {
  const el = document.getElementById('screen-coach')
  el.innerHTML = '<div class="card" role="status">Loading your logged activity...</div>'
  try {
    const [context, checkins, config] = await Promise.all([getCoachContext(), db.coachCheckins.toArray(), readCoachAiConfig()])
    const date = coachDate || todayStr()
    const checkin = checkins.find(row => row.date === date)
    const configured = Boolean(config.baseUrl && config.model)
    el.innerHTML = `<div class="page-header"><div class="page-kicker">Practical support, not a prescription</div><h1>Lifestyle coach</h1><p class="subtitle">Your last seven days of logged habits, movement, meals and check-ins.</p></div>
      <p class="card wellness-muted">The on-device suggestions below use simple rules. AI advice appears separately in Automatic AI coach below. Neither is a diagnosis or treatment plan. Health records, medications, attachments and personal notes are not used. Missing logs do not prove that an activity did not happen.</p>
      <div class="wellness-cards">${localCoachSuggestions(context).map(tip => `<article class="card"><h2 class="wellness-title">${tip.title}</h2><p>${tip.text}</p><p class="wellness-muted">Based on / ${escapeHtml(tip.reason)}</p><button class="action-btn" data-action="health-topic" data-topic="${escapeAttr(tip.topic)}">Read general guidance</button></article>`).join('')}</div>
      <section class="card"><h2 class="card-title">Daily check-in</h2><form class="wellness-form" data-submit="save-coach-checkin">
        <div class="wellness-fields"><label>Date<input name="date" type="date" required max="${todayStr()}" value="${date}" data-change="coach-date"></label><label>Sleep (hours, optional)<input name="sleepHours" type="number" min="0" max="24" step="0.25" value="${checkin?.sleepHours ?? ''}"></label></div>
        <div class="wellness-fields"><label>Energy<select name="energy" required><option value="">Choose...</option>${['Very low', 'Low', 'Okay', 'Good', 'High'].map((label, index) => `<option value="${index + 1}" ${checkin?.energy === index + 1 ? 'selected' : ''}>${index + 1} / ${label}</option>`).join('')}</select></label><label>Stress<select name="stress" required><option value="">Choose...</option>${['Very low', 'Low', 'Moderate', 'High', 'Very high'].map((label, index) => `<option value="${index + 1}" ${checkin?.stress === index + 1 ? 'selected' : ''}>${index + 1} / ${label}</option>`).join('')}</select></label></div>
        <label>Private note (optional, never sent to AI)<textarea name="note" rows="3" maxlength="2000">${escapeHtml(checkin?.note || '')}</textarea></label>
        <button class="action-btn accent" type="submit">${checkin ? 'Update check-in' : 'Save check-in'}</button>
      </form></section>
      <section class="card"><h2 class="card-title">Recent check-ins</h2>${checkins.length ? checkins.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14).map(row => `<div class="habit-row"><span>${escapeHtml(formatDateShort(row.date))}<small class="wellness-muted">Energy ${row.energy}/5 / stress ${row.stress}/5 / sleep ${row.sleepHours ?? 'not recorded'}</small></span><div class="wellness-inline"><button class="action-btn" data-action="edit-coach-checkin" data-date="${row.date}">Edit</button><button class="icon-btn" data-action="delete-coach-checkin" data-date="${row.date}" aria-label="Delete check-in ${row.date}">${appIcon('close')}</button></div></div>`).join('') : '<p class="wellness-muted">No check-ins yet. Save one above to begin.</p>'}</section>
      <section class="card"><h2 class="card-title">Automatic AI coach</h2><p>Get up to three practical suggestions about routines, recovery and manageable next steps. While this app is open, your AI coach updates in the background when your seven-day summary changes, even when you are on another page. Unchanged advice is reused rather than repeatedly contacting the model.</p>
        <p class="wellness-muted">Uses the shared AI settings from Help &amp; settings. Only numeric habit totals, workout frequency and cardio/video minutes, meal-logging days, and your latest sleep, energy and stress ratings are sent. No names, habit names, meal contents, weights, notes, images or health records. Coaching still requires a private/local endpoint; public/cloud destinations and redirects are blocked.</p>
        ${!configured ? '<p class="wellness-muted">Set an AI endpoint and model in Help &amp; settings first. On-device suggestions still work without AI.</p>' : ''}
        <div class="wellness-inline"><button id="refresh-coach-ai" class="action-btn" data-action="refresh-coach-ai" ${coachAiState.pending || !configured ? 'disabled' : ''}>Refresh advice</button><button class="action-btn" data-action="navigate" data-tab="help">AI settings</button></div>
        <div id="coach-ai-output" aria-live="polite">${renderCoachAiOutput()}</div>
      </section>`
    scheduleCoachAi()
  } catch (error) {
    console.error('Coach could not load:', error)
    el.innerHTML = `<div class="card" role="alert">Could not load coach. ${escapeHtml(error.message)}</div>`
  }
}

async function saveCoachCheckin (event) {
  event.preventDefault()
  try {
    const values = new FormData(event.target)
    const date = String(values.get('date'))
    const entry = { id: date, date, sleepHours: values.get('sleepHours') === '' ? null : Number(values.get('sleepHours')), energy: Number(values.get('energy')), stress: Number(values.get('stress')), note: String(values.get('note')).trim() }
    validateCoachCheckin(entry)
    await db.coachCheckins.put(entry)
    coachDate = date
    await renderCoach()
  } catch (error) { reportWellnessError(error) }
}

async function deleteCoachCheckin (date) {
  if (!confirm('Delete this daily check-in?')) return
  try {
    await db.coachCheckins.delete(date)
    await renderCoach()
  } catch (error) { reportWellnessError(error) }
}

async function refreshCoachAi (force = false) {
  clearTimeout(coachAiState.timer)
  coachAiState.timer = null
  if (coachAiState.pending) {
    coachAiState.queued = true
    return
  }
  coachAiState.pending = true
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45000)
  try {
    const { summary, config, key } = await getCoachAiInput()
    coachAiState.answer = ''
    coachAiState.configured = Boolean(config.baseUrl && config.model)
    if (!coachAiState.configured) {
      coachAiState.message = 'Set an AI endpoint and model in Help & settings to enable automatic coaching.'
      return
    }
    if (!force && coachAiState.cached?.key === key) {
      coachAiState.answer = coachAiState.cached.answer
      coachAiState.message = 'Up to date. Advice is reused until your daily summary or AI endpoint/model changes.'
      return
    }
    coachAiState.message = 'Updating your advice in the background...'
    updateCoachAiOutput()
    const response = await fetch('/api/coach', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ summary, aiConfig: config }), signal: controller.signal })
    const result = await response.json()
    if (!response.ok) throw new Error(result.error || `Local AI request failed (${response.status}).`)
    if (typeof result.suggestion !== 'string' || !result.suggestion.trim() || result.suggestion.length > 6000) throw new Error('The local model returned an invalid suggestion.')
    const latest = await getCoachAiInput()
    if (latest.key !== key || ['baseUrl', 'model', 'apiKey'].some(field => latest.config[field] !== config[field])) {
      coachAiState.queued = true
      coachAiState.message = 'Your summary or AI settings changed. Updating the advice again...'
      return
    }
    coachAiState.cached = { key, answer: result.suggestion.trim(), updatedAt: new Date().toISOString() }
    coachAiState.answer = coachAiState.cached.answer
    coachAiState.message = 'Up to date. Suggestions are saved only in this browser, not in your health records.'
    try {
      localStorage.setItem(COACH_AI_CACHE_KEY, JSON.stringify(coachAiState.cached))
    } catch (error) {
      console.warn('Coach suggestions could not be saved:', error)
      coachAiState.message = 'Advice is ready, but could not be saved in this browser. Reloading may request it again.'
    }
  } catch (error) {
    console.warn('Local coach request failed:', error)
    coachAiState.message = `Local AI is unavailable. ${error.name === 'AbortError' ? 'The request timed out.' : error.message} Your on-device suggestions still work.`
  } finally {
    clearTimeout(timer)
    coachAiState.pending = false
    updateCoachAiOutput()
    if (coachAiState.queued) {
      coachAiState.queued = false
      scheduleCoachAi()
    }
  }
}
