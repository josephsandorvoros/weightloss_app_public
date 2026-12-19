const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.join(__dirname, '..')

function appContext () {
  const rows = new Map()
  const hooks = new Map()
  const storage = new Map()
  const alerts = []
  class Dexie {
    static currentTransaction = {}
    version () {
      return { stores: schema => {
        for (const name of Object.keys(schema)) {
          if (this[name]) continue
          rows.set(name, [])
          hooks.set(name, [])
          this[name] = {
            toArray: async () => structuredClone(rows.get(name)),
            count: async () => rows.get(name).length,
            clear: async () => { rows.set(name, []) },
            bulkGet: async ids => ids.map(id => rows.get(name).find(row => row.id === id)),
            bulkAdd: async records => {
              for (const row of records) {
                if (rows.get(name).some(existing => existing.id === row.id)) throw new Error('Duplicate ID')
                for (const hook of hooks.get(name)) hook()
                rows.get(name).push(structuredClone(row))
              }
            },
            get: async id => structuredClone(rows.get(name).find(row => row.id === id)),
            put: async record => {
              const next = structuredClone(record)
              if (next.id == null) next.id = Math.max(0, ...rows.get(name).map(row => Number(row.id) || 0)) + 1
              const index = rows.get(name).findIndex(row => row.id === next.id)
              if (index >= 0) rows.get(name)[index] = next
              else rows.get(name).push(next)
              return next.id
            },
            add: async record => this[name].put(record),
            delete: async id => { rows.set(name, rows.get(name).filter(row => row.id !== id)) },
            where: field => ({
              equals: value => ({
                toArray: async () => structuredClone(rows.get(name).filter(row => row[field] === value)),
                first: async () => structuredClone(rows.get(name).find(row => row[field] === value)),
                delete: async () => { rows.set(name, rows.get(name).filter(row => row[field] !== value)) },
                modify: async updates => {
                  for (const row of rows.get(name)) if (row[field] === value) Object.assign(row, updates)
                }
              })
            }),
            hook: (event, hook) => { if (event === 'creating') hooks.get(name).push(hook) },
            orderBy: field => {
              let result = [...rows.get(name)].sort((a, b) => String(a[field] || '').localeCompare(String(b[field] || '')))
              const collection = {
                reverse: () => { result.reverse(); return collection },
                filter: predicate => { result = result.filter(predicate); return collection },
                toArray: async () => structuredClone(result),
                first: async () => result[0]
              }
              return collection
            }
          }
        }
      } }
    }

    async transaction (...args) {
      const before = structuredClone([...rows])
      Dexie.currentTransaction = {}
      try {
        return await args.at(-1)()
      } catch (error) {
        rows.clear()
        for (const [name, records] of before) rows.set(name, records)
        throw error
      } finally {
        Dexie.currentTransaction = {}
      }
    }
  }
  const elements = new Map()
  const context = vm.createContext({
    console: { ...console, warn: () => {} }, Dexie, Date, setTimeout, clearTimeout, Blob, URL, URLSearchParams, AbortController,
    structuredClone, crypto: require('node:crypto').webcrypto, atob,
    window: { location: { protocol: 'http:' }, addEventListener: () => {} },
    document: {
      documentElement: { setAttribute: () => {}, removeAttribute: () => {} },
      getElementById: id => elements.get(id) || null,
      createElement: () => ({ setAttribute: () => {} }),
      querySelector: () => null
    },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    alert: message => alerts.push(message),
    confirm: () => true
  })
  elements.set('app', { prepend: element => elements.set(element.id, element) })
  for (const file of ['util', 'icons', 'db', 'food', 'habits', 'coach', 'health']) {
    vm.runInContext(fs.readFileSync(path.join(root, 'js', `${file}.js`), 'utf8'), context)
  }
  return {
    context, rows, alerts, storage, elements,
    run: source => vm.runInContext(source, context),
    dispose: () => vm.runInContext('clearTimeout(syncState.pushTimer); clearTimeout(coachAiState.timer)', context)
  }
}

function loadPlaylist (app) {
  app.context.STARTER_PLAYLIST = [
    { id: 'example0001', title: 'Arms & core', url: 'https://www.youtube.com/watch?v=example0001', day: 1, durationSeconds: 135 },
    { id: 'example0002', title: 'Glutes', url: 'https://www.youtube.com/watch?v=example0002', day: 1, durationSeconds: 737 },
    { id: 'example0003', title: 'Missing duration', url: 'https://www.youtube.com/watch?v=example0003', day: 2, durationSeconds: null }
  ]
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'playlist.js'), 'utf8'), app.context)
}

function loadExerciseReferences (app) {
  for (const file of ['exerciseImages', 'exerciseLibrary']) {
    vm.runInContext(fs.readFileSync(path.join(root, 'js', `${file}.js`), 'utf8'), app.context)
  }
}

test('exercise references preserve uploaded photos and only fall back to exact names', () => {
  const app = appContext()
  loadExerciseReferences(app)
  const uploaded = { name: 'Dead bug', referencePhotos: ['data:image/jpeg;base64,fixture'] }
  app.context.exerciseFixture = structuredClone(uploaded)
  assert.deepEqual(Array.from(app.run('getExerciseReference(exerciseFixture).photos')), uploaded.referencePhotos)
  assert.deepEqual(app.context.exerciseFixture, uploaded)
  assert.equal(app.run('getExerciseReference(exerciseFixture).author'), undefined)
  assert.ok(app.run('getExerciseReference({name: "  DEAD BUG  ", referencePhotos: []}).photos.length') > 0)
  assert.match(app.run('getExerciseReference({name: "Dead bug"}).photos[0]'), /\?v=/)
  assert.doesNotMatch(app.run('EXERCISE_IMAGES["dead bug"].photos[0]'), /\?/)
  assert.equal(app.run('getExerciseReference({name: "Dead bug custom variation"}).photos.length'), 0)
  assert.notDeepEqual(
    Array.from(app.run('getExerciseReference({name: "Barbell bicep curl"}).photos')),
    Array.from(app.run('getExerciseReference({name: "Dumbbell bicep curl"}).photos'))
  )
  for (const [indoor, outdoor] of [['Treadmill walk', 'Outdoor walk'], ['Treadmill run', 'Outdoor run'], ['Spin bike', 'Cycling']]) {
    assert.notDeepEqual(
      Array.from(app.run(`getExerciseReference({name: ${JSON.stringify(indoor)}}).photos`)),
      Array.from(app.run(`getExerciseReference({name: ${JSON.stringify(outdoor)}}).photos`))
    )
  }
})

