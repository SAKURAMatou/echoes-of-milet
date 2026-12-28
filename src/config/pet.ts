import type {
  PetAction,
  PetDirectReaction,
  PetEvent,
  PetLookDirection,
  PetModuleKey,
  PetRouteMode,
  PetSpeechScene,
} from '@/composables/pet/petTypes'
import type { MenuTrackColor } from '@/composables/SideMenueData'

export const PET_MENU_DELAY_MS = 24
export const PET_DOUBLE_CLICK_MS = 240
export const PET_DOUBLE_CLICK_DISTANCE_PX = 18
export const PET_LONG_PRESS_MS = 550
export const PET_ATTENTION_RESUME_SUPPRESS_MS = 800
export const PET_ATTENTION_REENTRY_COOLDOWN_MS = 600
export const PET_SPEECH_DURATION_MS = 5200
/** 活动提醒带标题，句子更长，多留一会儿 */
export const PET_SPEECH_EVENT_DURATION_MS = 7200
/** 气泡至少露面这么久才算说过；刚出现就被打断的下次再说 */
export const PET_SPEECH_NOTICED_MS = 1500
/** 几天内的日程值得提醒 */
export const PET_SPEECH_EVENT_DAYS = 7
/** 打开圣地或演出后，等动作播完再过这么久提到它 */
export const PET_SPEECH_TOPIC_DELAY_MS = 2500
/** 离上一句话至少这么久才会主动提到新打开的内容，连着翻看时不会说个不停 */
export const PET_SPEECH_TOPIC_COOLDOWN_MS = 30_000
/** 有专属文案的页面，随机说话时说本页内容的比例，其余说通用的 */
export const PET_SPEECH_SCENE_RATIO = 0.7
/** 最近说过的几句不重复 */
export const PET_SPEECH_RECENT_LIMIT = 3
export const PET_PHOTO_LOOK_WINDOW_MS = 30000
/** 只能显示静态姿势时（减少动画，或动图加载失败）的停留时间，之后回到待机 */
export const PET_STATIC_POSE_MS = 1500
/** 切换动作时新旧画面交叉淡化的时长；短于多数动作的首帧，不会拖慢动作 */
export const PET_ACTION_BLEND_MS = 120
/** 动图迟迟没有加载完时放弃这次动作，避免很久以后才突然播放 */
export const PET_ASSET_WAIT_MS = 3000
/** 加载失败的图片隔多久才允许重试 */
export const PET_ASSET_RETRY_MS = 30000
/** 随机动作开始前多久选定并预加载素材，须小于最短待机间隔 */
export const PET_RANDOM_PRELOAD_LEAD_MS = 6000
/** 多久没有任何操作后坐下等着 */
export const PET_REST_SIT_MS = 60_000
/** 多久没有任何操作后趴下睡着 */
export const PET_REST_SLEEP_MS = 120_000
export const PET_DEFAULT_BOTTOM_PX = 88
export const PET_DEFAULT_RIGHT_DESKTOP_PX = 32
export const PET_DEFAULT_RIGHT_MOBILE_PX = 16
export const PET_DEFAULT_EDGE_PX = 8
/** 手机端顶部给站点导航栏留出的空间；拖拽和自动避让共用，避免松手后又被挪走 */
export const PET_MOBILE_TOP_RESERVED_PX = 80
export const PET_HOST_SIZE_DESKTOP_PX = 160
export const PET_HOST_SIZE_MOBILE_PX = 96
/** 收起后停在屏幕边上的小头像；不小于 44px 的触摸目标 */
export const PET_DOCK_SIZE_PX = 48
export const PET_MOBILE_MAX_WIDTH_PX = 767
export const PET_LOOK_SENSOR = {
  enterRadiusX: 220,
  enterRadiusY: 180,
  exitRadiusX: 248,
  exitRadiusY: 204,
  centerOffsetY: -24,
  centerDeadZone: 28,
  directionStableMs: 110,
  angleHysteresisDeg: 12,
  preloadRadius: 340,
  referenceSize: 160,
} as const

export interface PetWeightedAction {
  action: PetAction
  weight: number
}

export const PET_ACTION_POOLS = {
  // 睡觉不在这里：只有久无操作时才会睡着
  idleRandom: ['sit', 'happy', 'curious', 'excited', 'sniff', 'look', 'play'],
  single: [{ action: 'happy', weight: 1 }],
  double: [
    { action: 'happy', weight: 0.5 },
    { action: 'curious', weight: 0.3 },
    { action: 'excited', weight: 0.2 },
  ],
  longPress: [
    { action: 'curious', weight: 0.45 },
    { action: 'happy', weight: 0.4 },
    { action: 'sit', weight: 0.15 },
  ],
  attention: ['lookLeft', 'lookLeftUp', 'lookUp', 'lookRightUp', 'lookRight'],
} as const satisfies {
  idleRandom: readonly PetAction[]
  single: readonly PetWeightedAction[]
  double: readonly PetWeightedAction[]
  longPress: readonly PetWeightedAction[]
  attention: readonly PetAction[]
}

