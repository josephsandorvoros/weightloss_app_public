// Central event delegation.
//
// The app's Content-Security-Policy is `script-src 'self'`, which blocks inline
// event handlers (onclick / onchange / oninput / onsubmit). Every interactive
// element therefore carries a `data-action` (click), `data-change`, `data-input`,
// or `data-submit` attribute instead, and this module dispatches to the matching
// handler. Handlers are resolved at event time, so this file MUST be loaded after
// every view module (it is the last script in index.html).
//
// Nested interactive elements (e.g. a delete button inside a clickable card) are
// handled naturally: we resolve the INNERMOST [data-action] ancestor of the click
// target, so the inner element wins and the outer handler never fires. This
// replaces the old `event.stopPropagation()` calls.

(function () {
  'use strict'

  // Parse a data attribute that holds a number, or the literal "null".
  function numOrNull (v) {
    if (v === undefined || v === null || v === '' || v === 'null') return null
    const n = Number(v)
    return Number.isNaN(n) ? null : n
  }

  // ---- click actions -------------------------------------------------------
  const CLICK_ACTIONS = {
    // app.js
    navigate: (el) => navigate(el.dataset.tab),
    reload: () => location.reload(),
    'retry-sync': () => retryRemoteSync(),
    'load-server-copy': () => loadServerCopy(),
    'playlist-view': (el) => setPlaylistView(el.dataset.view),
    'playlist-more': () => showMorePlaylist(),
    'remove-playlist-video': (el) => removePlaylistVideo(el.dataset.id),

    // dashboard.js
    'set-goals': () => navigate('measurements'),
    'edit-habit': (el) => { habitEditingId = el.dataset.id; renderHabits() },
    'cancel-habit-edit': () => { habitEditingId = null; renderHabits() },
    'archive-habit': (el) => archiveHabit(el.dataset.id),
    'restore-habit': (el) => archiveHabit(el.dataset.id, true),
    'habit-week': (el) => { habitWeek = offsetCalendarDay(habitWeek || habitWeekStart(), Number(el.dataset.offset)); renderHabits() },
    'health-view': (el) => { captureHealthDraft(); healthView = el.dataset.view; healthSearch = ''; renderHealth() },
    'health-topic': (el) => { healthView = 'learn'; healthSearch = el.dataset.topic; navigate('health') },
    'edit-health-record': (el) => editHealthRecord(el.dataset.id),
    'delete-health-record': (el) => deleteHealthRecord(el.dataset.id),
    'cancel-health-edit': () => { healthDraft = null; renderHealth() },
    'remove-health-attachment': (el) => { captureHealthDraft(); healthDraft.attachments.splice(Number(el.dataset.index), 1); document.getElementById('health-form').innerHTML = renderHealthForm() },
    'download-health-attachment': (el) => downloadHealthAttachment(el.dataset.id, Number(el.dataset.index)),
    'edit-coach-checkin': (el) => { coachDate = el.dataset.date; renderCoach() },
    'delete-coach-checkin': (el) => deleteCoachCheckin(el.dataset.date),
    'refresh-coach-ai': () => refreshCoachAi(true),

    // exerciseLibrary.js
    'open-exercise-editor': (el) => openExerciseEditor(numOrNull(el.dataset.id)),
    'view-exercise-reference': (el) => viewExerciseReference(numOrNull(el.dataset.id), numOrNull(el.dataset.index)),
    'toggle-exercise-group': (el) => toggleExerciseGroup(el.dataset.group),
    'close-exercise-editor': () => closeExerciseEditorModal(),
    'remove-exercise-ref-photo': (el) => removeExerciseReferencePhoto(numOrNull(el.dataset.index)),
    'save-exercise-editor': (el) => saveExerciseEditor(numOrNull(el.dataset.id)),

    // help.js
    'toggle-theme': () => toggleTheme(),
    'toggle-units': () => toggleUnits(),
    'export-json': () => exportAllData(),
    'export-csv': () => exportCsv(),
    'apply-food-ai-preset': (el) => applyFoodAiPreset(numOrNull(el.dataset.index)),
    'save-food-ai-settings': () => saveFoodAiSettings(),
    'weather-location': () => requestWeatherLocation(),
    'refresh-weather': () => refreshWeather(),
    'disable-weather': () => disableWeather(),
    'choose-weather-location': (el) => chooseWeatherLocation(numOrNull(el.dataset.index)),

    // food.js
    'estimate-food-photo': () => estimateFoodPhoto(),
    'save-food-entry': () => saveFoodEntry(),
    'discard-food-estimate': () => discardFoodEstimate(),
    'start-custom-meal': () => startCustomMeal(),
    'edit-food-entry': (el) => editFoodEntry(numOrNull(el.dataset.id)),
    'delete-food-entry': (el) => deleteFoodEntry(numOrNull(el.dataset.id)),
    'remove-food-item': (el) => removeFoodItem(numOrNull(el.dataset.index)),
    'add-food-item': () => addFoodItem(),
    'lookup-food-item': (el) => lookupFoodItem(numOrNull(el.dataset.index)),

    // measurements.js
    'toggle-profile-edit': () => toggleProfileEdit(),
    'save-profile': () => saveProfile(),
    'delete-measurement': (el) => deleteMeasurement(numOrNull(el.dataset.id)),

    // photos.js
    'save-photo-set': () => savePhotoSet(),
    'view-photo': (el) => viewPhotoById(numOrNull(el.dataset.id), el.dataset.view),
    'delete-photo-set': (el) => deletePhotoSet(numOrNull(el.dataset.id)),
    'photos-compare': () => { photosView = 'compare'; renderPhotos() },
    'photos-gallery': () => { photosView = 'gallery'; renderPhotos() },

    // plans.js
    'adjust-phase-count': (el) => adjustPhaseCount(numOrNull(el.dataset.delta)),
    'open-phase-plan-picker': (el) => openPhasePlanPicker(numOrNull(el.dataset.phase)),
    'start-phase-move': (el) => startPhaseMove(numOrNull(el.dataset.phase)),
    'set-phase': (el) => setPhase(numOrNull(el.dataset.phase)),
    'open-plan-detail': (el) => openPlanDetail(numOrNull(el.dataset.id)),
    'delete-plan': (el) => deletePlanById(numOrNull(el.dataset.id)),
    'create-custom-plan': () => createCustomPlan(),
    'select-plan-for-phase': (el) => selectPlanForPhase(numOrNull(el.dataset.phase), numOrNull(el.dataset.plan)),
    'close-phase-plan-picker': () => closePhasePlanPicker(),
    'close-move-plan-phase': () => closeMovePlanPhaseModal(),
    'save-move-plan-phase': (el) => saveMovePlanToPhase(numOrNull(el.dataset.plan)),
    'plans-list': () => { plansView = 'list'; renderPlans() },
    'open-day-detail': (el) => openDayDetail(numOrNull(el.dataset.index)),
    'plans-detail': () => { plansView = 'detail'; renderPlans() },
    'toggle-edit-day': () => toggleEditDay(),
    'remove-exercise-from-day': (el) => removeExerciseFromDay(numOrNull(el.dataset.index)),
    'add-exercise-to-day': () => addExerciseToDay(),
    'add-custom-exercise-to-day': () => addCustomExerciseToDay(),
    'save-day-edits': () => saveDayEdits(),
    'log-from-plan': () => logFromPlan(),
    'delete-plan-current': () => deletePlan(),
    'close-plan-custom-exercise': () => closePlanCustomExerciseModal(),
    'save-plan-custom-exercise': () => savePlanCustomExerciseFromModal(),
    'close-create-plan': () => closeCreatePlanModal(),
    'save-create-plan': () => saveCreatePlanModal(),

    // workout.js
    'cancel-workout': () => cancelWorkout(),
    'set-workout-mode': (el) => setWorkoutMode(el.dataset.mode),
    'add-exercise': () => addExercise(),
    'show-custom-exercise': () => showCustomExerciseModal(),
    'save-strength-workout': () => saveStrengthWorkout(),
    'save-cardio-workout': () => saveCardioWorkout(),
    'toggle-workout-history': () => toggleWorkoutHistory(),
    'delete-workout': (el) => deleteWorkout(numOrNull(el.dataset.id)),
    'close-custom-exercise': () => closeCustomExerciseModal(),
    'save-custom-exercise': () => saveCustomExerciseFromModal(),
    'remove-exercise': (el) => removeExercise(el.dataset.id),
    'remove-set': (el) => removeSet(el.dataset.ex, numOrNull(el.dataset.set)),
    'add-set': (el) => addSet(el.dataset.ex)
  }

  // ---- change actions (select / file inputs) -------------------------------
  const CHANGE_ACTIONS = {
    'habit-complete': (el) => toggleHabit(el),
    'health-files': (el) => addHealthFiles(el),
    'coach-date': (el) => { coachDate = el.value; renderCoach() },
    'exercise-filters': () => updateExerciseFilters(),
    'exercise-ref-photo': (el) => updateExerciseReferencePhoto(numOrNull(el.dataset.index), el),
    'import-backup': (el) => handleImportBackupFile(el),
    'playlist-complete': (el) => togglePlaylistCompletion(el),
    'select-playlist': (el) => selectPlaylist(el.value),
    'copy-playlist-video': (el) => copyPlaylistVideo(el),
    'preview-photo': (el) => previewPhoto(el.dataset.view, el),
    'cardio-fields': () => updateCardioFields(),
    'plan-exercise': (el) => updatePlanExercise(numOrNull(el.dataset.index), el.dataset.field, el.value),
    'update-set': (el) => updateSet(numOrNull(el.dataset.set), el.dataset.field, el.value),
    'preview-food-photo': (el) => previewFoodPhoto(el),
    'food-item-amount': (el) => updateFoodItemAmount(numOrNull(el.dataset.index), el.value),
    'food-item-unit': (el) => updateFoodItemUnit(numOrNull(el.dataset.index), el.value)
  }

  // ---- input actions (live text input) -------------------------------------
  const INPUT_ACTIONS = {
    'health-search': (el) => { healthSearch = el.value; renderHealthResults() },
    'exercise-filters': () => updateExerciseFilters(),
    'playlist-search': (el) => searchPlaylist(el.value),
    'food-ai-baseurl': (el) => updateFoodAiDraftField('baseUrl', el.value),
    'food-ai-model': (el) => updateFoodAiDraftField('model', el.value),
    'food-ai-apikey': (el) => updateFoodAiDraftField('apiKey', el.value),
    'food-estimate-field': (el) => updateFoodEstimateDraftField(el.dataset.field, el.value),
    'food-item-name': (el) => updateFoodItemName(numOrNull(el.dataset.index), el.value),
    'food-item-macro': (el) => updateFoodItemMacro(numOrNull(el.dataset.index), el.dataset.field, el.value)
  }

  // ---- submit actions (forms) ----------------------------------------------
  const SUBMIT_ACTIONS = {
    'save-habit': (el, ev) => saveHabit(ev),
    'save-coach-checkin': (el, ev) => saveCoachCheckin(ev),
    'save-health-record': (el, ev) => saveHealthRecord(ev),
    'weather-search': (el, ev) => { ev.preventDefault(); searchWeatherLocations() },
    'save-measurement': (el, ev) => saveMeasurement(ev),
    'create-playlist': (el, ev) => createPlaylist(ev),
    'add-playlist-video': (el, ev) => addPlaylistVideo(ev)
  }

  function dispatch (map, el, ev) {
    if (!el) return
    const name = el.dataset.action || el.dataset.change || el.dataset.input || el.dataset.submit
    if (!name) return
    const fn = map[name]
    if (typeof fn === 'function') fn(el, ev)
  }

  function setupEventDelegation () {
    document.addEventListener('click', (ev) => {
      dispatch(CLICK_ACTIONS, ev.target.closest('[data-action]'), ev)
    })
    document.addEventListener('change', (ev) => {
      dispatch(CHANGE_ACTIONS, ev.target.closest('[data-change]'), ev)
    })
    document.addEventListener('input', (ev) => {
      dispatch(INPUT_ACTIONS, ev.target.closest('[data-input]'), ev)
    })
    document.addEventListener('submit', (ev) => {
      dispatch(SUBMIT_ACTIONS, ev.target.closest('[data-submit]'), ev)
    })

    // Drag & drop for phase slots (plans.js). The draggable element carries
    // data-drag="phase-slot" and data-phase; the drop target carries data-drop="phase-slot".
    document.addEventListener('dragstart', (ev) => {
      const el = ev.target.closest('[data-drag="phase-slot"]')
      if (el) onPhaseSlotDragStart(numOrNull(el.dataset.phase))
    })
    document.addEventListener('dragover', (ev) => {
      const el = ev.target.closest('[data-drag="phase-slot"]')
      if (el) onPhaseSlotDragOver(ev)
    })
    document.addEventListener('drop', (ev) => {
      const el = ev.target.closest('[data-drop="phase-slot"]')
      if (el) onPhaseSlotDrop(ev, numOrNull(el.dataset.phase))
    })
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupEventDelegation)
  } else {
    setupEventDelegation()
  }
})()
