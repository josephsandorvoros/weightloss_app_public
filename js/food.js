// Food photo logging: capture a meal photo, send it to the server (which
// proxies to the configured AI vision endpoint) for a calorie/macro estimate,
// let the user tweak the numbers, then save it as a food log entry.

let pendingFoodPhoto = null // { dataUrl }
let foodEstimateDraft = null // { description, calories, protein, carbs, fat, confidence }
let foodEstimateStatus = 'idle' // idle | loading | error
let foodEstimateError = ''
let foodEditId = null // id of the entry being edited, or null when logging a new meal
let foodEditPhoto = null // original photo dataUrl of the entry being edited

function resetFoodCaptureState () {
  pendingFoodPhoto = null
  foodEstimateDraft = null
  foodEstimateStatus = 'idle'
  foodEstimateError = ''
  foodEditId = null
  foodEditPhoto = null
}

function round2 (value) {
  return Math.round((Number(value) || 0) * 100) / 100
}

// Unit-of-measure options for a single ingredient. Weight units are exact;
// volume units are estimated at ~1 g/ml (fine for water/dairy/sauces, rough
// for powders & oils — switch to grams for precision). The USDA lookup is
// always per-100g, so every unit is converted to grams before the request.
const FOOD_UNITS = [
  { value: 'g', label: 'g', toGrams: 1 },
  { value: 'kg', label: 'kg', toGrams: 1000 },
  { value: 'oz', label: 'oz', toGrams: 28.35 },
  { value: 'lb', label: 'lb', toGrams: 453.59 },
  { value: 'ml', label: 'ml', toGrams: 1 },
  { value: 'fl oz', label: 'fl oz', toGrams: 29.57 },
  { value: 'cup', label: 'cup', toGrams: 240 },
  { value: 'tbsp', label: 'tbsp', toGrams: 15 },
  { value: 'tsp', label: 'tsp', toGrams: 5 }
]

function unitToGrams (unit) {
  const u = FOOD_UNITS.find(x => x.value === unit)
  return u ? u.toGrams : 1
}

function itemGrams (item) {
  const amount = Number(item.amount)
  if (!amount) return 0
  return amount * unitToGrams(item.unit || 'g')
}

// An ingredient counts toward the meal total if it has nutrition data —
// either a USDA match or macros the user typed in by hand (to override a
// wrong lookup).
function itemHasMacros (item) {
  return ['calories', 'protein', 'carbs', 'fat'].some(f => {
    const v = Number(item[f])
    return !Number.isNaN(v) && v > 0
  })
}

function itemCounts (item) {
  return Boolean(item.matchedFood) || itemHasMacros(item)
}

// Sum the macros of every ingredient that has nutrition data (matched or
// manually entered).
function itemTotals (items) {
  const list = Array.isArray(items) ? items : []
  return list.reduce((sum, item) => {
    if (!itemCounts(item)) return sum
    return {
      calories: sum.calories + (Number(item.calories) || 0),
      protein: sum.protein + (Number(item.protein) || 0),
      carbs: sum.carbs + (Number(item.carbs) || 0),
      fat: sum.fat + (Number(item.fat) || 0)
    }
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 })
}

// Keep the Calories/Protein/Carbs/Fat fields in sync with the matched
// ingredients above them. Partial matches must not replace a whole-meal estimate.
function syncMacroFieldsFromItems () {
  if (!foodEstimateDraft || !Array.isArray(foodEstimateDraft.items)) return
  const items = foodEstimateDraft.items
  if (items.length === 0 || !items.every(itemCounts)) return
  const t = itemTotals(foodEstimateDraft.items)
  foodEstimateDraft.calories = round2(t.calories)
  foodEstimateDraft.protein = round2(t.protein)
  foodEstimateDraft.carbs = round2(t.carbs)
  foodEstimateDraft.fat = round2(t.fat)
}

// Update the meal-level macro inputs + the auto-sum note in place, without a
// full re-render. A full render on every keystroke would rebuild the focused
// input and make the cursor jump out of the field while typing.
function refreshMacroFieldsDom () {
  syncMacroFieldsFromItems()
  const d = foodEstimateDraft
  if (!d) return
  ;['calories', 'protein', 'carbs', 'fat'].forEach(field => {
    const input = document.querySelector(`input[data-input="food-estimate-field"][data-field="${field}"]`)
    if (input) input.value = d[field] ?? ''
  })
  const note = document.getElementById('food-auto-sum-note')
  if (note) {
    note.style.display = d.items?.length > 0 ? '' : 'none'
    note.textContent = foodTotalsNote(d.items)
  }
}

