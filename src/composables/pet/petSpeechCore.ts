/**
 * Jean 说什么：近期日程的提醒优先，其次是当前栏目的话，最后是通用的话。
 * 都是纯函数，「今天」和「说过什么」由协调器传入，便于测试。
 */

import { daysBetween } from '@/composables/bulletinContent'
import { PET_SPEECH_EVENT_DAYS, PET_SPEECH_SCENE_RATIO } from '@/config/pet'
import {
  PET_COMMON_SPEECH_KEYS,
  PET_SCENE_SPEECH_KEYS,
  PET_TOPIC_SPEECH_KEYS,
  type PetSpeechEvent,
  type PetSpeechKey,
  type PetSpeechScene,
  type PetSpeechTopicKind,
  type PetTopicSpeechKey,
} from './petTypes'

/** 气泡里标题的最大宽度，按半角字符计，中日文一个字算两个 */
const TITLE_MAX_UNITS = 48

/** 同一次巡演的多场共用一个详情页，只提醒一次 */
export function petSpeechEventKey(event: PetSpeechEvent): string {
  return event.liveSlug || event.id
}

/** 几天内还没提醒过的日程；正在看的演出优先，其余按日期取最近的 */
export function pickPetSpeechEvent(input: {
  events: readonly PetSpeechEvent[]
  today: string
  liveSlug: string | null
  announced: ReadonlySet<string>
}): PetSpeechEvent | null {
  const due = input.events.filter((event) => {
    const inDays = daysBetween(input.today, event.date)
    return (
      inDays >= 0 &&
      inDays <= PET_SPEECH_EVENT_DAYS &&
      !input.announced.has(petSpeechEventKey(event))
    )
  })
  return due.find((event) => event.liveSlug && event.liveSlug === input.liveSlug) ?? due[0] ?? null
}

/** 选一句固定文案，避开最近说过的；sceneOnly 用于进入栏目后的第一句 */
export function pickPetSpeechKey(input: {
  scene: PetSpeechScene | null
  recent: readonly PetSpeechKey[]
  random?: () => number
  sceneOnly?: boolean
}): PetSpeechKey {
  const random = input.random ?? Math.random
  const pickFrom = (keys: readonly PetSpeechKey[]) => {
    const fresh = keys.filter((key) => !input.recent.includes(key))
    const pool = fresh.length > 0 ? fresh : keys
    return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]
  }
  if (input.scene) {
    const sceneKeys: readonly PetSpeechKey[] = PET_SCENE_SPEECH_KEYS[input.scene]
    const hasFresh = sceneKeys.some((key) => !input.recent.includes(key))
    if (input.sceneOnly || (hasFresh && random() < PET_SPEECH_SCENE_RATIO)) {
      return pickFrom(sceneKeys)
    }
  }
  return pickFrom(PET_COMMON_SPEECH_KEYS)
}

/** 提到正在看的内容时用哪一句，不连着用同一句 */
export function pickPetTopicSpeechKey(
  kind: PetSpeechTopicKind,
  previous: PetTopicSpeechKey | null,
  random: () => number = Math.random,
): PetTopicSpeechKey {
  const keys: readonly PetTopicSpeechKey[] = PET_TOPIC_SPEECH_KEYS[kind]
  const pool = keys.filter((key) => key !== previous)
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]
}

/** 活动名称太长时截短，避免气泡盖住页面 */
export function shortenPetSpeechTitle(title: string): string {
  const chars = Array.from(title.trim())
  let units = 0
  for (let index = 0; index < chars.length; index += 1) {
    units += /[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/.test(
      chars[index],
    )
      ? 2
      : 1
    if (units > TITLE_MAX_UNITS) return `${chars.slice(0, index).join('').trimEnd()}…`
  }
  return chars.join('')
}
