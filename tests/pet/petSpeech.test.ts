import test from 'node:test'
import assert from 'node:assert/strict'

import { PET_TEXT, petSpeechText } from '../../src/composables/lang/pet.ts'
import {
  pickPetSpeechEvent,
  pickPetSpeechKey,
  shortenPetSpeechTitle,
} from '../../src/composables/pet/petSpeechCore.ts'
import {
  PET_COMMON_SPEECH_KEYS,
  PET_SCENE_SPEECH_KEYS,
  PET_TOPIC_SPEECH_KEYS,
  type PetSpeechEvent,
  type PetSpeechKey,
} from '../../src/composables/pet/petTypes.ts'
import {
  PET_SPEECH_DURATION_MS,
  PET_SPEECH_EVENT_DURATION_MS,
  PET_SPEECH_NOTICED_MS,
  PET_SPEECH_TOPIC_COOLDOWN_MS,
  PET_SPEECH_TOPIC_DELAY_MS,
  resolvePetSpeechScene,
} from '../../src/config/pet.ts'
import { petOnPage } from './petOnPage.ts'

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

test('the first unattended behavior in a section is its own line, once per visit', () => {
  const { pet, advance, visit } = petOnPage('miletNews', '/zh/milet/news')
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
  const { pet, advance } = petOnPage('home', '/zh')
  advance(FIRST_WAIT)
  assert.equal(pet.state.speech.visible, false)
  assert.equal(pet.state.animation.action, 'sit')
})

test('an upcoming event is announced once, then the section line gets its turn', () => {
  const { pet, advance, visit, dateIn } = petOnPage('home', '/zh')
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
  const { pet, advance, dateIn } = petOnPage('miletLiveDetail', '/zh/milet/live/tour', 'tour')
  pet.setUpcomingEvents([event('fes', dateIn(1)), event('stop', dateIn(3), 'tour', '巡演')])
  advance(FIRST_WAIT)
  assert.deepEqual(
    { ...pet.state.speech.message },
    { kind: 'event', title: '巡演', inDays: 3, onThisPage: true },
  )
})

test('a reminder counts days from the moment it is spoken', () => {
  const { pet, advance, dateIn } = petOnPage('miletNews', '/zh/milet/news')
  pet.setUpcomingEvents([event('fes', dateIn(2))])
  pet.openMenu()
  advance(DAY)
  pet.noteActivity()
  pet.closeMenu()
  advance(FIRST_WAIT)
  const { message } = pet.state.speech
  assert.equal(message?.kind === 'event' && message.inDays, 1)
})

test('a line cut off right away is said again, a noticed one is not', () => {
  const { pet, advance, dateIn } = petOnPage('miletNews', '/zh/milet/news')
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

test('an opened spot or live is mentioned by name shortly after the reaction', () => {
  const { pet, advance, visit, dateIn } = petOnPage('miletPilgrimage', '/zh/milet/pilgrimage')
  pet.setUpcomingEvents([event('fes', dateIn(1))])
  const open = (id: string, title: string) => {
    pet.react('location.open', { contentId: id, title })
    advance(2000)
    pet.completeAnimation(pet.state.animation.generation)
  }
  open('1', '表参道街景')
  advance(PET_SPEECH_TOPIC_DELAY_MS)
  // 刚打开的内容比别的活动优先
  assert.deepEqual(
    { ...pet.state.speech.message },
    { kind: 'topic', key: 'locationScent', title: '表参道街景' },
  )
  advance(PET_SPEECH_EVENT_DURATION_MS)
  assert.equal(pet.state.speech.visible, false)

  // 接着翻看别的地点：先不说个不停
  open('2', '涩谷路口')
  advance(PET_SPEECH_TOPIC_DELAY_MS)
  assert.equal(pet.state.speech.visible, false)

  // 同一个地点不会再说第二次
  advance(PET_SPEECH_TOPIC_COOLDOWN_MS)
  pet.noteActivity()
  open('1', '表参道街景')
  advance(PET_SPEECH_TOPIC_DELAY_MS)
  assert.equal(pet.state.speech.visible, false)

  visit('miletLiveDetail', '/zh/milet/live/tour', 'tour')
  pet.react('live.open', { contentId: 'tour', title: 'Asia tour' })
  advance(2000)
  pet.completeAnimation(pet.state.animation.generation)
  advance(PET_SPEECH_TOPIC_DELAY_MS)
  assert.deepEqual(
    { ...pet.state.speech.message },
    { kind: 'topic', key: 'liveNameWag', title: 'Asia tour' },
  )
})

test('a live that is coming up is announced instead of merely named', () => {
  const { pet, advance, dateIn } = petOnPage('miletLiveDetail', '/zh/milet/live/tour', 'tour')
  pet.setUpcomingEvents([event('stop', dateIn(3), 'tour', '巡演')])
  pet.react('live.open', { contentId: 'tour', title: '巡演' })
  advance(2000)
  pet.completeAnimation(pet.state.animation.generation)
  advance(PET_SPEECH_TOPIC_DELAY_MS)
  assert.equal(pet.state.speech.message?.kind, 'event')
  advance(PET_SPEECH_EVENT_DURATION_MS)
  // 已经说过这场了，不再单独提名字
  for (let i = 0; i < 6; i += 1) {
    pet.noteActivity()
    advance(FIRST_WAIT)
    assert.equal(pet.state.speech.visible, false)
    pet.completeAnimation(pet.state.animation.generation)
  }
})

test('topic copy names the title in both languages', () => {
  for (const lang of ['zh', 'jp'] as const) {
    for (const key of [...PET_TOPIC_SPEECH_KEYS.location, ...PET_TOPIC_SPEECH_KEYS.live]) {
      assert.match(petSpeechText(lang, { kind: 'topic', key, title: 'X 会场' }), /「X 会场」/)
    }
  }
})
