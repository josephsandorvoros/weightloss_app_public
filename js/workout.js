let workoutMode = 'strength'
let currentExercises = []
let nextSetId = 0
let preLoadedCardio = []

function genId () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }

function getDefaultMuscleGroupsByCategory (category) {
  const key = String(category || '').toLowerCase()
  if (key === 'upper') return ['upper body']
  if (key === 'lower') return ['lower body']
  if (key === 'core') return ['core']
  if (key === 'cardio') return ['cardio']
  return ['general fitness']
}

function parseMuscleGroupsInput (rawValue, category) {
  const parsed = String(rawValue || '')
    .split(',')
    .map(part => part.trim().toLowerCase())
    .filter(Boolean)
  const unique = [...new Set(parsed)]
  return unique.length > 0 ? unique : getDefaultMuscleGroupsByCategory(category)
}

async function renderWorkout () {
  const el = document.getElementById('screen-workout')
  const exercises = await db.exercises.orderBy('name').toArray()

  el.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div>
          <h1>Log Workout</h1>
          <div class="subtitle">Record your training</div>
        </div>
        ${currentExercises.length > 0 || preLoadedCardio.length > 0 ? `<button data-action="cancel-workout" style="background:none;border:none;color:var(--red);font-size:0.85rem;cursor:pointer;padding:0.25rem 0.5rem;">Cancel</button>` : ''}
      </div>
    </div>

    <button class="action-btn playlist-entry" data-action="navigate" data-tab="playlist">
      ${appIcon('video')} Workout playlist <span>Watch, finish, track</span>
    </button>

    <div class="card">
      <div class="card-title">Workout Date</div>
      <input type="date" id="workout-date" value="${todayStr()}" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
    </div>

    ${preLoadedCardio.length > 0 ? `
      <div style="background:var(--surface-alt);border:1px solid var(--border);border-radius:var(--radius);padding:0.75rem;margin-bottom:0.75rem;font-size:0.85rem;">
        <div style="font-weight:600;margin-bottom:0.25rem;color:var(--accent);">${appIcon('activity')} Cardio from plan</div>
        ${preLoadedCardio.map(c => `<div style="color:var(--text-muted);">${escapeHtml(c.name)} — ${c.targetReps} min — log below in Cardio mode</div>`).join('')}
      </div>
    ` : ''}

    <div class="card">
      <div class="card-title">Workout Type</div>
      <div style="display:flex;gap:0.5rem;">
        <button class="action-btn" style="flex:1;border-color:var(--accent-dim);color:var(--accent);" data-mode="strength" data-action="set-workout-mode">${appIcon('workout')} Strength</button>
        <button class="action-btn" style="flex:1" data-mode="cardio" data-action="set-workout-mode">${appIcon('activity')} Cardio</button>
      </div>
    </div>

    <div id="workout-strength-form">
      <div class="card">
        <div class="card-title">Exercises</div>
        <div id="exercise-list">
          ${currentExercises.length === 0 ? `<div style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0;">No exercises added yet. Select one below.</div>` : ''}
        </div>
        <div style="display:flex;gap:0.5rem;margin-top:0.75rem;">
          <select id="exercise-select" style="flex:1;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
            <option value="">— Select exercise —</option>
            ${exercises.map(e => `
              <option value="${escapeAttr(e.name)}" data-category="${escapeAttr(e.category)}" data-wristsafe="${e.wristSafe}" data-musclegroups="${escapeAttr((Array.isArray(e.muscleGroups) ? e.muscleGroups : getDefaultMuscleGroupsByCategory(e.category)).join('|'))}">${escapeHtml(e.name)}</option>
            `).join('')}
          </select>
          <button class="action-btn" data-action="add-exercise" style="padding:0.5rem 0.75rem;white-space:nowrap;">+ Add</button>
        </div>
        <button class="action-btn" style="width:100%;margin-top:0.5rem;border-color:var(--accent-dim);color:var(--accent);" data-action="show-custom-exercise">+ Add Custom Exercise</button>
      </div>

      <div class="card">
        <div class="card-title">Notes</div>
        <textarea id="workout-notes" placeholder="How did it feel? Any notes..." style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;resize:vertical;min-height:60px;"></textarea>
      </div>

      <button class="action-btn accent" data-action="save-strength-workout" style="width:100%;padding:0.75rem;font-size:1rem;font-weight:600;">${appIcon('save')} Save Strength Workout</button>
    </div>

    <div id="workout-cardio-form" style="display:none;">
      <div class="card">
        <div class="card-title">Cardio Details</div>
        <div style="display:flex;flex-direction:column;gap:0.75rem;">
          <div>
            <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Activity</label>
            <select id="cardio-type" data-change="cardio-fields" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
              <option value="Treadmill walk">Treadmill walk</option>
              <option value="Treadmill incline walk">Treadmill incline walk</option>
              <option value="Outdoor walk">Outdoor walk</option>
              <option value="Exercise bike">Exercise bike</option>
              <option value="Rowing machine">Rowing machine</option>
              <option value="Elliptical">Elliptical</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div id="cardio-fields">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
              <div>
                <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Duration (min) *</label>
                <input type="number" id="cardio-duration" min="1" value="30" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
              </div>
              <div id="cardio-distance-wrap">
                <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Distance (miles)</label>
                <input type="number" id="cardio-distance" min="0" step="0.01" value="" placeholder="—" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
              </div>
            </div>
            <div id="cardio-extras" style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;margin-top:0.75rem;">
              <div>
                <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Incline (%)</label>
                <input type="number" id="cardio-incline" min="0" max="15" step="0.5" value="" placeholder="—" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
              </div>
              <div>
                <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Calories</label>
                <input type="number" id="cardio-calories" min="0" value="" placeholder="—" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
              </div>
            </div>
          </div>
        </div>
      </div>

      <button class="action-btn accent" data-action="save-cardio-workout" style="width:100%;padding:0.75rem;font-size:1rem;font-weight:600;">${appIcon('save')} Save Cardio Workout</button>
    </div>

    <div class="card">
      <div class="card-title" style="cursor:pointer;" data-action="toggle-workout-history">
        ${appIcon('plans')} Recent Workouts <span id="history-toggle" style="font-size:0.7rem;color:var(--text-muted);">${appIcon('chevron-down')}</span>
      </div>
      <div id="workout-history"></div>
    </div>
  `

  renderExerciseList()
  setWorkoutMode(workoutMode)
  renderRecentWorkouts()
}

 async function renderRecentWorkouts () {
   const container = document.getElementById('workout-history')
   if (!container) return
   // Sort by the workout's logged date (not insertion id) so backdated or
   // mis-dated entries still surface where a user would expect to find them.
   const all = await db.workouts.toArray()
   const recent = all.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 10)
   if (recent.length === 0) {
     container.innerHTML = `<div style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0;">No workouts saved yet.</div>`
     return
   }
   const activities = await db.activity.toArray()
   const actMap = {}
   activities.forEach(a => { if (!actMap[a.workoutId]) actMap[a.workoutId] = a })

   container.innerHTML = recent.map(w => {
     const d = new Date(w.date)
     const dateStr = `${d.toLocaleDateString('en-US', {month:'short', day:'numeric'})}`
     if (w.type === 'video') {
       return `<div class="playlist-history-row">
         <div><strong>Video workout</strong><div>${w.videos.length} video${w.videos.length === 1 ? '' : 's'} · ${formatNum(w.duration)} min</div>
           <div>${w.videos.map(video => escapeHtml(video.title)).join(', ')}</div>
         </div>
         <span>${dateStr}</span>
         <button class="icon-btn" data-action="delete-workout" data-id="${w.id}" aria-label="Delete video workout and return its videos to the queue">${appIcon('close')}</button>
       </div>`
     }
     if (w.type === 'cardio') {
       return `<div style="display:flex;align-items:center;justify-content:space-between;padding:0.5rem;border-bottom:1px solid var(--border);font-size:0.85rem;">
         <div><span style="margin-right:0.35rem;">${appIcon('activity')}</span>${escapeHtml(w.cardioType)} <span style="color:var(--text-muted);font-size:0.75rem;">(${w.duration} min${w.distance ? `, ${w.distance} mi` : ''})</span></div>
         <div style="display:flex;gap:0.5rem;align-items:center;">
           <span style="color:var(--text-muted);font-size:0.75rem;">${dateStr}</span>
           <button class="icon-btn" data-action="delete-workout" data-id="${w.id}" aria-label="Delete workout">${appIcon('close')}</button>
         </div>
       </div>`
     }
     let names = ''
     let exerciseCount = 0
     if (w.exercises && w.exercises.length > 0) {
       exerciseCount = w.exercises.length
       names = w.exercises.map(e => e.name).slice(0, 3).join(', ')
     } else if (actMap[w.id] && actMap[w.id].text) {
       names = actMap[w.id].text.replace('Strength: ', '')
     }
     const more = exerciseCount > 3 ? ` +${exerciseCount - 3} more` : ''
     return `<div style="display:flex;align-items:center;justify-content:space-between;padding:0.5rem;border-bottom:1px solid var(--border);font-size:0.85rem;">
       <div><span style="margin-right:0.35rem;">${appIcon('workout')}</span>${escapeHtml(names)}${more}</div>
       <div style="display:flex;gap:0.5rem;align-items:center;">
         <span style="color:var(--text-muted);font-size:0.75rem;">${dateStr}</span>
         <button class="icon-btn" data-action="delete-workout" data-id="${w.id}" aria-label="Delete workout">${appIcon('close')}</button>
       </div>
     </div>`
   }).join('')
 }