export const PET_DIRECT_REACTION_POOLS = {
  single: PET_ACTION_POOLS.single,
  double: PET_ACTION_POOLS.double,
  longPress: PET_ACTION_POOLS.longPress,
} as const satisfies Record<PetDirectReaction, readonly PetWeightedAction[]>

export const PET_LOOK_ACTION_BY_DIRECTION = {
  left: 'lookLeft',
  leftUp: 'lookLeftUp',
  up: 'lookUp',
  rightUp: 'lookRightUp',
  right: 'lookRight',
} as const satisfies Record<PetLookDirection, PetAction>
export const PET_ROUTE_MODULE_ANIMATION = {
  timeline: 'curious',
  release: 'sniff',
  live: 'excited',
  pilgrimage: 'sniff',
  news: 'sit',
  album: 'curious',
} as const satisfies Record<PetModuleKey, PetAction>
export const PET_MODULE_ROUTES = {
  miletTimeLine: 'timeline',
  miletRelease: 'release',
  miletLiveArchive: 'live',
  miletPilgrimage: 'pilgrimage',
  miletNews: 'news',
  miletPicAlbum: 'album',
  galleryDetail: 'album',
} as const satisfies Record<string, PetModuleKey>

export type PetModuleRouteName = keyof typeof PET_MODULE_ROUTES
export const PET_QUIET_ROUTES = new Set<string>([
  'home',
  'milet',
  'miletArticle',
  'miletLiveDetail',
  'miletAnniversary',
  'miletAnniversaryYear',
  'aboutMe',
  'miletEchoRoom',
  'miletSongGuess',
  'miletSongGuessResult',
])
export const PET_HIDDEN_ROUTES = new Set<string>(['miletSongGuessPlay', 'miletLivePreview'])

export function resolvePetRouteMode(name: string | null | undefined): PetRouteMode {
  const routeName = typeof name === 'string' ? name : ''
  if (resolvePetRouteModule(routeName)) return 'reactive'
  if (PET_QUIET_ROUTES.has(routeName)) return 'quiet'
  if (PET_HIDDEN_ROUTES.has(routeName)) return 'hidden'
  return 'hidden'
}

export function resolvePetRouteModule(name: string | null | undefined): PetModuleKey | null {
  const routeName = typeof name === 'string' ? name : ''
  return PET_MODULE_ROUTES[routeName as PetModuleRouteName] ?? null
}

/** 不属于六个栏目、但有专属气泡文案的页面 */
const PET_EXTRA_SPEECH_SCENES: Record<string, PetSpeechScene> = {
  miletLiveDetail: 'liveDetail',
  miletAnniversary: 'anniversary',
  miletAnniversaryYear: 'anniversary',
}

export function resolvePetSpeechScene(name: string | null | undefined): PetSpeechScene | null {
  return resolvePetRouteModule(name) ?? PET_EXTRA_SPEECH_SCENES[name ?? ''] ?? null
}

export function resolvePetPageEvent(moduleKey: PetModuleKey): PetEvent {
  switch (moduleKey) {
    case 'timeline':
      return 'timeline.enter'
    case 'release':
      return 'release.enter'
    case 'live':
      return 'live.enter'
    case 'pilgrimage':
      return 'pilgrimage.enter'
    case 'news':
      return 'news.enter'
    case 'album':
      return 'album.enter'
  }
}

export function resolvePetEventAction(event: PetEvent): PetAction | null {
  switch (event) {
    case 'timeline.enter':
    case 'album.enter':
      return 'curious'
    case 'release.enter':
    case 'pilgrimage.enter':
      return 'sniff'
    case 'live.open':
      return 'happy'
    case 'live.enter':
      return 'excited'
    case 'news.enter':
      return 'sit'
    case 'photo.open':
      return 'look'
    case 'location.open':
      return 'sniff'
    case 'news.favorite':
      return null
  }
}

export interface PetQuickMenuRouteMeta {
  key: PetModuleKey
  routeName: PetModuleRouteName
  /** 曲目色，对应 tokens.css 的 --color-echo-track-*；和侧栏曲目单里同一栏目保持一致 */
  color: MenuTrackColor
}

export const PET_QUICK_MENU_ROUTES = [
  { key: 'timeline', routeName: 'miletTimeLine', color: 'amber' },
  { key: 'release', routeName: 'miletRelease', color: 'lavender' },
  { key: 'live', routeName: 'miletLiveArchive', color: 'sky' },
  { key: 'pilgrimage', routeName: 'miletPilgrimage', color: 'teal' },
] as const satisfies readonly PetQuickMenuRouteMeta[]

/** 当前页在菜单里没有用处，换成返回主页 */
export const PET_HOME_MENU_ROUTE = {
  routeName: 'home',
  color: 'sky',
} as const satisfies { routeName: string; color: MenuTrackColor }

/** Stable copy key used by every locale when a quick-menu entry is added. */
export type PetQuickMenuKey = (typeof PET_QUICK_MENU_ROUTES)[number]['key']

/** 单击和拖拽要立刻有反应，趁页面空闲时提前下载 */
export const PET_TOUCH_ACTIONS: PetAction[] = ['happy', 'drag']
