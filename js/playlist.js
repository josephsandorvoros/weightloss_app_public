const starterPlaylistById = new Map(STARTER_PLAYLIST.map(video => [video.id, video]))
let playlistView = 'remaining'
let playlistSearch = ''
let playlistDayLimit = 12
let activePlaylist = ''
const starterList = { id: '', name: 'Starter playlist' }

function playlistRecord (name) {
  name = name.trim()
  if (!name || name.length > 60) {
    throw new Error('Choose a new playlist name between 1 and 60 characters.')
  }
  return { kind: 'list', id: `list:${name.toLowerCase()}`, name }
}

function playlistVideoId (listId, videoId) {
  return listId ? JSON.stringify([listId, videoId]) : videoId
}

async function getPlaylistVideos (listId = activePlaylist, rows) {
  const videos = new Map(listId ? [] : starterPlaylistById)
  for (const video of rows || await db.playlist.toArray()) {
    if (video.kind !== 'list' && (video.listId || '') === listId) videos.set(video.id, video)
  }
  return [...videos.values()].filter(video => !video.removed)
}

async function getPlaylistVideo (id) {
  return (await db.playlist.get(id)) || starterPlaylistById.get(id)
}

function playlistDuration (seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Duration needed'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const remainder = String(seconds % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${remainder}` : `${minutes}:${remainder}`
}

function normalizeVideoUrl (value) {
  const url = new URL(String(value).trim())
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.href.length > 2048) {
    throw new Error('Enter a video link starting with https:// or http://, without a username or password.')
  }
  const host = url.hostname.toLowerCase()
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be'].includes(host)) {
    const parts = url.pathname.split('/').filter(Boolean)
    const id = host.endsWith('youtu.be') ? parts[0]
      : parts[0] === 'watch' ? url.searchParams.get('v')
        : ['shorts', 'embed', 'live'].includes(parts[0]) ? parts[1] : null
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error('Enter a link to one YouTube video, not a channel or playlist.')
    return { id, url: `https://www.youtube.com/watch?v=${id}` }
  }
  return { id: url.href, url: url.href }
}

function playlistVideoFromForm (title, url, minutes) {
  const durationSeconds = Math.round(Number(minutes) * 60)
  if (!title.trim() || title.trim().length > 200) throw new Error('Enter a video title between 1 and 200 characters.')
  if (!Number.isFinite(durationSeconds) || durationSeconds < 1 || durationSeconds > 86400) {
    throw new Error('Enter a duration between 1 second and 1,440 minutes.')
  }
  return {
    ...normalizeVideoUrl(url), title: title.trim(), durationSeconds,
    channel: '', category: '', day: null, completedDate: null
  }
}

function validatePlaylistRecord (video) {
  if (video.kind === 'list') {
    if (typeof video.name !== 'string' || video.id !== playlistRecord(video.name).id ||
        video.completedDate != null || video.listId != null) throw new Error('Invalid playlist in backup.')
    return
  }
  if (typeof video.title !== 'string' || !video.title.trim() || video.title.length > 200 ||
      typeof video.url !== 'string' || playlistVideoId(video.listId, normalizeVideoUrl(video.url).id) !== video.id) {
    throw new Error('Invalid playlist video title or link in backup.')
  }
  if (video.durationSeconds != null &&
      (!Number.isSafeInteger(video.durationSeconds) || video.durationSeconds < 1 || video.durationSeconds > 86400)) {
    throw new Error('Invalid playlist video duration in backup.')
  }
  if (video.completedDate != null &&
      (typeof video.completedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(video.completedDate) ||
       todayStr(parseCalendarDate(video.completedDate)) !== video.completedDate ||
       !video.durationSeconds || video.removed)) {
    throw new Error('Invalid playlist completion in backup.')
  }
  if (video.day != null && (!Number.isSafeInteger(video.day) || video.day < 1)) {
    throw new Error('Invalid playlist day in backup.')
  }
}

