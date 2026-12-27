import { localDateKey } from '../../src/composables/bulletinContent.ts'
import { createPetCoordinator } from '../../src/composables/pet/createPetCoordinator.ts'
import { PET_PAGE_COOLDOWN_MS } from '../../src/composables/pet/petSchedulingCore.ts'
import { PET_ACTIONS } from '../../src/composables/pet/petTypes.ts'

const DAY = 86_400_000

/** 用假时钟驱动的 Jean：所有图集都已就绪，随机间隔总是最短的 10 秒 */
export function petOnPage(routeName: string, fullPath: string, instanceKey: string | null = null) {
  let time = new Date(2026, 11, 27, 12).getTime()
  let nextId = 1
  const timers = new Map<number, { at: number; callback: () => void }>()
  const pet = createPetCoordinator({
    // 间隔总是最短的 10 秒；不优先说话时，随机行为总是 sit
    random: () => 0,
    scheduler: {
      now: () => time,
      schedule(callback, delay) {
        timers.set(nextId, { at: time + delay, callback })
        return nextId++
      },
      cancel(id) {
        if (id !== null) timers.delete(id)
      },
    },
  })
  const advance = (ms: number) => {
    const end = time + ms
    for (;;) {
      const [id, next] = [...timers].sort((a, b) => a[1].at - b[1].at)[0] ?? []
      if (id === undefined || !next || next.at > end) break
      timers.delete(id)
      time = next.at
      next.callback()
    }
    time = end
  }
  const visit = (name: string, path: string, key: string | null = null) => {
    pet.setRoute({ name, lang: 'zh', fullPath: path, instanceKey: key })
    // 栏目的进场动作播完、冷却结束，才开始等待随机行为
    if (pet.state.animation.action === 'idle') return
    advance(PET_PAGE_COOLDOWN_MS)
    pet.completeAnimation(pet.state.animation.generation)
  }
  const dateIn = (days: number) => localDateKey(new Date(time + days * DAY))
  pet.syncEnvironment(true, true)
  for (const action of PET_ACTIONS) {
    pet.setAssetStatus(action, { sheet: 'ready', static: 'ready' })
  }
  pet.setStaticReady(true)
  pet.connect()
  visit(routeName, fullPath, instanceKey)
  return { pet, advance, visit, dateIn }
}
