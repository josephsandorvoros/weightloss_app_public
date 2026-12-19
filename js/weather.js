const WEATHER_LOCATION_KEY = 'transform-weather-location'
const WEATHER_CACHE_KEY = 'transform-weather-cache'
const WEATHER_MAX_AGE = 15 * 60 * 1000
const weatherState = { location: null, report: null, fetchedAt: 0, attemptedAt: 0, message: '', storageMessage: '', results: [], search: '', controller: null, locationVersion: 0, searchController: null }

function validWeatherLocation (location) {
  return location && Number.isFinite(location.latitude) && Math.abs(location.latitude) <= 90 &&
    Number.isFinite(location.longitude) && Math.abs(location.longitude) <= 180 && typeof location.label === 'string'
}

function weatherCondition (code) {
  if (code === 0) return ['clear', 'Clear']
  if ([1, 2].includes(code)) return ['partly', 'Partly cloudy']
  if (code === 3) return ['cloudy', 'Overcast']
  if ([45, 48].includes(code)) return ['fog', 'Fog']
  if ([51, 53, 55, 56, 57].includes(code)) return ['rain', 'Drizzle']
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return ['rain', 'Rain']
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ['snow', 'Snow']
  if ([95, 96, 99].includes(code)) return ['storm', 'Thunderstorms']
  return ['unknown', 'Conditions unavailable']
}

function validWeatherReport (report) {
  return report && Number.isFinite(report.temperatureC) && Number.isFinite(report.observedAt) &&
    (report.windSpeedKmh === undefined || (Number.isFinite(report.windSpeedKmh) && report.windSpeedKmh >= 0)) &&
    [0, 1].includes(report.isDay) && weatherCondition(report.code)[0] !== 'unknown' &&
    ['sunrise', 'sunset'].every(key => report[key] === null || Number.isFinite(report[key]))
}

function bannerDayPhase (date = new Date(), report = null) {
  const now = date.getTime() / 1000
  if (report && Number.isFinite(report.sunrise) && Number.isFinite(report.sunset) &&
      now > report.sunrise - 43200 && now < report.sunset + 43200) {
    if (Math.abs(now - report.sunrise) <= 2700) return 'dawn'
    if (Math.abs(now - report.sunset) <= 2700) return 'dusk'
    return now > report.sunrise && now < report.sunset ? 'day' : 'night'
  }
  if (report && (report.sunrise === null || report.sunset === null)) return report.isDay ? 'day' : 'night'
  const hour = date.getHours()
  return hour < 5 || hour >= 20 ? 'night' : hour < 8 ? 'dawn' : hour < 17 ? 'day' : 'dusk'
}

function bannerScene (phase, overlay = 'none') {
  const night = phase === 'night'
  const lines = overlay === 'wind' ? 'M83 94h92a14 14 0 1 0-14-14M72 115h127M102 126h60a7 7 0 1 1-7 7' : ''
  const flake = 'M0-13v26m-11-19 22 12m-22 0 22-12'
  return `<svg class="weather-scene${night ? ' weather-scene-night' : ''}" viewBox="0 0 280 150" preserveAspectRatio="xMaxYMax" role="img" aria-label="${night ? 'Moon' : 'Sun'}${overlay === 'none' ? '' : ` with ${overlay === 'storm' ? 'lightning' : overlay}`}"><g transform="translate(70 0)">
    ${night ? '<path class="scene-moon" d="M153 18a65 65 0 1 0 0 128 72 72 0 0 1 0-128Z"/>' : '<path class="scene-sun" d="M45 150a95 95 0 0 1 190 0Z"/>'}
    ${overlay === 'rain' ? '<path class="scene-overlay scene-rain" transform="translate(63 70) scale(.55)" d="M101 78c-9 12-14 19-14 25a14 14 0 0 0 28 0c0-6-5-13-14-25Zm40 15c-9 12-14 19-14 25a14 14 0 0 0 28 0c0-6-5-13-14-25Zm40-15c-9 12-14 19-14 25a14 14 0 0 0 28 0c0-6-5-13-14-25Z"/>' : ''}
    ${overlay === 'storm' ? '<path class="scene-overlay scene-lightning" transform="translate(63 65) scale(.55)" d="m153 65-42 48h29l-13 33 51-55h-31l16-26Z"/>' : ''}
    ${['rain', 'storm'].includes(overlay) ? '<path class="scene-overlay scene-cloud" d="M111 108a14 14 0 0 1-1-28 22 22 0 0 1 41-5 17 17 0 0 1 28 15 9 9 0 0 1-1 18Z"/>' : ''}
    ${overlay === 'snow' ? `<g class="scene-snow">${[[113, 84, 1], [160, 79, .75], [140, 109, .9], [184, 112, .7], [104, 128, .6]].map(([x, y, scale]) => `<g class="scene-snowflake" transform="translate(${x} ${y}) scale(${scale})"><path class="scene-overlay-outline" d="${flake}"/><path class="scene-overlay-lines" d="${flake}"/></g>`).join('')}</g>` : ''}
    ${lines ? `<path class="scene-overlay-outline" d="${lines}"/><path class="scene-overlay-lines scene-${overlay}" d="${lines}"/>` : ''}
  </g></svg>`
}

