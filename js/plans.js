let plansView = 'list'
let selectedPlanId = null
let selectedDayIndex = null
let editingDay = false
let phaseMoveSource = null

function phaseLabel (phase) {
  return PHASE_NAMES[phase] || `Phase ${phase}`
}

function cleanPlanName (name) {
  return String(name || '').replace(/^Phase\s+\d+\s*:\s*/i, '').trim()
}

async function getPlanPhaseLabel (phase) {
  const label = await getPhaseDisplayName(phase)
  return label || phaseLabel(phase)
}

async function renderPlans () {
  const el = document.getElementById('screen-plans')
  await seedData()
  if (plansView === 'list') return renderPlansList(el)
  if (plansView === 'detail') return renderPlanDetail(el)
  if (plansView === 'day') return renderDayDetail(el)
}

async function setPhase (phaseNumber) {
  const maxPhase = await getEffectivePhaseCount()
  if (phaseNumber < 1 || phaseNumber > maxPhase) return
  try {
    await updateProfile({ currentPhase: phaseNumber })
    await renderPlans()
    // Also refresh dashboard if it's visible
    if (currentTab === 'dashboard') await renderDashboard()
  } catch (error) {
    console.error('Failed to update phase:', error)
    alert('Failed to update phase: ' + error.message)
  }
}