async function rebuildPlaylistSession (date) {
  const videos = await db.playlist.where('completedDate').equals(date).toArray()
  const existing = await db.workouts.where('playlistDate').equals(date).first()
  if (existing) await db.activity.where('workoutId').equals(existing.id).delete()
  if (videos.length === 0) {
    if (existing) await db.workouts.delete(existing.id)
    return
  }
  const session = {
    type: 'video',
    date: existing?.date || new Date(`${date}T00:00:00`).toISOString(),
    playlistDate: date,
    duration: videos.reduce((sum, video) => sum + video.durationSeconds, 0) / 60,
    videos: videos.map(({ id, title, url, durationSeconds }) => ({ id, title, url, durationSeconds }))
  }
  const workoutId = existing
    ? (await db.workouts.put({ ...session, id: existing.id }))
    : (await db.workouts.add(session))
  await db.activity.add({
    date: session.date, type: 'video', workoutId,
    text: `Videos: ${videos.length} completed — ${formatNum(session.duration)} min`
  })
}

async function setPlaylistCompletion (id, completed, date = todayStr(), durationSeconds) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || todayStr(parseCalendarDate(date)) !== date) {
    throw new Error('Invalid workout date.')
  }
  await db.transaction('rw', db.playlist, db.workouts, db.activity, async () => {
    const video = await getPlaylistVideo(id)
    if (!video || video.removed) throw new Error('This video is no longer in the playlist.')
    if (Boolean(video.completedDate) === completed) return
    const seconds = durationSeconds ?? video.durationSeconds
    if (completed && (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 86400)) {
      throw new Error('Enter the video duration before marking it done.')
    }
    const sessionDate = completed ? date : video.completedDate
    await db.playlist.put({
      ...video,
      durationSeconds: seconds,
      completedDate: completed ? date : null,
      completedAt: completed ? new Date().toISOString() : null
    })
    await rebuildPlaylistSession(sessionDate)
  })
}

async function undoPlaylistSession (workout) {
  await db.transaction('rw', db.playlist, db.workouts, db.activity, async () => {
    await db.playlist.where('completedDate').equals(workout.playlistDate)
      .modify({ completedDate: null, completedAt: null })
    await db.activity.where('workoutId').equals(workout.id).delete()
    await db.workouts.delete(workout.id)
  })
}

function selectPlaylist (id) {
  activePlaylist = id
  playlistSearch = ''
  setPlaylistView('remaining')
}

async function createPlaylist (event) {
  event.preventDefault()
  try {
    const list = playlistRecord(event.target.elements.playlistName.value)
    if (list.name.toLowerCase() === starterList.name.toLowerCase()) throw new Error('That playlist already exists.')
    await db.playlist.add(list)
    selectPlaylist(list.id)
  } catch (error) {
    alert(error.name === 'ConstraintError' ? 'That playlist already exists.' : error.message)
  }
}

function playlistOptions (lists, selected) {
  return lists.map(list => `<option value="${escapeAttr(list.id)}" ${list.id === selected ? 'selected' : ''}>${escapeHtml(list.name)}</option>`).join('')
}

async function renderPlaylist () {
  const el = document.getElementById('screen-playlist')
  try {
    const rows = await db.playlist.toArray()
    const lists = [starterList, ...rows.filter(row => row.kind === 'list')]
    if (!lists.some(list => list.id === activePlaylist)) activePlaylist = ''
    const videos = await getPlaylistVideos(activePlaylist, rows)
    const done = videos.filter(video => video.completedDate).length
    el.innerHTML = `
      <div class="page-header">
        <button class="action-btn" data-action="navigate" data-tab="workout">Back to workouts</button>
        <div class="page-kicker">Video training</div>
        <h1>Workout playlist</h1>
        <div class="subtitle">Each playlist keeps its own checkmarks.</div>
      </div>
      <div class="card playlist-summary">
        <div class="playlist-picker">
          <label class="playlist-search">Current playlist
            <select data-change="select-playlist">${playlistOptions(lists, activePlaylist)}</select>
          </label>
          <details class="playlist-add">
            <summary>New playlist</summary>
            <form data-submit="create-playlist">
              <label>Playlist name<input name="playlistName" maxlength="60" required></label>
              <button type="submit" class="action-btn accent">Create playlist</button>
            </form>
          </details>
        </div>
        <template id="playlist-destinations">${playlistOptions(lists.filter(list => list.id !== activePlaylist))}</template>
        <div class="card-title">${videos.length - done} to go <span>${done} of ${videos.length} completed</span></div>
        <progress class="playlist-progress" max="${videos.length || 1}" value="${done}" aria-label="Playlist completion"></progress>
        <p>Done videos leave your queue. Everything you finish on the same calendar date counts as one video workout in Home and Stats.</p>
      </div>
      <details class="card playlist-add">
        <summary>Add a video</summary>
        <form data-submit="add-playlist-video">
          <label>Title<input id="playlist-title" maxlength="200" required></label>
          <label>Video link<input id="playlist-url" type="url" placeholder="https://www.youtube.com/watch?v=..." required></label>
          <label>Duration (minutes)<input id="playlist-minutes" type="number" min="0.0167" max="1440" step="any" required></label>
          <button type="submit" class="action-btn accent">Add to playlist</button>
        </form>
      </details>
      <div class="playlist-toolbar">
        <div class="playlist-views" role="group" aria-label="Playlist view">
          <button class="action-btn" data-action="playlist-view" data-view="remaining" aria-pressed="${playlistView === 'remaining'}">Remaining (${videos.length - done})</button>
          <button class="action-btn" data-action="playlist-view" data-view="completed" aria-pressed="${playlistView === 'completed'}">Completed (${done})</button>
        </div>
        <label class="playlist-search">Find a video
          <input type="search" data-input="playlist-search" value="${escapeAttr(playlistSearch)}" placeholder="Title, channel, or category">
        </label>
      </div>
      <div id="playlist-items" aria-live="polite"></div>
    `
    await renderPlaylistItems(videos)
  } catch (error) {
    console.error('Playlist load failed:', error)
    el.innerHTML = `<div class="card" role="alert">Could not load the playlist: ${escapeHtml(error.message)}</div>`
  }
}