async function deleteWorkout (workoutId) {
  if (!confirm('Delete this workout? Videos in a video session will return to your playlist.')) return
  try {
    const workout = await db.workouts.get(workoutId)
    if (workout?.type === 'video') {
      await undoPlaylistSession(workout)
      await renderRecentWorkouts()
      if (currentTab === 'dashboard') renderDashboard()
      return
    }
    // Delete the workout
    await db.workouts.delete(workoutId)

    let activities = []
    if (workout) {
      const expectedText = workout.type === 'cardio'
        ? `Cardio: ${workout.cardioType} — ${workout.duration} min${workout.distance ? `, ${workout.distance} mi` : ''}`
        : `Strength: ${(workout.exercises || []).map(e => e.name).join(', ')}`

      activities = await db.activity
        .filter(a => a.type === workout.type && (a.date === workout.date || a.text === expectedText || a.workoutId === workoutId))
        .toArray()
    } else {
      activities = await db.activity.where('workoutId').equals(workoutId).toArray()
    }
    for (const activity of activities) {
      await db.activity.delete(activity.id)
    }

    // Refresh the recent workouts display
    renderRecentWorkouts()

    // Also refresh dashboard if it's currently visible
    if (currentTab === 'dashboard') renderDashboard()
  } catch (error) {
    console.error('Failed to delete workout:', error)
    alert('Failed to delete workout: ' + error.message)
  }
}

