let currentTab = 'dashboard'

const TABS = [
  { id: 'dashboard', icon: 'home', label: 'Today' },
  { id: 'plans', icon: 'plans', label: 'Plans' },
  { id: 'workout', icon: 'workout', label: 'Workouts' },
  { id: 'exercises', icon: 'exercise', label: 'Exercises' },
  { id: 'food', icon: 'food', label: 'Food log' },
  { id: 'measurements', icon: 'measure', label: 'Measurements' },
  { id: 'photos', icon: 'photos', label: 'Progress photos' },
  { id: 'analytics', icon: 'analytics', label: 'Stats' }
]

const APP_ROUTES = [
  ...TABS,
  { id: 'habits', icon: 'check', label: 'Habits' },
  { id: 'coach', icon: 'sparkle', label: 'Lifestyle coach' },
  { id: 'health', icon: 'health', label: 'Health & records' },
  { id: 'playlist', icon: 'video', label: 'Playlist' },
  { id: 'help', icon: 'help', label: 'Help & settings' },
  { id: 'more', icon: 'more', label: 'All sections' }
]
const NAV_GROUPS = [
  { label: 'Overview', tabs: ['dashboard'] },
  { label: 'Training', tabs: ['workout', 'playlist', 'plans', 'exercises'] },
  { label: 'Tracking', tabs: ['food', 'measurements', 'photos', 'analytics'] },
  { label: 'Wellbeing', tabs: ['habits', 'coach', 'health'] },
  { label: 'Support', tabs: ['help'] }
]

function navigate (tabId) {
  currentTab = tabId

  // Clean up state from previous tab
  if (tabId !== 'workout') {
    currentExercises = []
    preLoadedCardio = []
    nextSetId = 0
  }
  if (tabId !== 'photos') {
    pendingPhotos = {}
    photosView = 'gallery'
  }
  if (tabId !== 'food') {
    resetFoodCaptureState()
  }
  if (tabId !== 'plans') {
    plansView = 'list'
    selectedPlanId = null
    selectedDayIndex = null
  }
  if (tabId !== 'exercises' && typeof closeExerciseEditorModal === 'function') {
    closeExerciseEditorModal()
  }

  document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'))
  const screen = document.getElementById(`screen-${tabId}`)
  if (screen) screen.classList.add('active')

  updateNavigation()

  if (tabId === 'dashboard') renderDashboard()
  if (tabId === 'plans') renderPlans()
  if (tabId === 'exercises') renderExercises()
  if (tabId === 'workout') renderWorkout()
  if (tabId === 'measurements') renderMeasurements()
  if (tabId === 'photos') renderPhotos()
  if (tabId === 'food') renderFood()
  if (tabId === 'analytics') renderAnalytics()
  if (tabId === 'help') renderHelp()
  if (tabId === 'playlist') renderPlaylist()
  if (tabId === 'more') renderMore()
  if (tabId === 'habits') renderHabits()
  if (tabId === 'coach') renderCoach()
  if (tabId === 'health') renderHealth()
  document.getElementById('main-content').scrollTop = 0
}

function navigationButton (t, label = t.label) {
  return `
    <button class="tab-btn" data-tab="${t.id}" data-action="navigate">
      ${appIcon(t.icon)}
      <span class="tab-label">${label}</span>
    </button>
  `
}

function groupedNavigation () {
  return NAV_GROUPS.map(group => `
    <section class="nav-group">
      <h2 class="nav-group-title">${group.label}</h2>
      ${group.tabs.map(id => navigationButton(APP_ROUTES.find(route => route.id === id))).join('')}
    </section>
  `).join('')
}

function updateNavigation () {
  document.querySelectorAll('.tab-btn').forEach(button => {
    const id = button.dataset.tab
    const grouped = button.closest('#tab-bar') && (
      (id === 'workout' && NAV_GROUPS[1].tabs.includes(currentTab)) ||
      (id === 'analytics' && NAV_GROUPS[2].tabs.includes(currentTab)) ||
      (id === 'more' && ['help', 'habits', 'coach', 'health'].includes(currentTab))
    )
    button.classList.toggle('active', id === currentTab || Boolean(grouped))
    if (id === currentTab) button.setAttribute('aria-current', 'page')
    else button.removeAttribute('aria-current')
  })
}

function renderTabBar () {
  document.querySelector('.header-help').innerHTML = appIcon('help')
  document.getElementById('desktop-navigation').innerHTML = groupedNavigation()
  document.getElementById('tab-bar').innerHTML = [
    ['dashboard', 'Today'], ['workout', 'Train'], ['analytics', 'Track'], ['more', 'More']
  ].map(([id, label]) => navigationButton(APP_ROUTES.find(route => route.id === id), label)).join('')
  updateNavigation()
}

function renderMore () {
  document.getElementById('screen-more').innerHTML = `
    <div class="page-header"><div class="page-kicker">Your personal tracker</div><h1>All sections</h1><p class="subtitle">Training, tracking, and the tools that support you.</p></div>
    <nav class="section-menu" aria-label="All app sections">${groupedNavigation()}</nav>
  `
  updateNavigation()
}

function renderScreens () {
  const container = document.getElementById('main-content')
  container.innerHTML = APP_ROUTES.map(t => `
    <div id="screen-${t.id}" class="screen ${t.id === currentTab ? 'active' : ''}"></div>
  `).join('')
}

async function init () {
  try {
    await seedData()
    renderTabBar()
    renderScreens()
    await renderDashboard()
    initCoachAi()
    initWeather()
  } catch (e) {
    console.error('Init error:', e)
    document.getElementById('main-content').innerHTML =
      `<div class="card" style="text-align:center;padding:2rem;color:var(--text-muted);margin-top:2rem;">
        <div>${appIcon('warning')}</div>
        <div style="margin-top:0.5rem;">Something went wrong loading the app.</div>
        <div style="font-size:0.8rem;margin-top:0.25rem;">${escapeHtml(e.message)}</div>
        <button class="action-btn" data-action="reload" style="margin-top:1rem;">Reload</button>
      </div>`
  }
}

// Service worker: offline support + installability (PWA).
function registerServiceWorker () {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js?v=38').catch(err => {
      console.warn('Service worker registration failed:', err)
    })
  }
}

document.addEventListener('DOMContentLoaded', () => {
  init()
  registerServiceWorker()
})
