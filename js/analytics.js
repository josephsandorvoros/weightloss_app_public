async function renderAnalytics () {
  const el = document.getElementById('screen-analytics')
  try {
  const profile = await getProfile()
  const measurements = await db.measurements.orderBy('date').toArray()
  const workouts = await db.workouts.toArray()
  const latestMeas = measurements[measurements.length - 1]
  const latestWeight = measurements.findLast(m => Number.isFinite(m.weight) && m.weight > 0)?.weight

  const profileComplete = Number.isFinite(profile?.startingWeight) && Number.isFinite(profile?.goalWeight) && profile.startingWeight > 0 && profile.goalWeight > 0
  const currentWeight = latestWeight ?? (profileComplete ? profile.startingWeight : null)
  const totalWeightLost = profileComplete && currentWeight != null ? profile.startingWeight - currentWeight : null
  const pctComplete = profileComplete && totalWeightLost != null
    ? Math.max(0, Math.min((totalWeightLost / (profile.startingWeight - profile.goalWeight)) * 100, 100))
    : 0

  const firstMeas = measurements[0]
  const totalInchesLost = calcTotalInchesLost(firstMeas, latestMeas)
  const measChanges = calcMeasChanges(firstMeas, latestMeas)

  const { totalLifted, byCategory, byExercise } = calcLiftingStats(workouts)
  const strengthCount = workouts.filter(w => w.type === 'strength').length
  const cardioCount = workouts.filter(w => w.type === 'cardio').length
  const totalWorkouts = workouts.length
  const videoSessions = workouts.filter(w => w.type === 'video')
  const videoMinutes = videoSessions.reduce((sum, workout) => sum + workout.duration, 0)

  const weeklyData = calcWeeklyConsistency(workouts)

  el.innerHTML = `
    <div class="page-header">
      <h1>Stats</h1>
      <div class="subtitle">Your progress at a glance</div>
    </div>

    <!-- Summary row -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin-bottom:0.75rem;">
      <div class="stat-block accent"><div class="value">${totalWeightLost != null ? (totalWeightLost > 0 ? '-' : '') + formatNum(totalWeightLost) : '—'}</div><div class="label">Lbs Lost</div></div>
      <div class="stat-block green"><div class="value">${totalWorkouts}</div><div class="label">Workouts</div></div>
      <div class="stat-block blue"><div class="value">${formatLbs(totalLifted)}</div><div class="label">Total Lifted</div></div>
      <div class="stat-block orange"><div class="value">${totalInchesLost > 0 ? '-' : ''}${totalInchesLost.toFixed(1)}</div><div class="label">Inches Lost</div></div>
    </div>

    ${videoSessions.length ? `
      <div class="card">
        <div class="card-title">Video training</div>
        <div>${videoSessions.length} daily session${videoSessions.length === 1 ? '' : 's'} · ${videoSessions.reduce((sum, workout) => sum + workout.videos.length, 0)} videos · ${formatNum(videoMinutes)} min</div>
        <div class="subtitle">Included in workout totals and weekly consistency.</div>
      </div>
    ` : ''}

    <!-- Goal progress -->
    ${profileComplete ? `
    <div class="card">
      <div class="card-title">Goal Progress — ${Math.round(pctComplete)}%</div>
      <div style="height:12px;background:var(--border);border-radius:6px;overflow:hidden;">
        <div style="height:100%;width:${pctComplete}%;background:linear-gradient(90deg,var(--green),var(--accent));border-radius:6px;transition:width 0.5s;"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-muted);margin-top:0.35rem;">
        <span>${formatNum(profile.startingWeight)} lbs start</span>
        <span>${formatNum(profile.goalWeight)} lbs goal</span>
      </div>
    </div>
    ` : `
    <div class="card" style="text-align:center;color:var(--text-muted);font-size:0.85rem;">
      Set your starting and goal weight in Measurements to see goal progress.
    </div>
    `}

    <!-- Weight over time -->
    ${measurements.length > 1 ? `
      <div class="card">
        <div class="card-title">Weight Over Time</div>
        ${renderWeightChart(measurements)}
      </div>
    ` : ''}

    <!-- Body measurement changes -->
    ${measChanges.length > 0 ? `
      <div class="card">
        <div class="card-title">Body Measurements ${firstMeas ? `(first vs latest)` : ''}</div>
        ${measChanges.map(m => `
          <div style="margin-bottom:0.5rem;">
            <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:0.15rem;">
              <span>${m.label}</span>
              <span style="color:${m.change <= 0 ? 'var(--green)' : 'var(--red)'};font-weight:600;">
                ${m.change === 0 ? '—' : (m.change < 0 ? '-' : '+') + Math.abs(m.change).toFixed(1) + ' ' + m.unit}
              </span>
            </div>
            <div style="height:6px;background:var(--border);border-radius:3px;">
              <div style="height:100%;width:${m.pct}%;background:${m.change <= 0 ? 'var(--green)' : 'var(--red)'};border-radius:3px;${m.change < 0 ? '' : ''}"></div>
            </div>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <!-- Lifting volume by muscle group -->
    ${Object.keys(byCategory).length > 0 ? `
      <div class="card">
        <div class="card-title">Volume by Muscle Group</div>
        ${['upper','lower','core'].filter(g => byCategory[g]).map(g => {
          const total = Object.values(byCategory).reduce((s, v) => s + v, 0)
          const pct = (byCategory[g] / total) * 100
          return `
            <div style="margin-bottom:0.35rem;">
              <div style="display:flex;justify-content:space-between;font-size:0.8rem;">
                <span style="text-transform:capitalize;">${g}</span>
                <span style="color:var(--text-muted);">${formatLbs(byCategory[g])}</span>
              </div>
              <div style="height:6px;background:var(--border);border-radius:3px;">
                <div style="height:100%;width:${pct}%;background:${g === 'upper' ? 'var(--blue)' : g === 'lower' ? 'var(--green)' : 'var(--orange)'};border-radius:3px;"></div>
              </div>
            </div>
          `
        }).join('')}
      </div>
    ` : ''}

    <!-- Top exercises -->
    ${Object.keys(byExercise).length > 0 ? `
      <div class="card">
        <div class="card-title">Top Exercises by Volume</div>
        ${Object.entries(byExercise).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, vol]) => `
          <div style="display:flex;justify-content:space-between;font-size:0.8rem;padding:0.25rem 0;border-bottom:1px solid var(--border);">
            <span>${escapeHtml(name)}</span>
            <span style="color:var(--accent);font-weight:600;">${formatLbs(vol)}</span>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <!-- Workout weekly consistency -->
    ${weeklyData.length > 0 ? `
      <div class="card">
        <div class="card-title">Weekly Workouts (last 8 weeks)</div>
        <div style="display:flex;gap:0.35rem;align-items:end;height:80px;">
          ${weeklyData.map(w => {
            const h = Math.min((w.count / 7) * 100, 100)
            return `
              <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;">
                <div style="font-size:0.6rem;color:var(--text-muted);">${w.count}</div>
                <div style="width:100%;height:${h}%;background:${w.count >= 5 ? 'var(--green)' : 'var(--orange)'};border-radius:3px 3px 0 0;min-height:4px;"></div>
                <div style="font-size:0.55rem;color:var(--text-muted);">${w.label}</div>
              </div>
            `
          }).join('')}
        </div>
      </div>
    ` : ''}

    <!-- Empty state -->
    ${totalWorkouts === 0 && measurements.length === 0 ? `
      <div style="text-align:center;padding:3rem 1rem;color:var(--text-muted);">
        <div style="margin-bottom:0.5rem;">${appIcon('analytics')}</div>
        <div style="font-size:1.1rem;margin-bottom:0.25rem;">No data yet</div>
        <div style="font-size:0.85rem;">Log workouts and measurements to see stats here.</div>
      </div>
    ` : ''}
  `
  } catch (e) {
    console.error('Analytics error:', e)
    el.innerHTML = `<div class="card" style="text-align:center;padding:2rem;color:var(--text-muted);"><div>${appIcon('warning')}</div><div style="margin-top:0.5rem;">Could not load stats.</div><div style="font-size:0.8rem;margin-top:0.25rem;">${escapeHtml(e.message)}</div></div>`
  }
}