function weatherIsStale () {
  return !weatherState.report || Date.now() - weatherState.fetchedAt >= WEATHER_MAX_AGE ||
    Date.now() - weatherState.report.observedAt * 1000 > 2 * WEATHER_MAX_AGE
}

function renderWeatherBanner () {
  const report = weatherIsStale() ? null : weatherState.report
  const condition = report ? weatherCondition(report.code)[0] : 'unknown'
  const overlay = ['rain', 'snow', 'storm'].includes(condition) ? condition : report?.windSpeedKmh >= 25 ? 'wind' : 'none'
  return bannerScene(bannerDayPhase(new Date(), report), overlay)
}

function renderWeatherSettings () {
  const report = weatherState.report
  return `<section class="card weather-settings"><h2 class="card-title">${appIcon('sun')} Banner weather</h2>
    <p>Optional browser location, or choose a city / ZIP. City/postal searches and approximate coordinates (rounded to 0.1&deg;, about 11 km) go to Open-Meteo through your server. Saved location stays in this browser, separate from synced health records; precise GPS coordinates are never sent.</p>
    <p class="weather-status" role="status">${escapeHtml([weatherState.message || (weatherState.location ? `Using ${weatherState.location.label}.` : 'Weather is off. The scene still follows local time.'), weatherState.storageMessage].filter(Boolean).join(' '))}</p>
    ${report ? `<p class="weather-status">${weatherIsStale() ? 'Cached weather' : 'Weather updated'} / ${escapeHtml(new Date(report.observedAt * 1000).toLocaleString())}${weatherIsStale() ? '. The banner shows time of day only.' : ''}</p>` : ''}
    <div class="weather-controls"><button class="action-btn" data-action="weather-location">${appIcon('profile')} Use my location</button>${weatherState.location ? '<button class="action-btn" data-action="refresh-weather">Refresh weather</button>' : ''}<button class="action-btn" data-action="disable-weather">Turn weather off</button></div>
    <form class="weather-search" data-submit="weather-search"><label for="weather-city">City or ZIP/postal code</label>
      <div><input id="weather-city" type="search" minlength="2" maxlength="100" required value="${escapeAttr(weatherState.search)}" placeholder="City, state/country or postal code"><button class="action-btn" type="submit">${appIcon('search')} Search</button></div>
    </form>
    <div class="weather-results">${weatherState.results.map((location, index) => `<button class="action-btn" data-action="choose-weather-location" data-index="${index}">${escapeHtml(location.label)}</button>`).join('')}</div>
    <p>Choose the matching result. Browser location needs HTTPS or localhost; city/ZIP lookup also works on your existing HTTP connection. Weather refreshes every 15 minutes while Today is open. Old reports are marked cached here; the banner then shows only its sun or moon.</p>
    <p>Weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>.</p>
  </section>`
}

function updateWeatherBanner () {
  const element = document.getElementById('banner-environment')
  if (element) element.innerHTML = renderWeatherBanner()
}

async function updateWeatherViews () {
  updateWeatherBanner()
  if (currentTab === 'help') await renderHelp()
}

async function weatherJson (url, signal) {
  const response = await fetch(url, { signal, cache: 'no-store' })
  const payload = await response.json()
  if (!response.ok) throw new Error(payload.error || `Weather request failed (${response.status}).`)
  return payload
}

async function refreshWeather () {
  if (!weatherState.location) {
    weatherState.message = 'Enable location or choose a city in Settings first.'
    return updateWeatherViews()
  }
  weatherState.controller?.abort()
  const controller = new AbortController()
  weatherState.controller = controller
  const location = weatherState.location
  weatherState.attemptedAt = Date.now()
  const timeout = setTimeout(() => controller.abort(), 10000)
  try {
    const query = new URLSearchParams({ latitude: location.latitude, longitude: location.longitude })
    const payload = await weatherJson(`/api/weather?${query}`, controller.signal)
    if (!validWeatherReport(payload.weather)) throw new Error('Weather service returned an invalid report.')
    if (controller !== weatherState.controller) return
    weatherState.report = payload.weather
    weatherState.fetchedAt = Date.now()
    weatherState.message = ''
    try {
      localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify({ location, report: payload.weather, fetchedAt: weatherState.fetchedAt }))
    } catch (error) {
      console.warn('Weather cache could not be saved:', error)
      weatherState.message = 'Weather loaded, but this browser could not save an offline copy.'
    }
  } catch (error) {
    if (controller !== weatherState.controller) return
    console.warn('Weather refresh failed:', error)
    weatherState.message = 'Weather is unavailable. The banner is showing time of day only. Try refreshing here when online.'
    weatherState.fetchedAt = 0
  } finally {
    clearTimeout(timeout)
  }
  await updateWeatherViews()
}

