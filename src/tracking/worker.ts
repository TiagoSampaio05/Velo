import { findDisc, findDiscHinted } from './disc'
import { pairObservation } from './pair'
import { DiscTracker } from './discTracker'
import { detectFrontDiscs, findFrontBox, FrontTracker } from './frontDisc'
import { Tracker } from './manager'
import type { Req, Res } from './protocol'

// Sem a lib "webworker" (conflitaria com "DOM"): só o que o worker usa.
const ctx = self as unknown as { onmessage: ((e: MessageEvent<Req>) => void) | null; postMessage(m: Res): void }
let tracker: Tracker | DiscTracker | FrontTracker | null = null

ctx.onmessage = e => {
  const m = e.data
  try {
    switch (m.type) {
      case 'findDisc':
        return ctx.postMessage({ id: m.id, value: m.hint ? findDiscHinted(m.frame, m.rMin, m.rMax, m.hint) : findDisc(m.frame, m.rMin, m.rMax) })
      case 'pairAt':
        return ctx.postMessage({ id: m.id, value: pairObservation(m.frame, { x: m.x, y: m.y, r: m.r }) })
      case 'findFront': {
        if (m.tap) { const b = findFrontBox(m.frame, m.tap, m.hMin, m.hMax); return ctx.postMessage({ id: m.id, value: b && { left: b, right: null } }) }
        return ctx.postMessage({ id: m.id, value: detectFrontDiscs(m.frame, m.hMin, m.hMax) })
      }
      case 'startFront':
        tracker = FrontTracker.start(m.frame, m.l, m.r, m.t, m.diameterM, m.opts)
        return ctx.postMessage({ id: m.id, value: tracker ? tracker.last : null })
      case 'start':
        tracker = m.discRadius
          ? DiscTracker.start(m.frame, m.x, m.y, m.t, m.discRadius, {}, m.pair ?? null)
          : Tracker.start(m.frame, m.x, m.y, m.t, m.templateRadius ? { templateRadius: m.templateRadius } : {})
        return ctx.postMessage({ id: m.id, value: tracker ? tracker.last : null })
      case 'step':
        if (!tracker) throw new Error('Seguimento não iniciado')
        return ctx.postMessage({ id: m.id, value: tracker.step(m.frame, m.t) })
      case 'resume':
        if (!tracker) throw new Error('Seguimento não iniciado')
        return ctx.postMessage({ id: m.id, value: tracker.resume(m.frame, m.x, m.y, m.t) })
    }
  } catch (err) {
    ctx.postMessage({ id: m.id, error: err instanceof Error ? err.message : String(err) })
  }
}