// ── Helpers ──

function renderWeightChart (measurements) {
  const weights = measurements.map(m => ({ date: m.date, val: m.weight })).filter(m => m.val)
  if (weights.length < 2) return ''
  const max = Math.max(...weights.map(w => w.val))
  const min = Math.min(...weights.map(w => w.val))
  const range = max - min || 1
  return weights.map((w, i) => `
    <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.25rem;font-size:0.75rem;">
      <span style="flex:0 0 5rem;white-space:nowrap;color:var(--text-muted);">${formatDateShort(w.date)}</span>
      <div style="flex:1;height:16px;background:var(--surface-alt);border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${((w.val - min) / range) * 100}%;background:linear-gradient(90deg,var(--accent-dim),var(--accent));border-radius:4px;"></div>
      </div>
      <span style="width:3rem;text-align:right;font-weight:600;">${formatNum(w.val)}</span>
    </div>
  `).reverse().join('')
}

function calcTotalInchesLost (first, latest) {
  if (!first || !latest) return 0
  const keys = ['chest', 'bicep', 'forearm', 'waist', 'hips', 'thigh', 'calf']
  let total = 0
  for (const k of keys) {
    if (first[k] != null && latest[k] != null) {
      total += Math.max(0, first[k] - latest[k])
    }
  }
  return total
}