function setWorkoutMode (mode) {
  workoutMode = mode
  document.querySelectorAll('[data-mode]').forEach(b => {
    b.style.borderColor = b.dataset.mode === mode ? 'var(--accent-dim)' : 'var(--border)'
    b.style.color = b.dataset.mode === mode ? 'var(--accent)' : 'var(--text)'
  })
  const strength = document.getElementById('workout-strength-form')
  const cardio = document.getElementById('workout-cardio-form')
  if (strength) strength.style.display = mode === 'strength' ? 'block' : 'none'
  if (cardio) {
    cardio.style.display = mode === 'cardio' ? 'block' : 'none'
    if (mode === 'cardio') updateCardioFields()
  }
}

function updateCardioFields () {
  const type = document.getElementById('cardio-type').value
  const distanceWrap = document.getElementById('cardio-distance-wrap')
  const extras = document.getElementById('cardio-extras')

  if (type.includes('Bike') || type === 'Elliptical' || type === 'Other') {
    distanceWrap.style.display = 'none'
    extras.innerHTML = `
      <div>
        <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Level / Resistance</label>
        <input type="number" id="cardio-resistance" min="1" value="" placeholder="—" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
      </div>
      <div>
        <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Calories</label>
        <input type="number" id="cardio-calories" min="0" value="" placeholder="—" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
      </div>
    `
  } else {
    distanceWrap.style.display = 'block'
    extras.innerHTML = `
      <div>
        <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Incline (%)</label>
        <input type="number" id="cardio-incline" min="0" max="15" step="0.5" value="" placeholder="—" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
      </div>
      <div>
        <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Calories</label>
        <input type="number" id="cardio-calories" min="0" value="" placeholder="—" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
      </div>
    `
  }
}

