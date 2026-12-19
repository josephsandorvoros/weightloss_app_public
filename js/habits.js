let habitWeek = ''
let habitEditingId = null

function validateHabit (habit) {
  if (!habit || typeof habit.id !== 'string' || !habit.id || typeof habit.name !== 'string' ||
      !habit.name.trim() || habit.name.length > 80 || typeof habit.note !== 'string' || habit.note.length > 300 ||
      !isCalendarDay(habit.createdOn) || !(habit.archivedOn === null || (isCalendarDay(habit.archivedOn) && habit.archivedOn >= habit.createdOn))) {
    throw new Error('Invalid habit. Use a name up to 80 characters and a valid creation date.')
  }
}

function validateHabitEntry (entry) {
  if (!entry || typeof entry.habitId !== 'string' || !isCalendarDay(entry.date) || entry.id !== `${entry.habitId}:${entry.date}`) {
    throw new Error('Invalid daily habit check-in.')
  }
}

function habitStreaks (habit, entries, today = todayStr()) {
  const days = [...new Set(entries.filter(entry => entry.habitId === habit.id && isCalendarDay(entry.date) &&
    entry.date >= habit.createdOn && entry.date <= today).map(entry => entry.date))].sort()
  const completed = new Set(days)
  let current = 0
  let day = completed.has(today) ? today : offsetCalendarDay(today, -1)
  while (completed.has(day)) {
    current++
    day = offsetCalendarDay(day, -1)
  }
  let best = 0
  let run = 0
  let previous = null
  for (const date of days) {
    run = previous && offsetCalendarDay(previous, 1) === date ? run + 1 : 1
    best = Math.max(best, run)
    previous = date
  }
  return { current, best }
}

async function setHabitCompletion (id, date, done) {
  if (!isCalendarDay(date) || date > todayStr()) throw new Error('Choose today or a past calendar date.')
  await db.transaction('rw', db.habits, db.habitEntries, async () => {
    const habit = await db.habits.get(id)
    if (!habit || habit.archivedOn || date < habit.createdOn) throw new Error('Restore the habit first, and choose a date on or after it was created.')
    const entryId = `${id}:${date}`
    if (done) await db.habitEntries.put({ id: entryId, habitId: id, date })
    else await db.habitEntries.delete(entryId)
  })
}

function habitWeekStart (date = todayStr()) {
  return offsetCalendarDay(date, -parseCalendarDate(date).getDay())
}