function calcMeasChanges (first, latest) {
  if (!first || !latest) return []
  const fields = [
    { key: 'weight', label: 'Weight', unit: 'lbs' },
    { key: 'bodyFat', label: 'Body Fat', unit: '%' },
    { key: 'chest', label: 'Chest', unit: 'in' },
    { key: 'bicep', label: 'Bicep', unit: 'in' },
    { key: 'forearm', label: 'Forearm', unit: 'in' },
    { key: 'waist', label: 'Waist', unit: 'in' },
    { key: 'hips', label: 'Hips', unit: 'in' },
    { key: 'thigh', label: 'Thigh', unit: 'in' },
    { key: 'calf', label: 'Calf', unit: 'in' }
  ]
  const maxChange = Math.max(...fields.map(f => {
    if (first[f.key] == null || latest[f.key] == null) return 0
    return Math.abs(latest[f.key] - first[f.key])
  }), 1)
  return fields.map(f => {
    if (first[f.key] == null || latest[f.key] == null) return null
    const change = latest[f.key] - first[f.key]
    return {
      ...f,
      change: Math.round(change * 10) / 10,
      pct: (Math.abs(change) / maxChange) * 100
    }
  }).filter(Boolean)
}

function calcLiftingStats (workouts) {
  const strength = workouts.filter(w => w.type === 'strength')
  let totalLifted = 0
  const byCategory = {}
  const byExercise = {}
  for (const w of strength) {
    if (!w.exercises) continue
    for (const ex of w.exercises) {
      let exVol = 0
      for (const s of (ex.sets || [])) {
        const vol = (s.reps || 0) * (s.weight || 0)
        exVol += vol
        totalLifted += vol
      }
      const cat = ex.category || 'other'
      byCategory[cat] = (byCategory[cat] || 0) + exVol
      byExercise[ex.name] = (byExercise[ex.name] || 0) + exVol
    }
  }
  return { totalLifted, byCategory, byExercise }
}

function calcWeeklyConsistency (workouts) {
  const weeks = []
  const now = new Date()
  for (let i = 7; i >= 0; i--) {
    const end = new Date(now)
    end.setDate(end.getDate() - (i * 7) + (6 - end.getDay()))
    end.setHours(23, 59, 59, 999)
    const start = new Date(end)
    start.setDate(end.getDate() - 6)
    start.setHours(0, 0, 0, 0)
    const count = workouts.filter(w => {
      const d = new Date(w.date)
      return d >= start && d <= end
    }).length
    weeks.push({
      label: i === 0 ? 'now' : `${i}w`,
      count
    })
  }
  return weeks.slice(-8)
}

function formatLbs (n) {
  if (n >= 1000) return (n / 1000).toFixed(1) + 'k'
  return Math.round(n).toLocaleString()
}