function foodTotalsNote (items = []) {
  const counted = items.filter(itemCounts).length
  if (counted < items.length) {
    return `Incomplete nutrition: ${counted} of ${items.length} ingredients have nutrition data. Meal totals are not auto-summed; review the whole-meal estimate or enter totals manually.`
  }
  return `Auto-summed from ${counted} ingredient${counted === 1 ? '' : 's'} above.`
}

// The server (and older saved entries) report an item's size as `grams` only.
// The form edits amount + unit, so normalize every item to carry both: a
// grams-only item becomes amount=grams, unit='g'.
function normalizeItemsForForm (items) {
  const list = Array.isArray(items) ? items : []
  return list.map(item => {
    const grams = Number(item.grams) || 0
    return {
      ...item,
      unit: item.unit || 'g',
      amount: item.amount !== undefined && item.amount !== null ? item.amount : (grams ? grams : '')
    }
  })
}

async function renderFood () {
  const el = document.getElementById('screen-food')
  if (!el) return

  const profile = await getProfile()
  const aiFood = (profile && profile.preferences && profile.preferences.aiFood) || {}
  const aiConfigured = Boolean(aiFood.baseUrl && aiFood.model)
  const todayEntries = await getFoodEntriesForDate(todayStr())
  const totals = sumFoodMacros(todayEntries)
  const averages = await getFoodAverages()

  el.innerHTML = `
    <div class="page-header">
      <h1>Food Log</h1>
      <div class="subtitle">Snap a photo, let AI estimate the macros, or log manually</div>
    </div>

    ${!aiConfigured ? `
      <div class="card" style="border-color:var(--accent-dim);">
        <div class="card-title">${appIcon('settings')} AI Not Configured Yet</div>
        <div style="font-size:0.85rem;margin-bottom:0.6rem;">Set up your AI vision endpoint (base URL + model) before estimating meals.</div>
        <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:0.6rem;">Go to <strong>Help &amp; settings / AI settings</strong> to configure it.</div>
        <button class="action-btn accent" data-action="navigate" data-tab="help" style="width:100%;font-weight:600;">Open Help & Settings</button>
      </div>
    ` : ''}

    <div class="card">
      <div class="card-title">Today's Totals</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.5rem;text-align:center;">
        <div><div style="font-size:1.1rem;font-weight:700;">${totals.calories}</div><div style="font-size:0.7rem;color:var(--text-muted);">kcal</div></div>
        <div><div style="font-size:1.1rem;font-weight:700;">${totals.protein}g</div><div style="font-size:0.7rem;color:var(--text-muted);">protein</div></div>
        <div><div style="font-size:1.1rem;font-weight:700;">${totals.carbs}g</div><div style="font-size:0.7rem;color:var(--text-muted);">carbs</div></div>
        <div><div style="font-size:1.1rem;font-weight:700;">${totals.fat}g</div><div style="font-size:0.7rem;color:var(--text-muted);">fat</div></div>
      </div>
    </div>

    ${renderFoodAveragesCard(averages)}

    <div class="card">
      <div class="card-title">${foodEditId !== null ? 'Edit Meal' : 'Log a Meal'}</div>
      ${renderFoodCaptureSection(aiConfigured)}
    </div>

    <div class="card">
      <div class="card-title">Today's Entries (${todayEntries.length})</div>
      ${todayEntries.length > 0
        ? todayEntries.map(renderFoodEntryRow).join('')
        : '<div style="text-align:center;padding:1.5rem 0;color:var(--text-muted);">No meals logged yet today.</div>'}
    </div>
  `
}