test('exercise cards show enlarge controls and attribution without crediting user photos to other artists', async () => {
  const app = appContext()
  loadExerciseReferences(app)
  app.rows.set('exercises', [
    { id: 1, name: 'Dead bug', category: 'core', referencePhotos: ['data:image/jpeg;base64,user'], muscleGroups: ['abs'] },
    { id: 2, name: 'Barbell bicep curl', category: 'upper', muscleGroups: ['biceps'] },
    { id: 3, name: 'Unmatched exercise <test>', category: 'core', muscleGroups: ['abs'] }
  ])
  const screen = { innerHTML: '' }
  app.elements.set('screen-exercises', screen)
  await app.run('renderExercises()')
  assert.match(screen.innerHTML, /data-action="view-exercise-reference" data-id="1"/)
  assert.match(screen.innerHTML, /data:image\/jpeg;base64,user/)
  assert.doesNotMatch(screen.innerHTML, /workout-guide-dead-bug/)
  assert.match(screen.innerHTML, /Everkinetic \/ Greg Priday/)
  assert.match(screen.innerHTML, /creativecommons\.org\/licenses\/by-sa\/4\.0\//)
  assert.match(screen.innerHTML, /No bundled example yet/)
  assert.match(screen.innerHTML, /Unmatched exercise &lt;test&gt;/)
})

test('supplemental generated references disclose their provenance and uploaded photos replace that warning', () => {
  const app = appContext()
  loadExerciseReferences(app)
  assert.match(app.run('getExerciseReference({name: "Single-leg press"}).note'), /AI-generated.*not coach-reviewed/)
  assert.equal(app.run('getExerciseReference({name: "Single-leg press", referencePhotos: ["data:image/png;base64,user"]}).note'), undefined)
})

test('new generated references disclose provenance, limited poses and intentional reuse without empty links', async () => {
  const app = appContext()
  loadExerciseReferences(app)
  app.rows.set('exercises', [
    { id: 1, name: 'Sled pull', category: 'cardio', muscleGroups: ['legs'] },
    { id: 2, name: 'Lap swim', category: 'cardio', muscleGroups: ['full body'] }
  ])
  const screen = { innerHTML: '' }
  app.elements.set('screen-exercises', screen)
  await app.run('renderExercises()')
  assert.match(screen.innerHTML, /Forward harness sled pull/)
  assert.match(screen.innerHTML, /AI-generated for Transformation Tracker/)
  assert.match(screen.innerHTML, /rights not assessed/)
  assert.match(screen.innerHTML, /not coach-reviewed/)
  assert.match(screen.innerHTML, /Lap swimming: freestyle example/)
  assert.doesNotMatch(screen.innerHTML, /href="(?:null|undefined|)"/)
  assert.doesNotMatch(screen.innerHTML, /Staff Sgt\. Stanford Toran|Backward sled drag/)
  assert.deepEqual(
    Array.from(app.run('getExerciseReference({name:"Swimming"}).photos')),
    Array.from(app.run('getExerciseReference({name:"Lap swim"}).photos'))
  )
  assert.deepEqual(
    Array.from(app.run('getExerciseReference({name:"Sled push"}).photos')),
    Array.from(app.run('getExerciseReference({name:"Sled sprint"}).photos'))
  )
  assert.match(app.run('getExerciseReference({name:"Turkish get-up"}).label'), /supported seated transition only/)
  assert.match(app.run('getExerciseReference({name:"Sit-up"}).note'), /partial rise/)
  assert.match(app.run('getExerciseReference({name:"Circuit training"}).label'), /not a full routine/)
  assert.match(app.run('getExerciseReference({name:"Stir the pot"}).note'), /not a complete circular movement sequence/)
  const generated = app.run('Object.values(EXERCISE_IMAGES).filter(reference => reference.generatedForApp)')
  assert.equal(generated.length, 32)
  assert.equal(new Set(generated.flatMap(reference => Array.from(reference.photos))).size, 30)
  for (const [name, slug] of [['Dead bug', 'dead-bug'], ['Pallof press', 'pallof-press']]) {
    const reference = app.run(`getExerciseReference({name:${JSON.stringify(name)}})`)
    assert.equal(reference.generatedForApp, true, name)
    assert.deepEqual(Array.from(reference.photos), [app.run(`exerciseImageUrl("assets/exercises/ai-line-${slug}.webp")`)], name)
    assert.match(reference.note, /AI-generated.*not coach-reviewed/, name)
  }
  assert.equal(app.run('getExerciseReference({name:"Sled pull",referencePhotos:["data:image/png;base64,user"]}).note'), undefined)
})

test('exercise viewer opens the current reference and reports missing records', async () => {
  const app = appContext()
  loadExerciseReferences(app)
  let opened
  app.context.viewPhoto = (photo, caption) => {
    opened = { photo, caption }
    return { querySelector: () => ({ classList: { add: () => {} }, focus: () => {} }) }
  }
  app.rows.set('exercises', [{ id: 1, name: 'Dead bug', referencePhotos: ['data:image/jpeg;base64,user'] }])
  await app.run('viewExerciseReference(1, 0)')
  assert.deepEqual(opened, { photo: 'data:image/jpeg;base64,user', caption: 'Dead bug' })
  app.context.console.error = () => {}
  await app.run('viewExerciseReference(2, 0)')
  assert.match(app.alerts.at(-1), /no longer available/)
})

test('all bundled exercise images have valid local files, honest provenance and offline cache entries', () => {
  const app = appContext()
  loadExerciseReferences(app)
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'exercises.js'), 'utf8'), app.context)
  const references = app.run('Object.entries(EXERCISE_IMAGES)')
  const catalogNames = new Set(app.run('EXERCISES.map(exercise => exercise.name.toLowerCase())'))
  for (const name of catalogNames) assert.ok(references.some(([key]) => key === name), `Missing exercise example: ${name}`)
  const credits = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'exercises', 'credits.json'), 'utf8'))
  const referenced = new Set()
  for (const [name, reference] of references) {
    assert.ok(catalogNames.has(name), name)
    assert.ok(reference.photos.length >= 1 && reference.photos.length <= 2, name)
    for (const file of reference.photos) {
      assert.match(file, /^assets\/exercises\/[a-z0-9-]+\.(svg|webp)$/)
      const data = fs.readFileSync(path.join(root, file))
      assert.ok(data.length > 100, file)
      assert.equal(require('node:crypto').createHash('sha256').update(data).digest('hex'), credits[file]?.sha256, file)
      assert.ok(credits[file].author && credits[file].changes, file)
      if (credits[file].generatedForApp) {
        assert.equal(credits[file].aiGenerated, true, file)
        assert.equal(reference.generatedForApp, true, name)
        assert.equal(reference.aiGenerated, true, name)
        assert.notEqual(reference.userProvided, true, name)
        assert.equal(credits[file].source, null, file)
        assert.equal(credits[file].licenseUrl, null, file)
        assert.equal(reference.source, null, name)
        assert.equal(reference.licenseUrl, null, name)
        assert.equal(credits[file].license, 'AI-generated artwork (rights not assessed)', file)
        assert.equal(reference.license, credits[file].license, name)
        assert.match(credits[file].generationSheetSha256, /^[a-f0-9]{64}$/, file)
        assert.match(credits[file].rightsStatement, /no CC0 or other open artwork license is asserted/, file)
        assert.match(reference.note, /AI-generated.*not coach-reviewed.*reference poses only/, name)
      } else if (credits[file].userProvided) {
        assert.equal(reference.userProvided, true, name)
        assert.equal(credits[file].source, null, file)
        assert.equal(credits[file].licenseUrl, null, file)
        assert.equal(reference.source, null, name)
        assert.equal(reference.licenseUrl, null, name)
        assert.equal(credits[file].license, 'Usage rights unverified', file)
        assert.equal(reference.license, credits[file].license, name)
        assert.match(credits[file].rightsStatement, /not been independently verified/, file)
        assert.match(reference.note, /not been independently verified/, name)
      } else {
        assert.match(credits[file].source, /^https:\/\//)
        assert.match(credits[file].licenseUrl, /^https:\/\//)
        assert.match(credits[file].license, /^(CC BY(?:-SA)? [234]\.0|Public domain|CC0)$/)
      }
      if (file.endsWith('.svg')) {
        const svg = data.toString()
        assert.doesNotMatch(svg, /<(?:script|foreignObject)\b|\son[a-z]+=/i)
        const fills = Array.from(svg.matchAll(/fill="([^"]+)"/g), match => match[1])
        assert.ok(fills.includes('#303540'), `Missing charcoal linework: ${file}`)
        assert.ok(fills.every(fill => ['#303540', '#ffffff'].includes(fill)), `Unexpected illustration color: ${file}`)
        assert.match(credits[file].changes, /original poses, paths and framing unchanged/, file)
      } else assert.equal(data.subarray(8, 12).toString(), 'WEBP')
      referenced.add(file)
    }
  }
  assert.deepEqual([...referenced].sort(), Object.keys(credits).sort())
  app.context.importScripts = () => {}
  app.context.self = { addEventListener: () => {} }
  vm.runInContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), app.context)
  const cachePaths = new Set(app.run('APP_SHELL'))
  for (const file of referenced) assert.ok(cachePaths.has(app.run(`exerciseImageUrl(${JSON.stringify(file)})`)), file)
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  for (const [, url] of index.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(cachePaths.has(url.replace(/^\//, '')), `Missing precache URL: ${url}`)
  }
})

test('proxy-busting image URLs are precached and remain available under their exact keys offline', async () => {
  const app = appContext()
  loadExerciseReferences(app)
  const origin = 'https://app.test'
  const handlers = new Map()
  const stored = new Map()
  const canonical = url => new URL(url, origin).href
  app.context.importScripts = () => {}
  app.context.self = {
    location: { origin },
    skipWaiting: () => {},
    addEventListener: (type, handler) => handlers.set(type, handler)
  }
  app.context.caches = {
    open: async () => ({
      addAll: async urls => {
        for (const url of urls) {
          if (url.startsWith('assets/exercises/')) assert.ok(new URL(url, origin).searchParams.has('v'), `Proxy would return a cached 404: ${url}`)
          stored.set(canonical(url), { url: canonical(url) })
        }
      }
    }),
    match: async url => stored.get(canonical(url))
  }
  app.context.fetch = async () => { throw new TypeError('Offline') }
  vm.runInContext(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), app.context)
  let installation
  handlers.get('install')({ waitUntil: promise => { installation = promise } })
  await installation
  const photo = app.run('getExerciseReference({name: "Barbell bench press"}).photos[0]')
  let response
  handlers.get('fetch')({
    request: { method: 'GET', mode: 'cors', url: canonical(photo) },
    respondWith: promise => { response = promise }
  })
  assert.deepEqual(await response, { url: canonical(photo) })
})