async function renderPlansList (el) {
  closePhasePlanPicker()
  const plans = (await db.plans.toArray()).sort((a, b) => {
    const aPhase = parseInt(a.phase)
    const bPhase = parseInt(b.phase)
    const aAssigned = Number.isInteger(aPhase) && aPhase > 0
    const bAssigned = Number.isInteger(bPhase) && bPhase > 0
    if (aAssigned && bAssigned) return aPhase - bPhase
    if (aAssigned) return -1
    if (bAssigned) return 1
    return cleanPlanName(a.name).localeCompare(cleanPlanName(b.name))
  })
  const profile = await getProfile()
  const phaseCount = await getEffectivePhaseCount()
  const currentPhaseLabel = await getPlanPhaseLabel(profile.currentPhase)

  const phaseSlots = Array.from({ length: phaseCount }, (_, i) => {
    const phase = i + 1
    const assignedPlan = plans.find(plan => (parseInt(plan.phase) || 0) === phase) || null
    return { phase, assignedPlan }
  })

  el.innerHTML = `
    <div class="page-header">
      <h1>Plans</h1>
      <div class="subtitle">Follow your training phases</div>
    </div>

    <div class="card">
      <div class="card-title">Phase Setup</div>
      <div style="display:flex;align-items:center;gap:1rem;margin-bottom:1rem;">
        <div style="text-align:center;min-width:4rem;">
          <div style="font-size:2.5rem;font-weight:700;color:var(--accent);">${profile.currentPhase}</div>
          <div style="font-size:0.85rem;color:var(--text-muted);">Current</div>
        </div>
        <div style="flex:1;font-size:0.9rem;min-width:0;">
          <div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(currentPhaseLabel)}</div>
          <div style="color:var(--text-muted);font-size:0.85rem;margin-top:0.25rem;">
            Target duration: ${PHASE_TARGET_WEEKS[profile.currentPhase] || 'custom'} weeks
          </div>
        </div>
        <div style="display:flex;gap:0.5rem;align-items:center;flex-shrink:0;">
          <button class="action-btn" data-action="adjust-phase-count" data-delta="-1" aria-label="Remove phase" ${phaseCount <= 1 ? 'disabled style="opacity:0.35;cursor:not-allowed;"' : ''} style="min-width:2.5rem;">${appIcon('minus')}</button>
          <div style="min-width:2rem;text-align:center;font-weight:700;color:var(--accent);">${phaseCount}</div>
          <button class="action-btn accent" data-action="adjust-phase-count" data-delta="1" aria-label="Add phase" style="min-width:2.5rem;">${appIcon('plus')}</button>
        </div>
      </div>

      <div style="display:flex;gap:0.5rem;margin-top:0.5rem;flex-wrap:wrap;">
        ${phaseSlots.map(slot => {
          const slotTitle = slot.assignedPlan ? `Phase ${slot.phase}: ${cleanPlanName(slot.assignedPlan.name)}` : `Phase ${slot.phase}: Unassigned`
          const slotName = slot.assignedPlan ? cleanPlanName(slot.assignedPlan.name) : 'Unassigned'
          const isCurrent = slot.phase === profile.currentPhase
          const isSelected = phaseMoveSource === slot.phase
          return `
          <div
            class="phase-slot${isSelected ? ' selected' : ''}"
            draggable="true"
            data-drag="phase-slot"
            data-drop="phase-slot"
            data-phase="${slot.phase}"
            data-action="open-phase-plan-picker"
            title="${escapeAttr(slotTitle)}"
            style="min-width:4rem;flex:1;padding:0.5rem;background:${isCurrent ? 'var(--accent)' : 'var(--surface-alt)'};color:${isCurrent ? 'var(--on-accent)' : 'var(--text-muted)'};border:${isCurrent ? '1px solid var(--accent)' : '1px solid var(--border)'};border-radius:var(--radius);cursor:grab;font-weight:${isCurrent ? '600' : '400'};font-family:inherit;display:flex;flex-direction:column;align-items:center;gap:0.2rem;"
          >
            <span>${slot.phase}</span>
            <span style="font-size:0.65rem;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(slotName)}</span>
            <button
              class="slot-move-btn"
              data-action="start-phase-move"
              data-phase="${slot.phase}"
              aria-label="Move plan from phase ${slot.phase}"
              title="Tap, then tap another phase to swap"
            >${appIcon('swap')}</button>
          </div>
        `}).join('')}
      </div>
      <div style="font-size:0.7rem;color:var(--text-muted);margin-top:0.4rem;text-align:center;">
        ${phaseMoveSource ? `Moving phase ${phaseMoveSource} — tap a target phase to swap, or tap it again to cancel.` : 'Tap a phase to assign a plan. Use the swap control to swap two phases (works on touch).'}
      </div>

      <div style="margin-top:0.7rem;padding:0.55rem 0.7rem;border:1px dashed var(--border);border-radius:var(--radius);background:var(--surface-alt);">
        <div style="font-size:0.72rem;color:var(--text-muted);margin-bottom:0.45rem;text-align:center;">Current phase selector: tap a dot to set where you are now.</div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;flex-wrap:nowrap;width:100%;">
          ${Array.from({ length: phaseCount }, (_, i) => i + 1).map(phase => `
            <button
              data-action="set-phase"
              data-phase="${phase}"
              title="Set current phase to ${phase}"
              aria-label="Set current phase to ${phase}"
              style="width:0.95rem;height:0.95rem;border-radius:999px;border:2px solid ${phase === profile.currentPhase ? 'var(--accent)' : 'rgba(255,255,255,0.38)'};background:${phase === profile.currentPhase ? 'var(--accent)' : 'transparent'};box-shadow:${phase === profile.currentPhase ? '0 0 0 2px rgba(127, 86, 217, 0.2)' : 'none'};cursor:pointer;padding:0;flex:0 0 auto;"
            ></button>
          `).join('')}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Plan Library</div>
      ${plans.map(p => `
        <div class="card" style="cursor:pointer;position:relative;margin-bottom:0.5rem;" data-action="open-plan-detail" data-id="${p.id}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;">
            <div style="min-width:0;flex:1;">
              <div style="font-weight:600;font-size:1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(cleanPlanName(p.name) || p.name)}</div>
              <div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px;">${escapeHtml(p.description || '')}</div>
            </div>
            <div style="display:flex;gap:0.5rem;align-items:center;flex-shrink:0;">
              <span style="font-size:0.75rem;color:var(--text-muted);">${(parseInt(p.phase) || 0) > 0 ? `Phase ${p.phase}` : 'Unassigned'}</span>
              <div style="display:flex;flex-direction:column;gap:0.3rem;align-items:center;">
                <button data-action="delete-plan" data-id="${p.id}" aria-label="Delete ${escapeAttr(cleanPlanName(p.name) || p.name)}" title="Delete plan" style="width:1.55rem;height:1.55rem;border:1px solid var(--red-dim);border-radius:0.45rem;background:transparent;color:var(--red-dim);font-size:0.9rem;line-height:1;cursor:pointer;padding:0;">${appIcon('close')}</button>
                <span aria-hidden="true" style="width:1.55rem;height:1.55rem;border:1px solid var(--border);border-radius:0.45rem;color:var(--text-muted);font-size:0.95rem;display:flex;align-items:center;justify-content:center;">${appIcon('arrow-right')}</span>
              </div>
            </div>
          </div>
        </div>
      `).join('')}

      <button class="action-btn" data-action="create-custom-plan" style="width:100%;border-color:var(--accent-dim);color:var(--accent);margin-top:0.5rem;">
        + Create Custom Plan
      </button>
    </div>
  `
}

async function swapPlansByPhase (phaseA, phaseB) {
  if (phaseA === phaseB) return
  const planA = await db.plans.where('phase').equals(phaseA).first()
  const planB = await db.plans.where('phase').equals(phaseB).first()
  if (!planA && !planB) return

  try {
    await db.transaction('rw', db.plans, async () => {
      if (planA && planB) {
        await db.plans.update(planA.id, { phase: phaseB })
        await db.plans.update(planB.id, { phase: phaseA })
      } else if (planA) {
        await db.plans.update(planA.id, { phase: phaseB })
      } else if (planB) {
        await db.plans.update(planB.id, { phase: phaseA })
      }
    })
    await renderPlans()
    if (currentTab === 'dashboard') await renderDashboard()
  } catch (error) {
    console.error('Failed to swap phases:', error)
    alert('Failed to reorder phases: ' + error.message)
  }
}

function onPhaseSlotDragStart (phase) {
  window.__dragPhaseSlot = phase
}

function onPhaseSlotDragOver (event) {
  event.preventDefault()
}

async function onPhaseSlotDrop (event, targetPhase) {
  event.preventDefault()
  const sourcePhase = window.__dragPhaseSlot
  window.__dragPhaseSlot = null
  if (!sourcePhase || sourcePhase === targetPhase) return
  await swapPlansByPhase(sourcePhase, targetPhase)
}