function renderFoodCaptureSection (aiConfigured) {
  if (foodEstimateDraft) {
    return renderFoodEstimateForm()
  }

  return `
    <label style="display:block;aspect-ratio:4/3;background:var(--surface-alt);border:1px dashed var(--border);border-radius:var(--radius);cursor:pointer;overflow:hidden;text-align:center;position:relative;">
      <img id="food-preview" style="width:100%;height:100%;object-fit:cover;display:${pendingFoodPhoto ? 'block' : 'none'};" src="${pendingFoodPhoto ? pendingFoodPhoto.dataUrl : ''}">
      <div id="food-placeholder" style="display:${pendingFoodPhoto ? 'none' : 'flex'};align-items:center;justify-content:center;gap:0.5rem;height:100%;color:var(--text-muted);">${appIcon('photos')} Take or choose a photo</div>
      <input type="file" accept="image/*" data-change="preview-food-photo" style="display:none;">
    </label>
    ${pendingFoodPhoto ? `
      <button class="action-btn accent" data-action="estimate-food-photo" style="width:100%;margin-top:0.6rem;font-weight:600;" ${foodEstimateStatus === 'loading' || !aiConfigured ? 'disabled' : ''}>
        ${appIcon('sparkle')} ${foodEstimateStatus === 'loading' ? 'Estimating…' : 'Estimate Calories & Macros'}
      </button>
    ` : ''}
    ${foodEstimateStatus === 'error' ? `<div style="color:var(--red);font-size:0.8rem;margin-top:0.5rem;">${escapeHtml(foodEstimateError)}</div>` : ''}
    <button class="action-btn" data-action="start-custom-meal" style="width:100%;margin-top:0.6rem;">${appIcon('edit')} Enter Custom Meal</button>
    <div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.5rem;">Shared AI endpoint settings live in <strong>Help &amp; settings / AI settings</strong>.</div>
  `
}

function renderFoodAveragesCard (averages) {
  return `
    <div class="card">
      <div class="card-title">Daily Averages</div>
      ${renderFoodAverageRow('Last 7 days', averages.week)}
      ${renderFoodAverageRow('Last 30 days', averages.month)}
    </div>
  `
}

function renderFoodAverageRow (label, avg) {
  const hasData = avg.daysLogged > 0
  return `
    <div style="padding:0.45rem 0;border-bottom:1px solid var(--border);">
      <div style="display:flex;justify-content:space-between;align-items:baseline;">
        <div style="font-size:0.8rem;font-weight:600;">${label}</div>
        <div style="font-size:0.7rem;color:var(--text-muted);">${avg.daysLogged} of ${avg.days} days logged</div>
      </div>
      ${hasData
        ? `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.5rem;text-align:center;margin-top:0.35rem;">
            <div><div style="font-size:0.95rem;font-weight:700;">${formatNum(avg.avgCalories)}</div><div style="font-size:0.68rem;color:var(--text-muted);">kcal/day</div></div>
            <div><div style="font-size:0.95rem;font-weight:700;">${formatNum(avg.avgProtein)}g</div><div style="font-size:0.68rem;color:var(--text-muted);">protein</div></div>
            <div><div style="font-size:0.95rem;font-weight:700;">${formatNum(avg.avgCarbs)}g</div><div style="font-size:0.68rem;color:var(--text-muted);">carbs</div></div>
            <div><div style="font-size:0.95rem;font-weight:700;">${formatNum(avg.avgFat)}g</div><div style="font-size:0.68rem;color:var(--text-muted);">fat</div></div>
          </div>`
        : '<div style="font-size:0.78rem;color:var(--text-muted);margin-top:0.3rem;">No meals logged in this period.</div>'}
    </div>
  `
}

function renderFoodSourceBadge (d) {
  const items = Array.isArray(d.items) ? d.items : []
  const matchedCount = items.filter(i => i.matchedFood).length
  const onlineCount = items.filter(i => i.matchedFood && i.matchSource === 'online').length
  if (items.length && !items.every(itemCounts)) {
    return `<div style="font-size:0.72rem;color:var(--orange);margin-bottom:0.5rem;">${escapeHtml(foodTotalsNote(items))}</div>`
  }
  if (matchedCount > 0) {
    const onlineNote = onlineCount > 0 ? ` · ${onlineCount} auto-looked-up online & added to DB` : ''
    return `<div style="font-size:0.72rem;color:var(--green);margin-bottom:0.5rem;">${appIcon('check')} Grounded against USDA nutrition database (${matchedCount} ingredient${matchedCount === 1 ? '' : 's'} matched${onlineNote})</div>`
  }
  if (items.length > 0) {
    return `<div style="font-size:0.72rem;color:var(--text-muted);margin-bottom:0.5rem;">No nutrition match found — using the AI's own estimate.</div>`
  }
  return ''
}

