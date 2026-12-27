import test from 'node:test'
import assert from 'node:assert/strict'

import { localDateKey } from '../../src/composables/bulletinContent.ts'
import { PET_TEXT, petSpeechText } from '../../src/composables/lang/pet.ts'
import { createPetCoordinator } from '../../src/composables/pet/createPetCoordinator.ts'
import { PET_PAGE_COOLDOWN_MS } from '../../src/composables/pet/petSchedulingCore.ts'
import {
  pickPetSpeechEvent,
  pickPetSpeechKey,
  shortenPetSpeechTitle,
} from '../../src/composables/pet/petSpeechCore.ts'
import {
  PET_COMMON_SPEECH_KEYS,
  PET_SCENE_SPEECH_KEYS,
  type PetSpeechEvent,
  type PetSpeechKey,
} from '../../src/composables/pet/petTypes.ts'
import {
  PET_SPEECH_DURATION_MS,
  PET_SPEECH_EVENT_DURATION_MS,
  PET_SPEECH_NOTICED_MS,
  resolvePetSpeechScene,
} from '../../src/config/pet.ts'

const DAY = 86_400_000
const FIRST_WAIT = 10_000

function event(id: string, date: string, liveSlug = '', title = `活动 ${id}`): PetSpeechEvent {
  return { id, date, title, liveSlug }
}

test('scenes cover the six sections plus live details and the anniversary', () => {
  assert.equal(resolvePetSpeechScene('miletTimeLine'), 'timeline')
  assert.equal(resolvePetSpeechScene('galleryDetail'), 'album')
  assert.equal(resolvePetSpeechScene('miletLiveDetail'), 'liveDetail')
  assert.equal(resolvePetSpeechScene('miletAnniversaryYear'), 'anniversary')
  assert.equal(resolvePetSpeechScene('home'), null)
  assert.equal(resolvePetSpeechScene(null), null)
})

test('event reminders look seven days ahead, once per event, current page first', () => {
  const pick = (events: PetSpeechEvent[], liveSlug: string | null = null, said: string[] = []) =>
    pickPetSpeechEvent({ events, today: '2026-12-27', liveSlug, announced: new Set(said) })?.id

  assert.equal(pick([event('past', '2026-12-26')]), undefined)
  assert.equal(pick([event('today', '2026-12-27')]), 'today')
  assert.equal(pick([event('week', '2027-01-03')]), 'week')
  assert.equal(pick([event('later', '2027-01-04')]), undefined)

  const week = [event('a', '2026-12-28'), event('b', '2026-12-30', 'tour')]
  assert.equal(pick(week), 'a')
  assert.equal(pick(week, 'tour'), 'b')
  assert.equal(pick(week, null, ['a']), 'b')
  // 同一次巡演的另一场共用详情页，不再提醒
  assert.equal(pick([event('c', '2026-12-31', 'tour')], null, ['tour']), undefined)
})

test('lines prefer the page, mix in common ones and avoid recent repeats', () => {
  const scene = 'news'
  const sceneKeys: readonly PetSpeechKey[] = PET_SCENE_SPEECH_KEYS[scene]
  const values =
    (...items: number[]) =>
    () =>
      items.shift() ?? 0

  assert.equal(pickPetSpeechKey({ scene, recent: [], random: values(0.69, 0) }), 'newsFetch')
  assert.equal(pickPetSpeechKey({ scene, recent: [], random: values(0.71, 0) }), 'gentleTouch')
  assert.equal(
    pickPetSpeechKey({ scene, recent: ['newsFetch'], random: values(0.1, 0) }),
    'newsEars',
  )
  // 本页的话都刚说过：换成通用的；但进入栏目的第一句仍说本页的
  assert.equal(pickPetSpeechKey({ scene, recent: sceneKeys, random: values(0) }), 'gentleTouch')
  assert.equal(
    pickPetSpeechKey({ scene, recent: sceneKeys, random: values(0), sceneOnly: true }),
    'newsFetch',
  )
  assert.equal(
    pickPetSpeechKey({ scene: null, recent: ['gentleTouch', 'doubleWag'], random: () => 0 }),
    'stayClose',
  )
  assert.equal(
    pickPetSpeechKey({ scene: null, recent: [], random: () => 1 }),
    PET_COMMON_SPEECH_KEYS.at(-1),
  )
})

test('reminder copy names the day and shortens long titles', () => {
  const say = (inDays: number, onThisPage = false, title = '年末フェス2026') =>
    (['zh', 'jp'] as const).map((lang) =>
      petSpeechText(lang, { kind: 'event', title, inDays, onThisPage }),
    )
  assert.match(say(0)[0], /今天.*「年末フェス2026」/)
  assert.match(say(1)[0], /明天.*「年末フェス2026」/)
  assert.match(say(3)[0], /再过 3 天.*「年末フェス2026」/)
  assert.match(say(0)[1], /今日.*「年末フェス2026」/)
  assert.match(say(1)[1], /明日.*「年末フェス2026」/)
  assert.match(say(3)[1], /あと3日.*「年末フェス2026」/)
  for (const text of say(3, true)) assert.match(text, /3/)
  for (const inDays of [0, 1, 3]) {
    for (const text of say(inDays, true)) assert.doesNotMatch(text, /年末フェス/)
  }

  assert.equal(shortenPetSpeechTitle(' milet Asia tour 2027 '), 'milet Asia tour 2027')
  assert.equal(shortenPetSpeechTitle('字'.repeat(24)), '字'.repeat(24))
  assert.equal(shortenPetSpeechTitle('字'.repeat(25)), `${'字'.repeat(24)}…`)
  assert.equal(shortenPetSpeechTitle('a'.repeat(60)), `${'a'.repeat(48)}…`)
})