test('mobile navigation follows training and tracking groups without leaving stale current-page markers', () => {
  const app = appContext()
  const buttons = [
    ['dashboard', true], ['workout', true], ['analytics', true], ['more', true],
    ['playlist', false], ['food', false], ['help', false], ['habits', false], ['coach', false], ['health', false]
  ].map(([id, mobile]) => {
    const button = {
      dataset: { tab: id }, active: false, attributes: {},
      closest: () => mobile,
      setAttribute (key, value) { this.attributes[key] = value },
      removeAttribute (key) { delete this.attributes[key] }
    }
    button.classList = { toggle: (_, active) => { button.active = active } }
    return button
  })
  app.context.document.querySelectorAll = () => buttons
  app.context.document.addEventListener = () => {}
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8'), app.context)
  for (const [route, destination] of [['playlist', 'workout'], ['food', 'analytics'], ['help', 'more'], ['habits', 'more'], ['coach', 'more'], ['health', 'more'], ['dashboard', 'dashboard']]) {
    app.run(`currentTab = '${route}'; updateNavigation()`)
    assert.deepEqual(buttons.filter(button => button.closest() && button.active).map(button => button.dataset.tab), [destination])
    assert.deepEqual(buttons.filter(button => button.attributes['aria-current'] === 'page').map(button => button.dataset.tab), [route])
  }
})

test('dashboard trend uses valid chronological weights without mutating records or plotting missing weights', () => {
  const app = appContext()
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'dashboard.js'), 'utf8'), app.context)
  const rows = [
    { date: '2026-12-07', weight: 180 },
    { date: '2026-12-06', waist: 35 },
    { date: '2026-12-05', weight: 190 },
    { date: '2026-12-04', weight: Infinity },
    { date: 'bad-date', weight: 200 }
  ]
  app.context.records = rows
  const result = app.run('renderDashboardWeightTrend(records)')
  assert.match(result, /190\.0 lbs to 180\.0 lbs/)
  assert.match(result, /latest 2 recorded check-ins/)
  assert.doesNotMatch(result, /NaN|Infinity|bad-date/)
  assert.equal(rows[0].weight, 180)
  assert.match(app.run('renderDashboardWeightTrend([])'), /at least two/)
  assert.match(app.run('renderDashboardWeightTrend([{date:"2026-12-07",weight:180}])'), /at least two/)
  const flat = app.run('renderDashboardWeightTrend([{date:"2026-12-06",weight:180},{date:"2026-12-07",weight:180}])')
  assert.match(flat, /points="8,54 592,54"/)
})

test('dashboard week keeps calendar-date completions and today on their local days', () => {
  const previous = process.env.TZ
  process.env.TZ = 'America/Los_Angeles'
  try {
    const app = appContext()
    vm.runInContext(fs.readFileSync(path.join(root, 'js', 'dashboard.js'), 'utf8'), app.context)
    const result = app.run('renderDashboardWeek([{date:"2026-12-06"},{date:"2026-12-07"},{date:"2026-12-07"}], new Date("2026-12-07T12:00:00"))')
    assert.equal((result.match(/class="week-day /g) || []).length, 7)
    assert.equal((result.match(/workout logged/g) || []).length, 2)
    assert.match(result, /week-day done today/)
    assert.match(result, /Dec 6, 2026, workout logged/)
    assert.match(result, /Dec 7, 2026, workout logged/)
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
})

test('weather scenes distinguish every weather family and daylight boundary, including polar night', () => {
  const app = appContext()
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'weather.js'), 'utf8'), app.context)
  for (const [code, expected] of [[0, 'clear'], [2, 'partly'], [3, 'cloudy'], [45, 'fog'], [55, 'rain'], [65, 'rain'], [86, 'snow'], [99, 'storm'], [-1, 'unknown']]) {
    assert.equal(app.run(`weatherCondition(${code})[0]`), expected)
  }
  app.run('daylight = {sunrise:new Date("2026-12-07T07:00:00").getTime()/1000,sunset:new Date("2026-12-07T17:00:00").getTime()/1000}')
  for (const [hour, expected] of [[2, 'night'], [7, 'dawn'], [12, 'day'], [17, 'dusk'], [22, 'night']]) {
    assert.equal(app.run(`bannerDayPhase(new Date("2026-12-07T${String(hour).padStart(2, '0')}:00:00"), daylight)`), expected)
  }
  assert.equal(app.run('bannerDayPhase(new Date(), {sunrise:null,sunset:null,isDay:0})'), 'night')
  assert.match(app.run('bannerScene("night","snow")'), /scene-moon/)
  assert.match(app.run('bannerScene("day","storm")'), /scene-lightning/)
  assert.match(app.run('bannerScene("dawn")'), /aria-label="Sun"/)
  assert.doesNotMatch(app.run('bannerScene("day","rain")'), /scene-stars|scene-horizon/)
})

test('the banner is one simple sun or moon with only the matching fresh weather overlay', () => {
  const app = appContext()
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'weather.js'), 'utf8'), app.context)
  app.run('weatherState.report={temperatureC:20,code:0,windSpeedKmh:0,isDay:1,observedAt:Date.now()/1000,sunrise:null,sunset:null}; weatherState.fetchedAt=Date.now()')
  for (const [code, wind, expected] of [[0, 0, 'Sun'], [3, 10, 'Sun'], [45, 10, 'Sun'], [2, 24.9, 'Sun'], [0, 25, 'Sun with wind'], [61, 40, 'Sun with rain'], [75, 40, 'Sun with snow'], [95, 40, 'Sun with lightning']]) {
    app.run(`weatherState.report.code=${code}; weatherState.report.windSpeedKmh=${wind}`)
    const banner = app.run('renderWeatherBanner()')
    assert.match(banner, new RegExp(`aria-label="${expected}"`))
    assert.doesNotMatch(banner, /<(?:button|div|p|a|text)\b|&deg;|weather-caption|scene-stars/)
    assert.equal(banner.includes('scene-cloud'), [61, 95].includes(code))
    if (code === 75) assert.equal((banner.match(/class="scene-snowflake"/g) || []).length, 5)
  }
  app.run('weatherState.report.isDay=0')
  assert.match(app.run('renderWeatherBanner()'), /aria-label="Moon with lightning"/)
  app.run('weatherState.fetchedAt=0')
  assert.doesNotMatch(app.run('renderWeatherBanner()'), /scene-lightning|scene-overlay/)
})

