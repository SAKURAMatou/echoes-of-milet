import type { MiletLang } from '@/components/milet/home/types'

/**
 * /milet 首屏「专辑封面」的固定文案与动效参数。
 *
 * 首屏在 TRACK 00（网站主题曲，前端内置）与 highlight 里的 music / release 条目之间循环；
 * 封面上的环形律动由每首曲目的「片段可视化数据」驱动。数据由管理端「特殊操作 → 首屏律动数据」生成，
 * 放进 src/assets/visual/hero/ 后自动生效；没有数据文件的曲目使用确定性的占位数据。
 */

/** 唱片印刷层转一圈的时间 */
export const HERO_SPIN_MS = 7000
/** 切换曲目：旧唱片收回封套 → 新唱片滑出 */
export const HERO_SWITCH_MS = 1300
/** 新曲目开始播放时，律动从静止形状淡入 */
export const HERO_CLIP_FADE_MS = 300
/** 暂停 / 继续时唱片减速、律动回落到平均形状的时间 */
export const HERO_SETTLE_MS = 700
/** 每首至少停留的时间；片段更短时整段循环到超过这个时长再切换 */
export const HERO_MIN_PLAY_MS = 5200
/** 环形律动的绘制帧率上限 */
export const HERO_FPS_DESKTOP = 30
export const HERO_FPS_MOBILE = 20
export const HERO_MOBILE_QUERY = '(max-width: 767px)'

/** 唱片目录号，同时用作侧标与压制 CD 内圈刻字 */
export const HERO_CATALOG_NO = 'EOM-0001'

/** TRACK 00 片段数据的 id（文件名） */
export const HERO_SITE_CLIP_KEY = 'site-theme'

/**
 * 片段可视化数据：`src/assets/visual/hero/<id>.json`，文件名即 id
 * （TRACK 00 为 HERO_SITE_CLIP_KEY，选曲为 highlight 的 id）。
 * 构建时自动收集，输出为带内容 hash 的静态文件，替换文件后浏览器不会读到旧缓存。
 *
 * 文件格式（管理端生成）：
 * `{ "id": string, "clip": string, "fps": 20, "bands": 48,
 *    "frames": base64(Uint8Array(帧数 × bands), 0–255),
 *    "average": number[bands] (0–255), "source"?, "params"?, "version"? }`
 * 格式不符或请求失败时退回占位数据，不影响首屏。
 */
const heroClipFiles = import.meta.glob<string>('../assets/visual/hero/*.json', {
  query: '?url',
  import: 'default',
  eager: true,
})

/** id → 数据文件地址 */
export const heroClipSources: Record<string, string> = Object.fromEntries(
  Object.entries(heroClipFiles).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1).replace(/\.json$/, ''),
    url,
  ]),
)

export interface HeroPlaceholderClipOptions {
  bpm: number
  seconds: number
  energy: number
  pad: number
}

/** TRACK 00 的占位律动：慢、柔和，底噪更多 */
export const HERO_SITE_PLACEHOLDER: HeroPlaceholderClipOptions = {
  bpm: 76,
  seconds: 6.32,
  energy: 0.55,
  pad: 0.55,
}

/** 选曲的占位律动：节拍按曲目 id 在这个区间里取，长度为 4 小节 */
export const HERO_MUSIC_PLACEHOLDER = {
  bpmMin: 92,
  bpmMax: 132,
  beats: 16,
  energy: 1,
  pad: 0.3,
} as const

export interface MiletHeroCopy {
  siteTitle: string
  siteDescription: string
  siteAction: string
  obiSub: string
  stickerSub: string
  pause: string
  timeline: string
}

export const miletHeroCopy: Record<MiletLang, MiletHeroCopy> = {
  zh: {
    siteTitle: '余韵',
    siteDescription:
      '歌声停下之后，总有什么还在回响。作品、现场、时间线与走过的地方——miles 把那些余韵留在这里。',
    siteAction: '读读 Liner Notes',
    obiSub: 'milet 非官方乐迷档案',
    stickerSub: '非官方 · for miles',
    pause: '暂停动态效果',
    timeline: 'TIMELINE',
  },
  ja: {
    siteTitle: '余韻',
    siteDescription:
      '歌声が止んだあとも、何かがまだ響いている。作品、ライブ、時間、歩いた場所——その余韻を、miles がここに残す。',
    siteAction: 'Liner Notes を読む',
    obiSub: 'milet 非公式ファンアーカイブ',
    stickerSub: '非公式 · for miles',
    pause: '動きを止める',
    timeline: 'TIMELINE',
  },
}