// ── Strength: exercise management ──

function addExercise () {
  const select = document.getElementById('exercise-select')
  const name = select.value
  if (!name) return
  const opt = select.selectedOptions[0]
  currentExercises.push({
    id: genId(),
    name,
    category: opt.dataset.category || 'upper',
    wristSafe: opt.dataset.wristsafe === 'true',
    muscleGroups: String(opt.dataset.musclegroups || '')
      .split('|')
      .map(group => group.trim())
      .filter(Boolean),
    sets: [{ id: nextSetId++, reps: 10, weight: 0 }]
  })
  select.value = ''
  renderExerciseList()
}

function showCustomExerciseModal () {
  closeCustomExerciseModal()

  const overlay = document.createElement('div')
  overlay.id = 'custom-exercise-modal'
  overlay.style.position = 'fixed'
  overlay.style.inset = '0'
  overlay.style.background = 'rgba(0, 0, 0, 0.55)'
  overlay.style.display = 'flex'
  overlay.style.alignItems = 'center'
  overlay.style.justifyContent = 'center'
  overlay.style.zIndex = '1300'
  overlay.style.padding = '1rem'

  overlay.innerHTML = `
    <div class="card" style="width:min(32rem, 100%);max-height:85vh;overflow:auto;margin:0;border-color:var(--border);">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.5rem;">
        <div class="card-title" style="margin:0;">Add Custom Exercise</div>
        <button data-action="close-custom-exercise" aria-label="Close custom exercise form" style="width:1.7rem;height:1.7rem;border:1px solid var(--border);border-radius:0.45rem;background:transparent;color:var(--text-muted);font-size:1rem;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;">${appIcon('close')}</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.65rem;">
        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Exercise Name</label>
          <input id="custom-ex-name" maxlength="50" placeholder="e.g. Incline dumbbell press" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;">
          <div>
            <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Category</label>
            <select id="custom-ex-category" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
              <option value="upper">Upper</option>
              <option value="lower">Lower</option>
              <option value="core">Core</option>
              <option value="cardio">Cardio</option>
            </select>
          </div>
          <label style="font-size:0.8rem;color:var(--text-muted);display:flex;align-items:flex-end;gap:0.4rem;padding-bottom:0.35rem;">
            <input id="custom-ex-wrist-safe" type="checkbox" checked style="accent-color:var(--accent);">
            Wrist-safe
          </label>
        </div>

        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Muscle Groups (comma separated)</label>
          <input id="custom-ex-muscles" placeholder="e.g. chest, triceps, front delts" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
        </div>
      </div>

      <div style="display:flex;gap:0.5rem;margin-top:0.8rem;">
        <button class="action-btn" data-action="close-custom-exercise" style="flex:1;">Cancel</button>
        <button class="action-btn accent" data-action="save-custom-exercise" style="flex:1;">Add Exercise</button>
      </div>
    </div>
  `

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeCustomExerciseModal()
  })

  document.body.appendChild(overlay)
  const nameInput = document.getElementById('custom-ex-name')
  if (nameInput) nameInput.focus()
}

