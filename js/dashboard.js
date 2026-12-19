const PHASE_NAMES = ['', 'Foundation', 'Build', 'Intensify', 'Advance', 'Master']
const PHASE_COLORS = ['', 'var(--green)', 'var(--blue)', 'var(--orange)', 'var(--accent)', 'var(--red)']
const PHASE_TARGET_WEEKS = [0, 13, 26, 26, 26, 26]

function formatDate (iso) {
  const d = parseCalendarDate(iso)
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  return `${months[d.getMonth()]} ${d.getDate()}`
}

function timeAgo (iso) {
  const diff = Date.now() - parseCalendarDate(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return formatDate(iso)
}

function activityIcon (type) {
  const map = { workout: 'workout', strength: 'workout', cardio: 'activity', video: 'video', measurement: 'measure', photo: 'photos', profile: 'profile' }
  return appIcon(map[type] || 'activity')
}

function phaseLabel (phase) {
  return PHASE_NAMES[phase] || `Phase ${phase}`
}

function formatLbs1 (value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return Number(value).toFixed(1)
}

async function getDashboardPhaseLabel (phase) {
  const label = await getPhaseDisplayName(phase)
  return label || phaseLabel(phase)
}

function renderDashboardWeightTrend (measurements) {
  const weights = measurements
    .filter(m => Number.isFinite(m.weight) && m.weight > 0 && typeof m.date === 'string' && Number.isFinite(parseCalendarDate(m.date).getTime()))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-30)
  if (weights.length < 2) {
    return '<p class="trend-empty">Log at least two weight measurements to see your trend.</p>'
  }
  const values = weights.map(m => m.weight)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = Math.max(max - min, 1)
  const points = weights.map((m, i) => `${8 + i / (weights.length - 1) * 584},${54 - (m.weight - (max + min) / 2) / range * 72}`)
  return `
    <svg class="dashboard-trend" viewBox="0 0 600 108" role="img" aria-label="Weight trend across your latest ${weights.length} recorded check-ins">
      <title>${escapeHtml(formatWeight(weights[0].weight))} to ${escapeHtml(formatWeight(weights.at(-1).weight))}</title>
      <path class="trend-grid" d="M0 18H600 M0 54H600 M0 90H600"/>
      <polyline points="${points.join(' ')}"/>
    </svg>
    <div class="trend-dates"><span>${formatDateShort(weights[0].date)}</span><span>${formatDateShort(weights.at(-1).date)}</span></div>
  `
}

