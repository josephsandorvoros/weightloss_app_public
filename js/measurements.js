const MEASURE_FIELDS = [
  { key: 'weight', label: 'Weight', unit: 'lbs', suffix: 'lbs' },
  { key: 'bodyFat', label: 'Body Fat', unit: '%', suffix: '%' },
  { key: 'chest', label: 'Chest', unit: 'in', suffix: 'in' },
  { key: 'bicep', label: 'Bicep', unit: 'in', suffix: 'in' },
  { key: 'forearm', label: 'Forearm', unit: 'in', suffix: 'in' },
  { key: 'waist', label: 'Waist', unit: 'in', suffix: 'in' },
  { key: 'hips', label: 'Hips', unit: 'in', suffix: 'in' },
  { key: 'thigh', label: 'Thigh', unit: 'in', suffix: 'in' },
  { key: 'calf', label: 'Calf', unit: 'in', suffix: 'in' }
]

// Display unit label for a measurement field, based on the active unit system.
function displayUnitFor (key) {
  if (key === 'weight') return weightUnitLabel()
  if (key === 'bodyFat') return '%'
  return lengthUnitLabel()
}

// Format a stored measurement value (lbs / in / %) for display in the active unit system.
function formatMeasureValue (key, value) {
  if (value === null || value === undefined || value === '') return '—'
  if (key === 'weight') return formatWeight(value)
  if (key === 'bodyFat') return Number(value).toFixed(1) + '%'
  return formatLength(value)
}