function closeCustomExerciseModal () {
  const modal = document.getElementById('custom-exercise-modal')
  if (modal) modal.remove()
}

async function saveCustomExerciseFromModal () {
  const nameInput = document.getElementById('custom-ex-name')
  const categoryInput = document.getElementById('custom-ex-category')
  const wristSafeInput = document.getElementById('custom-ex-wrist-safe')
  const musclesInput = document.getElementById('custom-ex-muscles')

  const trimmedName = String(nameInput?.value || '').trim()
  if (trimmedName.length < 1 || trimmedName.length > 50) {
    alert('Exercise name must be 1-50 characters.')
    return
  }

  const category = String(categoryInput?.value || 'upper').toLowerCase()
  const validCategories = ['upper', 'lower', 'core', 'cardio']
  if (!validCategories.includes(category)) {
    alert('Please choose a valid category.')
    return
  }

  const muscleGroups = parseMuscleGroupsInput(musclesInput?.value, category)
  const wristSafe = Boolean(wristSafeInput?.checked)

  try {
    const existing = await db.exercises.where('name').equalsIgnoreCase(trimmedName).first()
    const exerciseRecord = {
      name: trimmedName,
      category,
      wristSafe,
      muscleGroups,
      primaryMuscle: muscleGroups[0],
      source: 'custom',
      phase: null
    }

    if (existing) {
      await db.exercises.update(existing.id, exerciseRecord)
    } else {
      await db.exercises.add(exerciseRecord)
    }

    currentExercises.push({
      id: genId(),
      name: trimmedName,
      category,
      wristSafe,
      muscleGroups,
      sets: [{ id: nextSetId++, reps: 10, weight: 0 }]
    })

    closeCustomExerciseModal()
    await renderWorkout()
  } catch (error) {
    console.error('Failed to add custom exercise:', error)
    alert('Failed to add custom exercise: ' + error.message)
  }
}

function removeExercise (id) {
  currentExercises = currentExercises.filter(e => e.id !== id)
  renderExerciseList()
}

function addSet (exerciseId) {
  const ex = currentExercises.find(e => e.id === exerciseId)
  if (ex) ex.sets.push({ id: nextSetId++, reps: 10, weight: 0 })
  renderExerciseList()
}

function removeSet (exerciseId, setId) {
  const ex = currentExercises.find(e => e.id === exerciseId)
  if (ex && ex.sets.length > 1) {
    ex.sets = ex.sets.filter(s => s.id !== setId)
  }
  renderExerciseList()
}

function updateSet (setId, field, value) {
  for (const ex of currentExercises) {
    const set = ex.sets.find(s => s.id === setId)
    if (set) {
      set[field] = parseFloat(value) || 0
      break
    }
  }
}