test('weather location storage and provider queries discard precise coordinates', async () => {
  const app = appContext()
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'weather.js'), 'utf8'), app.context)
  app.run('refreshWeather = async () => {}')
  await app.run('saveWeatherLocation({latitude:12.345678,longitude:-45.678912,label:"Approximate device location"})')
  const saved = JSON.parse(app.storage.get('transform-weather-location'))
  assert.equal(saved.latitude, 12.3)
  assert.equal(saved.longitude, -45.7)
  assert.equal(app.rows.get('profile').length, 0)
  assert.equal(app.run('validWeatherReport({temperatureC:0,code:0,isDay:1,observedAt:100,sunrise:null,sunset:null})'), true)
  assert.equal(app.run('validWeatherReport({temperatureC:null,code:0,isDay:1,observedAt:100,sunrise:null,sunset:null})'), false)
})

test('turning weather off ignores a pending browser location callback', async () => {
  const app = appContext()
  let success
  app.context.currentTab = 'dashboard'
  app.context.window.isSecureContext = true
  app.context.navigator = { geolocation: { getCurrentPosition: callback => { success = callback } } }
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'weather.js'), 'utf8'), app.context)
  app.run('requestWeatherLocation()')
  await app.run('disableWeather()')
  success({ coords: { latitude: 12.345678, longitude: -45.678912 } })
  assert.equal(app.run('weatherState.location'), null)
  assert.equal(app.storage.has('transform-weather-location'), false)
  assert.match(app.run('weatherState.message'), /Weather is off/)
})

test('weather storage failures and stale reports stay explicit in Settings without cluttering the banner', async () => {
  const app = appContext()
  app.context.currentTab = 'dashboard'
  app.context.localStorage.setItem = () => { throw new Error('Storage unavailable') }
  app.context.fetch = async () => ({
    ok: true,
    json: async () => ({ weather: { temperatureC: 20, code: 61, isDay: 1, windSpeedKmh: 30, observedAt: Date.now() / 1000 - 7200, sunrise: null, sunset: null } })
  })
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'weather.js'), 'utf8'), app.context)
  await app.run('saveWeatherLocation({latitude:12.3,longitude:-45.7,label:"Test city"})')
  const banner = app.run('renderWeatherBanner()')
  const settings = app.run('renderWeatherSettings()')
  assert.match(settings, /could not save your weather location/)
  assert.match(settings, /Cached weather/)
  assert.match(settings, /data-action="refresh-weather"/)
  assert.match(settings, /Weather by <a/)
  assert.doesNotMatch(banner, /could not save|Cached|&deg;|scene-rain/)
  app.run('weatherState.report.observedAt = Date.now()/1000')
  assert.doesNotMatch(app.run('renderWeatherSettings()'), /Cached weather/)
  assert.match(app.run('renderWeatherBanner()'), /scene-rain/)
})

test('playlist copies start fresh, deduplicate per list and undo independently after backup', async () => {
  const app = appContext()
  loadPlaylist(app)
  await app.run(`(async () => {
    await setPlaylistCompletion('example0001', true, '2026-12-07')
    await db.playlist.add(playlistRecord('Core'))
    await db.playlist.add(playlistRecord('Weekend'))
    await savePlaylistVideo(await getPlaylistVideo('example0001'), 'list:core')
  })()`)
  const [copy] = await app.run("getPlaylistVideos('list:core')")
  assert.equal(copy.completedDate, null)
  assert.equal((await app.run("getPlaylistVideos('list:weekend')")).length, 0)
  await assert.rejects(app.run("savePlaylistVideo(STARTER_PLAYLIST[0], 'list:core')"), /already/)
  app.context.copyId = copy.id
  await app.run("setPlaylistCompletion(copyId, true, '2026-12-07')")
  assert.equal(app.rows.get('workouts')[0].duration, 4.5)
  const backup = { profile: [], workouts: [], playlist: app.rows.get('playlist') }
  app.context.backup = JSON.stringify(backup)
  assert.equal(app.run('parseBackupData(backup).playlist.length'), 4)
  app.context.backup = JSON.stringify({ ...backup, playlist: [copy] })
  assert.throws(() => app.run('parseBackupData(backup)'), /without its playlist/)
  await app.run('setPlaylistCompletion(copyId, false)')
  assert.equal(app.rows.get('workouts')[0].duration, 2.25)
  assert.equal((await app.run('getPlaylistVideos()'))[0].completedDate, '2026-12-07')
  app.dispose()
})

test('completed videos share one daily workout and undo updates or removes that session', async () => {
  const app = appContext()
  loadPlaylist(app)
  await app.run("setPlaylistCompletion('example0001', true, '2026-12-07')")
  await app.run("setPlaylistCompletion('example0002', true, '2026-12-07')")
  await app.run("setPlaylistCompletion('example0002', true, '2026-12-07')")
  assert.equal(app.rows.get('workouts').length, 1)
  const sessionId = app.rows.get('workouts')[0].id
  assert.equal(app.rows.get('workouts')[0].duration, (135 + 737) / 60)
  assert.equal(app.rows.get('workouts')[0].videos.length, 2)
  assert.equal(app.rows.get('activity').length, 1)
  assert.equal((await app.run('getPlaylistVideos()')).filter(video => video.completedDate).length, 2)
  await app.run("setPlaylistCompletion('example0001', false)")
  assert.equal(app.rows.get('workouts')[0].id, sessionId)
  assert.equal(app.rows.get('workouts')[0].duration, 737 / 60)
  await app.run("setPlaylistCompletion('example0002', false)")
  assert.equal(app.rows.get('workouts').length, 0)
  assert.equal(app.rows.get('activity').length, 0)
})