function startPhaseMove (phase) {
  if (phaseMoveSource === phase) {
    phaseMoveSource = null
  } else {
    phaseMoveSource = phase
  }
  renderPlans()
}

async function openPhasePlanPicker (phase) {
  if (phaseMoveSource !== null) {
    if (phaseMoveSource !== phase) {
      await swapPlansByPhase(phaseMoveSource, phase)
    }
    phaseMoveSource = null
    return
  }
  const plans = (await db.plans.toArray()).sort((a, b) => {
    const aPhase = parseInt(a.phase)
    const bPhase = parseInt(b.phase)
    const aAssigned = Number.isInteger(aPhase) && aPhase > 0
    const bAssigned = Number.isInteger(bPhase) && bPhase > 0
    if (aAssigned && bAssigned) return aPhase - bPhase
    if (aAssigned) return -1
    if (bAssigned) return 1
    return cleanPlanName(a.name).localeCompare(cleanPlanName(b.name))
  })
  if (plans.length === 0) {
    alert('No plans available to assign. Create a plan first.')
    return
  }
  const current = plans.find(plan => (parseInt(plan.phase) || 0) === phase)

  closePhasePlanPicker()

  const overlay = document.createElement('div')
  overlay.id = 'phase-plan-picker-modal'
  overlay.style.position = 'fixed'
  overlay.style.inset = '0'
  overlay.style.background = 'rgba(0, 0, 0, 0.5)'
  overlay.style.display = 'flex'
  overlay.style.alignItems = 'center'
  overlay.style.justifyContent = 'center'
  overlay.style.zIndex = '1200'
  overlay.style.padding = '1rem'

  const listHtml = plans.map(plan => {
    const isCurrent = current && current.id === plan.id
    const label = cleanPlanName(plan.name) || `Phase ${plan.phase}`
    const phaseText = (parseInt(plan.phase) || 0) > 0 ? `Phase ${plan.phase}` : 'Unassigned'
    return `
      <button
        data-action="select-plan-for-phase"
        data-phase="${phase}"
        data-plan="${plan.id}"
        style="width:100%;text-align:left;padding:0.7rem 0.8rem;border:1px solid ${isCurrent ? 'var(--accent)' : 'var(--border)'};border-radius:var(--radius);background:${isCurrent ? 'var(--accent-dim)' : 'var(--surface-alt)'};color:${isCurrent ? 'var(--on-accent)' : 'var(--text)'};cursor:pointer;font-family:inherit;display:flex;justify-content:space-between;gap:0.75rem;"
      >
        <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(label)}</span>
        <span style="font-size:0.8rem;flex-shrink:0;">${escapeHtml(phaseText)}</span>
      </button>
    `
  }).join('')

  overlay.innerHTML = `
    <div style="width:min(28rem, 100%);max-height:80vh;overflow:auto;background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-lg);padding:1rem;box-shadow:0 20px 50px rgba(0,0,0,0.35);">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;margin-bottom:0.75rem;">
        <div style="font-weight:700;">Assign Plan to Phase ${phase}</div>
        <button class="action-btn" data-action="close-phase-plan-picker" aria-label="Close plan picker" style="min-width:2rem;padding:0.35rem 0.55rem;">${appIcon('close')}</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:0.5rem;">
        ${listHtml}
      </div>
      <div style="margin-top:0.75rem;display:flex;justify-content:flex-end;">
        <button class="action-btn" data-action="close-phase-plan-picker">Cancel</button>
      </div>
    </div>
  `

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closePhasePlanPicker()
  })

  document.body.appendChild(overlay)
}

function closePhasePlanPicker () {
  const modal = document.getElementById('phase-plan-picker-modal')
  if (modal) modal.remove()
}

async function selectPlanForPhase (phase, planId) {
  const phaseCount = await getEffectivePhaseCount()
  const currentPlanAtTarget = await db.plans.where('phase').equals(phase).first()
  const selectedPlan = await db.plans.get(planId)
  if (!selectedPlan || phase < 1 || phase > phaseCount) {
    closePhasePlanPicker()
    return
  }

  if (currentPlanAtTarget && currentPlanAtTarget.id === selectedPlan.id) {
    closePhasePlanPicker()
    await setPhase(phase)
    return
  }

  const selectedPlanPhase = parseInt(selectedPlan.phase) || 0

  await db.transaction('rw', db.plans, async () => {
    await db.plans.update(selectedPlan.id, { phase })
    if (currentPlanAtTarget && currentPlanAtTarget.id !== selectedPlan.id) {
      const displacedPhase = (selectedPlanPhase >= 1 && selectedPlanPhase <= phaseCount) ? selectedPlanPhase : null
      await db.plans.update(currentPlanAtTarget.id, { phase: displacedPhase })
    }
  })

  closePhasePlanPicker()
  await setPhase(phase)
}