async function renderMeasurements () {
  const el = document.getElementById('screen-measurements')
  const latest = await db.measurements.orderBy('date').reverse().first()
  const all = await db.measurements.orderBy('date').reverse().toArray()
  const profile = await getProfile()
  const sw = toDisplayWeight(profile.startingWeight)
  const gw = toDisplayWeight(profile.goalWeight)
  const startingWeightText = sw != null ? sw.toFixed(1) : ''
  const goalWeightText = gw != null ? gw.toFixed(1) : ''
  const heightText = profile.height !== null && profile.height !== undefined
    ? Number(profile.height).toFixed(1)
    : ''
  const latestWeight = (await getLatestMeasurement())?.weight ?? profile.startingWeight
  // BMI is defined in kg/m². Weight is stored in lbs, so convert first.
  const bmi = (profile.height && profile.height > 0 && latestWeight != null)
    ? (latestWeight * 0.45359237) / Math.pow(profile.height / 100, 2)
    : null

  el.innerHTML = `
    <div class="page-header">
      <h1>Measurements</h1>
      <div class="subtitle">Track your body stats & goals</div>
    </div>

    <div class="card">
      <div class="card-title" style="cursor:pointer;" data-action="toggle-profile-edit">
        ${appIcon('settings')} Goals <span id="profile-edit-toggle" style="font-size:0.7rem;color:var(--text-muted);">${appIcon('chevron-down')}</span>
      </div>
      <div id="profile-edit-form" style="display:none;padding:0.5rem 0;border-top:1px solid var(--border);padding-top:0.5rem;margin-top:0.5rem;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
          <div>
            <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Starting Weight (${weightUnitLabel()})</label>
            <input type="number" id="profile-starting" step="0.1" value="${startingWeightText}" placeholder="Enter starting weight" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
          </div>
          <div>
            <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Goal Weight (${weightUnitLabel()})</label>
            <input type="number" id="profile-goal" step="0.1" value="${goalWeightText}" placeholder="Enter goal weight" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
          </div>
          <div>
            <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Height (cm)</label>
            <input type="number" id="profile-height" min="100" max="250" step="0.5" value="${heightText}" placeholder="e.g. 178" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
          </div>
        </div>
        <button data-action="save-profile" style="width:100%;margin-top:0.5rem;background:var(--accent);color:var(--on-accent);border:none;border-radius:var(--radius);padding:0.5rem;cursor:pointer;font-family:inherit;font-size:0.85rem;font-weight:600;">Save Goals</button>
      </div>
      ${profile.startingWeight && profile.goalWeight ? `
        <div style="display:flex;justify-content:space-between;font-size:0.85rem;color:var(--text-muted);">
          <span>Start: ${startingWeightText} ${weightUnitLabel()}</span>
          <span>${appIcon('arrow-right')}</span>
          <span>Goal: ${goalWeightText} ${weightUnitLabel()}</span>
          ${bmi != null ? `<span>BMI: ${bmi.toFixed(1)}</span>` : ''}
        </div>
      ` : `
        <div style="font-size:0.85rem;color:var(--text-muted);padding:0.5rem 0;">Set your starting and goal weights to get started</div>
      `}
    </div>

    ${latest ? `
      <div class="card">
        <div class="card-title">Latest — ${formatDateShort(latest.date)}</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem;">
          ${MEASURE_FIELDS.map(f => `
            <div style="background:var(--surface-alt);border-radius:var(--radius);padding:0.4rem;text-align:center;">
              <div style="font-size:0.9rem;font-weight:700;color:${f.key === 'weight' ? 'var(--accent)' : 'var(--text)'};">${formatMeasureValue(f.key, latest[f.key])}</div>
              <div style="font-size:0.6rem;color:var(--text-muted);text-transform:uppercase;">${f.label}</div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <div class="card">
      <div class="card-title">Log New</div>
      <form data-submit="save-measurement" style="display:flex;flex-direction:column;gap:0.5rem;">
        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Date</label>
          <input type="date" id="meas-date" value="${todayStr()}" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
          ${MEASURE_FIELDS.map(f => `
            <div>
              <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.15rem;">${f.label} (${displayUnitFor(f.key)})</label>
              <input type="number" id="meas-${f.key}" step="0.1" min="0" placeholder="—" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.4rem;font-size:0.85rem;font-family:inherit;">
            </div>
          `).join('')}
        </div>
        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.15rem;">Notes</label>
          <input type="text" id="meas-notes" placeholder="How are you feeling?" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.4rem;font-size:0.85rem;font-family:inherit;">
        </div>
        <button type="submit" class="action-btn accent" style="font-weight:600;">${appIcon('save')} Save Measurements</button>
      </form>
    </div>

    ${all.length > 0 ? `
      <div class="card">
        <div class="card-title">History (${all.length})</div>
        <div style="overflow-x:auto;">
          <table style="width:100%;font-size:0.75rem;border-collapse:collapse;">
            <thead>
              <tr style="color:var(--text-muted);">
                <th style="text-align:left;padding:0.3rem 0.25rem;border-bottom:1px solid var(--border);">Date</th>
                ${MEASURE_FIELDS.map(f => `<th style="text-align:right;padding:0.3rem 0.25rem;border-bottom:1px solid var(--border);">${f.label}</th>`).join('')}
                <th style="padding:0.3rem 0.25rem;border-bottom:1px solid var(--border);"></th>
              </tr>
            </thead>
            <tbody>
              ${all.map(m => `
                <tr>
                  <td style="padding:0.3rem 0.25rem;border-bottom:1px solid var(--border);color:var(--text-muted);">${formatDateShort(m.date)}</td>
                  ${MEASURE_FIELDS.map(f => `<td style="text-align:right;padding:0.3rem 0.25rem;border-bottom:1px solid var(--border);${f.key === 'weight' ? 'font-weight:700;color:var(--accent);' : ''}">${formatMeasureValue(f.key, m[f.key])}</td>`).join('')}
                  <td style="text-align:right;padding:0.3rem 0.25rem;border-bottom:1px solid var(--border);">
                    <button class="icon-btn" data-action="delete-measurement" data-id="${m.id}" aria-label="Delete measurement">${appIcon('close')}</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : '<div style="text-align:center;padding:2rem 0;color:var(--text-muted);">No measurements logged yet.</div>'}
  `
}

async function saveMeasurement (e) {
  e.preventDefault()

  const dateStr = document.getElementById('meas-date').value
  const date = new Date(dateStr)

  // Validate date
  if (isNaN(date.getTime())) {
    alert('Invalid date')
    return
  }

  // Validate at least one measurement is provided
  let hasData = false
  const entry = { date: dateStr }

  for (const f of MEASURE_FIELDS) {
    const val = document.getElementById(`meas-${f.key}`).value
    if (val === '' || val === null) continue

    const entered = parseFloat(val)
    if (isNaN(entered)) {
      alert(`${f.label} must be a number`)
      document.getElementById(`meas-${f.key}`).focus()
      return
    }

    // Convert the entered value (display unit) back to the stored unit (lbs / in / %).
    let stored
    if (f.key === 'weight') stored = fromDisplayWeight(entered)
    else if (f.key === 'bodyFat') stored = entered
    else stored = fromDisplayLength(entered)

    // Define realistic ranges in stored units (lbs / in / %).
    const ranges = {
      weight: [50, 500],
      bodyFat: [0, 60],
      chest: [1, 120],
      bicep: [1, 60],
      forearm: [1, 40],
      waist: [1, 120],
      hips: [1, 120],
      thigh: [1, 80],
      calf: [1, 50]
    }

    if (isNaN(stored) || stored < ranges[f.key][0] || stored > ranges[f.key][1]) {
      alert(`${f.label} is out of range (${ranges[f.key][0]}–${ranges[f.key][1]} ${f.unit})`)
      document.getElementById(`meas-${f.key}`).focus()
      return
    }

    entry[f.key] = parseFloat(stored.toFixed(1))
    hasData = true
  }

  if (!hasData) {
    alert('Please enter at least one measurement')
    return
  }

  entry.notes = document.getElementById('meas-notes').value.trim().slice(0, 200)

  try {
    await db.measurements.add(entry)
    await db.activity.add({
      date: new Date().toISOString(),
      type: 'measurement',
      text: `Measurements logged${entry.weight ? ' (Weight: ' + entry.weight + ' lbs)' : ''}`
    })
    document.querySelector('form').reset()
    renderMeasurements()
    alert('Measurements saved!')
  } catch (error) {
    console.error('Failed to save measurement:', error)
    alert('Failed to save measurement: ' + error.message)
  }
}

let profileEditVisible = false
function toggleProfileEdit () {
  profileEditVisible = !profileEditVisible
  const form = document.getElementById('profile-edit-form')
  const toggle = document.getElementById('profile-edit-toggle')
  if (form) {
    form.style.display = profileEditVisible ? 'block' : 'none'
    if (toggle) toggle.innerHTML = appIcon(profileEditVisible ? 'chevron-up' : 'chevron-down')
  }
}

async function saveProfile () {
  const startingEntered = parseFloat(document.getElementById('profile-starting').value)
  const goalEntered = parseFloat(document.getElementById('profile-goal').value)
  const heightRaw = document.getElementById('profile-height').value.trim()
  const height = heightRaw === '' ? null : parseFloat(heightRaw)

  // Convert entered weights (display unit) to stored lbs.
  const startingWeight = fromDisplayWeight(startingEntered)
  const goalWeight = fromDisplayWeight(goalEntered)
  const startingWeightRounded = Math.round(startingWeight * 10) / 10
  const goalWeightRounded = Math.round(goalWeight * 10) / 10
  const heightRounded = height !== null ? Math.round(height * 10) / 10 : null

  // Validate inputs (ranges are in stored lbs).
  if (isNaN(startingWeight) || startingWeight < 50 || startingWeight > 500) {
    alert(`Starting weight must be between 50 and 500 ${weightUnitLabel()}`)
    return
  }
  if (isNaN(goalWeight) || goalWeight < 50 || goalWeight > 500) {
    alert(`Goal weight must be between 50 and 500 ${weightUnitLabel()}`)
    return
  }
  if (goalWeightRounded >= startingWeightRounded) {
    alert('Goal weight must be less than starting weight')
    return
  }
  if (height !== null && (isNaN(height) || height < 100 || height > 250)) {
    alert('Height must be between 100 and 250 cm')
    return
  }

  try {
    await updateProfile({ startingWeight: startingWeightRounded, goalWeight: goalWeightRounded, height: heightRounded })
    alert('Goals saved!')
    profileEditVisible = false
    renderMeasurements()
    // Refresh dashboard if visible
    if (currentTab === 'dashboard') renderDashboard()
  } catch (error) {
    console.error('Failed to save profile:', error)
    alert('Failed to save goals: ' + error.message)
  }
}

async function deleteMeasurement (id) {
  if (!confirm('Delete this measurement entry?')) return
  try {
    await db.measurements.delete(id)
    await db.activity.add({
      date: new Date().toISOString(),
      type: 'measurement',
      text: 'Measurement entry deleted'
    })
    renderMeasurements()
  } catch (error) {
    console.error('Failed to delete measurement:', error)
    alert('Failed to delete measurement: ' + error.message)
  }
}
