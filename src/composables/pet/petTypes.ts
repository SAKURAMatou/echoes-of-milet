import type { DeepReadonly } from 'vue'

export type PetUrlLang = 'zh' | 'ja'
export type PetRouteMode = 'reactive' | 'quiet' | 'hidden'
export type PetModuleKey = 'timeline' | 'release' | 'live' | 'pilgrimage' | 'news' | 'album'

/** Canonical action registry shared by scheduling, runtime state and assets. */
export const PET_ACTIONS = [
  'idle',
  'sit',
  'happy',
  'curious',
  'excited',
  'sniff',
  'look',
  'drag',
  'sleep',
  'play',
  'lookLeft',
  'lookLeftUp',
  'lookUp',
  'lookRightUp',
  'lookRight',
] as const

export type PetAction = (typeof PET_ACTIONS)[number]

export type PetAnimationPriority = 0 | 1 | 2 | 3 | 4 | 5
/** rest 播到休息姿势后一直停着，rise 从当前姿势起身；只用于 sit 和 sleep */
export type PetPlayback = 'loop' | 'once' | 'forwardHold' | 'reverseOnce' | 'rest' | 'rise'
export type PetLookDirection = 'left' | 'leftUp' | 'up' | 'rightUp' | 'right'
export type PetDirectReaction = 'single' | 'double' | 'longPress'
export type PetAttentionPhase = 'inactive' | 'entering' | 'holding' | 'leaving'

/** 有专属气泡文案的页面：六个栏目，加上演出详情和周年页 */
export type PetSpeechScene = PetModuleKey | 'liveDetail' | 'anniversary'

/** 任何页面都能说的话 */
export const PET_COMMON_SPEECH_KEYS = [
  'gentleTouch',
  'doubleWag',
  'stayClose',
  'cozySpot',
  'nearbyPresence',
] as const

/** 只在对应页面说的话 */
export const PET_SCENE_SPEECH_KEYS = {
  timeline: ['timelineSniff', 'timelineStroll', 'timelineRemember'],
  release: ['releaseCovers', 'releaseEars', 'releaseBeside'],
  live: ['liveWhichOne', 'livePickOne', 'liveBeenThere'],
  pilgrimage: ['pilgrimageLeash', 'pilgrimageNose', 'pilgrimageWater'],
  news: ['newsFetch', 'newsEars', 'newsSit'],
  album: ['albumPaws', 'albumLinger', 'albumPose'],
  liveDetail: ['liveDetailTell', 'liveDetailSeat', 'liveDetailQuiet'],
  anniversary: ['anniversaryCount', 'anniversaryCake', 'anniversaryLively'],
} as const satisfies Record<PetSpeechScene, readonly string[]>

export type PetSpeechKey =
  | (typeof PET_COMMON_SPEECH_KEYS)[number]
  | (typeof PET_SCENE_SPEECH_KEYS)[PetSpeechScene][number]

/** 提到正在看的内容时用的句子，带标题 */
export const PET_TOPIC_SPEECH_KEYS = {
  location: ['locationScent', 'locationTakeMe', 'locationWind'],
  live: ['liveNameWag', 'livePagesTogether', 'liveSitStill'],
} as const

export type PetSpeechTopicKind = keyof typeof PET_TOPIC_SPEECH_KEYS
export type PetTopicSpeechKey = (typeof PET_TOPIC_SPEECH_KEYS)[PetSpeechTopicKind][number]

/** 公告栏日程里用得到的部分 */
export interface PetSpeechEvent {
  id: string
  /** YYYY-MM-DD */
  date: string
  /** 当前语言的标题 */
  title: string
  /** 演出详情页的 slug；其他活动为空 */
  liveSlug: string
}

/** 正在说的话：一句固定文案，提到正在看的内容，或一条活动提醒 */
export type PetSpeechMessage =
  | { kind: 'line'; key: PetSpeechKey }
  | { kind: 'topic'; key: PetTopicSpeechKey; title: string }
  | {
      kind: 'event'
      title: string
      /** 0 为今天 */
      inDays: number
      /** 正在看的就是这场演出的详情页 */
      onThisPage: boolean
    }