async function adjustPhaseCount (delta) {
  const currentCount = await getEffectivePhaseCount()
  const nextCount = Math.max(1, currentCount + delta)
  if (nextCount === currentCount) return

  try {
    if (nextCount < currentCount) {
      const overflowPlans = await db.plans.toArray()
      await db.transaction('rw', db.plans, async () => {
        for (const plan of overflowPlans) {
          const planPhase = parseInt(plan.phase) || 0
          if (planPhase > nextCount) {
            await db.plans.update(plan.id, { phase: null })
          }
        }
      })
    }

    await updatePhaseCount(nextCount)
    await renderPlans()
    if (currentTab === 'dashboard') await renderDashboard()
  } catch (error) {
    console.error('Failed to adjust phase count:', error)
    alert('Failed to update phase count: ' + error.message)
  }
}

async function movePlanPhase (planId, direction) {
  const plans = (await db.plans.toArray()).sort((a, b) => (a.phase || 0) - (b.phase || 0))
  const index = plans.findIndex(plan => plan.id === planId)
  if (index < 0) return

  const targetIndex = index + direction
  if (targetIndex < 0 || targetIndex >= plans.length) return

  const currentPlan = plans[index]
  const targetPlan = plans[targetIndex]
  const currentPhase = parseInt(currentPlan.phase) || 0
  const targetPhase = parseInt(targetPlan.phase) || 0

  try {
    await db.transaction('rw', db.plans, async () => {
      await db.plans.update(currentPlan.id, { phase: targetPhase })
      await db.plans.update(targetPlan.id, { phase: currentPhase })
    })

    if (currentTab === 'dashboard') await renderDashboard()
    await renderPlans()
  } catch (error) {
    console.error('Failed to move phase:', error)
    alert('Failed to move phase: ' + error.message)
  }
}

async function swapPlanPhases (planAId, planBId) {
  const plans = (await db.plans.toArray()).sort((a, b) => (a.phase || 0) - (b.phase || 0))
  const planA = plans.find(plan => plan.id === planAId)
  const planB = plans.find(plan => plan.id === planBId)
  if (!planA || !planB) return

  try {
    const phaseA = parseInt(planA.phase) || 0
    const phaseB = parseInt(planB.phase) || 0
    await db.transaction('rw', db.plans, async () => {
      await db.plans.update(planA.id, { phase: phaseB })
      await db.plans.update(planB.id, { phase: phaseA })
    })
    await renderPlans()
    if (currentTab === 'dashboard') await renderDashboard()
  } catch (error) {
    console.error('Failed to swap phases:', error)
    alert('Failed to swap phases: ' + error.message)
  }
}

async function onPhaseDragStart (planId) {
  window.__dragPhasePlanId = planId
}

function onPhaseDragOver (event) {
  event.preventDefault()
}

async function onPhaseDrop (event, targetPlanId) {
  event.preventDefault()
  const sourcePlanId = window.__dragPhasePlanId
  window.__dragPhasePlanId = null
  if (!sourcePlanId || sourcePlanId === targetPlanId) return

  await swapPlanPhases(sourcePlanId, targetPlanId)
}

async function assignPlanToPhase (currentPlanId, selectedPlanId) {
  const currentId = parseInt(currentPlanId, 10)
  const targetId = parseInt(selectedPlanId, 10)
  if (!currentId || !targetId || currentId === targetId) return
  await swapPlanPhases(currentId, targetId)
}

async function movePlanToPhase (planId) {
  const plans = (await db.plans.toArray()).sort((a, b) => (a.phase || 0) - (b.phase || 0))
  const currentPlan = plans.find(plan => plan.id === planId)
  if (!currentPlan) return

  closeMovePlanPhaseModal()

  const overlay = document.createElement('div')
  overlay.id = 'move-plan-phase-modal'
  overlay.style.position = 'fixed'
  overlay.style.inset = '0'
  overlay.style.background = 'rgba(0, 0, 0, 0.55)'
  overlay.style.display = 'flex'
  overlay.style.alignItems = 'center'
  overlay.style.justifyContent = 'center'
  overlay.style.zIndex = '1300'
  overlay.style.padding = '1rem'

  overlay.innerHTML = `
    <div class="card" style="width:min(28rem, 100%);max-height:85vh;overflow:auto;margin:0;border-color:var(--border);">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.5rem;">
        <div class="card-title" style="margin:0;">Move Plan Phase</div>
        <button data-action="close-move-plan-phase" aria-label="Close move plan phase form" style="width:1.7rem;height:1.7rem;border:1px solid var(--border);border-radius:0.45rem;background:transparent;color:var(--text-muted);font-size:1rem;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;">${appIcon('close')}</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.65rem;">
        <div style="font-size:0.82rem;color:var(--text-muted);">Choose the new phase position for <strong style="color:var(--text);">${escapeHtml(cleanPlanName(currentPlan.name) || currentPlan.name)}</strong>.</div>
        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Phase Position</label>
          <input id="move-plan-phase-input" type="number" min="1" value="${currentPlan.phase}" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
        </div>
      </div>

      <div style="display:flex;gap:0.5rem;margin-top:0.8rem;">
        <button class="action-btn" data-action="close-move-plan-phase" style="flex:1;">Cancel</button>
        <button class="action-btn accent" data-action="save-move-plan-phase" data-plan="${planId}" style="flex:1;">Move</button>
      </div>
    </div>
  `

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeMovePlanPhaseModal()
  })

  document.body.appendChild(overlay)
  const phaseInput = document.getElementById('move-plan-phase-input')
  if (phaseInput) phaseInput.focus()
}