async function saveWeatherLocation (location) {
  weatherState.locationVersion++
  weatherState.searchController?.abort()
  weatherState.searchController = null
  weatherState.storageMessage = ''
  weatherState.controller?.abort()
  weatherState.controller = null
  weatherState.location = { ...location, latitude: Math.round(location.latitude * 10) / 10, longitude: Math.round(location.longitude * 10) / 10 }
  weatherState.report = null
  weatherState.fetchedAt = 0
  weatherState.results = []
  try {
    localStorage.setItem(WEATHER_LOCATION_KEY, JSON.stringify(weatherState.location))
    localStorage.removeItem(WEATHER_CACHE_KEY)
  } catch (error) {
    console.warn('Weather location could not be saved:', error)
    weatherState.storageMessage = 'This browser could not save your weather location. It will last only for this visit.'
  }
  await refreshWeather()
}

function requestWeatherLocation () {
  const version = ++weatherState.locationVersion
  if (!window.isSecureContext || !navigator.geolocation) {
    weatherState.message = 'Browser location needs HTTPS or localhost. Choose a city or ZIP in Location settings instead.'
    return updateWeatherViews()
  }
  weatherState.message = 'Waiting for your browser location permission...'
  updateWeatherViews()
  navigator.geolocation.getCurrentPosition(position => {
    if (version !== weatherState.locationVersion) return
    saveWeatherLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude, label: 'Approximate device location' })
  }, error => {
    if (version !== weatherState.locationVersion) return
    console.warn('Browser location unavailable:', error.code)
    weatherState.message = 'Location was not shared. Choose a city or ZIP in Location settings instead.'
    updateWeatherViews()
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 15 * 60 * 1000 })
}

async function searchWeatherLocations () {
  const search = document.getElementById('weather-city').value.trim()
  weatherState.search = search
  weatherState.results = []
  const timeout = new AbortController()
  weatherState.searchController?.abort()
  weatherState.searchController = timeout
  const timer = setTimeout(() => timeout.abort(), 10000)
  try {
    const payload = await weatherJson(`/api/weather-locations?search=${encodeURIComponent(search)}`, timeout.signal)
    if (weatherState.searchController !== timeout) return
    if (!Array.isArray(payload.locations) || !payload.locations.every(validWeatherLocation)) throw new Error('Invalid location search response.')
    weatherState.results = payload.locations
    weatherState.message = payload.locations.length ? 'Choose your location below.' : 'No matching location. Try a nearby city and state/country.'
  } catch (error) {
    if (weatherState.searchController !== timeout) return
    console.warn('Weather location search failed:', error)
    weatherState.message = 'Location search is unavailable. Try again when online.'
  } finally {
    clearTimeout(timer)
  }
  await updateWeatherViews()
}

async function chooseWeatherLocation (index) {
  if (!Number.isInteger(index) || !weatherState.results[index]) {
    weatherState.message = 'That location result is no longer available. Search again.'
    return updateWeatherViews()
  }
  await saveWeatherLocation(weatherState.results[index])
}

async function disableWeather () {
  weatherState.locationVersion++
  weatherState.searchController?.abort()
  weatherState.searchController = null
  weatherState.controller?.abort()
  weatherState.controller = null
  weatherState.location = null
  weatherState.storageMessage = ''
  weatherState.report = null
  weatherState.results = []
  weatherState.message = 'Weather is off. No location or weather requests will be made.'
  try {
    localStorage.removeItem(WEATHER_LOCATION_KEY)
    localStorage.removeItem(WEATHER_CACHE_KEY)
  } catch (error) {
    console.warn('Weather settings could not be removed:', error)
    weatherState.message = 'Weather is off for this visit, but saved settings could not be removed. Clear the saved weather settings before reopening.'
  }
  await updateWeatherViews()
}

function initWeather () {
  try {
    const location = JSON.parse(localStorage.getItem(WEATHER_LOCATION_KEY) || 'null')
    if (location && !validWeatherLocation(location)) throw new Error('Invalid saved weather location.')
    weatherState.location = location
    const cache = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || 'null')
    if (cache && location && cache.location?.latitude === location.latitude && cache.location?.longitude === location.longitude &&
        validWeatherReport(cache.report) && Number.isFinite(cache.fetchedAt) && cache.fetchedAt <= Date.now()) {
      weatherState.report = cache.report
      weatherState.fetchedAt = cache.fetchedAt
    }
  } catch (error) {
    console.warn('Weather settings could not be loaded:', error)
    weatherState.message = 'Saved weather settings could not be read. Choose your location again.'
  }
  updateWeatherBanner()
  if (weatherState.location && Date.now() - weatherState.fetchedAt >= WEATHER_MAX_AGE) refreshWeather()
  setInterval(() => {
    if (currentTab !== 'dashboard' || document.hidden) return
    updateWeatherBanner()
    if (weatherState.location && Date.now() - Math.max(weatherState.fetchedAt, weatherState.attemptedAt) >= WEATHER_MAX_AGE) refreshWeather()
  }, 60000)
}