function renderExerciseList () {
  const container = document.getElementById('exercise-list')
  if (!container) return
  if (currentExercises.length === 0) {
    container.innerHTML = `<div style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem 0;">No exercises added yet. Select one below.</div>`
    return
  }
  container.innerHTML = currentExercises.map((ex, i) => `
    <div style="background:var(--surface-alt);border-radius:var(--radius);padding:0.75rem;margin-bottom:0.5rem;overflow:hidden;">
      <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:0.5rem;gap:0.35rem;min-width:0;">
        <div style="flex:1;min-width:0;">
          <strong style="font-size:0.9rem;overflow-wrap:anywhere;">${escapeHtml(ex.name)}</strong>
          <span style="display:inline-flex;gap:3px;margin-left:0.25rem;flex-wrap:wrap;max-width:100%;vertical-align:middle;">
            <span class="tag ${escapeHtml(ex.category)}">${escapeHtml(ex.category)}</span>
            ${ex.wristSafe ? `<span class="tag wrist-safe">wrist-safe</span>` : ''}
            ${Array.isArray(ex.muscleGroups) && ex.muscleGroups.length > 0 ? `<span class="tag target-tag">${escapeHtml(ex.muscleGroups[0])}</span>` : ''}
          </span>
        </div>
        <button class="icon-btn" style="color:var(--red);" data-action="remove-exercise" data-id="${escapeAttr(ex.id)}" aria-label="Remove exercise">${appIcon('close')}</button>
      </div>
      <div style="font-size:0.7rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;margin-bottom:0.35rem;">
        ${ex.sets.length === 1 ? '1 Set' : `${ex.sets.length} Sets`}
      </div>
      ${ex.sets.map((s, si) => `
        <div class="set-row">
          <span class="set-index">#${si + 1}</span>
          <div class="set-fields">
            <input type="number" value="${s.reps}" min="1" data-change="update-set" data-set="${s.id}" data-field="reps" class="set-input" placeholder="Reps">
            <span class="set-multiply">×</span>
            <input type="number" value="${s.weight}" min="0" step="2.5" data-change="update-set" data-set="${s.id}" data-field="weight" class="set-input" placeholder="Lbs">
            <span class="set-unit">lbs</span>
          </div>
          <button data-action="remove-set" data-ex="${ex.id}" data-set="${s.id}" aria-label="Remove set" class="set-remove-btn" style="${ex.sets.length === 1 ? 'visibility:hidden;' : ''}">${appIcon('close')}</button>
        </div>
      `).join('')}
      <button data-action="add-set" data-ex="${ex.id}" style="background:none;border:1px dashed var(--border);border-radius:4px;color:var(--accent);font-size:0.75rem;padding:0.25rem 0.5rem;cursor:pointer;margin-top:0.25rem;font-family:inherit;">+ Add Set</button>
    </div>
  `).join('')
}

async function saveStrengthWorkout () {
  if (currentExercises.length === 0) {
    alert('Add at least one exercise before saving.')
    return
  }

  // Validate exercises data
  for (const ex of currentExercises) {
    if (!ex.sets || ex.sets.length === 0) {
      alert('Each exercise must have at least one set')
      return
    }
    for (const set of ex.sets) {
      const reps = parseInt(set.reps)
      const weight = parseFloat(set.weight)
      if (isNaN(reps) || reps < 1 || reps > 500) {
        alert('Reps must be between 1 and 500')
        return
      }
      if (isNaN(weight) || weight < 0 || weight > 1000) {
        alert('Weight must be between 0 and 1000 lbs')
        return
      }
    }
  }

  const notes = document.getElementById('workout-notes').value.trim().slice(0, 500)
  const selectedDate = document.getElementById('workout-date').value
  const workoutDate = selectedDate ? new Date(selectedDate + 'T00:00:00').toISOString() : new Date().toISOString()
  const workout = {
    date: workoutDate,
    type: 'strength',
    exercises: currentExercises.map(ex => ({
      name: String(ex.name).slice(0, 100),
      category: ex.category,
      wristSafe: Boolean(ex.wristSafe),
      muscleGroups: Array.isArray(ex.muscleGroups) ? ex.muscleGroups.slice(0, 5) : [],
      sets: ex.sets.map(s => ({ reps: parseInt(s.reps), weight: parseFloat(s.weight) }))
    })),
    notes
  }

  try {
    if (!workout.type || !workout.exercises || workout.exercises.length === 0) {
      console.error('Invalid workout data:', workout)
      alert('Failed to save workout: invalid data')
      return
    }
    const workoutId = await db.workouts.add(workout)
    const names = currentExercises.map(e => e.name).join(', ')
    await db.activity.add({
      date: workoutDate,
      type: 'strength',
      text: `Strength: ${names}`,
      workoutId: workoutId
    })
    currentExercises = []
    preLoadedCardio = []
    alert('Workout saved!')
    renderWorkout()
  } catch (error) {
    console.error('Failed to save strength workout:', error)
    alert('Failed to save workout: ' + error.message)
  }
}