function renderFoodItemsBreakdown (items) {
  const list = Array.isArray(items) ? items : []
  const macroFields = [
    { key: 'calories', label: 'kcal' },
    { key: 'protein', label: 'P' },
    { key: 'carbs', label: 'C' },
    { key: 'fat', label: 'F' }
  ]
  return `
    <div style="background:var(--surface-alt);border-radius:var(--radius);padding:0.5rem 0.6rem;margin-bottom:0.6rem;">
      <div style="font-size:0.72rem;color:var(--text-muted);margin-bottom:0.3rem;">Ingredients — look up, then override any macro that's wrong</div>
      ${list.length === 0 ? '<div style="font-size:0.78rem;color:var(--text-muted);padding:0.2rem 0;">No ingredients identified — add one below if you want USDA-grounded numbers.</div>' : ''}
      ${list.map((item, index) => `
        <div style="padding:0.3rem 0;border-bottom:1px solid var(--border);">
          <div style="display:flex;align-items:center;gap:0.35rem;flex-wrap:wrap;">
            <input type="text" data-input="food-item-name" data-index="${index}" value="${escapeAttr(item.name)}" placeholder="Ingredient" style="flex:2;min-width:6rem;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:0.35rem;font-size:0.78rem;font-family:inherit;">
            <input type="number" step="any" min="0" data-change="food-item-amount" data-index="${index}" value="${item.amount ?? ''}" placeholder="amount" style="flex:1;min-width:3.5rem;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:0.35rem;font-size:0.78rem;font-family:inherit;">
            <select data-change="food-item-unit" data-index="${index}" style="min-width:4.2rem;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:0.35rem;font-size:0.78rem;font-family:inherit;">
              ${FOOD_UNITS.map(u => `<option value="${u.value}" ${item.unit === u.value ? 'selected' : ''}>${u.label}</option>`).join('')}
            </select>
            <button class="icon-btn" data-action="lookup-food-item" data-index="${index}" aria-label="Look up nutrition" title="Look up nutrition">${appIcon('search')}</button>
            <button class="icon-btn" data-action="remove-food-item" data-index="${index}" aria-label="Remove ingredient">${appIcon('close')}</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:0.35rem;margin-top:0.3rem;">
            ${macroFields.map(f => `
              <div>
                <label style="display:block;font-size:0.62rem;color:var(--text-muted);margin-bottom:0.1rem;">${f.label}</label>
                <input type="number" step="any" min="0" data-input="food-item-macro" data-index="${index}" data-field="${f.key}" value="${item[f.key] ?? ''}" placeholder="0" style="width:100%;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:0.3rem;font-size:0.78rem;font-family:inherit;">
              </div>
            `).join('')}
          </div>
          ${item.matchedFood ? `<div style="font-size:0.68rem;color:var(--text-muted);margin-top:0.2rem;">matched${item.matchSource === 'online' ? ' (auto-looked-up & added to DB)' : ''}: ${escapeHtml(item.matchedFood)}${item.grams ? ` · ${formatNum(item.grams)} g` : ''}${item.manual ? ` · ${appIcon('edit')} overridden` : ''}</div>` : ''}
        </div>
      `).join('')}
      <div style="display:flex;gap:0.5rem;margin-top:0.4rem;">
        <button class="action-btn" data-action="add-food-item" style="flex:1;font-size:0.78rem;padding:0.35rem;">+ Add Ingredient</button>
      </div>
    </div>
  `
}

