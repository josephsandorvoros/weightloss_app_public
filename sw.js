/*
 * Transformation Tracker — service worker
 * - Precaches the app shell for offline use + installability.
 * - Static assets: network-first, retaining exact versioned URLs for offline use.
 * - /api/*: network only (data must stay fresh; the app degrades gracefully).
 * - Navigations: network-first with offline fallback to the cached shell.
 */

importScripts('js/exerciseImages.js?v=9')

const CACHE_NAME = 'tt-shell-v38'

const APP_SHELL = [
  '/',
  'index.html',
  'css/style.css?v=17',
  'js/vendor/dexie.js?v=3.2.6',
  'js/util.js?v=4',
  'js/icons.js?v=2',
  'js/weather.js?v=3',
  'js/exercises.js?v=16',
  'js/planData.js?v=14',
  'js/db.js?v=29',
  'js/habits.js?v=2',
  'js/coach.js?v=5',
  'js/health.js?v=2',
  'js/playlistData.js?v=1',
  'js/playlist.js?v=4',
  'js/dashboard.js?v=27',
  'js/help.js?v=11',
  'js/exerciseImages.js?v=9',
  'js/exerciseLibrary.js?v=10',
  'js/workout.js?v=25',
  'js/plans.js?v=28',
  'js/measurements.js?v=21',
  'js/photos.js?v=19',
  'js/food.js?v=11',
  'js/analytics.js?v=20',
  'js/app.js?v=38',
  'js/events.js?v=14',
  'site.webmanifest',
  'favicon.svg?v=2',
  'apple-touch-icon.png',
  'favicon-32x32.png',
  'favicon-16x16.png',
  'android-chrome-192x192.png',
  'android-chrome-512x512.png',
  'assets/exercises/credits.json?v=7',
  'assets/exercises/LICENSE-CC-BY-SA-4.0.txt?v=1',
  ...new Set(Object.values(EXERCISE_IMAGES).flatMap(reference => reference.photos.map(exerciseImageUrl)))
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // API calls always hit the network — never serve stale data.
  if (url.pathname.startsWith('/api/')) return

  // Navigations: network-first, fall back to cached shell when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone()
          caches.open(CACHE_NAME).then(cache => cache.put('index.html', copy))
          return response
        })
        .catch(() => caches.match('index.html'))
    )
    return
  }

  // Keep the same versioned key used by precaching and the page.
  const cacheKey = request.url
  event.respondWith(
    fetch(request)
      .then(response => {
        if (response.ok) {
          const copy = response.clone()
          caches.open(CACHE_NAME).then(cache => cache.put(cacheKey, copy))
        }
        return response
      })
      .catch(() => caches.match(cacheKey))
  )
})