async function renderPlaylistItems (source) {
  const el = document.getElementById('playlist-items')
  try {
    const videos = source || await getPlaylistVideos()
    const destinations = document.getElementById('playlist-destinations').innerHTML
    const query = playlistSearch.trim().toLowerCase()
    const filtered = videos.filter(video =>
      Boolean(video.completedDate) === (playlistView === 'completed') &&
      [video.title, video.channel, video.category].join(' ').toLowerCase().includes(query)
    )
    const groups = new Map()
    for (const video of filtered) {
      const day = video.day || 0
      if (!groups.has(day)) groups.set(day, [])
      groups.get(day).push(video)
    }
    const days = [...groups.keys()].sort((a, b) => a - b)
    el.innerHTML = days.slice(0, playlistDayLimit).map(day => {
      const entries = groups.get(day)
      const seconds = entries.reduce((sum, video) => sum + (video.durationSeconds || 0), 0)
      const missing = entries.filter(video => !video.durationSeconds).length
      return `
        <section class="card playlist-day" aria-label="${day ? `Day ${day}` : 'Added videos'}">
          <div class="playlist-day-heading">
            <h2>${day ? `<span>DAY</span> ${day}` : 'Added videos'}</h2>
            <div>${entries.length} video${entries.length === 1 ? '' : 's'}${seconds ? ` · ${playlistDuration(seconds)}` : ''}${missing ? ' + duration needed' : ''}</div>
          </div>
          ${entries.map(video => `
            <div class="playlist-video">
              <input type="checkbox" data-change="playlist-complete" data-id="${escapeAttr(video.id)}" ${video.completedDate ? 'checked' : ''} aria-label="${escapeAttr(`${video.completedDate ? 'Undo completion of' : 'Mark done:'} ${video.title}`)}">
              <div class="playlist-video-content">
                <a href="${escapeAttr(normalizeVideoUrl(video.url).url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(video.title)}</a>
                <div class="playlist-video-meta">${escapeHtml([video.channel, video.category, playlistDuration(video.durationSeconds)].filter(Boolean).join(' · '))}</div>
                ${video.completedDate ? `<div class="playlist-video-meta">Completed ${formatDateShort(video.completedDate)} · uncheck to undo</div>` : ''}
                ${!video.durationSeconds ? `<label class="playlist-duration-input">Minutes (needed to log)<input type="number" min="0.0167" max="1440" step="any" data-video-minutes></label>` : ''}
                ${destinations ? `<select class="playlist-copy" data-change="copy-playlist-video" data-id="${escapeAttr(video.id)}" aria-label="${escapeAttr(`Copy ${video.title} to playlist`)}"><option disabled selected>Copy to…</option>${destinations}</select>` : ''}
              </div>
              ${!video.completedDate ? `<button class="icon-btn" data-action="remove-playlist-video" data-id="${escapeAttr(video.id)}" aria-label="${escapeAttr(`Remove ${video.title}`)}">${appIcon('close')}</button>` : ''}
            </div>
          `).join('')}
        </section>`
    }).join('') || `<div class="card playlist-empty">${query ? 'No videos match your search.' : playlistView === 'completed' ? 'No completed videos yet. Finish one from Remaining to start your history.' : 'Your queue is clear. Add another video, or revisit Completed.'}</div>`
    if (days.length > playlistDayLimit) {
      el.innerHTML += `<button class="action-btn playlist-more" data-action="playlist-more">Show more (${days.length - playlistDayLimit} groups remaining)</button>`
    }
  } catch (error) {
    console.error('Playlist list failed:', error)
    el.innerHTML = `<div class="card" role="alert">Could not load videos: ${escapeHtml(error.message)}</div>`
  }
}