export type PetEvent =
  | 'timeline.enter'
  | 'release.enter'
  | 'live.enter'
  | 'pilgrimage.enter'
  | 'news.enter'
  | 'album.enter'
  | 'photo.open'
  | 'live.open'
  | 'location.open'
  | 'news.favorite'

export interface PetEventContext {
  contentId?: string
  /** 当前语言的标题，Jean 说话时会提到 */
  title?: string
  routeGeneration?: number
  routeFullPath?: string
  origin?: string
}

export interface PetAssetStatus {
  sheet: 'none' | 'loading' | 'ready' | 'error'
  static: 'none' | 'loading' | 'ready' | 'error'
}

export type PetAssetStatuses = Record<PetAction, PetAssetStatus>

export interface PetAnimationRuntimeState {
  action: PetAction
  priority: PetAnimationPriority
  playback: PetPlayback
  generation: number
  requestedAt: number
  /**
   * Reduced-motion / static settle: the current posture is intentionally
   * displayed without an active animation lock or an expected completion.
   */
  settled?: boolean
}

export interface PetAttentionState {
  direction: PetLookDirection | null
  pendingDirection: PetLookDirection | null
  phase: PetAttentionPhase
}

export interface PetSpeechState {
  visible: boolean
  message: PetSpeechMessage | null
  generation: number
}

export interface PetRouteState {
  name: string | null
  lang: PetUrlLang
  fullPath: string
  mode: PetRouteMode
  moduleKey: PetModuleKey | null
  generation: number
}

export interface PetPositionState {
  x: number
  y: number
}

export interface PetState {
  hostConnected: boolean
  staticReady: boolean
  paused: boolean
  suspensionCount: number
  menuOpen: boolean
  dragging: boolean
  animation: PetAnimationRuntimeState
  attention: PetAttentionState
  speech: PetSpeechState
  route: PetRouteState
  /** 用户放置（或默认）的位置；自动避让和视口收缩都不会改写它 */
  anchor: PetPositionState
  /** 当前显示的位置；临时避让时会偏离 anchor */
  position: PetPositionState
  /** 已选定、即将播放的随机动作，供宿主提前加载素材 */
  upcomingAction: PetAction | null
  assets: PetAssetStatuses
  environment: {
    motionEnabled: boolean
    documentVisible: boolean
  }
}

export interface PetRouteSnapshot {
  name?: string | null
  lang?: PetUrlLang | null
  fullPath: string
  /** Stable content identity (for example the live slug) within one route. */
  instanceKey?: string | null
}

/** Thin business API exposed to pages and overlay components. */
export interface PetBusinessApi {
  readonly state: DeepReadonly<PetState>
  react(event: PetEvent, context?: PetEventContext): void
  suspend(reason: string): () => void
}

/** Host-only controls. Callers outside the pet UI should use PetBusinessApi instead. */
export interface PetHostApi extends PetBusinessApi {
  connect(): () => void
  setRoute(route: PetRouteSnapshot): void
  syncEnvironment(motionEnabled: boolean, documentVisible: boolean): void
  setStaticReady(ready: boolean): void
  setAssetStatus(action: PetAction, status: Partial<PetAssetStatus>): void
  /** 访客动了鼠标、键盘或屏幕；久无操作时 Jean 会休息，动一下就起身 */
  noteActivity(): void
  /** 公告栏加载到的近期日程，按日期排序；没有数据时为空 */
  setUpcomingEvents(events: readonly PetSpeechEvent[]): void
  playUserHappy(): void
  playDirectReaction(trigger: PetDirectReaction): void
  beginAttention(direction: PetLookDirection): void
  updateAttention(direction: PetLookDirection): void
  endAttention(): void
  openMenu(): void
  closeMenu(): void
  /** 放置宠物：同时更新 anchor 和显示位置 */
  setPosition(position: PetPositionState): void
  /** 临时挪开宠物：只改显示位置，保留 anchor 以便之后归位 */
  shiftPosition(position: PetPositionState): void
  beginDrag(position: PetPositionState): void
  updateDragPosition(position: PetPositionState): void
  endDrag(commit: boolean): void
  cancelDrag(): void
  completeAnimation(generation: number): void
  animationAssetFailed(action: PetAction): void
  dispose(): void
}