function closeMovePlanPhaseModal () {
  const modal = document.getElementById('move-plan-phase-modal')
  if (modal) modal.remove()
}

async function saveMovePlanToPhase (planId) {
  const plans = (await db.plans.toArray()).sort((a, b) => (a.phase || 0) - (b.phase || 0))
  const currentPlan = plans.find(plan => plan.id === planId)
  if (!currentPlan) {
    closeMovePlanPhaseModal()
    return
  }

  const targetPhase = parseInt(document.getElementById('move-plan-phase-input')?.value || String(currentPlan.phase), 10)
  if (!targetPhase || targetPhase < 1) return
  if (targetPhase === currentPlan.phase) return

  try {
    const movingUp = targetPhase > currentPlan.phase
    const affected = plans.filter(plan => {
      const phase = parseInt(plan.phase) || 0
      return movingUp
        ? phase > currentPlan.phase && phase <= targetPhase
        : phase >= targetPhase && phase < currentPlan.phase
    })

    await db.transaction('rw', db.plans, async () => {
      for (const plan of affected) {
        const phase = parseInt(plan.phase) || 0
        await db.plans.update(plan.id, { phase: movingUp ? phase - 1 : phase + 1 })
      }
      await db.plans.update(currentPlan.id, { phase: targetPhase })
    })

    closeMovePlanPhaseModal()
    await renderPlans()
    if (currentTab === 'dashboard') await renderDashboard()
  } catch (error) {
    console.error('Failed to move phase to position:', error)
    alert('Failed to move phase: ' + error.message)
  }
}