test('every line fits a short bubble in both languages', () => {
  for (const lang of ['zh', 'jp'] as const) {
    for (const [key, text] of Object.entries(PET_TEXT[lang].speech)) {
      assert.ok(text.length > 0 && text.length <= 30, `${lang}.${key}: ${text.length}`)
    }
  }
})

function speakingPet(routeName: string, fullPath: string, instanceKey: string | null = null) {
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
  for (const action of ['idle', 'sit', 'curious', 'excited', 'sniff'] as const) {
    pet.setAssetStatus(action, { sheet: 'ready', static: 'ready' })
  }
  pet.setStaticReady(true)
  pet.connect()
  visit(routeName, fullPath, instanceKey)
  return { pet, advance, visit, dateIn }
}

test('the first unattended behavior in a section is its own line, once per visit', () => {
  const { pet, advance, visit } = speakingPet('miletNews', '/zh/milet/news')
  advance(FIRST_WAIT)
  assert.equal(pet.state.speech.visible, true)
  assert.deepEqual({ ...pet.state.speech.message }, { kind: 'line', key: 'newsFetch' })
  advance(PET_SPEECH_DURATION_MS)
  assert.equal(pet.state.speech.visible, false)

  // 之后恢复原来的随机行为
  advance(FIRST_WAIT)
  assert.equal(pet.state.animation.action, 'sit')
  pet.completeAnimation(pet.state.animation.generation)

  visit('miletRelease', '/zh/milet/releases')
  advance(FIRST_WAIT)
  assert.deepEqual({ ...pet.state.speech.message }, { kind: 'line', key: 'releaseCovers' })
  advance(PET_SPEECH_DURATION_MS)

  visit('miletNews', '/zh/milet/news')
  advance(FIRST_WAIT)
  assert.equal(pet.state.speech.visible, false)
  assert.equal(pet.state.animation.action, 'sit')
})

test('pages without their own lines keep the original odds', () => {
  const { pet, advance } = speakingPet('home', '/zh')
  advance(FIRST_WAIT)
  assert.equal(pet.state.speech.visible, false)
  assert.equal(pet.state.animation.action, 'sit')
})

test('an upcoming event is announced once, then the section line gets its turn', () => {
  const { pet, advance, visit, dateIn } = speakingPet('home', '/zh')
  const events = [event('fes', dateIn(1), '', '年末音乐节'), event('tour', dateIn(20), 'tour')]
  pet.setUpcomingEvents(events)
  advance(FIRST_WAIT)
  assert.deepEqual(
    { ...pet.state.speech.message },
    { kind: 'event', title: '年末音乐节', inDays: 1, onThisPage: false },
  )
  advance(PET_SPEECH_EVENT_DURATION_MS - 1)
  assert.equal(pet.state.speech.visible, true)
  advance(1)
  assert.equal(pet.state.speech.visible, false)

  visit('miletTimeLine', '/zh/milet/timeline')
  advance(FIRST_WAIT)
  assert.deepEqual({ ...pet.state.speech.message }, { kind: 'line', key: 'timelineSniff' })
})

test('the live page being read is announced as this page', () => {
  const { pet, advance, dateIn } = speakingPet('miletLiveDetail', '/zh/milet/live/tour', 'tour')
  pet.setUpcomingEvents([event('fes', dateIn(1)), event('stop', dateIn(3), 'tour', '巡演')])
  advance(FIRST_WAIT)
  assert.deepEqual(
    { ...pet.state.speech.message },
    { kind: 'event', title: '巡演', inDays: 3, onThisPage: true },
  )
})

test('a reminder counts days from the moment it is spoken', () => {
  const { pet, advance, dateIn } = speakingPet('miletNews', '/zh/milet/news')
  pet.setUpcomingEvents([event('fes', dateIn(2))])
  pet.openMenu()
  advance(DAY)
  pet.closeMenu()
  advance(FIRST_WAIT)
  const { message } = pet.state.speech
  assert.equal(message?.kind === 'event' && message.inDays, 1)
})

test('a line cut off right away is said again, a noticed one is not', () => {
  const { pet, advance, dateIn } = speakingPet('miletNews', '/zh/milet/news')
  pet.setUpcomingEvents([event('fes', dateIn(1))])
  advance(FIRST_WAIT + PET_SPEECH_NOTICED_MS - 1)
  assert.equal(pet.state.speech.visible, true)
  pet.openMenu()
  assert.equal(pet.state.speech.visible, false)
  pet.closeMenu()

  advance(FIRST_WAIT + PET_SPEECH_NOTICED_MS)
  assert.equal(pet.state.speech.visible, true)
  assert.equal(pet.state.speech.message?.kind, 'event')
  pet.openMenu()
  pet.closeMenu()

  advance(FIRST_WAIT)
  assert.equal(pet.state.speech.visible, false)
  assert.equal(pet.state.animation.action, 'sit')
})