function renderFoodEstimateForm () {
  const d = foodEstimateDraft
  const photoUrl = pendingFoodPhoto ? pendingFoodPhoto.dataUrl : foodEditPhoto
  return `
    ${photoUrl ? `<img src="${photoUrl}" style="width:100%;max-height:200px;object-fit:cover;border-radius:var(--radius);margin-bottom:0.6rem;">` : ''}
    ${d.confidence ? `<div style="font-size:0.72rem;color:var(--text-muted);margin-bottom:0.5rem;">AI confidence: ${escapeHtml(d.confidence)} — review before saving</div>` : ''}
    ${renderFoodSourceBadge(d)}
    ${renderFoodItemsBreakdown(d.items)}
    <label style="display:block;font-size:0.75rem;color:var(--text-muted);margin-bottom:0.2rem;">Description</label>
    <input type="text" data-input="food-estimate-field" data-field="description" value="${escapeAttr(d.description)}" style="width:100%;margin-bottom:0.5rem;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
    ${(() => {
      const items = Array.isArray(d.items) ? d.items : []
      return `<div id="food-auto-sum-note" style="font-size:0.72rem;color:var(--text-muted);margin-bottom:0.4rem;${items.length > 0 ? '' : 'display:none;'}">${escapeHtml(foodTotalsNote(items))}</div>`
    })()}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;margin-bottom:0.6rem;">
      ${['calories', 'protein', 'carbs', 'fat'].map(field => `
        <div>
          <label style="display:block;font-size:0.75rem;color:var(--text-muted);margin-bottom:0.2rem;text-transform:capitalize;">${field}${field === 'calories' ? ' (kcal)' : ' (g)'}</label>
          <input type="number" step="0.1" min="0" data-input="food-estimate-field" data-field="${field}" value="${d[field] ?? ''}" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
        </div>
      `).join('')}
    </div>
    <div style="display:flex;gap:0.5rem;">
      <button class="action-btn" data-action="discard-food-estimate" style="flex:1;">${foodEditId !== null ? 'Cancel' : 'Discard'}</button>
      <button class="action-btn accent" data-action="save-food-entry" style="flex:1;font-weight:600;">${appIcon('save')} ${foodEditId !== null ? 'Save Changes' : 'Save Entry'}</button>
    </div>
  `
}

function renderFoodEntryRow (entry) {
  return `
    <div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0;border-bottom:1px solid var(--border);">
      ${entry.photo ? `<img src="${entry.photo}" style="width:44px;height:44px;object-fit:cover;border-radius:6px;flex-shrink:0;">` : ''}
      <div style="flex:1;min-width:0;">
        <div style="font-size:0.85rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(entry.description || 'Meal')}</div>
        <div style="font-size:0.72rem;color:var(--text-muted);">${formatNum(entry.calories)} kcal · P${formatNum(entry.protein)} C${formatNum(entry.carbs)} F${formatNum(entry.fat)}</div>
      </div>
      <button class="icon-btn" data-action="edit-food-entry" data-id="${entry.id}" aria-label="Edit food entry" title="Edit meal">${appIcon('edit')}</button>
      <button class="icon-btn" data-action="delete-food-entry" data-id="${entry.id}" aria-label="Delete food entry">${appIcon('close')}</button>
    </div>
  `
}

async function previewFoodPhoto (input) {
  const file = input.files && input.files[0]
  if (!file) return
  try {
    const dataUrl = await compressImageFile(file, 1024, 0.8)
    pendingFoodPhoto = { dataUrl }
    foodEstimateStatus = 'idle'
    foodEstimateError = ''
    renderFood()
  } catch (error) {
    console.error('Failed to process food photo:', error)
    alert('Could not process that photo. Try a different image.')
  }
}

async function estimateFoodPhoto () {
  if (!pendingFoodPhoto) return
  const profile = await getProfile()
  const aiConfig = (profile && profile.preferences && profile.preferences.aiFood) || {}

  foodEstimateStatus = 'loading'
  foodEstimateError = ''
  renderFood()

  try {
    const response = await fetch('/api/estimate-food', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageDataUrl: pendingFoodPhoto.dataUrl, aiConfig })
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      throw new Error(payload.error || `Request failed (${response.status})`)
    }
    const estimate = payload.estimate || {}
    foodEstimateDraft = { description: '', calories: '', protein: '', carbs: '', fat: '', confidence: '', items: [], source: 'ai', ...estimate, items: normalizeItemsForForm(estimate.items) }
    foodEstimateStatus = 'idle'
  } catch (error) {
    console.error('Food estimate failed:', error)
    foodEstimateStatus = 'error'
    foodEstimateError = error.message || 'Could not estimate this photo.'
  }
  renderFood()
}

function updateFoodEstimateDraftField (field, value) {
  if (!foodEstimateDraft) return
  foodEstimateDraft[field] = field === 'description' ? value : (value === '' ? '' : Number(value))
}

function discardFoodEstimate () {
  resetFoodCaptureState()
  renderFood()
}