test('videos completed on different calendar dates create separate sessions', async () => {
  const app = appContext()
  loadPlaylist(app)
  await app.run("setPlaylistCompletion('example0001', true, '2026-12-06')")
  await app.run("setPlaylistCompletion('example0002', true, '2026-12-07')")
  assert.equal(app.rows.get('workouts').length, 2)
  assert.equal(new Set(app.rows.get('workouts').map(workout => workout.playlistDate)).size, 2)
})

test('missing durations require an explicit value and invalid dates cannot log a session', async () => {
  const app = appContext()
  loadPlaylist(app)
  await assert.rejects(app.run("setPlaylistCompletion('example0003', true)"), /duration/)
  await assert.rejects(app.run("setPlaylistCompletion('example0001', true, '2026-02-31')"), /date/)
  assert.equal(app.rows.get('playlist').length, 0)
  await app.run("setPlaylistCompletion('example0003', true, '2026-12-07', 600)")
  assert.equal(app.rows.get('workouts')[0].duration, 10)
})

test('failed workout writes roll back playlist completion instead of hiding unlogged videos', async () => {
  const app = appContext()
  loadPlaylist(app)
  app.run("db.workouts.add = async () => { throw new Error('Storage full') }")
  await assert.rejects(app.run("setPlaylistCompletion('example0001', true)"), /Storage full/)
  assert.equal(app.rows.get('playlist').length, 0)
  assert.equal(app.rows.get('activity').length, 0)
})

test('deleting a video session requeues its videos without changing other sessions', async () => {
  const app = appContext()
  loadPlaylist(app)
  await app.run("setPlaylistCompletion('example0001', true, '2026-12-06')")
  await app.run("setPlaylistCompletion('example0002', true, '2026-12-07')")
  await app.run("(async () => undoPlaylistSession((await db.workouts.toArray())[0]))()")
  assert.equal(app.rows.get('workouts').length, 1)
  assert.equal(app.rows.get('workouts')[0].playlistDate, '2026-12-07')
  assert.equal(app.rows.get('playlist').find(video => video.id === 'example0001').completedDate, null)
})

test('YouTube variants deduplicate and unsafe URLs or missing durations cannot be added', () => {
  const app = appContext()
  loadPlaylist(app)
  assert.equal(app.run("normalizeVideoUrl('https://youtu.be/example0001?t=20').id"), 'example0001')
  assert.equal(app.run("normalizeVideoUrl('https://youtube.com/shorts/example0001').url"), 'https://www.youtube.com/watch?v=example0001')
  assert.throws(() => app.run("playlistVideoFromForm('Bad', 'javascript:alert(1)', 10)"), /video link/)
  assert.throws(() => app.run("playlistVideoFromForm('No duration', 'https://example.com/video', '')"), /duration/)
})