function renderDashboardWeek (workouts, now = new Date()) {
  const start = new Date(now)
  start.setDate(start.getDate() - start.getDay())
  const completed = new Set(workouts.map(workout => todayStr(parseCalendarDate(workout.date))))
  return `<div class="dashboard-week">${Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    const done = completed.has(todayStr(date))
    const today = todayStr(date) === todayStr(now)
    return `<div class="week-day ${done ? 'done' : ''} ${today ? 'today' : ''}" ${today ? 'aria-current="date"' : ''}>
      <span>${['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][index]}</span>
      <span class="week-day-date" aria-label="${formatDateLong(date)}${done ? ', workout logged' : ''}">${done ? '&#10003;' : date.getDate()}</span>
    </div>`
  }).join('')}</div>`
}

async function renderDashboard () {
  const el = document.getElementById('screen-dashboard')
  try {
    const profile = await getProfile()
    const latestMeasurement = await getLatestMeasurement()
    const thisWeek = await getThisWeekWorkouts()
    const recent = await getRecentActivity(8)
    const effectivePhaseCount = await getEffectivePhaseCount()
    const currentPhaseLabel = await getDashboardPhaseLabel(profile.currentPhase)
    const measurements = await db.measurements.toArray()
    const timedMinutes = thisWeek
      .filter(workout => ['cardio', 'video'].includes(workout.type) && Number.isFinite(workout.duration) && workout.duration > 0)
      .reduce((sum, workout) => sum + workout.duration, 0)

    // Check if profile is incomplete
    const profileIncomplete = !profile.startingWeight || !profile.goalWeight

    const phase = profile.currentPhase
    const weeklyTarget = phase <= 2 ? 5 : 6
    const workoutsDone = thisWeek.length
    const weekProgress = Math.min(workoutsDone / weeklyTarget * 100, 100)

    const currentWeight = latestMeasurement ? latestMeasurement.weight : profile.startingWeight
    const totalLoss = profile.startingWeight ? (profile.startingWeight - currentWeight) : 0
    const remaining = profile.goalWeight && currentWeight ? Math.max(0, currentWeight - profile.goalWeight) : 0
    const safeLoss = Math.max(0, totalLoss)
    const currentWeightText = formatWeight(currentWeight)
    const totalLossText = formatWeight(safeLoss)
    const remainingText = formatWeight(remaining)
    const goalWeightText = formatWeight(profile.goalWeight)
    const pctComplete = (profile.startingWeight && profile.goalWeight && currentWeight)
      ? Math.max(0, Math.min(((profile.startingWeight - currentWeight) / Math.max(1, profile.startingWeight - profile.goalWeight)) * 100, 100))
      : 0

    el.innerHTML = `
      <header class="horizon-banner">
        <div>
          <div class="page-kicker">Phase ${phase} of ${effectivePhaseCount} / ${escapeHtml(currentPhaseLabel)}</div>
          <h1>Find your rhythm.<br>See how far you have come.</h1>
          <p>Your training, meals, and progress. One day at a time.</p>
        </div>
        <div id="banner-environment" class="banner-environment">${renderWeatherBanner()}</div>
      </header>

      ${profileIncomplete ? `
        <div class="card goals-prompt">
          <div class="card-title">Start with your goals</div>
          <p>Set your starting and goal weights in Measurements to see your progress.</p>
          <button class="action-btn accent" data-action="navigate" data-tab="measurements">Set goals</button>
        </div>
      ` : ''}

      <div class="dashboard-grid">
      ${await renderDashboardHabits()}
      <div class="card weight-card">
        <div class="card-title">Your weight trend</div>
        <div class="weight-headline">
          <div class="dashboard-value">${currentWeightText}</div>
          ${!profileIncomplete ? `<span class="dashboard-pill">${totalLossText} down</span>` : ''}
        </div>
        ${renderDashboardWeightTrend(measurements)}
        ${!profileIncomplete ? `
          <div class="weight-goals"><span>Start / ${formatWeight(profile.startingWeight)}</span><span>Goal / ${goalWeightText}</span></div>
          <progress class="dashboard-progress" value="${pctComplete}" max="100" aria-label="Weight goal progress">${Math.round(pctComplete)}%</progress>
          <p class="dashboard-hint">${remainingText} to goal / ${Math.round(pctComplete)}% of the way</p>
        ` : `
          <div style="color:var(--text-muted);font-size:0.85rem;padding:1rem 0;text-align:center;">
            Set starting and goal weights to see progress tracking
          </div>
        `}
      </div>

      <div class="card weekly-card">
        <div class="weight-headline"><h2>Your week, gently moving.</h2><span class="dashboard-pill">${formatNum(timedMinutes)} min</span></div>
        <div class="weekly-total"><span class="dashboard-value">${workoutsDone}</span> of ${weeklyTarget} workouts</div>
        ${renderDashboardWeek(thisWeek)}
        <progress class="dashboard-progress" value="${weekProgress}" max="100" aria-label="Weekly workout target">${Math.round(weekProgress)}%</progress>
        <p class="dashboard-hint">Strength, cardio, and video sessions. Minutes cover cardio and videos.</p>
      </div>

      <div class="home-actions">
        ${[
          ['workout', 'workout', 'Strength, cardio & video', 'Log a workout and review your history'],
          ['food', 'food', 'A clearer picture of your meals', 'Photo estimates, manual entries, and macros'],
          ['measurements', 'measure', 'Progress beyond the scale', 'Measurements, goals, and your weight history']
        ].map(([tab, icon, title, detail]) => `
          <button class="home-action" data-action="navigate" data-tab="${tab}">
            ${appIcon(icon)}<strong>${title}</strong><span>${detail}</span>
          </button>
        `).join('')}
      </div>

      <div class="card phase-card">
        <div class="card-title">Your training plan</div>
        <h2>${escapeHtml(currentPhaseLabel)}</h2>
        <p class="dashboard-hint">Phase ${phase} of ${effectivePhaseCount}</p>
        <div class="phase-track">
          ${Array.from({ length: effectivePhaseCount }, (_, i) => i + 1).map(p => `
            <div class="phase-dot ${p < phase ? 'active' : ''} ${p === phase ? 'current' : ''}"></div>
          `).join('')}
        </div>
        <button class="action-btn" data-action="navigate" data-tab="plans">View plans & phases</button>
        <button class="action-btn playlist-entry" data-action="navigate" data-tab="playlist">${appIcon('video')} Workout playlist <span>Find your next video</span></button>
      </div>

      <div class="card recent-activity-card">
        <div class="card-title">Recent Activity</div>
        ${recent.length === 0 ? `
          <div style="text-align:center;padding:1rem 0;color:var(--text-muted);font-size:0.85rem;">
            No activity yet. Start by logging a workout!
          </div>
        ` : `
          <ul class="activity-list">
            ${recent.map(a => `
              <li class="activity-item">
                <span class="activity-icon">${activityIcon(a.type)}</span>
                <span class="activity-text">${escapeHtml(a.text)}</span>
                <span class="activity-time">${timeAgo(a.date)}</span>
              </li>
            `).join('')}
          </ul>
        `}
      </div>
      </div>

      <button class="action-btn" data-action="navigate" data-tab="help" style="width:100%;margin-top:0.25rem;border-color:var(--accent-dim);color:var(--accent);font-weight:600;">
        Help & How To
      </button>
    `
  } catch (e) {
    console.error('Dashboard error:', e)
    el.innerHTML = `<div class="card" style="text-align:center;padding:2rem;color:var(--text-muted);"><div>${appIcon('warning')}</div><div style="margin-top:0.5rem;">Could not load dashboard.</div><div style="font-size:0.8rem;margin-top:0.25rem;">${escapeHtml(e.message)}</div></div>`
  }
}