async function renderPlanDetail (el) {
  const plan = await db.plans.get(selectedPlanId)
  if (!plan) { plansView = 'list'; return renderPlans(el) }

  el.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:0.5rem;">
        <button data-action="plans-list" aria-label="Back to plans" style="width:1.7rem;height:1.7rem;border:1px solid var(--border);border-radius:0.45rem;background:transparent;color:var(--text-muted);font-size:1rem;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;">${appIcon('arrow-left')}</button>
        <div>
          <h1 style="font-size:1.2rem;">${escapeHtml(plan.name)}</h1>
          <div class="subtitle">${plan.days.filter(d => d.exercises.length > 0).length} training days</div>
        </div>
      </div>
    </div>

    ${plan.days.map((day, i) => `
      <div class="card" data-action="open-day-detail" data-index="${i}" style="cursor:pointer;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-weight:600;font-size:0.95rem;">${escapeHtml(day.dayName)}</div>
            <div style="font-size:0.8rem;color:var(--text-muted);margin-top:2px;">
              ${day.exercises.length > 0 ? `${day.exercises.length} exercises` : 'Rest day'}
            </div>
          </div>
          ${day.exercises.length > 0 ? `<span aria-hidden="true" style="width:1.55rem;height:1.55rem;border:1px solid var(--border);border-radius:0.45rem;color:var(--text-muted);font-size:0.95rem;display:flex;align-items:center;justify-content:center;">${appIcon('arrow-right')}</span>` : ''}
        </div>
        ${day.exercises.length > 0 ? `
          <div style="margin-top:0.5rem;display:flex;gap:3px;flex-wrap:wrap;">
            ${day.exercises.map(e => `
              <span style="font-size:0.65rem;background:var(--surface-alt);padding:0.15rem 0.4rem;border-radius:4px;display:inline-flex;align-items:center;gap:3px;">
                ${escapeHtml(e.name)}
                <span class="tag ${escapeHtml(e.category)}" style="font-size:0.6rem;">${escapeHtml(e.category)}</span>
              </span>
            `).join('')}
          </div>
        ` : `<div style="font-size:0.8rem;color:var(--text-muted);padding:0.25rem 0;">${appIcon('rest')} Rest day — tap to edit</div>`}
      </div>
    `).join('')}
  `
}

async function renderDayDetail (el) {
  const plan = await db.plans.get(selectedPlanId)
  if (!plan || !plan.days[selectedDayIndex]) { plansView = 'detail'; return renderPlanDetail(el) }

  const day = plan.days[selectedDayIndex]
  const exercises = await db.exercises.orderBy('name').toArray()

  el.innerHTML = `
    <div class="page-header">
      <div style="display:flex;align-items:center;gap:0.5rem;">
        <button data-action="plans-detail" aria-label="Back to plan" style="width:1.7rem;height:1.7rem;border:1px solid var(--border);border-radius:0.45rem;background:transparent;color:var(--text-muted);font-size:1rem;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;">${appIcon('arrow-left')}</button>
        <div>
          <h1 style="font-size:1.1rem;">${escapeHtml(day.dayName)}</h1>
          <div class="subtitle">${escapeHtml(plan.name)}</div>
        </div>
      </div>
    </div>

    ${day.exercises.length === 0 && !editingDay ? `
      <div class="card" style="text-align:center;padding:2rem 1rem;color:var(--text-muted);">
        <div style="margin-bottom:0.5rem;">${appIcon('rest')}</div>
        <div style="font-size:1rem;">Rest Day</div>
        <div style="font-size:0.85rem;margin-bottom:1rem;">No exercises scheduled.</div>
        <button class="action-btn" data-action="toggle-edit-day" style="border-color:var(--accent-dim);color:var(--accent);">${appIcon('edit')} Add Exercises</button>
      </div>
    ` : `
      <div class="card">
        <div class="card-title">Exercises ${editingDay ? '(editing)' : ''}</div>
        ${day.exercises.map((e, ei) => `
          <div style="background:var(--surface-alt);border-radius:var(--radius);padding:0.75rem;margin-bottom:0.5rem;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <div>
                <strong style="font-size:0.9rem;">${escapeHtml(e.name)}</strong>
                <span style="display:inline-flex;gap:3px;margin-left:0.25rem;">
                  <span class="tag ${escapeHtml(e.category)}">${escapeHtml(e.category)}</span>
                  ${e.wristSafe ? `<span class="tag wrist-safe">wrist-safe</span>` : ''}
                  ${e.category === 'cardio' ? '<span class="tag target-tag">target</span>' : ''}
                </span>
              </div>
              <div style="display:flex;align-items:center;gap:0.5rem;">
                <div style="font-size:0.8rem;color:var(--accent);font-weight:600;">${e.category === 'cardio' ? `${e.targetReps} min` : `${e.targetSets}×${e.targetReps}`}</div>
                ${editingDay ? `<button data-action="remove-exercise-from-day" data-index="${ei}" aria-label="Remove exercise" style="background:none;border:none;color:var(--red);font-size:1.1rem;cursor:pointer;">${appIcon('close')}</button>` : ''}
              </div>
            </div>
            ${editingDay ? `
              <div style="display:flex;gap:0.35rem;margin-top:0.35rem;font-size:0.8rem;">
                ${e.category === 'cardio' ? `
                  <label style="color:var(--text-muted);display:flex;align-items:center;gap:0.25rem;">
                    Min:
                    <input type="number" value="${e.targetReps}" min="1" data-change="plan-exercise" data-index="${ei}" data-field="targetReps" style="width:3.5rem;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:4px;padding:0.2rem;font-family:inherit;text-align:center;">
                  </label>
                ` : `
                  <label style="color:var(--text-muted);display:flex;align-items:center;gap:0.25rem;">
                    Sets:
                    <input type="number" value="${e.targetSets}" min="1" data-change="plan-exercise" data-index="${ei}" data-field="targetSets" style="width:3rem;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:4px;padding:0.2rem;font-family:inherit;text-align:center;">
                  </label>
                  <label style="color:var(--text-muted);display:flex;align-items:center;gap:0.25rem;">
                    Reps:
                    <input type="number" value="${e.targetReps}" min="1" data-change="plan-exercise" data-index="${ei}" data-field="targetReps" style="width:3rem;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:4px;padding:0.2rem;font-family:inherit;text-align:center;">
                  </label>
                `}
              </div>
            ` : ''}
          </div>
        `).join('')}
      </div>

      ${editingDay ? `
        <div class="card">
          <div class="card-title">Add Exercise</div>
          <div style="display:flex;gap:0.5rem;">
            <select id="plan-add-ex-select" style="flex:1;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.5rem;font-size:0.85rem;font-family:inherit;">
              <option value="">— Select —</option>
              ${exercises.map(e => `
                <option value="${escapeAttr(e.name)}" data-cat="${escapeAttr(e.category)}" data-safe="${e.wristSafe}">${escapeHtml(e.name)}</option>
              `).join('')}
            </select>
            <button class="action-btn" data-action="add-exercise-to-day" style="padding:0.5rem 0.75rem;white-space:nowrap;">+ Add</button>
          </div>
          <button class="action-btn" data-action="add-custom-exercise-to-day" style="width:100%;margin-top:0.5rem;border-color:var(--accent-dim);color:var(--accent);font-size:0.8rem;">+ Custom Exercise</button>
        </div>

        <div style="display:flex;gap:0.5rem;">
          <button class="action-btn" data-action="save-day-edits" style="flex:1;border-color:var(--green-dim);color:var(--green);font-weight:600;">${appIcon('save')} Save</button>
          <button class="action-btn" data-action="toggle-edit-day" style="flex:1;">Cancel</button>
        </div>
      ` : `
        <div style="display:flex;gap:0.5rem;">
          <button class="action-btn accent" data-action="log-from-plan" style="flex:1;font-weight:600;">${appIcon('workout')} Log Workout</button>
          <button class="action-btn" data-action="toggle-edit-day" aria-label="Edit training day" style="flex:0;border-color:var(--accent-dim);color:var(--accent);">${appIcon('edit')}</button>
        </div>
      `}
    `}

    ${!plan.phase ? `
      <div style="margin-top:0.5rem;text-align:center;">
        <button data-action="delete-plan-current" style="background:none;border:none;color:var(--red-dim);font-size:0.8rem;cursor:pointer;">Delete this plan</button>
      </div>
    ` : ''}
  `
}

function toggleEditDay () {
  editingDay = !editingDay
  renderPlans()
}

function openPlanDetail (id) {
  selectedPlanId = id
  plansView = 'detail'
  editingDay = false
  renderPlans()
}

function openDayDetail (index) {
  selectedDayIndex = index
  plansView = 'day'
  editingDay = false
  renderPlans()
}

async function logFromPlan () {
  const plan = await db.plans.get(selectedPlanId)
  if (!plan) return
  const day = plan.days[selectedDayIndex]
  if (!day || day.exercises.length === 0) return

  const strengthExercises = day.exercises.filter(e => e.category !== 'cardio')
  const cardioExercises = day.exercises.filter(e => e.category === 'cardio')

  let setId = Date.now()
  const exercises = strengthExercises.map(e => ({
    id: setId.toString(36) + Math.random().toString(36).slice(2, 6),
    name: e.name,
    category: e.category,
    wristSafe: e.wristSafe,
    sets: [{ id: setId++, reps: e.targetReps, weight: 0 }]
  }))

  loadWorkoutExercises(exercises, cardioExercises)
  navigate('workout')
}

// ── Editing helpers ──

async function updatePlanExercise (index, field, value) {
  const plan = await db.plans.get(selectedPlanId)
  plan.days[selectedDayIndex].exercises[index][field] = parseFloat(value) || 0
  await db.plans.put(plan)
}

async function removeExerciseFromDay (index) {
  const plan = await db.plans.get(selectedPlanId)
  plan.days[selectedDayIndex].exercises.splice(index, 1)
  await db.plans.put(plan)
  if (plan.days[selectedDayIndex].exercises.length === 0) editingDay = false
  renderPlans()
}

async function addExerciseToDay () {
  const sel = document.getElementById('plan-add-ex-select')
  if (!sel.value) return
  const plan = await db.plans.get(selectedPlanId)
  plan.days[selectedDayIndex].exercises.push({
    name: sel.value,
    category: sel.selectedOptions[0].dataset.cat || 'upper',
    wristSafe: sel.selectedOptions[0].dataset.safe === 'true',
    targetSets: 3,
    targetReps: 10
  })
  await db.plans.put(plan)
  renderPlans()
}

async function addCustomExerciseToDay () {
  closePlanCustomExerciseModal()

  const overlay = document.createElement('div')
  overlay.id = 'plan-custom-exercise-modal'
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
        <button data-action="close-plan-custom-exercise" aria-label="Close custom exercise form" style="width:1.7rem;height:1.7rem;border:1px solid var(--border);border-radius:0.45rem;background:transparent;color:var(--text-muted);font-size:1rem;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;">${appIcon('close')}</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.65rem;">
        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Exercise Name</label>
          <input id="plan-custom-ex-name" maxlength="80" placeholder="e.g. Incline dumbbell press" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;">
          <div>
            <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Category</label>
            <select id="plan-custom-ex-category" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
              <option value="upper">Upper</option>
              <option value="lower">Lower</option>
              <option value="core">Core</option>
              <option value="cardio">Cardio</option>
            </select>
          </div>
          <label style="font-size:0.8rem;color:var(--text-muted);display:flex;align-items:flex-end;gap:0.4rem;padding-bottom:0.35rem;">
            <input id="plan-custom-ex-wrist-safe" type="checkbox" checked style="accent-color:var(--accent);">
            Wrist-safe
          </label>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.65rem;">
          <div>
            <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Target Sets</label>
            <input id="plan-custom-ex-sets" type="number" min="1" max="20" value="3" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
          </div>
          <div>
            <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Target Reps</label>
            <input id="plan-custom-ex-reps" type="number" min="1" max="200" value="10" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
          </div>
        </div>
      </div>

      <div style="display:flex;gap:0.5rem;margin-top:0.8rem;">
        <button class="action-btn" data-action="close-plan-custom-exercise" style="flex:1;">Cancel</button>
        <button class="action-btn accent" data-action="save-plan-custom-exercise" style="flex:1;">Add Exercise</button>
      </div>
    </div>
  `

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closePlanCustomExerciseModal()
  })

  document.body.appendChild(overlay)
  const nameInput = document.getElementById('plan-custom-ex-name')
  if (nameInput) nameInput.focus()
}