function setPlaylistView (view) {
  playlistView = view === 'completed' ? 'completed' : 'remaining'
  playlistDayLimit = 12
  renderPlaylist()
}

function searchPlaylist (value) {
  playlistSearch = value
  playlistDayLimit = 12
  renderPlaylistItems()
}

function showMorePlaylist () {
  playlistDayLimit += 12
  renderPlaylistItems()
}

async function togglePlaylistCompletion (input) {
  const completed = input.checked
  const minutesInput = input.closest('.playlist-video').querySelector('[data-video-minutes]')
  const seconds = minutesInput ? Math.round(Number(minutesInput.value) * 60) : undefined
  input.disabled = true
  try {
    await setPlaylistCompletion(input.dataset.id, completed, todayStr(), seconds)
    await renderPlaylist()
  } catch (error) {
    console.error('Playlist completion failed:', error)
    input.checked = !completed
    alert(error.message)
    if (minutesInput) minutesInput.focus()
  } finally {
    input.disabled = false
  }
}

async function savePlaylistVideo (video, listId) {
  const id = playlistVideoId(listId, normalizeVideoUrl(video.url).id)
  await db.transaction('rw', db.playlist, async () => {
    if (listId && (await db.playlist.get(listId))?.kind !== 'list') throw new Error('Playlist not found.')
    const existing = await getPlaylistVideo(id)
    if (existing && !existing.removed) throw new Error('This video is already in that playlist. Check Remaining or Completed.')
    await db.playlist.put({ ...video, id, listId, completedDate: null, completedAt: null })
  })
}

async function copyPlaylistVideo (select) {
  const destination = select.value
  const name = select.selectedOptions[0].textContent
  select.disabled = true
  try {
    const video = await getPlaylistVideo(select.dataset.id)
    if (!video || video.removed) throw new Error('This video is no longer in the playlist.')
    await savePlaylistVideo(video, destination)
    select.options[0].textContent = `Copied to ${name}`
  } catch (error) {
    alert(error.message)
  } finally {
    select.selectedIndex = 0
    select.disabled = false
  }
}

async function addPlaylistVideo (event) {
  event.preventDefault()
  const submit = event.target.querySelector('button[type="submit"]')
  submit.disabled = true
  try {
    const video = playlistVideoFromForm(
      document.getElementById('playlist-title').value,
      document.getElementById('playlist-url').value,
      document.getElementById('playlist-minutes').value
    )
    await savePlaylistVideo(video, activePlaylist)
    playlistView = 'remaining'
    playlistSearch = ''
    await renderPlaylist()
  } catch (error) {
    console.error('Add playlist video failed:', error)
    alert(error.message)
  } finally {
    submit.disabled = false
  }
}

async function removePlaylistVideo (id) {
  if (!confirm('Remove this video from your playlist?')) return
  try {
    await db.transaction('rw', db.playlist, async () => {
      const video = await getPlaylistVideo(id)
      if (!video || video.removed) throw new Error('This video is no longer in the playlist.')
      if (video.completedDate) throw new Error('Undo completion before removing this video.')
      if (starterPlaylistById.has(id)) await db.playlist.put({ ...video, removed: true })
      else await db.playlist.delete(id)
    })
    await renderPlaylist()
  } catch (error) {
    console.error('Remove playlist video failed:', error)
    alert(error.message)
  }
}