let workoutHistoryVisible = true
function toggleWorkoutHistory () {
  workoutHistoryVisible = !workoutHistoryVisible
  const el = document.getElementById('workout-history')
  const toggle = document.getElementById('history-toggle')
  if (el) el.style.display = workoutHistoryVisible ? '' : 'none'
  if (toggle) toggle.innerHTML = appIcon(workoutHistoryVisible ? 'chevron-down' : 'chevron-right')
}

function cancelWorkout () {
  currentExercises = []
  preLoadedCardio = []
  workoutMode = 'strength'
  renderWorkout()
}

function loadWorkoutExercises (exercises, cardioEx = []) {
  currentExercises = exercises
  preLoadedCardio = cardioEx
  if (currentExercises.length > 0) workoutMode = 'strength'
}

async function saveCardioWorkout () {
  const type = document.getElementById('cardio-type').value
  const duration = parseFloat(document.getElementById('cardio-duration').value)
  const distanceEl = document.getElementById('cardio-distance')
  const distance = distanceEl ? distanceEl.value : ''
  const inclineEl = document.getElementById('cardio-incline')
  const incline = inclineEl ? inclineEl.value : ''
  const resistanceEl = document.getElementById('cardio-resistance')
  const resistance = resistanceEl ? resistanceEl.value : ''
  const calories = document.getElementById('cardio-calories').value

  // Validate duration
  if (isNaN(duration) || duration < 1 || duration > 1440) {
    alert('Duration must be between 1 and 1440 minutes')
    document.getElementById('cardio-duration').focus()
    return
  }

  // Validate distance if provided
  if (distance) {
    const distNum = parseFloat(distance)
    if (isNaN(distNum) || distNum < 0 || distNum > 500) {
      alert('Distance must be between 0 and 500 miles')
      distanceEl && distanceEl.focus()
      return
    }
  }

  // Validate incline if provided
  if (incline) {
    const incNum = parseFloat(incline)
    if (isNaN(incNum) || incNum < 0 || incNum > 15) {
      alert('Incline must be between 0 and 15%')
      inclineEl && inclineEl.focus()
      return
    }
  }

  // Validate resistance if provided
  if (resistance) {
    const resNum = parseFloat(resistance)
    if (isNaN(resNum) || resNum < 1 || resNum > 20) {
      alert('Resistance must be between 1 and 20')
      resistanceEl && resistanceEl.focus()
      return
    }
  }

  // Validate calories if provided
  if (calories) {
    const calNum = parseFloat(calories)
    if (isNaN(calNum) || calNum < 0 || calNum > 2000) {
      alert('Calories must be between 0 and 2000')
      document.getElementById('cardio-calories').focus()
      return
    }
  }

  try {
    const selectedDate = document.getElementById('workout-date').value
    const workoutDate = selectedDate ? new Date(selectedDate + 'T00:00:00').toISOString() : new Date().toISOString()
    const workout = {
      date: workoutDate,
      type: 'cardio',
      cardioType: type,
      duration: parseFloat(duration),
      distance: distance ? parseFloat(distance) : undefined,
      incline: incline ? parseFloat(incline) : undefined,
      resistance: resistance ? parseFloat(resistance) : undefined,
      calories: calories ? parseFloat(calories) : undefined,
      notes: ''
    }
    const workoutId = await db.workouts.add(workout)
    await db.activity.add({
      date: workoutDate,
      type: 'cardio',
      text: `Cardio: ${type} — ${duration} min${distance ? `, ${distance} mi` : ''}`,
      workoutId: workoutId
    })
    currentExercises = []
    preLoadedCardio = []
    alert('Cardio workout saved!')
    renderWorkout()
  } catch (error) {
    console.error('Failed to save cardio:', error)
    alert('Failed to save workout: ' + error.message)
  }
}