function closePlanCustomExerciseModal () {
  const modal = document.getElementById('plan-custom-exercise-modal')
  if (modal) modal.remove()
}

async function savePlanCustomExerciseFromModal () {
  const name = String(document.getElementById('plan-custom-ex-name')?.value || '').trim()
  const category = String(document.getElementById('plan-custom-ex-category')?.value || 'upper').toLowerCase()
  const wristSafe = Boolean(document.getElementById('plan-custom-ex-wrist-safe')?.checked)
  const sets = parseInt(document.getElementById('plan-custom-ex-sets')?.value || '3', 10)
  const reps = parseInt(document.getElementById('plan-custom-ex-reps')?.value || '10', 10)

  if (!name) {
    alert('Please enter an exercise name.')
    return
  }
  if (!['upper', 'lower', 'core', 'cardio'].includes(category)) {
    alert('Please choose a valid category.')
    return
  }

  const plan = await db.plans.get(selectedPlanId)
  if (!plan || !plan.days[selectedDayIndex]) {
    closePlanCustomExerciseModal()
    return
  }

  plan.days[selectedDayIndex].exercises.push({
    name,
    category,
    wristSafe,
    targetSets: Math.max(1, Math.min(20, isNaN(sets) ? 3 : sets)),
    targetReps: Math.max(1, Math.min(200, isNaN(reps) ? 10 : reps))
  })
  await db.plans.put(plan)
  closePlanCustomExerciseModal()
  renderPlans()
}

