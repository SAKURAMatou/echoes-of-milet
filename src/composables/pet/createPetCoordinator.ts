import { reactive, readonly } from 'vue'

import {
  PET_ACTION_POOLS,
  PET_ASSET_WAIT_MS,
  PET_DIRECT_REACTION_POOLS,
  PET_LOOK_ACTION_BY_DIRECTION,
  PET_PHOTO_LOOK_WINDOW_MS,
  PET_RANDOM_PRELOAD_LEAD_MS,
  PET_REST_SIT_MS,
  PET_REST_SLEEP_MS,
  PET_ROUTE_MODULE_ANIMATION,
  PET_SPEECH_DURATION_MS,
  PET_SPEECH_EVENT_DURATION_MS,
  PET_SPEECH_NOTICED_MS,
  PET_SPEECH_RECENT_LIMIT,
  PET_SPEECH_TOPIC_COOLDOWN_MS,
  PET_SPEECH_TOPIC_DELAY_MS,
  PET_STATIC_POSE_MS,
  resolvePetEventAction,
  resolvePetPageEvent,
  resolvePetRouteMode,
  resolvePetRouteModule,
  resolvePetSpeechScene,
} from '@/config/pet'
import { daysBetween, localDateKey } from '@/composables/bulletinContent'
import {
  PET_PAGE_COOLDOWN_MS,
  PET_PAGE_PENDING_TTL_MS,
  PET_PRIORITY,
  PetPageGate,
  pickRandomBehavior,
  pickWeightedPetAction,
  randomDelayMs,
  type PetPendingPageEvent,
  type PetRandomBehavior,
} from './petSchedulingCore'
import {
  petSpeechEventKey,
  pickPetSpeechEvent,
  pickPetSpeechKey,
  pickPetTopicSpeechKey,
} from './petSpeechCore'
import type {
  PetAction,
  PetAnimationPriority,
  PetAssetStatus,
  PetAssetStatuses,
  PetEvent,
  PetEventContext,
  PetHostApi,
  PetDirectReaction,
  PetLookDirection,
  PetModuleKey,
  PetPlayback,
  PetPositionState,
  PetRouteSnapshot,
  PetSpeechEvent,
  PetSpeechKey,
  PetSpeechScene,
  PetSpeechTopicKind,
  PetTopicSpeechKey,
  PetState,
} from './petTypes'
import { PET_ACTIONS } from './petTypes'

const PAGE_PRIORITY = PET_PRIORITY.page
const USER_PRIORITY = PET_PRIORITY.user
const RANDOM_PRIORITY = PET_PRIORITY.random
const ATTENTION_PRIORITY = PET_PRIORITY.attention
const DRAG_PRIORITY = PET_PRIORITY.drag
const IDLE_PRIORITY = PET_PRIORITY.idle

export interface PetCoordinatorScheduler {
  now(): number
  schedule(callback: () => void, delayMs: number): number | null
  cancel(timerId: number | null): void
}

export interface CreatePetCoordinatorOptions {
  scheduler?: PetCoordinatorScheduler
  random?: () => number
}

const browserPetCoordinatorScheduler: PetCoordinatorScheduler = {
  now: () => Date.now(),
  schedule(callback, delayMs) {
    if (typeof window === 'undefined') return null
    return window.setTimeout(callback, delayMs)
  },
  cancel(timerId) {
    if (timerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(timerId)
    }
  },
}

interface PendingStartEvent {
  action: PetAction
  key: string
}

interface ActiveSpeech {
  startedAt: number
  routeGeneration: number
  scene: PetSpeechScene | null
  eventKey: string | null
  topicKey: string | null
}

/** 访客刚打开的圣地或演出，等着被提到 */
interface SpeechTopic {
  kind: PetSpeechTopicKind
  key: string
  title: string
}

interface QueuedAction {
  action: PetAction
  priority: PetAnimationPriority
  playback: PetPlayback
}

interface PhotoLookCandidate {
  openedAt: number
  routeName: string | null
  routeLang: PetState['route']['lang']
  routeFullPath: string
  routeGeneration: number
}

function createInitialAssetStatuses(): PetAssetStatuses {
  const statuses = {} as PetAssetStatuses
  for (const action of PET_ACTIONS) {
    statuses[action] = { sheet: 'none', static: 'none' }
  }
  return statuses
}

