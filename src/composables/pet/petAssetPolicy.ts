/**
 * Decides which pet images are worth downloading, and when. The pet is
 * decoration: it must never compete with the page, nor spend a visitor's data
 * on something they did not ask for.
 */

import { PET_PRIORITY } from './petSchedulingCore'
import type { PetAction, PetAnimationPriority, PetAssetStatus } from './petTypes'

/**
 * A moving pet only needs the sheet. The still picture serves reduced motion,
 * a sheet that failed, and drag, whose pose has to follow the pointer at once.
 */
export function petAssetKinds(
  action: PetAction,
  motionEnabled: boolean,
): Array<keyof PetAssetStatus> {
  if (!motionEnabled) return ['static']
  return action === 'drag' ? ['sheet', 'static'] : ['sheet']
}

/** With data saver on, only idle and what the visitor triggers directly is fetched. */
export function shouldFetchPetAction(
  action: PetAction,
  priority: PetAnimationPriority,
  saveData: boolean,
): boolean {
  return !saveData || action === 'idle' || priority >= PET_PRIORITY.user
}

export function prefersSavingData(): boolean {
  if (typeof navigator === 'undefined') return false
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  return connection?.saveData === true
}

/** Runs once the page has loaded and the browser is idle. Returns a canceller. */
export function runWhenPageIsIdle(callback: () => void): () => void {
  let cancelled = false
  let idleHandle = 0
  let timer = 0
  const run = () => {
    if (!cancelled) callback()
  }
  const whenIdle = () => {
    if (cancelled) return
    if ('requestIdleCallback' in window) {
      idleHandle = window.requestIdleCallback(run, { timeout: 4000 })
    } else {
      timer = (window as Window).setTimeout(run, 1200)
    }
  }
  if (document.readyState === 'complete') whenIdle()
  else window.addEventListener('load', whenIdle, { once: true })
  return () => {
    cancelled = true
    window.removeEventListener('load', whenIdle)
    if (idleHandle) window.cancelIdleCallback(idleHandle)
    if (timer) window.clearTimeout(timer)
  }
}