async function saveDayEdits () {
  editingDay = false
  renderPlans()
}

async function createCustomPlan () {
  closeCreatePlanModal()

  const overlay = document.createElement('div')
  overlay.id = 'create-plan-modal'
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
        <div class="card-title" style="margin:0;">Create Custom Plan</div>
        <button data-action="close-create-plan" aria-label="Close plan form" style="width:1.7rem;height:1.7rem;border:1px solid var(--border);border-radius:0.45rem;background:transparent;color:var(--text-muted);font-size:1rem;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;">${appIcon('close')}</button>
      </div>

      <div style="display:flex;flex-direction:column;gap:0.65rem;">
        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Plan Name</label>
          <input id="create-plan-name" maxlength="80" placeholder="e.g. Strength Rebuild" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
        </div>

        <div>
          <label style="font-size:0.75rem;color:var(--text-muted);display:block;margin-bottom:0.25rem;">Phase Position</label>
          <input id="create-plan-phase" type="number" min="1" placeholder="Leave blank to keep unassigned" style="width:100%;background:var(--surface-alt);color:var(--text);border:1px solid var(--border);border-radius:var(--radius);padding:0.55rem;font-size:0.88rem;font-family:inherit;">
          <div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.25rem;">Leave blank to create this plan as unassigned. Enter a phase only if you want it placed into the current program now.</div>
        </div>
      </div>

      <div style="display:flex;gap:0.5rem;margin-top:0.8rem;">
        <button class="action-btn" data-action="close-create-plan" style="flex:1;">Cancel</button>
        <button class="action-btn accent" data-action="save-create-plan" style="flex:1;">Create Plan</button>
      </div>
    </div>
  `

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeCreatePlanModal()
  })

  document.body.appendChild(overlay)
  const nameInput = document.getElementById('create-plan-name')
  if (nameInput) nameInput.focus()
}

function closeCreatePlanModal () {
  const modal = document.getElementById('create-plan-modal')
  if (modal) modal.remove()
}

async function saveCreatePlanModal () {
  const name = String(document.getElementById('create-plan-name')?.value || '').trim()
  if (!name) {
    alert('Please enter a plan name.')
    return
  }

  const plans = await db.plans.toArray()
  const phaseInput = String(document.getElementById('create-plan-phase')?.value || '').trim()
  const requestedPhase = phaseInput ? parseInt(phaseInput, 10) : null
  const phase = requestedPhase && requestedPhase >= 1 ? requestedPhase : null
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  const dayObjs = days.map(d => ({ dayName: d, exercises: [] }))
  try {
    let insertedId = null
    await db.transaction('rw', db.plans, async () => {
      if (phase !== null) {
        const toShift = plans.filter(plan => (parseInt(plan.phase) || 0) >= phase)
        for (const plan of toShift.sort((a, b) => (parseInt(b.phase) || 0) - (parseInt(a.phase) || 0))) {
          await db.plans.update(plan.id, { phase: (parseInt(plan.phase) || 0) + 1 })
        }
      }
      insertedId = await db.plans.add({ name: name.trim(), phase, description: '', days: dayObjs })
    })

    if (phase !== null) {
      const profile = await getProfile()
      const newPhaseCount = Math.max(profile.phaseCount || 5, await getMaxPlanPhase())
      if (newPhaseCount !== (profile.phaseCount || 5)) {
        await updatePhaseCount(newPhaseCount)
      }
    }

    closeCreatePlanModal()
    if (insertedId !== null) selectedPlanId = insertedId
    plansView = 'detail'
    editingDay = false
    renderPlans()
  } catch (error) {
    console.error('Failed to create custom plan:', error)
    alert('Failed to create plan: ' + error.message)
  }
}

async function deletePlan () {
  if (!confirm('Delete this plan?')) return
  await db.plans.delete(selectedPlanId)
  selectedPlanId = null
  plansView = 'list'
  renderPlans()
}

async function getMaxPlanPhase () {
  const plans = await db.plans.toArray()
  return plans.reduce((max, plan) => Math.max(max, parseInt(plan.phase) || 0), 0)
}

async function deletePlanById (id) {
  const plan = await db.plans.get(id)
  if (!plan) return
  if (!confirm(`Delete "${plan.name}"?`)) return
  await db.plans.delete(id)
  if (selectedPlanId === id) {
    selectedPlanId = null
    plansView = 'list'
  }
  renderPlans()
}