/** The page itself, without filters (query) and anchors (hash). */
function pagePath(fullPath: string): string {
  return fullPath.split(/[?#]/, 1)[0]
}

export function createPetCoordinator(options: CreatePetCoordinatorOptions = {}): PetHostApi {
  const scheduler = options.scheduler ?? browserPetCoordinatorScheduler
  const random = options.random ?? Math.random
  const pageGate = new PetPageGate({
    cooldownMs: PET_PAGE_COOLDOWN_MS,
    ttlMs: PET_PAGE_PENDING_TTL_MS,
  })
  const suspensions = new Set<symbol>()
  let disposed = false
  let hostConnected = false
  let disconnectHost: (() => void) | null = null
  let animationGeneration = 0
  let lastFiredModuleKey: string | null = null
  let lastLiveOpenKey = ''
  let lastRouteName: string | null = null
  let lastRouteInstanceKey: string | null = null
  let randomTimer: number | null = null
  let speechTimer: number | null = null
  let pagePendingTimer: number | null = null
  let releaseTimer: number | null = null
  let upcomingBehavior: PetRandomBehavior | null = null
  let pendingPreReady: PendingStartEvent | null = null
  let photoLookCandidate: PhotoLookCandidate | null = null
  // 说话的记录只留在内存里：重新打开网站后，栏目的第一句和活动提醒会再说一次
  const greetedScenes = new Set<PetSpeechScene>()
  const announcedEvents = new Set<string>()
  let recentSpeechKeys: PetSpeechKey[] = []
  let upcomingEvents: readonly PetSpeechEvent[] = []
  let activeSpeech: ActiveSpeech | null = null
  let spokeFirstOnRoute = -1
  const mentionedTopics = new Set<string>()
  let topic: SpeechTopic | null = null
  let lastTopicKey: PetTopicSpeechKey | null = null
  let lastSpokeAt = Number.NEGATIVE_INFINITY
  let lastActivityAt = scheduler.now()
  /** 图集下载不了时先不休息，等访客下次操作再试 */
  let restUnavailable = false
  let actionAfterRise: QueuedAction | null = null
  const lastDirectActions: Partial<Record<PetDirectReaction, PetAction>> = {}

  const state = reactive<PetState>({
    hostConnected: false,
    staticReady: false,
    paused: false,
    suspensionCount: 0,
    menuOpen: false,
    dragging: false,
    animation: {
      action: 'idle',
      priority: IDLE_PRIORITY,
      playback: 'loop',
      generation: 0,
      requestedAt: 0,
    },
    attention: {
      direction: null,
      pendingDirection: null,
      phase: 'inactive',
    },
    speech: {
      visible: false,
      message: null,
      generation: 0,
    },
    route: {
      name: null,
      lang: 'zh',
      fullPath: '',
      mode: 'hidden',
      moduleKey: null,
      generation: 0,
    },
    anchor: { x: 0, y: 0 },
    position: { x: 0, y: 0 },
    upcomingAction: null,
    assets: createInitialAssetStatuses(),
    environment: {
      motionEnabled: true,
      documentVisible: true,
    },
  })

  function now(): number {
    return scheduler.now()
  }

  function setTimer(callback: () => void, delay: number) {
    if (disposed) return null
    return scheduler.schedule(callback, Math.max(0, delay))
  }

  function clearRandomTimer() {
    if (randomTimer !== null) scheduler.cancel(randomTimer)
    randomTimer = null
  }

  function clearPagePendingTimer() {
    if (pagePendingTimer !== null) scheduler.cancel(pagePendingTimer)
    pagePendingTimer = null
  }

  function clearSpeechTimer() {
    if (speechTimer !== null) scheduler.cancel(speechTimer)
    speechTimer = null
  }

  function clearReleaseTimer() {
    if (releaseTimer !== null) scheduler.cancel(releaseTimer)
    releaseTimer = null
  }

  function hideSpeech(clearMessage = false) {
    clearSpeechTimer()
    if (activeSpeech && now() - activeSpeech.startedAt >= PET_SPEECH_NOTICED_MS) {
      const { eventKey, routeGeneration, scene, topicKey } = activeSpeech
      if (eventKey) announcedEvents.add(eventKey)
      else if (scene) greetedScenes.add(scene)
      if (topicKey) mentionedTopics.add(topicKey)
      spokeFirstOnRoute = routeGeneration
      lastSpokeAt = now()
    }
    activeSpeech = null
    state.speech.visible = false
    if (clearMessage) state.speech.message = null
  }

  function clearAllTimers() {
    clearRandomTimer()
    clearPagePendingTimer()
    clearSpeechTimer()
    clearReleaseTimer()
  }

  function updatePaused(nextPaused: boolean) {
    state.paused = nextPaused
    state.suspensionCount = suspensions.size
  }

  /**
   * 一次性动作通常由逐帧播放器通知结束。播放器跑不起来时（减少动画、动图失败
   * 或还没下载完）不会有这个通知，这里返回该动作最多再保留多久；null 表示能正常播放。
   */
  function releaseDelayMs(): number | null {
    const { action, priority, requestedAt } = state.animation
    if (
      priority === IDLE_PRIORITY ||
      priority === ATTENTION_PRIORITY ||
      priority === DRAG_PRIORITY
    ) {
      return null
    }
    const { sheet, static: still } = state.assets[action]
    const canAnimate = state.environment.motionEnabled && sheet !== 'error'
    if (canAnimate && sheet === 'ready') return null
    if (!canAnimate && (still === 'ready' || still === 'error')) return PET_STATIC_POSE_MS
    return requestedAt + PET_ASSET_WAIT_MS - now()
  }

  function armReleaseTimer() {
    clearReleaseTimer()
    const delay = releaseDelayMs()
    if (delay === null) return
    const { generation } = state.animation
    releaseTimer = setTimer(() => {
      releaseTimer = null
      if (state.animation.playback === 'rest') restUnavailable = true
      finishAnimation(generation)
    }, delay)
  }

  function resetToIdle() {
    clearReleaseTimer()
    actionAfterRise = null
    state.animation = {
      action: 'idle',
      priority: IDLE_PRIORITY,
      playback: 'loop',
      generation: ++animationGeneration,
      requestedAt: now(),
    }
  }

  function clearAttentionState() {
    state.attention.direction = null
    state.attention.pendingDirection = null
    state.attention.phase = 'inactive'
  }

  function defaultPlayback(action: PetAction): PetPlayback {
    return action === 'idle' || (action === 'drag' && state.dragging) ? 'loop' : 'once'
  }

  function closeMenuInternal() {
    if (state.menuOpen) state.menuOpen = false
  }

  function clearPhotoLookCandidate() {
    photoLookCandidate = null
  }

  function clearPageWork() {
    clearPagePendingTimer()
    pageGate.clearPending()
    pendingPreReady = null
  }

  function cancelActiveAnimation() {
    clearRandomTimer()
    hideSpeech()
    if (state.animation.action === 'idle' && state.animation.priority === IDLE_PRIORITY) {
      return
    }
    if (state.animation.priority === ATTENTION_PRIORITY) clearAttentionState()
    // 换页时正趴着：照常起身，不要突然变成站着。看不见时没有起身可播，直接复位
    if (isResting() && !state.paused && state.route.mode !== 'hidden') {
      wakeUp()
      return
    }
    resetToIdle()
  }

  function settleCurrentAnimation() {
    const current = state.animation
    if (current.action === 'idle' && current.priority === IDLE_PRIORITY) {
      state.animation = { ...current, settled: false }
      return
    }
    state.animation = { ...current, settled: true }
    armReleaseTimer()
  }

  function randomAllowedOnRoute(): boolean {
    return state.route.mode !== 'hidden'
  }

  function randomEligible(): boolean {
    return Boolean(
      !disposed &&
        hostConnected &&
        state.staticReady &&
        !state.paused &&
        !state.menuOpen &&
        !state.dragging &&
        !state.speech.visible &&
        state.environment.motionEnabled &&
        state.environment.documentVisible &&
        randomAllowedOnRoute() &&
        state.animation.action === 'idle' &&
        state.animation.priority === IDLE_PRIORITY &&
        (state.assets.idle.static === 'ready' || state.assets.idle.sheet === 'ready'),
    )
  }

  function excludedActions(actions: readonly PetAction[]): PetAction[] {
    return actions.filter((action) => {
      const status = state.assets[action]
      return status.sheet === 'error' && status.static === 'error'
    })
  }

  /**
   * 提前选定下一个随机行为，让宿主趁等待时加载素材。等待被打断时保留选中的行为，
   * 下次继续用，避免频繁切页时把每组图都下载一遍。
   */
  function prepareUpcomingBehavior() {
    // 先说话时，已经选定（可能也下载好）的动作留到下一轮
    if (shouldSpeakFirst()) {
      state.upcomingAction = null
      return
    }
    const excluded = excludedActions(PET_ACTION_POOLS.idleRandom)
    if (
      !upcomingBehavior ||
      (upcomingBehavior !== 'speech' && excluded.includes(upcomingBehavior))
    ) {
      upcomingBehavior = pickRandomBehavior(random, excluded)
    }
    state.upcomingAction = upcomingBehavior === 'speech' ? null : upcomingBehavior
  }

  function playUpcomingBehavior() {
    if (shouldSpeakFirst()) {
      showSpeech()
      return
    }
    prepareUpcomingBehavior()
    const behavior = upcomingBehavior
    upcomingBehavior = null
    state.upcomingAction = null
    if (behavior === 'speech') {
      showSpeech()
    } else if (behavior) {
      startAction(behavior, RANDOM_PRIORITY)
    }
  }

  function scheduleRandom() {
    clearRandomTimer()
    if (!randomEligible()) return
    if (restWaitMs() <= 0) {
      sitDownToRest()
      return
    }
    waitForBehavior(topicReady() ? PET_SPEECH_TOPIC_DELAY_MS : randomDelayMs(random))
  }

  /** 等到下一个随机行为；如果访客在那之前就已经离开够久，改为坐下休息 */
  function waitForBehavior(delay: number) {
    const untilRest = restWaitMs()
    if (untilRest <= delay) {
      randomTimer = setTimer(() => {
        randomTimer = null
        if (!randomEligible()) return
        if (restWaitMs() <= 0) sitDownToRest()
        else waitForBehavior(delay - untilRest)
      }, untilRest)
      return
    }
    const lead = Math.min(delay, PET_RANDOM_PRELOAD_LEAD_MS)
    randomTimer = setTimer(() => {
      randomTimer = null
      if (!randomEligible()) return
      prepareUpcomingBehavior()
      randomTimer = setTimer(() => {
        randomTimer = null
        if (randomEligible()) playUpcomingBehavior()
      }, lead)
    }, delay - lead)
  }

  function isResting(): boolean {
    return state.animation.playback === 'rest' || state.animation.playback === 'rise'
  }

  /** 离该休息还有多久；0 表示访客已经离开够久 */
  function restWaitMs(): number {
    if (restUnavailable) return Number.POSITIVE_INFINITY
    return Math.max(0, lastActivityAt + PET_REST_SIT_MS - now())
  }

  function sitDownToRest() {
    if (!startAction('sit', RANDOM_PRIORITY, 'rest')) return
    // 坐着的这段时间正好用来下载睡觉的图集
    state.upcomingAction = 'sleep'
    randomTimer = setTimer(() => {
      randomTimer = null
      if (state.animation.action !== 'sit' || state.animation.playback !== 'rest') return
      if (state.assets.sleep.sheet === 'ready') startAction('sleep', RANDOM_PRIORITY, 'rest')
    }, PET_REST_SLEEP_MS - PET_REST_SIT_MS)
  }

  /** 从坐着或趴着的姿势站起来；图集还没显示出来时本来就站着，直接回到待机 */
  function wakeUp() {
    if (state.animation.playback !== 'rest') return
    clearRandomTimer()
    state.upcomingAction = null
    if (state.assets[state.animation.action].sheet !== 'ready') {
      resetToIdle()
      return
    }
    clearReleaseTimer()
    state.animation = {
      ...state.animation,
      playback: 'rise',
      generation: ++animationGeneration,
      requestedAt: now(),
    }
  }

  /** 鼠标停在 Jean 旁边不动时会一直被盯着；访客离开够久后收回目光，才能去休息 */
  function endGazeWhenAway() {
    clearRandomTimer()
    const untilRest = restWaitMs()
    if (untilRest === Number.POSITIVE_INFINITY) return
    randomTimer = setTimer(() => {
      randomTimer = null
      if (state.attention.phase !== 'holding') return
      if (restWaitMs() > 0) endGazeWhenAway()
      else leaveAttentionInternal(null)
    }, untilRest)
  }

  function topicReady(): boolean {
    return Boolean(
      topic &&
        !mentionedTopics.has(topic.key) &&
        now() - lastSpokeAt >= PET_SPEECH_TOPIC_COOLDOWN_MS,
    )
  }

  function rememberTopic(kind: PetSpeechTopicKind, context: PetEventContext | undefined) {
    if (!context?.contentId || !context.title) return
    topic = { kind, key: `${kind}:${context.contentId}`, title: context.title }
  }

  function currentLiveSlug(): string | null {
    return state.route.name === 'miletLiveDetail' ? lastRouteInstanceKey : null
  }

  function nextSpeechEvent(today: string): PetSpeechEvent | null {
    return pickPetSpeechEvent({
      events: upcomingEvents,
      today,
      liveSlug: currentLiveSlug(),
      announced: announcedEvents,
    })
  }

  /**
   * 刚打开的圣地或演出优先提到。除此之外，进入页面后的第一次随机行为优先说话：
   * 有没提醒过的近期日程，或这个栏目还没开过口。每次进入页面最多优先一次，之后恢复
   * 原来的概率。
   */
  function shouldSpeakFirst(): boolean {
    if (topicReady()) return true
    if (spokeFirstOnRoute === state.route.generation) return false
    const scene = resolvePetSpeechScene(state.route.name)
    if (scene && !greetedScenes.has(scene)) return true
    return nextSpeechEvent(localDateKey(new Date(now()))) !== null
  }

  function showSpeech() {
    if (!randomEligible()) return
    const today = localDateKey(new Date(now()))
    const scene = resolvePetSpeechScene(state.route.name)
    const upcoming = nextSpeechEvent(today)
    const onThisPage = Boolean(upcoming?.liveSlug) && upcoming?.liveSlug === currentLiveSlug()
    const spokenTopic = topicReady() ? topic : null
    // 正在看的演出就快到了，比单纯提到名字更值得说；别的活动则让位给刚打开的内容
    const event = spokenTopic && !onThisPage ? null : upcoming
    if (event) {
      state.speech.message = {
        kind: 'event',
        title: event.title,
        inDays: daysBetween(today, event.date),
        onThisPage,
      }
    } else if (spokenTopic) {
      lastTopicKey = pickPetTopicSpeechKey(spokenTopic.kind, lastTopicKey, random)
      state.speech.message = { kind: 'topic', key: lastTopicKey, title: spokenTopic.title }
    } else {
      const key = pickPetSpeechKey({
        scene,
        recent: recentSpeechKeys,
        random,
        sceneOnly: scene !== null && !greetedScenes.has(scene),
      })
      recentSpeechKeys = [...recentSpeechKeys, key].slice(-PET_SPEECH_RECENT_LIMIT)
      state.speech.message = { kind: 'line', key }
    }
    activeSpeech = {
      startedAt: now(),
      routeGeneration: state.route.generation,
      scene,
      eventKey: event ? petSpeechEventKey(event) : null,
      topicKey: spokenTopic?.key ?? null,
    }
    state.speech.visible = true
    state.speech.generation += 1
    speechTimer = setTimer(
      () => {
        hideSpeech()
        scheduleRandom()
      },
      event || spokenTopic ? PET_SPEECH_EVENT_DURATION_MS : PET_SPEECH_DURATION_MS,
    )
  }

  function startAction(
    action: PetAction,
    priority: PetAnimationPriority,
    playback: PetPlayback = defaultPlayback(action),
  ): boolean {
    if (disposed || state.paused || state.route.mode === 'hidden') return false
    if (!state.environment.documentVisible) return false
    if (!PET_ACTIONS.includes(action)) return false

    const current = state.animation
    const currentIsSettled = current.settled === true
    const isInterruptible =
      current.action === 'idle' || currentIsSettled || priority >= current.priority
    if (!isInterruptible) return false

    if (state.dragging && priority < DRAG_PRIORITY) return false

    if (priority >= RANDOM_PRIORITY) hideSpeech()

    if (priority > ATTENTION_PRIORITY && state.attention.phase !== 'inactive') {
      clearAttentionState()
    }

    // 正坐着或趴着：先起身，再做这个动作。拖拽要立刻跟手，不等
    if (isResting() && playback !== 'rest' && priority < DRAG_PRIORITY) {
      wakeUp()
      if (isResting()) {
        actionAfterRise = { action, priority, playback }
        return true
      }
    }

    state.animation = {
      action,
      priority,
      playback,
      generation: ++animationGeneration,
      requestedAt: now(),
      settled: !state.environment.motionEnabled,
    }
    armReleaseTimer()
    return true
  }

  function startPageAction(action: PetAction, key: string, useCooldown: boolean): boolean {
    if (
      state.paused ||
      state.menuOpen ||
      state.dragging ||
      state.route.mode === 'hidden' ||
      !state.environment.documentVisible
    ) {
      return false
    }
    const started = startAction(action, PAGE_PRIORITY)
    if (started && useCooldown) {
      pageGate.markStarted(now())
    }
    return started
  }

  function schedulePageReaction(action: PetAction, key: string) {
    if (disposed || !state.environment.documentVisible) return
    if (!hostConnected || !state.staticReady) {
      pendingPreReady = { action, key }
      return
    }
    if (state.paused || state.route.mode === 'hidden') return

    if (state.menuOpen || state.dragging) {
      pageGate.clearPending()
      return
    }

    const event: PetPendingPageEvent = {
      key,
      action,
      priority: PAGE_PRIORITY,
    }
    const decision = pageGate.submit(event, now(), false)
    if (decision === 'queued') {
      const waitMs = Math.max(0, pageGate.cooldownUntil - now())
      clearPagePendingTimer()
      pagePendingTimer = setTimer(drainPageGate, waitMs)
      return
    }
    if (decision === 'dropped') return

    startPageAction(action, key, true)
  }

  function drainPageGate() {
    pagePendingTimer = null
    if (disposed || state.paused || state.menuOpen || state.dragging) return
    if (state.route.mode === 'hidden' || !state.environment.documentVisible) return
    const remainingCooldown = pageGate.cooldownUntil - now()
    if (remainingCooldown > 0) {
      pagePendingTimer = setTimer(drainPageGate, remainingCooldown)
      return
    }
    const pending = pageGate.popPending(now())
    if (!pending) {
      scheduleRandom()
      return
    }
    startPageAction(pending.action, pending.key, true)
  }

  function flushPendingPreReady() {
    if (!pendingPreReady) return
    if (
      !hostConnected ||
      !state.staticReady ||
      state.paused ||
      state.route.mode === 'hidden' ||
      !state.environment.documentVisible
    ) {
      return
    }
    const pending = pendingPreReady
    pendingPreReady = null
    if (!state.menuOpen && !state.dragging) {
      startPageAction(pending.action, pending.key, true)
    }
  }

  function restartIdleWait() {
    if (disposed) return
    clearPhotoLookCandidate()
    clearRandomTimer()
    clearPagePendingTimer()
    pageGate.clearPending()
    if (randomEligible()) {
      scheduleRandom()
    }
  }

  function attentionCanStart(direction: PetLookDirection): boolean {
    const action = PET_LOOK_ACTION_BY_DIRECTION[direction]
    return Boolean(
      !disposed &&
        hostConnected &&
        state.staticReady &&
        !state.paused &&
        !state.menuOpen &&
        !state.dragging &&
        state.environment.motionEnabled &&
        state.environment.documentVisible &&
        state.route.mode !== 'hidden' &&
        state.animation.action === 'idle' &&
        state.animation.priority === IDLE_PRIORITY &&
        state.assets[action].sheet === 'ready',
    )
  }

  function beginAttentionInternal(direction: PetLookDirection) {
    if (!attentionCanStart(direction)) return
    const action = PET_LOOK_ACTION_BY_DIRECTION[direction]
    clearRandomTimer()
    state.attention.direction = direction
    state.attention.pendingDirection = null
    state.attention.phase = 'entering'
    startAction(action, ATTENTION_PRIORITY, 'forwardHold')
  }

  function leaveAttentionInternal(pendingDirection: PetLookDirection | null) {
    if (state.attention.phase === 'inactive' || !state.attention.direction) return
    state.attention.pendingDirection = pendingDirection
    if (state.attention.phase === 'leaving') return
    state.attention.phase = 'leaving'
    state.animation = {
      ...state.animation,
      playback: 'reverseOnce',
      generation: ++animationGeneration,
      requestedAt: now(),
      settled: false,
    }
  }

  function playDirectReactionInternal(trigger: PetDirectReaction) {
    if (disposed || state.paused || state.route.mode === 'hidden') return
    if (!state.environment.documentVisible) return
    if (state.dragging) return
    closeMenuInternal()
    clearPageWork()
    clearPhotoLookCandidate()
    const interruptedAttention = state.animation.priority === ATTENTION_PRIORITY
    clearAttentionState()
    const pool = PET_DIRECT_REACTION_POOLS[trigger]
    const action = pickWeightedPetAction(
      pool,
      random,
      lastDirectActions[trigger] ?? null,
      excludedActions(pool.map((entry) => entry.action)),
    )
    // The first half of a double click already started happy. Drawing the same
    // action again lets it play on instead of jumping back to its first frame.
    const continues =
      trigger === 'double' &&
      state.animation.action === action &&
      state.animation.priority === USER_PRIORITY
    if (action && (continues || startAction(action, USER_PRIORITY, 'once'))) {
      lastDirectActions[trigger] = action
      restartIdleWait()
    } else if (interruptedAttention) {
      resetToIdle()
      restartIdleWait()
    }
  }

  function playUserHappyInternal() {
    playDirectReactionInternal('single')
  }

  function maybeDeferredPhotoLook() {
    const candidate = photoLookCandidate
    photoLookCandidate = null
    if (!candidate) return
    if (
      disposed ||
      state.paused ||
      state.suspensionCount > 0 ||
      !state.environment.documentVisible ||
      state.route.mode === 'hidden' ||
      state.menuOpen ||
      state.dragging ||
      candidate.routeGeneration !== state.route.generation ||
      candidate.routeName !== state.route.name ||
      candidate.routeLang !== state.route.lang ||
      candidate.routeFullPath !== state.route.fullPath
    ) {
      return
    }
    const elapsed = now() - candidate.openedAt
    if (elapsed < 0 || elapsed > PET_PHOTO_LOOK_WINDOW_MS) return
    schedulePageReaction('look', 'photo-look')
  }

  function armPhotoLookCandidate(context: PetEventContext | undefined) {
    if (!state.environment.documentVisible || state.route.mode === 'hidden') return
    const generation = state.route.generation
    if (context?.routeGeneration !== undefined && context.routeGeneration !== generation) return
    if (context?.routeFullPath !== undefined && context.routeFullPath !== state.route.fullPath) {
      return
    }
    photoLookCandidate = {
      openedAt: now(),
      routeName: state.route.name,
      routeLang: state.route.lang,
      routeFullPath: state.route.fullPath,
      routeGeneration: generation,
    }
  }

  function reactToRouteModule(moduleKey: PetModuleKey) {
    const event = resolvePetPageEvent(moduleKey)
    const action = PET_ROUTE_MODULE_ANIMATION[moduleKey]
    schedulePageReaction(action, `route:${event}`)
  }

  function liveOpenKeyFor(contentId: string | undefined) {
    return `live:${state.route.name || ''}:${contentId || ''}`
  }

  function routeContextIsCurrent(context: PetEventContext | undefined): boolean {
    if (
      context?.routeGeneration !== undefined &&
      context.routeGeneration !== state.route.generation
    ) {
      return false
    }
    if (context?.routeFullPath !== undefined && context.routeFullPath !== state.route.fullPath) {
      return false
    }
    return true
  }

  function handleContentEvent(event: PetEvent, context: PetEventContext | undefined) {
    if (event === 'news.favorite') return
    if (!routeContextIsCurrent(context)) return

    if (event === 'live.open') {
      if (state.route.name !== 'miletLiveDetail') return
      const key = liveOpenKeyFor(context?.contentId)
      if (key === lastLiveOpenKey) return
      lastLiveOpenKey = key
      rememberTopic('live', context)
      schedulePageReaction('happy', key)
      return
    }

    if (event === 'location.open') {
      if (state.route.name !== 'miletPilgrimage') return
      rememberTopic('location', context)
      schedulePageReaction('sniff', `location:${context?.contentId || 'unknown'}`)
      return
    }

    if (event === 'photo.open') {
      armPhotoLookCandidate(context)
      return
    }

    const moduleAction = resolvePetEventAction(event)
    if (!moduleAction) return
    schedulePageReaction(moduleAction, `${event}:${context?.contentId || 'route'}`)
  }

  function finishAnimation(generation: number) {
    if (disposed || generation !== state.animation.generation) return
    const completedPriority = state.animation.priority
    if (completedPriority === ATTENTION_PRIORITY) {
      if (state.attention.phase === 'entering') {
        state.attention.phase = 'holding'
        state.animation = { ...state.animation, settled: true }
        endGazeWhenAway()
        return
      }
      if (state.attention.phase === 'leaving') {
        const pendingDirection = state.attention.pendingDirection
        clearAttentionState()
        resetToIdle()
        if (pendingDirection) beginAttentionInternal(pendingDirection)
        else scheduleRandom()
        return
      }
    }
    const next = actionAfterRise
    resetToIdle()
    if (next && startAction(next.action, next.priority, next.playback)) return
    if (completedPriority === PAGE_PRIORITY) {
      drainPageGate()
    } else {
      scheduleRandom()
    }
  }

  function placeAt(position: PetPositionState) {
    state.anchor = { x: position.x, y: position.y }
    state.position = { x: position.x, y: position.y }
  }

  return {
    state: readonly(state),

    react(event: PetEvent, context?: PetEventContext) {
      if (disposed || state.route.mode === 'hidden') return
      if (!state.environment.documentVisible) {
        clearPhotoLookCandidate()
        return
      }
      handleContentEvent(event, context)
    },

    suspend(reason: string) {
      if (disposed) return () => {}
      const token = Symbol(reason)
      suspensions.add(token)
      updatePaused(true)
      if (suspensions.size === 1) {
        closeMenuInternal()
        clearAttentionState()
        if (state.dragging) {
          state.dragging = false
        }
        cancelActiveAnimation()
        clearAllTimers()
        pageGate.clearPending()
        pendingPreReady = null
      }

      let active = true
      return () => {
        if (!active || disposed) {
          active = false
          return
        }
        active = false
        if (!suspensions.delete(token)) return
        updatePaused(suspensions.size > 0)
        if (suspensions.size === 0) {
          lastActivityAt = now()
          maybeDeferredPhotoLook()
          flushPendingPreReady()
          scheduleRandom()
        }
      }
    },

    connect() {
      if (disposed || hostConnected) return () => {}
      hostConnected = true
      state.hostConnected = true
      armReleaseTimer()
      if (state.staticReady && state.route.mode !== 'hidden') {
        flushPendingPreReady()
        scheduleRandom()
      }
      let connected = true
      disconnectHost = () => {
        if (!connected) return
        connected = false
        hostConnected = false
        state.hostConnected = false
        clearAllTimers()
        hideSpeech()
        clearPageWork()
        disconnectHost = null
      }
      return disconnectHost
    },

    setRoute(route: PetRouteSnapshot) {
      if (disposed) return
      const nextName = typeof route.name === 'string' ? route.name : null
      const nextFullPath = route.fullPath || ''
      // Filters and anchors keep the visitor on the same page: leave the menu,
      // the current action and the timers alone.
      if (
        nextName !== null &&
        nextName === state.route.name &&
        pagePath(nextFullPath) === pagePath(state.route.fullPath)
      ) {
        state.route.fullPath = nextFullPath
        return
      }
      const nextLang = route.lang === 'ja' ? 'ja' : 'zh'
      const nextMode = resolvePetRouteMode(nextName)
      const nextModule = resolvePetRouteModule(nextName)
      const nextInstanceKey =
        route.instanceKey === undefined || route.instanceKey === null
          ? null
          : String(route.instanceKey)

      const routeChangedToAnotherLive =
        nextName !== lastRouteName ||
        (nextName === 'miletLiveDetail' && nextInstanceKey !== lastRouteInstanceKey)
      if (routeChangedToAnotherLive) {
        lastLiveOpenKey = ''
      }
      topic = null
      lastActivityAt = now()
      lastRouteName = nextName
      lastRouteInstanceKey = nextName === 'miletLiveDetail' ? nextInstanceKey : null

      state.route.name = nextName
      state.route.lang = nextLang
      state.route.fullPath = nextFullPath
      state.route.mode = nextMode
      state.route.moduleKey = nextModule
      state.route.generation += 1

      closeMenuInternal()
      clearAttentionState()
      clearPhotoLookCandidate()
      clearAllTimers()
      clearPageWork()
      if (state.dragging) {
        state.dragging = false
        resetToIdle()
      }
      cancelActiveAnimation()

      if (nextMode === 'hidden' || !state.environment.documentVisible) {
        lastFiredModuleKey = null
        pendingPreReady = null
        return
      }

      if (nextMode === 'reactive' && nextModule) {
        if (lastFiredModuleKey !== nextModule) {
          lastFiredModuleKey = nextModule
          reactToRouteModule(nextModule)
        }
      } else {
        lastFiredModuleKey = null
        pendingPreReady = null
      }
      scheduleRandom()
    },

    syncEnvironment(motionEnabled: boolean, documentVisible: boolean) {
      if (disposed) return
      const nextMotion = Boolean(motionEnabled)
      const nextVisible = Boolean(documentVisible)
      const wasVisible = state.environment.documentVisible
      const wasMotion = state.environment.motionEnabled
      state.environment.motionEnabled = nextMotion
      state.environment.documentVisible = nextVisible

      if (!nextVisible) {
        state.dragging = false
        clearAttentionState()
        hideSpeech()
        closeMenuInternal()
        pendingPreReady = null
        clearPhotoLookCandidate()
        clearAllTimers()
        pageGate.clearPending()
        lastFiredModuleKey = null
        lastLiveOpenKey = ''
        resetToIdle()
        return
      }

      if (!nextMotion) {
        clearAllTimers()
        hideSpeech()
        if (state.animation.priority === ATTENTION_PRIORITY) {
          clearAttentionState()
          resetToIdle()
        } else if (!state.dragging) {
          settleCurrentAnimation()
        }
        return
      }

      if (!wasMotion) {
        resetToIdle()
      }
      if (!wasVisible) {
        lastActivityAt = now()
        lastFiredModuleKey = null
        lastLiveOpenKey = ''
      }
      scheduleRandom()
      flushPendingPreReady()
    },

    setStaticReady(ready: boolean) {
      if (disposed) return
      state.staticReady = Boolean(ready)
      if (!state.staticReady) hideSpeech()
      if (state.staticReady) {
        flushPendingPreReady()
        scheduleRandom()
      }
    },

    setAssetStatus(action: PetAction, status: Partial<PetAssetStatus>) {
      if (disposed) return
      const next = { ...state.assets[action] }
      if (status.sheet) next.sheet = status.sheet
      if (status.static) next.static = status.static
      ;(state.assets as Record<PetAction, PetAssetStatus>)[action] = next
      if (
        next.sheet === 'error' &&
        state.animation.action === action &&
        state.animation.priority !== DRAG_PRIORITY &&
        state.animation.priority !== IDLE_PRIORITY &&
        next.static === 'error'
      ) {
        if (state.animation.priority === ATTENTION_PRIORITY) clearAttentionState()
        resetToIdle()
        scheduleRandom()
      } else if (
        state.animation.action === action &&
        [status.sheet, status.static].some((value) => value === 'ready' || value === 'error')
      ) {
        armReleaseTimer()
      }
    },

    noteActivity() {
      lastActivityAt = now()
      restUnavailable = false
      if (state.animation.playback !== 'rest') return
      wakeUp()
      scheduleRandom()
    },

    setUpcomingEvents(events: readonly PetSpeechEvent[]) {
      if (!disposed) upcomingEvents = events
    },

    playUserHappy: playUserHappyInternal,

    playDirectReaction: playDirectReactionInternal,

    beginAttention(direction: PetLookDirection) {
      beginAttentionInternal(direction)
    },

    updateAttention(direction: PetLookDirection) {
      if (disposed || state.attention.phase === 'inactive') {
        beginAttentionInternal(direction)
        return
      }
      if (state.attention.direction === direction && state.attention.phase !== 'leaving') return
      leaveAttentionInternal(direction)
    },

    endAttention() {
      leaveAttentionInternal(null)
    },

    openMenu() {
      if (
        disposed ||
        state.paused ||
        state.route.mode === 'hidden' ||
        !state.environment.documentVisible
      ) {
        return
      }
      state.menuOpen = true
      hideSpeech()
      clearAttentionState()
      if (state.animation.priority === ATTENTION_PRIORITY) resetToIdle()
      clearRandomTimer()
      clearPagePendingTimer()
      pageGate.clearPending()
    },

    closeMenu() {
      if (!state.menuOpen) return
      state.menuOpen = false
      scheduleRandom()
    },

    setPosition(position: PetPositionState) {
      if (disposed) return
      placeAt(position)
    },

    shiftPosition(position: PetPositionState) {
      if (disposed) return
      state.position = { x: position.x, y: position.y }
    },

    beginDrag(position: PetPositionState) {
      if (disposed || state.paused || state.route.mode === 'hidden') return
      if (!state.environment.documentVisible) return
      if (state.menuOpen) closeMenuInternal()
      clearAttentionState()
      state.dragging = true
      placeAt(position)
      clearAllTimers()
      pageGate.clearPending()
      pendingPreReady = null
      clearPhotoLookCandidate()
      startAction('drag', DRAG_PRIORITY)
    },

    updateDragPosition(position: PetPositionState) {
      if (disposed || !state.dragging) return
      placeAt(position)
    },

    endDrag(commit: boolean) {
      if (disposed || !state.dragging) return
      state.dragging = false
      // The drag animation itself is an intentional active lock. Reset it
      // before the user-happy response so user priority is no longer rejected
      // by the still-current higher-priority drag animation.
      resetToIdle()
      if (commit) {
        playUserHappyInternal()
      } else {
        scheduleRandom()
      }
    },

    cancelDrag() {
      if (!state.dragging) return
      state.dragging = false
      resetToIdle()
      scheduleRandom()
    },

    completeAnimation: finishAnimation,

    animationAssetFailed(action: PetAction) {
      if (disposed) return
      const status = state.assets[action]
      if (status.sheet !== 'error' && status.static !== 'error') return
      if (
        state.animation.action === action &&
        state.animation.priority !== DRAG_PRIORITY &&
        state.animation.priority !== IDLE_PRIORITY
      ) {
        if (state.animation.priority === ATTENTION_PRIORITY) clearAttentionState()
        resetToIdle()
        scheduleRandom()
      }
    },

    dispose() {
      if (disposed) return
      disposed = true
      clearAllTimers()
      disconnectHost?.()
      disconnectHost = null
      hostConnected = false
      state.hostConnected = false
      state.paused = false
      state.suspensionCount = 0
      state.menuOpen = false
      state.dragging = false
      hideSpeech(true)
      clearAttentionState()
      clearPhotoLookCandidate()
      suspensions.clear()
      pendingPreReady = null
      pageGate.resetCooldown()
      resetToIdle()
    },
  }
}
