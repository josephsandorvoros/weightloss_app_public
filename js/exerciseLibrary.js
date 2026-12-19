let exerciseEditorPhotos = []
let exerciseSearchQuery = ''
let exerciseCategoryFilter = 'all'
let exerciseMuscleFilter = 'all'
const collapsedExerciseGroups = new Set()

function titleCaseWords (value) {
  return String(value || '')
    .split(/\s+/)
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

function normalizeReferencePhotos (photos) {
  if (!Array.isArray(photos)) return []
  return photos.filter(Boolean).slice(0, 2)
}

function getExerciseReference (exercise) {
  const photos = normalizeReferencePhotos(exercise.referencePhotos)
  if (photos.length) return { photos, label: exercise.name }
  const reference = EXERCISE_IMAGES[String(exercise.name || '').trim().toLowerCase()]
  return reference
    ? { ...reference, photos: reference.photos.map(exerciseImageUrl) }
    : { photos: [], label: exercise.name }
}

async function viewExerciseReference (exerciseId, index) {
  try {
    const exercise = await db.exercises.get(exerciseId)
    if (!exercise) throw new Error('This exercise is no longer available.')
    const reference = getExerciseReference(exercise)
    const photo = reference.photos[index]
    if (!photo) throw new Error('This reference image is no longer available.')
    const caption = [reference.label, reference.note, reference.author, reference.license].filter(Boolean).join(' - ')
    const viewer = viewPhoto(photo, caption)
    viewer.querySelector('img').classList.add('exercise-reference-image')
    viewer.querySelector('button').focus()
  } catch (error) {
    console.error('Failed to open exercise reference:', error)
    alert('Could not open this exercise reference: ' + error.message)
  }
}

async function renderExercises () {
  const el = document.getElementById('screen-exercises')
  const exercises = await db.exercises.orderBy('name').toArray()
  const allMuscleGroups = [...new Set(exercises
    .flatMap(exercise => Array.isArray(exercise.muscleGroups) ? exercise.muscleGroups : [])
    .map(group => String(group || '').trim())
    .filter(Boolean))].sort((a, b) => a.localeCompare(b))

  const filteredExercises = exercises.filter(exercise => {
    const searchHaystack = [
      exercise.name,
      exercise.category,
      exercise.primaryMuscle,
      ...(Array.isArray(exercise.muscleGroups) ? exercise.muscleGroups : [])
    ].join(' ').toLowerCase()

    const matchesSearch = !exerciseSearchQuery || searchHaystack.includes(exerciseSearchQuery.toLowerCase())
    const matchesCategory = exerciseCategoryFilter === 'all' || exercise.category === exerciseCategoryFilter
    const matchesMuscle = exerciseMuscleFilter === 'all' || (Array.isArray(exercise.muscleGroups) && exercise.muscleGroups.includes(exerciseMuscleFilter))
    return matchesSearch && matchesCategory && matchesMuscle
  })

  const grouped = new Map()

  for (const exercise of filteredExercises) {
    const groupKey = titleCaseWords(exercise.primaryMuscle || (exercise.muscleGroups && exercise.muscleGroups[0]) || 'General Fitness')
    if (!grouped.has(groupKey)) grouped.set(groupKey, [])
    grouped.get(groupKey).push(exercise)
  }

  const sortedGroups = [...grouped.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([groupName, items]) => [groupName, items.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')))])

  for (const [groupName] of sortedGroups) {
    if (!collapsedExerciseGroups.has(groupName) && collapsedExerciseGroups.has(`__missing__${groupName}`)) {
      collapsedExerciseGroups.delete(`__missing__${groupName}`)
    }
  }

  el.innerHTML = `
    <div class="page-header">
      <h1>Exercises</h1>
      <div class="subtitle">Grouped by muscle focus, with charcoal-on-white reference illustrations. Your uploaded photos always take priority.</div>
    </div>

    <div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;">
        <div>
          <div class="card-title" style="margin-bottom:0.2rem;">Library Overview</div>
          <div style="font-size:0.9rem;">${filteredExercises.length} of ${exercises.length} exercises across ${sortedGroups.length} visible muscle groups</div>
        </div>
        <button class="action-btn accent" data-action="open-exercise-editor" style="padding:0.65rem 0.85rem;min-width:7rem;">
          + New Exercise
        </button>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.55rem;margin-top:0.8rem;">
        <input
          id="exercise-search-input"
          value="${escapeAttr(exerciseSearchQuery)}"
          data-input="exercise-filters"
          placeholder="Search by exercise name or tag"
          style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;"
        >
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.55rem;">
          <select id="exercise-category-filter" data-change="exercise-filters" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.84rem;font-family:inherit;">
            <option value="all" ${exerciseCategoryFilter === 'all' ? 'selected' : ''}>All categories</option>
            <option value="upper" ${exerciseCategoryFilter === 'upper' ? 'selected' : ''}>Upper</option>
            <option value="lower" ${exerciseCategoryFilter === 'lower' ? 'selected' : ''}>Lower</option>
            <option value="core" ${exerciseCategoryFilter === 'core' ? 'selected' : ''}>Core</option>
            <option value="cardio" ${exerciseCategoryFilter === 'cardio' ? 'selected' : ''}>Cardio</option>
          </select>
          <select id="exercise-muscle-filter" data-change="exercise-filters" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.84rem;font-family:inherit;">
            <option value="all" ${exerciseMuscleFilter === 'all' ? 'selected' : ''}>All muscles</option>
            ${allMuscleGroups.map(group => `<option value="${escapeAttr(group)}" ${exerciseMuscleFilter === group ? 'selected' : ''}>${escapeHtml(titleCaseWords(group))}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>

    ${sortedGroups.length === 0 ? `
      <div class="card" style="text-align:center;color:var(--text-muted);padding:1.4rem 1rem;">
        No exercises match the current filters.
      </div>
    ` : sortedGroups.map(([groupName, items]) => `
      <div class="card">
        <button data-action="toggle-exercise-group" data-group="${escapeAttr(groupName)}" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:${collapsedExerciseGroups.has(groupName) ? '0' : '0.6rem'};background:none;border:none;padding:0;color:inherit;cursor:pointer;font-family:inherit;text-align:left;">
          <div class="card-title" style="margin:0;color:var(--text);font-size:0.9rem;letter-spacing:0;text-transform:none;">${escapeHtml(groupName)}</div>
          <div style="display:flex;align-items:center;gap:0.55rem;flex-shrink:0;">
            <div style="font-size:0.72rem;color:var(--text-muted);">${items.length} exercise${items.length === 1 ? '' : 's'}</div>
            <span aria-hidden="true" style="width:1.35rem;height:1.35rem;border:1px solid var(--border);border-radius:0.4rem;color:var(--text-muted);font-size:0.85rem;display:flex;align-items:center;justify-content:center;">${collapsedExerciseGroups.has(groupName) ? '+' : '−'}</span>
          </div>
        </button>

        <div style="display:${collapsedExerciseGroups.has(groupName) ? 'none' : 'flex'};flex-direction:column;gap:0.55rem;">
          ${items.map(exercise => {
            const reference = getExerciseReference(exercise)
            const photos = reference.photos
            const muscleTags = Array.isArray(exercise.muscleGroups) ? exercise.muscleGroups.slice(0, 4) : []
            return `
              <div style="background:var(--surface-alt);border:1px solid var(--border);border-radius:var(--radius);padding:0.8rem;display:flex;gap:0.8rem;align-items:flex-start;">
                <div style="flex:1;min-width:0;">
                  <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.75rem;">
                    <div style="min-width:0;flex:1;">
                      <div style="font-size:0.95rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(exercise.name)}</div>
                      <div style="display:flex;gap:0.25rem;flex-wrap:wrap;margin-top:0.3rem;">
                        <span class="tag ${escapeHtml(exercise.category)}">${escapeHtml(exercise.category)}</span>
                        ${exercise.wristSafe ? '<span class="tag wrist-safe">wrist-safe</span>' : ''}
                        ${muscleTags.map(group => `<span class="tag target-tag">${escapeHtml(group)}</span>`).join('')}
                      </div>
                    </div>
                    <button class="action-btn" data-action="open-exercise-editor" data-id="${exercise.id}" style="padding:0.45rem 0.55rem;min-width:4.5rem;flex-shrink:0;">Edit</button>
                  </div>

                  <div class="exercise-reference-grid">
                    ${photos.length > 0 ? photos.map((photo, index) => `
                      <button type="button" class="exercise-reference" data-action="view-exercise-reference" data-id="${exercise.id}" data-index="${index}" aria-label="Enlarge reference ${index + 1} for ${escapeAttr(exercise.name)}">
                        <img class="exercise-reference-image" src="${escapeAttr(photo)}" alt="${escapeAttr(reference.label)}${photos.length > 1 ? ` - image ${index + 1}` : ''}" loading="lazy" decoding="async">
                        <span>Enlarge${photos.length > 1 ? ` ${index + 1}` : ''}</span>
                      </button>
                    `).join('') : `
                      <div class="exercise-reference-note">No bundled example yet. You can add reference photos in Edit.</div>
                    `}
                  </div>
                  ${reference.author ? `
                    <div class="exercise-reference-note">${escapeHtml(reference.label)}<br>
                      ${reference.source ? `<a href="${escapeAttr(reference.source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(reference.author)}</a>` : escapeHtml(reference.author)}
                      &middot; ${reference.licenseUrl ? `<a href="${escapeAttr(reference.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(reference.license)}</a>` : escapeHtml(reference.license)}
                      ${reference.note ? `<br>${escapeHtml(reference.note)}` : ''}
                    </div>
                  ` : ''}
                </div>
              </div>
            `
          }).join('')}
        </div>
      </div>
    `).join('')}
  `
}

function updateExerciseFilters () {
  const searchInput = document.getElementById('exercise-search-input')
  const wasFocused = document.activeElement === searchInput
  const cursorPos = searchInput ? searchInput.selectionStart : 0

  exerciseSearchQuery = String(searchInput?.value || '')
  exerciseCategoryFilter = String(document.getElementById('exercise-category-filter')?.value || 'all')
  exerciseMuscleFilter = String(document.getElementById('exercise-muscle-filter')?.value || 'all')
  renderExercises().then(() => {
    const newInput = document.getElementById('exercise-search-input')
    if (wasFocused && newInput) {
      newInput.focus()
      newInput.setSelectionRange(cursorPos, cursorPos)
    }
  })
}

function toggleExerciseGroup (groupName) {
  if (collapsedExerciseGroups.has(groupName)) {
    collapsedExerciseGroups.delete(groupName)
  } else {
    collapsedExerciseGroups.add(groupName)
  }
  renderExercises()
}

async function openExerciseEditor (exerciseId = null) {
  closeExerciseEditorModal()

  const exercise = exerciseId ? await db.exercises.get(exerciseId) : null
  exerciseEditorPhotos = normalizeReferencePhotos(exercise?.referencePhotos || [])

  const overlay = document.createElement('div')
  overlay.id = 'exercise-editor-modal'
  overlay.style.position = 'fixed'
  overlay.style.inset = '0'
  overlay.style.background = 'rgba(0, 0, 0, 0.55)'
  overlay.style.display = 'flex'
  overlay.style.alignItems = 'center'
  overlay.style.justifyContent = 'center'
  overlay.style.zIndex = '1300'
  overlay.style.padding = '1rem'

  overlay.innerHTML = `
    <div class="card" style="width:min(34rem, 100%);max-height:88vh;overflow:auto;margin:0;border-color:var(--border);">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.5rem;">
        <div class="card-title" style="margin:0;">${exercise ? 'Edit Exercise' : 'Create Exercise'}</div>
        <button data-action="close-exercise-editor" aria-label="Close exercise editor" style="width:1.7rem;height:1.7rem;border:1px solid var(--border);border-radius:0.45rem;background:transparent;color:var(--text-muted);font-size:1rem;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;">${appIcon('close')}</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.7rem;">
        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Exercise Name</label>
          <input id="exercise-editor-name" maxlength="80" value="${escapeAttr(exercise?.name || '')}" placeholder="e.g. Incline dumbbell press" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.7rem;">
          <div>
            <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Category</label>
            <select id="exercise-editor-category" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
              <option value="upper" ${exercise?.category === 'upper' ? 'selected' : ''}>Upper</option>
              <option value="lower" ${exercise?.category === 'lower' ? 'selected' : ''}>Lower</option>
              <option value="core" ${exercise?.category === 'core' ? 'selected' : ''}>Core</option>
              <option value="cardio" ${exercise?.category === 'cardio' ? 'selected' : ''}>Cardio</option>
            </select>
          </div>
          <label style="font-size:0.8rem;color:var(--text-muted);display:flex;align-items:flex-end;gap:0.4rem;padding-bottom:0.35rem;">
            <input id="exercise-editor-wrist-safe" type="checkbox" ${exercise?.wristSafe ? 'checked' : ''} style="accent-color:var(--accent);">
            Wrist-safe
          </label>
        </div>

        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Muscle Groups</label>
          <input id="exercise-editor-muscles" value="${escapeAttr(Array.isArray(exercise?.muscleGroups) ? exercise.muscleGroups.join(', ') : '')}" placeholder="e.g. chest, triceps, front delts" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
          <div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.25rem;">The first muscle group becomes the main grouping label.</div>
        </div>

        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.4rem;">Reference Photos</label>
          <p class="exercise-reference-note">Your uploads replace built-in examples. Remove all uploads to restore any available library examples.</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;">
            ${[0, 1].map(index => `
              <div>
                <label style="display:block;aspect-ratio:1/1;background:var(--surface-alt);border:1px dashed var(--border);border-radius:var(--radius);cursor:pointer;overflow:hidden;position:relative;">
                  <img id="exercise-photo-preview-${index}" src="${escapeAttr(exerciseEditorPhotos[index] || '')}" style="width:100%;height:100%;object-fit:contain;display:${exerciseEditorPhotos[index] ? 'block' : 'none'};">
                  <div id="exercise-photo-placeholder-${index}" style="display:${exerciseEditorPhotos[index] ? 'none' : 'flex'};align-items:center;justify-content:center;height:100%;font-size:1.5rem;color:var(--text-muted);">${appIcon('photos')}</div>
                  <input type="file" accept="image/*" data-change="exercise-ref-photo" data-index="${index}" style="display:none;">
                </label>
                <button class="action-btn" data-action="remove-exercise-ref-photo" data-index="${index}" style="width:100%;margin-top:0.4rem;padding:0.45rem 0.55rem;">Remove</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div style="display:flex;gap:0.5rem;margin-top:0.85rem;">
        <button class="action-btn" data-action="close-exercise-editor" style="flex:1;">Cancel</button>
        <button class="action-btn accent" data-action="save-exercise-editor" data-id="${exerciseId === null ? 'null' : exerciseId}" style="flex:1;">Save Exercise</button>
      </div>
    </div>
  `

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeExerciseEditorModal()
  })

  document.body.appendChild(overlay)
  const nameInput = document.getElementById('exercise-editor-name')
  if (nameInput) nameInput.focus()
}

function closeExerciseEditorModal () {
  const modal = document.getElementById('exercise-editor-modal')
  if (modal) modal.remove()
  exerciseEditorPhotos = []
}

async function updateExerciseReferencePhoto (index, input) {
  const file = input.files && input.files[0]
  if (!file) return

  try {
    const dataUrl = await compressImageFile(file, 1024, 0.82)
    exerciseEditorPhotos[index] = dataUrl
    const preview = document.getElementById(`exercise-photo-preview-${index}`)
    const placeholder = document.getElementById(`exercise-photo-placeholder-${index}`)
    if (preview) {
      preview.src = dataUrl
      preview.style.display = 'block'
    }
    if (placeholder) placeholder.style.display = 'none'
  } catch (error) {
    console.error('Failed to process reference photo:', error)
    alert('Could not process that image. Try a different file.')
  }
}

function removeExerciseReferencePhoto (index) {
  exerciseEditorPhotos[index] = null
  const preview = document.getElementById(`exercise-photo-preview-${index}`)
  const placeholder = document.getElementById(`exercise-photo-placeholder-${index}`)
  if (preview) {
    preview.src = ''
    preview.style.display = 'none'
  }
  if (placeholder) placeholder.style.display = 'flex'
}

async function saveExerciseEditor (exerciseId) {
  const name = String(document.getElementById('exercise-editor-name')?.value || '').trim()
  const category = String(document.getElementById('exercise-editor-category')?.value || 'upper').toLowerCase()
  const wristSafe = Boolean(document.getElementById('exercise-editor-wrist-safe')?.checked)
  const muscleGroups = String(document.getElementById('exercise-editor-muscles')?.value || '')
    .split(',')
    .map(part => part.trim().toLowerCase())
    .filter(Boolean)

  if (!name) {
    alert('Please enter an exercise name.')
    return
  }

  if (!['upper', 'lower', 'core', 'cardio'].includes(category)) {
    alert('Please choose a valid category.')
    return
  }

  const finalMuscleGroups = muscleGroups.length > 0 ? [...new Set(muscleGroups)] : [category === 'cardio' ? 'cardio' : `${category} body`]
  const payload = {
    name,
    category,
    wristSafe,
    muscleGroups: finalMuscleGroups,
    primaryMuscle: finalMuscleGroups[0],
    referencePhotos: normalizeReferencePhotos(exerciseEditorPhotos),
    source: 'custom'
  }

  try {
    if (exerciseId === null) {
      await db.exercises.add({ ...payload, phase: null })
    } else {
      const existing = await db.exercises.get(exerciseId)
      await db.exercises.update(exerciseId, {
        ...payload,
        source: existing?.source || 'custom'
      })
    }
    closeExerciseEditorModal()
    await renderExercises()
  } catch (error) {
    console.error('Failed to save exercise:', error)
    alert('Failed to save exercise: ' + error.message)
  }
}