function startCustomMeal () {
  if (foodEstimateDraft) return
  foodEstimateDraft = { description: '', calories: '', protein: '', carbs: '', fat: '', confidence: '', items: [], source: 'manual' }
  renderFood()
}

async function editFoodEntry (id) {
  if (id === null || foodEstimateDraft) return
  const entry = await db.food.get(id)
  if (!entry) return
  foodEditId = entry.id
  foodEditPhoto = entry.photo || null
  foodEstimateDraft = {
    description: entry.description || '',
    calories: entry.calories ?? '',
    protein: entry.protein ?? '',
    carbs: entry.carbs ?? '',
    fat: entry.fat ?? '',
    confidence: entry.confidence || '',
    items: normalizeItemsForForm(entry.items),
    source: entry.source || 'manual'
  }
  renderFood()
}

function updateFoodItemName (index, value) {
  if (!foodEstimateDraft || !Array.isArray(foodEstimateDraft.items)) return
  const item = foodEstimateDraft.items[index]
  if (!item) return
  item.name = value
  // The name no longer matches the looked-up nutrition until re-checked.
  item.matchedFood = null
  // No full re-render: rebuilding the form on every keystroke would drop the
  // cursor out of the name field. The stale match line clears on the next
  // render (lookup, amount/unit change, add/remove, save).
  refreshMacroFieldsDom()
}

// The user is correcting a (wrong) lookup by hand. Store the value and mark
// the item as overridden so the meal total uses it. No full re-render — just
// refresh the meal-level totals in place so the cursor stays put.
function updateFoodItemMacro (index, field, value) {
  if (!foodEstimateDraft || !Array.isArray(foodEstimateDraft.items)) return
  const item = foodEstimateDraft.items[index]
  if (!item) return
  item[field] = value === '' ? '' : Number(value)
  item.manual = true
  delete item.nutritionBasis
  refreshMacroFieldsDom()
}

// Rescale an already-matched item's macros to a new amount (in any unit)
// without a network round-trip. The USDA values are per-100g, so we convert
// both the old and new amounts to grams and scale by that ratio.
function rescaleItemToAmount (item, amount, unit) {
  const newGrams = amount * unitToGrams(unit)
  if (!Number.isFinite(newGrams) || newGrams < 0) {
    alert('Ingredient amount must be a non-negative number.')
    return
  }
  const basis = item.grams > 0 ? item : item.nutritionBasis
  if ((itemCounts(item) || item.nutritionBasis) && basis?.grams > 0) {
    const fields = ['calories', 'protein', 'carbs', 'fat']
    item.nutritionBasis = Object.fromEntries(['grams', ...fields].map(field => [field, basis[field] || 0]))
    for (const field of fields) {
      item[field] = round2(item.nutritionBasis[field] * newGrams / item.nutritionBasis.grams)
    }
  }
  item.amount = amount
  item.unit = unit
  item.grams = round2(newGrams)
}

function updateFoodItemAmount (index, value) {
  if (!foodEstimateDraft || !Array.isArray(foodEstimateDraft.items)) return
  const item = foodEstimateDraft.items[index]
  if (!item) return
  const amount = value === '' ? '' : Number(value)
  rescaleItemToAmount(item, amount, item.unit || 'g')
  syncMacroFieldsFromItems()
  renderFood()
}

function updateFoodItemUnit (index, value) {
  if (!foodEstimateDraft || !Array.isArray(foodEstimateDraft.items)) return
  const item = foodEstimateDraft.items[index]
  if (!item) return
  rescaleItemToAmount(item, item.amount ?? '', value)
  syncMacroFieldsFromItems()
  renderFood()
}

function removeFoodItem (index) {
  if (!foodEstimateDraft || !Array.isArray(foodEstimateDraft.items)) return
  const [removed] = foodEstimateDraft.items.splice(index, 1)
  if (removed && itemCounts(removed) && foodEstimateDraft.items.length === 0) {
    for (const field of ['calories', 'protein', 'carbs', 'fat']) foodEstimateDraft[field] = 0
  } else {
    syncMacroFieldsFromItems()
  }
  renderFood()
}

function addFoodItem () {
  if (!foodEstimateDraft) return
  if (!Array.isArray(foodEstimateDraft.items)) foodEstimateDraft.items = []
  foodEstimateDraft.items.push({ name: '', amount: '', unit: 'g', matchedFood: null })
  renderFood()
}