test('restoring playlist progress rebuilds daily sessions even when workout IDs collide', async () => {
  const app = appContext()
  loadPlaylist(app)
  app.run('getProfile = async () => ({}); navigate = () => {}; currentTab = "help"; pushSnapshotToServer = async () => {}')
  app.rows.set('workouts', [{ id: 1, type: 'strength', notes: 'Keep existing workout' }])
  app.context.backup = JSON.stringify({
    profile: [],
    workouts: [{ id: 1, type: 'video', playlistDate: '2026-12-07', duration: 2.25 }],
    activities: [{ id: 1, type: 'video', workoutId: 1 }],
    playlist: [{
      ...app.context.STARTER_PLAYLIST[0], completedDate: '2026-12-07'
    }]
  })
  await app.run('importData(backup)')
  await app.run('importData(backup)')
  assert.equal(app.rows.get('workouts').length, 2)
  assert.equal(app.rows.get('workouts')[0].notes, 'Keep existing workout')
  const session = app.rows.get('workouts').find(workout => workout.type === 'video')
  assert.notEqual(session.id, 1)
  assert.equal(session.duration, 2.25)
  assert.equal(app.rows.get('activity').length, 1)
  assert.equal(app.rows.get('activity')[0].workoutId, session.id)
  assert.equal(app.rows.get('playlist')[0].completedDate, '2026-12-07')
})
test('calendar dates keep their day in a timezone west of UTC', () => {
  const previous = process.env.TZ
  process.env.TZ = 'America/Chicago'
  try {
    const app = appContext()
    assert.equal(app.run("formatDateShort('2026-12-07')"), '12/07/2026')
    assert.equal(app.run("formatDateShort('2026-12-07T01:00:00Z')"), '12/06/2026')
    assert.match(app.run("formatDateLong('2026-12-07')"), /Dec 7, 2026/)
    vm.runInContext(fs.readFileSync(path.join(root, 'js', 'dashboard.js'), 'utf8'), app.context)
    assert.equal(app.run("formatDate('2026-12-07')"), 'Dec 7')
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
})

test('attribute values use HTML escaping instead of JavaScript escaping', () => {
  const app = appContext()
  assert.equal(app.run(`escapeAttr('Meal "large" & <special>')`), 'Meal &quot;large&quot; &amp; &lt;special&gt;')
})

test('latest weight ignores newer entries containing only other measurements', async () => {
  const app = appContext()
  app.rows.set('measurements', [
    { id: 1, date: '2026-12-05', weight: 200 },
    { id: 2, date: '2026-12-06', waist: 35 },
    { id: 3, date: '2026-12-07', weight: null }
  ])
  assert.equal((await app.run('getLatestMeasurement()')).weight, 200)
})

test('partial ingredient matches do not replace whole-meal totals', () => {
  const app = appContext()
  app.run(`foodEstimateDraft = {
    calories: 600, protein: 30, carbs: 60, fat: 20,
    items: [{ matchedFood: 'Known', calories: 100 }, { name: 'Unknown', grams: 100 }]
  }; syncMacroFieldsFromItems()`)
  assert.equal(app.run('foodEstimateDraft.calories'), 600)
  assert.match(app.run('foodTotalsNote(foodEstimateDraft.items)'), /Incomplete nutrition: 1 of 2/)
})

test('zero portions clear totals and can be restored without losing their nutrition basis', () => {
  const app = appContext()
  app.run(`foodEstimateDraft = { calories: 200, items: [{
    amount: 100, unit: 'g', grams: 100, matchedFood: 'Known',
    calories: 200, protein: 10, carbs: 20, fat: 9
  }] }; rescaleItemToAmount(foodEstimateDraft.items[0], 0, 'g'); syncMacroFieldsFromItems()`)
  assert.equal(app.run('foodEstimateDraft.calories'), 0)
  assert.equal(app.run('foodEstimateDraft.items[0].protein'), 0)
  app.run("rescaleItemToAmount(foodEstimateDraft.items[0], 50, 'g'); syncMacroFieldsFromItems()")
  assert.equal(app.run('foodEstimateDraft.calories'), 100)
  assert.equal(app.run('foodEstimateDraft.items[0].protein'), 5)
})

test('removing an ingredient updates totals, including removing the last ingredient', () => {
  const app = appContext()
  app.run(`renderFood = () => {}; foodEstimateDraft = {
    calories: 300, items: [{ matchedFood: 'A', calories: 100 }, { matchedFood: 'B', calories: 200 }]
  }; removeFoodItem(0)`)
  assert.equal(app.run('foodEstimateDraft.calories'), 200)
  app.run('removeFoodItem(0)')
  assert.equal(app.run('foodEstimateDraft.calories'), 0)
})

test('backup import skips existing IDs, includes food, and can be repeated', async () => {
  const app = appContext()
  app.run('getProfile = async () => ({}); navigate = () => {}; currentTab = "help"; pushSnapshotToServer = async () => {}')
  app.rows.set('exercises', [{ id: 1, name: 'Existing exercise' }])
  app.rows.set('profile', [{ id: 1, startingWeight: 200 }])
  app.context.backup = JSON.stringify({
    profile: [{ id: 1, startingWeight: 300 }],
    exercises: [{ id: 1, name: 'Backup exercise' }, { id: 2, name: 'New exercise' }],
    workouts: [{ id: 1, date: '2026-12-07' }],
    food: [{ id: 1, description: 'Lunch' }],
    activities: [{ id: 1, type: 'food' }]
  })
  await app.run('importData(backup)')
  await app.run('importData(backup)')
  assert.equal(app.rows.get('exercises').length, 2)
  assert.equal(app.rows.get('exercises')[0].name, 'Existing exercise')
  assert.equal(app.rows.get('profile')[0].startingWeight, 200)
  assert.equal(app.rows.get('food').length, 1)
  assert.equal(app.rows.get('activity').length, 1)
  assert.match(app.alerts.at(-1), /0 records imported/)
})

test('old backups remain valid, malformed tables and duplicate IDs fail before writes', () => {
  const app = appContext()
  assert.equal(app.run('parseBackupData(\'{"profile":[],"workouts":[]}\').food.length'), 0)
  assert.throws(() => app.run('parseBackupData(\'{"profile":[],"workouts":[],"food":{}}\')'), /food must be an array/)
  assert.throws(() => app.run('parseBackupData(\'{"profile":[],"workouts":[{"id":1},{"id":1}]}\')'), /duplicate record ID/)
})

test('complete export contains food and legacy activity naming', async () => {
  const app = appContext()
  app.rows.set('food', [{ id: 1, description: 'Lunch' }])
  app.rows.set('activity', [{ id: 1, type: 'food' }])
  let exported
  app.context.URL = {
    createObjectURL: blob => { exported = blob; return 'blob:test' },
    revokeObjectURL: () => {}
  }
  app.context.document.createElement = () => ({ click: () => {} })
  app.context.document.body = { appendChild: () => {}, removeChild: () => {} }
  await app.run('exportAllData()')
  const backup = JSON.parse(await exported.text())
  assert.equal(backup.food[0].description, 'Lunch')
  assert.equal(backup.activities[0].type, 'food')
})

test('habit streaks handle unfinished today, gaps, duplicate dates and local calendar boundaries', () => {
  const previous = process.env.TZ
  process.env.TZ = 'America/Los_Angeles'
  try {
    const app = appContext()
    app.context.habit = { id: 'walk', createdOn: '2025-12-30' }
    app.context.entries = ['2025-12-29', '2025-12-30', '2025-12-31', '2026-01-01', '2026-01-01', '2026-01-03', '2026-01-06']
      .map(date => ({ habitId: 'walk', date }))
    assert.deepEqual({ ...app.run('habitStreaks(habit, entries, "2026-01-04")') }, { current: 1, best: 3 })
    assert.equal(app.run('habitStreaks(habit, entries, "2026-01-05").current'), 0)
    assert.equal(app.run('offsetCalendarDay("2026-03-08", 1)'), '2026-03-09')
    assert.equal(app.run('offsetCalendarDay("2026-11-01", 1)'), '2026-11-02')
    assert.equal(app.run('isCalendarDay("2026-02-30")'), false)
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
})

test('habit completion is idempotent, undoable and rejects invalid, future, pre-creation and archived days', async () => {
  const app = appContext()
  app.rows.set('habits', [{ id: 'walk', name: 'Walk', note: '', createdOn: '2026-01-01', archivedOn: null }])
  await app.run('setHabitCompletion("walk", "2026-01-02", true)')
  await app.run('setHabitCompletion("walk", "2026-01-02", true)')
  assert.equal(app.rows.get('habitEntries').length, 1)
  for (const date of ['2025-12-31', '2026-02-30', '2999-01-01']) {
    await assert.rejects(app.run(`setHabitCompletion("walk", "${date}", true)`))
  }
  await app.run('setHabitCompletion("walk", "2026-01-02", false)')
  assert.equal(app.rows.get('habitEntries').length, 0)
  app.rows.get('habits')[0].archivedOn = '2026-01-03'
  await assert.rejects(app.run('setHabitCompletion("walk", "2026-01-02", true)'), /Restore/)
})

test('coach summary counts real seven-day logs, excludes future logs and never reads health records or private text', async () => {
  const app = appContext()
  app.rows.set('habits', [{ id: 'walk', name: 'PRIVATE HABIT', createdOn: '2026-12-06', archivedOn: null }])
  app.rows.set('habitEntries', [{ id: 'walk:2026-12-06' }, { id: 'walk:2026-12-06' }])
  app.rows.set('workouts', [
    { date: '2026-12-01', type: 'strength', duration: 999, notes: 'PRIVATE WORKOUT' },
    { date: '2026-12-01', type: 'cardio', duration: 20 },
    { date: '2026-12-07', type: 'video', duration: 10.5 },
    { date: '2026-12-08', type: 'cardio', duration: 50 }
  ])
  app.rows.set('food', [{ date: '2026-12-06', description: 'PRIVATE FOOD' }, { date: '2026-12-06' }, { date: '2026-11-30' }])
  app.rows.set('coachCheckins', [{ id: '2026-12-07', date: '2026-12-07', sleepHours: 6, energy: 2, stress: 4, note: 'PRIVATE CHECKIN' }])
  app.run('db.healthRecords.toArray = () => { throw new Error("Health records must never be read") }')
  const summary = await app.run('getCoachContext("2026-12-07")')
  assert.deepEqual(JSON.parse(JSON.stringify(summary)), {
    days: 7, activeHabits: 1, habitCompletions: 1, habitOpportunities: 2, workoutDays: 2,
    workoutSessions: 3, timedWorkoutMinutes: 30.5, mealLogDays: 1, checkInDays: 1,
    latestSleepHours: 6, latestEnergy: 2, latestStress: 4
  })
  assert.doesNotMatch(JSON.stringify(summary), /PRIVATE|note|name|record|description/i)
  assert.ok(app.run('localCoachSuggestions({days:7,activeHabits:0,checkInDays:0,latestEnergy:null,latestSleepHours:null,latestStress:null,workoutDays:0,mealLogDays:0})').some(tip => /missing logs/i.test(tip.text)))
})

test('coach sends automatically using shared food AI settings and reuses unchanged advice across reloads', async () => {
  const app = appContext()
  const requests = []
  const config = { baseUrl: 'http://127.0.0.1:11434/v1', model: 'shared-local', apiKey: 'shared-test-key' }
  app.rows.set('profile', [{ id: 1, preferences: { aiFood: config } }])
  const legacy = JSON.stringify({ baseUrl: 'http://127.0.0.1:9999/v1', model: 'obsolete-coach-only' })
  app.storage.set('transform-coach-ai', legacy)
  app.context.fetch = async (url, options) => {
    requests.push({ url, ...JSON.parse(options.body) })
    return { ok: true, json: async () => ({ suggestion: 'A small practical suggestion.', estimate: {} }) }
  }
  await app.run('refreshCoachAi()')
  assert.equal(requests.length, 1)
  assert.deepEqual(requests[0].summary, JSON.parse(JSON.stringify(await app.run('getCoachContext()'))))
  assert.equal(app.storage.get('transform-coach-ai'), legacy)
  assert.equal(requests[0].url, '/api/coach')
  assert.deepEqual(requests[0].aiConfig, config)
  await app.run('refreshCoachAi()')
  assert.equal(requests.length, 1)
  await app.run('refreshCoachAi(true)')
  assert.equal(requests.length, 2)
  const cached = app.storage.get('tracker-coach-ai-result')
  assert.doesNotMatch(cached, /shared-test-key|apiKey/)
  const reloaded = appContext()
  reloaded.rows.set('profile', structuredClone(app.rows.get('profile')))
  reloaded.storage.set('tracker-coach-ai-result', cached)
  reloaded.run('Dexie.liveQuery = () => ({subscribe: () => {}}); initCoachAi()')
  reloaded.context.fetch = () => { throw new Error('Unchanged advice must be restored without an AI call') }
  await reloaded.run('refreshCoachAi()')
  assert.equal(reloaded.run('coachAiState.answer'), 'A small practical suggestion.')
  app.run('renderFood = async () => {}; pendingFoodPhoto = {dataUrl:"data:image/png;base64,fixture"}')
  await app.run('estimateFoodPhoto()')
  assert.equal(requests[2].url, '/api/estimate-food')
  assert.deepEqual(requests[2].aiConfig, requests[0].aiConfig)
})

test('coach discards stale in-flight replies after log or AI setting changes and queues current advice', async () => {
  for (const key of ['summary', 'baseUrl', 'model', 'apiKey']) {
    const app = appContext()
    app.rows.set('profile', [{ id: 1, preferences: { aiFood: { baseUrl: 'http://127.0.0.1/v1', model: 'local', apiKey: '' } } }])
    let finish
    app.context.fetch = () => new Promise(resolve => { finish = resolve })
    const pending = app.run('refreshCoachAi()')
    await new Promise(resolve => setImmediate(resolve))
    if (key === 'summary') app.rows.set('workouts', [{ date: app.run('todayStr()'), type: 'cardio', duration: 20 }])
    else app.rows.get('profile')[0].preferences.aiFood[key] = 'changed-during-request'
    finish({ ok: true, json: async () => ({ suggestion: 'Stale suggestion' }) })
    await pending
    assert.equal(app.run('coachAiState.answer'), '', key)
    assert.equal(app.storage.has('tracker-coach-ai-result'), false, key)
    assert.ok(app.run('coachAiState.timer'), key)
    let request
    app.context.fetch = async (url, options) => {
      request = JSON.parse(options.body)
      return { ok: true, json: async () => ({ suggestion: 'Current suggestion' }) }
    }
    await app.run('refreshCoachAi()')
    assert.equal(app.run('coachAiState.answer'), 'Current suggestion', key)
    if (key === 'summary') assert.equal(request.summary.timedWorkoutMinutes, 20)
    else assert.equal(request.aiConfig[key], 'changed-during-request')
    app.dispose()
  }
})

test('background coach observes relevant logs, debounces changes, and surfaces failures without a retry loop', async () => {
  const app = appContext()
  app.rows.set('profile', [{ id: 1, preferences: { aiFood: { baseUrl: 'http://127.0.0.1/v1', model: 'local' } } }])
  const timers = new Map()
  let nextTimer = 0
  app.context.setTimeout = (callback, delay) => { timers.set(++nextTimer, { callback, delay }); return nextTimer }
  app.context.clearTimeout = id => timers.delete(id)
  app.run('Dexie.liveQuery = query => ({subscribe: observer => {window.coachQuery = query; window.coachObserver = observer}}); initCoachAi()')
  const input = await app.run('window.coachQuery()')
  assert.equal(input.config.model, 'local')
  for (let i = 0; i < 3; i++) app.run('window.coachObserver.next()')
  assert.equal(timers.size, 1)
  const timer = [...timers.values()][0]
  assert.equal(timer.delay, 1500)
  let requests = 0
  app.context.fetch = async () => { requests++; throw new Error('Fixture model offline') }
  await timer.callback()
  assert.equal(requests, 1)
  assert.equal(timers.size, 0)
  assert.equal(app.run('coachAiState.pending'), false)
  assert.match(app.run('coachAiState.message'), /unavailable.*Fixture model offline/)
})

test('coach explains background automation without configuration fields or per-request consent', async () => {
  const app = appContext()
  const screen = { innerHTML: '' }
  app.elements.set('screen-coach', screen)
  await app.run('renderCoach()')
  assert.doesNotMatch(screen.innerHTML, /name="(?:baseUrl|model|apiKey)"/)
  assert.doesNotMatch(screen.innerHTML, /Preview the summary|coach-ai-consent|Send this summary/)
  assert.match(screen.innerHTML, /Automatic AI coach/)
  assert.match(screen.innerHTML, /updates in the background/)
  assert.match(screen.innerHTML, /data-action="refresh-coach-ai" disabled/)
  assert.match(screen.innerHTML, /Set an AI endpoint and model in Help/)
  let requests = 0
  app.context.fetch = async () => { requests++; throw new Error('No AI is configured') }
  await app.run('refreshCoachAi()')
  assert.equal(requests, 0)
  assert.match(app.run('coachAiState.message'), /enable automatic coaching/)
  app.dispose()
})

test('coach check-in validation preserves nullable sleep and rejects impossible values or future dates', () => {
  const app = appContext()
  app.context.entry = { id: '2026-01-01', date: '2026-01-01', sleepHours: null, energy: 3, stress: 3, note: '' }
  assert.doesNotThrow(() => app.run('validateCoachCheckin(entry)'))
  for (const change of [{ sleepHours: 25 }, { energy: 0 }, { stress: '3' }, { id: '2999-01-01', date: '2999-01-01' }]) {
    app.context.invalid = { ...app.context.entry, ...change }
    assert.throws(() => app.run('validateCoachCheckin(invalid)'), /valid past or current date/)
  }
})

test('health files validate bytes, extension, size and allowed types; text and filenames remain escaped', () => {
  const app = appContext()
  const bytes = Buffer.from('%PDF-1.7\nsynthetic test document')
  app.context.file = { name: 'report.pdf', type: 'application/pdf', size: bytes.length, dataUrl: `data:application/pdf;base64,${bytes.toString('base64')}` }
  assert.doesNotThrow(() => app.run('validateHealthAttachment(file)'))
  for (const change of [{ name: '../report.pdf' }, { name: 'report.html' }, { size: 2 * 1024 * 1024 + 1 }, { type: 'image/svg+xml' }, { type: 'constructor' }, { dataUrl: app.context.file.dataUrl + '\n' }, { dataUrl: 'data:application/pdf;base64,PGh0bWw+' }]) {
    app.context.invalid = { ...app.context.file, ...change }
    assert.throws(() => app.run('validateHealthAttachment(invalid)'))
  }
  app.context.draft = { title: '<script>bad</script>', date: '2026-01-01', kind: 'Other', provider: '" onfocus="bad', notes: '</textarea><img src=x>', attachments: [app.context.file] }
  app.run('healthDraft = draft')
  assert.doesNotMatch(app.run('renderHealthForm()'), /<script>|<img src=x>/)
  assert.equal(app.run('healthMatches(draft, "REPORT.PDF")'), true)
})

test('wellness backups retain children and attachments, repeat safely, and reject dangling children before writes', async () => {
  const app = appContext()
  app.run('getProfile = async () => ({}); navigate = () => {}; currentTab = "help"; pushSnapshotToServer = async () => {}')
  const backup = {
    profile: [], workouts: [],
    habits: [{ id: 'walk', name: 'Walk', note: '', createdOn: '2026-01-01', archivedOn: null }],
    habitEntries: [{ id: 'walk:2026-01-02', habitId: 'walk', date: '2026-01-02' }],
    coachCheckins: [{ id: '2026-01-02', date: '2026-01-02', sleepHours: 8, energy: 3, stress: 2, note: '' }],
    healthRecords: [{ id: 'record', date: '2026-01-02', kind: 'Other', title: 'Test fixture', provider: '', notes: '', attachments: [] }]
  }
  app.context.backup = JSON.stringify(backup)
  await app.run('importData(backup)')
  await app.run('importData(backup)')
  for (const table of ['habits', 'habitEntries', 'coachCheckins', 'healthRecords']) assert.equal(app.rows.get(table).length, 1)
  assert.match(app.alerts.at(-1), /0 records imported/)
  const snapshot = await app.run('buildLocalSnapshot()')
  assert.equal(snapshot.habitEntries[0].habitId, 'walk')
  app.context.dangling = JSON.stringify({ ...backup, habits: [] })
  assert.throws(() => app.run('parseBackupData(dangling)'), /without its habit/)
})

test('import attachment budget considers existing records and rolls back every new table on failure', async () => {
  const app = appContext()
  app.context.console.error = () => {}
  const bytes = Buffer.alloc(2 * 1024 * 1024, 48)
  bytes.write('%PDF-')
  const file = { name: 'test.pdf', type: 'application/pdf', size: bytes.length, dataUrl: `data:application/pdf;base64,${bytes.toString('base64')}` }
  const record = { date: '2026-01-01', kind: 'Other', title: 'Fixture', provider: '', notes: '', attachments: [file, file] }
  app.rows.set('healthRecords', [1, 2, 3].map(id => ({ ...record, id: `existing-${id}` })))
  app.context.backup = JSON.stringify({
    profile: [], workouts: [], habits: [{ id: 'new', name: 'Must not import', createdOn: '2026-01-01', archivedOn: null, note: '' }],
    healthRecords: [{ ...record, id: 'new-record', attachments: [file] }]
  })
  await app.run('importData(backup)')
  assert.match(app.alerts.at(-1), /12 MB total/)
  assert.equal(app.rows.get('habits').length, 0)
  assert.equal(app.rows.get('healthRecords').length, 3)
})

test('offline changes survive startup and retry against the same server revision', async () => {
  const app = appContext()
  app.run(`localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify({updatedAt:'v1', changeId:'saved'}));
    localStorage.setItem(SYNC_CHANGE_KEY, 'offline-edit')`)
  app.rows.set('workouts', [{ id: 1, notes: 'Offline workout' }])
  app.context.fetch = async (url, options) => {
    if (options.method === 'POST') {
      assert.equal(JSON.parse(options.body).baseUpdatedAt, 'v1')
      return { ok: true, json: async () => ({ updatedAt: 'v2' }) }
    }
    return { ok: true, json: async () => ({ snapshot: {}, updatedAt: 'v1' }) }
  }
  try {
    await app.run('initializeRemoteSyncIfNeeded();')
    assert.equal(app.rows.get('workouts')[0].notes, 'Offline workout')
    await app.run('pushSnapshotToServer()')
    assert.equal(app.run('getSyncMetadata().updatedAt'), 'v2')
    assert.equal(app.run('getSyncMetadata().changeId'), 'offline-edit')
  } finally {
    app.dispose()
  }
})

test('a different server revision cannot overwrite pending local entries on startup', async () => {
  const app = appContext()
  app.run(`localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify({updatedAt:'v1', changeId:'saved'}));
    localStorage.setItem(SYNC_CHANGE_KEY, 'offline-edit')`)
  app.rows.set('workouts', [{ id: 1, notes: 'Keep me' }])
  app.context.fetch = async () => ({ ok: true, json: async () => ({
    snapshot: { workouts: [{ id: 1, notes: 'Remote version' }] }, updatedAt: 'v2'
  }) })
  await app.run('initializeRemoteSyncIfNeeded()')
  assert.equal(app.rows.get('workouts')[0].notes, 'Keep me')
  assert.equal(app.run('syncState.ready'), false)
  assert.match(app.run("document.getElementById('sync-status').innerHTML"), /Sync conflict/)
})

test('first upgraded startup preserves an unverified legacy browser copy', async () => {
  const app = appContext()
  app.rows.set('workouts', [{ id: 1, notes: 'Legacy offline edit' }])
  app.context.fetch = async () => ({ ok: true, json: async () => ({
    snapshot: { workouts: [{ id: 1, notes: 'Remote' }] }, updatedAt: 'v1'
  }) })
  await app.run('initializeRemoteSyncIfNeeded()')
  assert.equal(app.rows.get('workouts')[0].notes, 'Legacy offline edit')
  assert.equal(app.run('getSyncMetadata()'), null)
})

test('a rejected stale upload leaves pending edits unacknowledged and shows an error', async () => {
  const app = appContext()
  app.run(`syncState.ready = true;
    localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify({updatedAt:'v1', changeId:'saved'}));
    localStorage.setItem(SYNC_CHANGE_KEY, 'new-edit')`)
  app.context.fetch = async () => ({ ok: false, status: 409 })
  await app.run('retryRemoteSync()')
  assert.equal(app.run('getSyncMetadata().changeId'), 'saved')
  assert.equal(app.run('localStorage.getItem(SYNC_CHANGE_KEY)'), 'new-edit')
  assert.match(app.run("document.getElementById('sync-status').innerHTML"), /not synced/)
})

test('edits made during an upload stay pending and uploads do not overlap', async () => {
  const app = appContext()
  app.run(`syncState.ready = true;
    localStorage.setItem(SYNC_METADATA_KEY, JSON.stringify({updatedAt:'v1', changeId:'saved'}));
    localStorage.setItem(SYNC_CHANGE_KEY, 'edit-one')`)
  let posts = 0
  let respond
  app.context.fetch = async () => {
    posts++
    await new Promise(resolve => { respond = resolve })
    return { ok: true, json: async () => ({ updatedAt: 'v2' }) }
  }
  try {
    const first = app.run('pushSnapshotToServer()')
    while (!respond) await new Promise(resolve => setImmediate(resolve))
    const second = app.run('pushSnapshotToServer()')
    app.run("localStorage.setItem(SYNC_CHANGE_KEY, 'edit-two')")
    respond()
    await Promise.all([first, second])
    assert.equal(posts, 1)
    assert.equal(app.run('getSyncMetadata().changeId'), 'edit-one')
    assert.equal(app.run('localStorage.getItem(SYNC_CHANGE_KEY)'), 'edit-two')
  } finally {
    app.dispose()
  }
})