async function renderHabits () {
  const el = document.getElementById('screen-habits')
  el.innerHTML = '<div class="card" role="status">Loading habits...</div>'
  try {
    const [habits, entries] = await Promise.all([db.habits.toArray(), db.habitEntries.toArray()])
    const today = todayStr()
    const start = habitWeek || habitWeekStart(today)
    const dates = Array.from({ length: 7 }, (_, index) => offsetCalendarDay(start, index))
    const checked = new Set(entries.map(entry => entry.id))
    const editing = habits.find(habit => habit.id === habitEditingId)
    const active = habits.filter(habit => !habit.archivedOn)
    el.innerHTML = `
      <div class="page-header"><div class="page-kicker">Small actions, your way</div><h1>Habits</h1><p class="subtitle">Daily check-ins, without an all-or-nothing score.</p></div>
      <section class="card"><h2 class="card-title">Today / ${escapeHtml(formatDateLong(today))}</h2>
        ${active.length ? active.map(habit => {
          const streak = habitStreaks(habit, entries)
          return `<div class="habit-row"><label class="habit-today"><input type="checkbox" data-change="habit-complete" data-id="${escapeAttr(habit.id)}" data-date="${today}" ${checked.has(`${habit.id}:${today}`) ? 'checked' : ''}><span><strong>${escapeHtml(habit.name)}</strong>${habit.note ? `<small>${escapeHtml(habit.note)}</small>` : ''}<small>${streak.current} day current streak / ${streak.best} day best</small></span></label><div class="wellness-inline"><button class="icon-btn" data-action="edit-habit" data-id="${escapeAttr(habit.id)}" aria-label="Edit ${escapeAttr(habit.name)}">${appIcon('edit')}</button><button class="action-btn" data-action="archive-habit" data-id="${escapeAttr(habit.id)}">Archive</button></div></div>`
        }).join('') : '<p class="wellness-muted">No active habits yet. Add one small daily action below.</p>'}
        <p class="wellness-muted">Current streak includes yesterday while today is still open. Missing days break a streak, not your progress.</p>
      </section>
      <section class="card"><div class="wellness-heading"><h2 class="card-title">Weekly history</h2><div class="wellness-inline"><button class="icon-btn" data-action="habit-week" data-offset="-7" aria-label="Previous week">${appIcon('arrow-left')}</button><span>${escapeHtml(formatDateShort(start))} - ${escapeHtml(formatDateShort(dates[6]))}</span><button class="icon-btn" data-action="habit-week" data-offset="7" aria-label="Next week" ${start >= habitWeekStart(today) ? 'disabled' : ''}>${appIcon('arrow-right')}</button></div></div>
        ${habits.length ? `<div class="habit-history-wrap"><table class="habit-history"><thead><tr><th scope="col">Habit</th>${dates.map(date => `<th scope="col">${parseCalendarDate(date).toLocaleDateString([], { weekday: 'short' })}<br>${parseCalendarDate(date).getDate()}</th>`).join('')}</tr></thead><tbody>${habits.map(habit => `<tr><th scope="row">${escapeHtml(habit.name)}${habit.archivedOn ? ' (archived)' : ''}</th>${dates.map(date => `<td><input type="checkbox" data-change="habit-complete" data-id="${escapeAttr(habit.id)}" data-date="${date}" aria-label="${escapeAttr(`${habit.name}, ${formatDateLong(date)}`)}" ${checked.has(`${habit.id}:${date}`) ? 'checked' : ''} ${date > today || date < habit.createdOn || habit.archivedOn ? 'disabled' : ''}></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="wellness-muted">Your check-ins will appear here. Past days can be corrected; future days cannot be checked.</p>'}
      </section>
      <section class="card"><h2 class="card-title">${editing ? 'Edit habit' : 'Add a daily habit'}</h2><form class="wellness-form" data-submit="save-habit">
        <label>Name<input name="name" required maxlength="80" value="${escapeAttr(editing?.name || '')}" placeholder="A short walk after lunch"></label>
        <label>Optional cue or note<input name="note" maxlength="300" value="${escapeAttr(editing?.note || '')}" placeholder="Keep the first step small"></label>
        <div class="wellness-inline"><button class="action-btn accent" type="submit">${editing ? 'Save changes' : 'Add habit'}</button>${editing ? '<button class="action-btn" type="button" data-action="cancel-habit-edit">Cancel</button>' : ''}</div>
      </form></section>
      ${habits.some(habit => habit.archivedOn) ? `<section class="card"><h2 class="card-title">Archived habits</h2><p class="wellness-muted">History is kept. Restore a habit to check it in again; calendar gaps still break streaks.</p>${habits.filter(habit => habit.archivedOn).map(habit => `<div class="habit-row"><span>${escapeHtml(habit.name)}</span><button class="action-btn" data-action="restore-habit" data-id="${escapeAttr(habit.id)}">Restore</button></div>`).join('')}</section>` : ''}`
  } catch (error) {
    console.error('Habits could not load:', error)
    el.innerHTML = `<div class="card" role="alert">Could not load habits. ${escapeHtml(error.message)}</div>`
  }
}

async function saveHabit (event) {
  event.preventDefault()
  try {
    const values = new FormData(event.target)
    const existing = habitEditingId ? await db.habits.get(habitEditingId) : null
    if (habitEditingId && !existing) throw new Error('This habit no longer exists. Reload the page.')
    const habit = { id: existing?.id || wellnessId(), createdOn: existing?.createdOn || todayStr(), archivedOn: existing?.archivedOn || null, name: String(values.get('name')).trim(), note: String(values.get('note')).trim() }
    validateHabit(habit)
    await db.habits.put(habit)
    habitEditingId = null
    await renderHabits()
  } catch (error) { reportWellnessError(error) }
}

async function toggleHabit (input) {
  const done = input.checked
  input.disabled = true
  try {
    await setHabitCompletion(input.dataset.id, input.dataset.date, done)
    if (currentTab === 'dashboard') await renderDashboard()
    else await renderHabits()
  } catch (error) {
    input.checked = !done
    input.disabled = false
    reportWellnessError(error)
  }
}

async function archiveHabit (id, restore = false) {
  try {
    const habit = await db.habits.get(id)
    if (!habit) throw new Error('This habit no longer exists.')
    await db.habits.put({ ...habit, archivedOn: restore ? null : todayStr() })
    await renderHabits()
  } catch (error) { reportWellnessError(error) }
}

async function renderDashboardHabits () {
  const [habits, entries] = await Promise.all([db.habits.toArray(), db.habitEntries.toArray()])
  const active = habits.filter(habit => !habit.archivedOn)
  const checked = new Set(entries.filter(entry => entry.date === todayStr()).map(entry => entry.habitId))
  return `<section class="card daily-habits-card"><div class="wellness-heading"><h2 class="card-title">${appIcon('check')} Daily habits</h2><button class="action-btn" data-action="navigate" data-tab="habits">View habits</button></div>${active.length ? `<p class="wellness-muted">${active.filter(habit => checked.has(habit.id)).length} of ${active.length} checked in today</p>${active.slice(0, 5).map(habit => `<label class="habit-today"><input type="checkbox" data-change="habit-complete" data-id="${escapeAttr(habit.id)}" data-date="${todayStr()}" ${checked.has(habit.id) ? 'checked' : ''}><span>${escapeHtml(habit.name)}</span></label>`).join('')}` : '<p class="wellness-muted">Choose one small daily action to start building your rhythm.</p>'}<div class="wellness-inline"><button class="action-btn" data-action="navigate" data-tab="coach">Lifestyle coach</button><button class="action-btn" data-action="navigate" data-tab="health">Health info & records</button></div></section>`
}