async function lookupFoodItem (index) {
  if (!foodEstimateDraft || !Array.isArray(foodEstimateDraft.items)) return
  const item = foodEstimateDraft.items[index]
  if (!item) return
  const name = String(item.name || '').trim()
  const amount = Number(item.amount)
  const unit = item.unit || 'g'
  const grams = amount * unitToGrams(unit)
  if (!name || !amount) {
    alert('Enter both an ingredient name and an amount before looking it up.')
    return
  }
  try {
    const response = await fetch('/api/lookup-food', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, grams })
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`)
    // Keep the user's chosen amount + unit alongside the server's per-100g
    // result (which reports grams) so the row stays editable in any unit.
    foodEstimateDraft.items[index] = { ...payload.item, amount, unit }
  } catch (error) {
    console.error('Ingredient lookup failed:', error)
    alert('Lookup failed: ' + error.message)
  }
  syncMacroFieldsFromItems()
  renderFood()
}

async function saveFoodEntry () {
  if (!foodEstimateDraft) return
  syncMacroFieldsFromItems()
  const d = foodEstimateDraft
  const values = {
    description: String(d.description || '').trim() || 'Meal',
    calories: round2(d.calories),
    protein: round2(d.protein),
    carbs: round2(d.carbs),
    fat: round2(d.fat),
    confidence: d.confidence || null,
    items: Array.isArray(d.items) ? d.items : [],
    source: d.source || 'manual'
  }
  try {
    if (foodEditId !== null) {
      await db.food.update(foodEditId, {
        ...values,
        photo: pendingFoodPhoto ? pendingFoodPhoto.dataUrl : (foodEditPhoto || null)
      })
      await db.activity.add({
        date: new Date().toISOString(),
        type: 'food',
        text: `Edited meal: ${values.description}`
      })
    } else {
      await db.food.add({
        date: todayStr(),
        createdAt: new Date().toISOString(),
        photo: pendingFoodPhoto ? pendingFoodPhoto.dataUrl : null,
        ...values
      })
      await db.activity.add({
        date: new Date().toISOString(),
        type: 'food',
        text: `Logged meal: ${values.description}`
      })
    }
    resetFoodCaptureState()
    renderFood()
  } catch (error) {
    console.error('Failed to save food entry:', error)
    alert('Failed to save food entry: ' + error.message)
  }
}

async function deleteFoodEntry (id) {
  if (id === null) return
  await db.food.delete(id)
  renderFood()
}

async function getFoodEntriesForDate (date) {
  const all = await db.food.where('date').equals(date).toArray()
  return all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

function sumFoodMacros (entries) {
  const totals = entries.reduce((t, e) => ({
    calories: t.calories + (Number(e.calories) || 0),
    protein: t.protein + (Number(e.protein) || 0),
    carbs: t.carbs + (Number(e.carbs) || 0),
    fat: t.fat + (Number(e.fat) || 0)
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 })
  return {
    calories: round2(totals.calories),
    protein: round2(totals.protein),
    carbs: round2(totals.carbs),
    fat: round2(totals.fat)
  }
}

// Average per-day macros over a trailing window (7 or 30 days, including today).
// The average divides by the full window so unlogged days count as zero;
// daysLogged is reported separately for context.
async function getFoodAverages () {
  const all = await db.food.toArray()
  const today = todayStr()
  return {
    week: averageFoodPeriod(all, dateOffsetStr(today, -6), today, 7),
    month: averageFoodPeriod(all, dateOffsetStr(today, -29), today, 30)
  }
}

function averageFoodPeriod (entries, startDate, endDate, days) {
  const inPeriod = entries.filter(e => e.date >= startDate && e.date <= endDate)
  const totals = sumFoodMacros(inPeriod)
  const daysLogged = new Set(inPeriod.map(e => e.date)).size
  return {
    days,
    daysLogged,
    avgCalories: round2(totals.calories / days),
    avgProtein: round2(totals.protein / days),
    avgCarbs: round2(totals.carbs / days),
    avgFat: round2(totals.fat / days)
  }
}

function dateOffsetStr (dateStr, offsetDays) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d + offsetDays)
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${dt.getFullYear()}-${mm}-${dd}`
}
