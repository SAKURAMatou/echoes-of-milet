// 周年页四个章节共用的展示工具：时段、标题拆分、日期、确定性随机数。
// 这里只做纯计算，不碰 window / document，服务端渲染和客户端得到同样的结果。
import { initImgUrl } from '@/composables/ImgUrlUtil'

/** 四章对应一天里的四个时段：清晨 → 午后 → 黄昏 → 夜晚。 */
export type AnniversaryPhase = 'dawn' | 'day' | 'dusk' | 'night'

export const anniversaryPhases: readonly AnniversaryPhase[] = ['dawn', 'day', 'dusk', 'night']

export function phaseOfChapter(index: number): AnniversaryPhase {
  return anniversaryPhases[Math.max(0, Math.min(anniversaryPhases.length - 1, index))]
}

export function anniversaryImageUrl(url: string) {
  return url === '/echoes-of-milet-OG.webp' ? url : initImgUrl(url)
}

/** 确定性伪随机数（mulberry32）：同一个种子在服务端和客户端得到同一串数，可以放进首屏 SSR。 */
export function seededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface ChapterTitleParts {
  /** years：冒号前是“2025-2026”这样的年份区间；kicker：冒号前是一句短标签；plain：没有冒号 */
  kind: 'years' | 'kicker' | 'plain'
  head: string
  separator: string
  title: string
}

/** 章节标题按第一个冒号拆成“小标签 + 主标题”，避免整句挤成一行长标题。 */
export function splitChapterTitle(title: string): ChapterTitleParts {
  const match = title.match(/^(.+?)\s*([：:])\s*(.+)$/)
  if (!match) return { kind: 'plain', head: '', separator: '', title }
  const [, head, separator, rest] = match
  const years = head.match(/^\s*(\d{4})\s*[-–—~〜]\s*(\d{4})\s*$/)
  if (years) return { kind: 'years', head: `${years[1]} — ${years[2]}`, separator, title: rest }
  return { kind: 'kicker', head: head.trim(), separator, title: rest }
}

/** 把“milet七周年快乐！”拆成拉丁名和中日文贺词，两段用不同字号排版；拆不开时整句放在 rest。 */
export function splitDisplayTitle(title: string) {
  const match = title.match(/^([A-Za-z][A-Za-z .'-]*?)\s*([^A-Za-z\s].*)$/)
  return match ? { latin: match[1], rest: match[2] } : { latin: '', rest: title }
}

export function ordinalSuffix(value: number) {
  const mod100 = value % 100
  if (mod100 >= 11 && mod100 <= 13) return 'th'
  return ['th', 'st', 'nd', 'rd'][value % 10] ?? 'th'
}

export interface DateParts {
  year: string
  month: string
  day: string
}

export function dateParts(date: string): DateParts | null {
  const match = date.match(/^(\d{4})[-./\s]?(\d{1,2})[-./\s]?(\d{1,2})/)
  if (!match) return null
  return { year: match[1], month: match[2].padStart(2, '0'), day: match[3].padStart(2, '0') }
}

/** 2025-12-05 → 2025.12.05；格式不认识时原样返回。 */
export function dotDate(date: string) {
  const parts = dateParts(date)
  return parts ? `${parts.year}.${parts.month}.${parts.day}` : date
}

/** 2025-12-05 → 12.05；格式不认识时去掉开头的年份。 */
export function monthDay(date: string) {
  const parts = dateParts(date)
  return parts ? `${parts.month}.${parts.day}` : date.replace(/^\d{4}[-./\s]?/, '')
}

export type MomentTone = 'lavender' | 'rose' | 'gold' | 'sky'

/** 年度节点的标签色：休止 → 藤紫，演出 → 玫瑰，回归 / 发布 → 金，其余 → 天蓝。 */
export function momentTone(label: string): MomentTone {
  if (/休止|暂停|セーブ/.test(label)) return 'lavender'
  if (/LIVE|ライブ|演唱|公演|巡演|武道/i.test(label)) return 'rose'
  if (/回归|復帰|再开|再開|新曲|新单|发布|発売|リリース|RELEASE/i.test(label)) return 'gold'
  return 'sky'
}

export interface SkyDot {
  id: number
  style: Record<string, string>
}

/** 星空：只分布在地平线以上（maxTop 是百分比上限）。 */
export function starField(seed: number, count: number, maxTop: number): SkyDot[] {
  const next = seededRandom(seed)
  return Array.from({ length: count }, (_, id) => ({
    id,
    style: {
      left: `${(next() * 100).toFixed(2)}%`,
      top: `${(next() * maxTop).toFixed(2)}%`,
      '--star-size': `${next() < 0.15 ? 2.2 : 1.3}px`,
      '--star-opacity': (0.35 + next() * 0.6).toFixed(2),
      '--star-duration': `${(2 + next() * 3).toFixed(2)}s`,
      '--star-delay': `${(-next() * 4).toFixed(2)}s`,
    },
  }))
}

/** 水面上的反光短线；sunX 给出时在太阳正下方再铺一条光路。 */
export function waterGlints(seed: number, count: number, sunX?: number): SkyDot[] {
  const next = seededRandom(seed)
  const glints: SkyDot[] = Array.from({ length: count }, (_, id) => ({
    id,
    style: {
      left: `${(next() * 96).toFixed(2)}%`,
      top: `${(12 + next() * 82).toFixed(2)}%`,
      width: `${Math.round(18 + next() * 60)}px`,
      '--glint-duration': `${(1.8 + next() * 2.4).toFixed(2)}s`,
      '--glint-delay': `${(-next() * 3).toFixed(2)}s`,
    },
  }))
  if (sunX == null) return glints
  for (let k = 0; k < 16; k += 1) {
    const spread = 2 + k * 0.9
    glints.push({
      id: count + k,
      style: {
        left: `${(sunX - spread / 2 + (next() - 0.5) * spread).toFixed(2)}%`,
        top: `${(8 + k * 5.6).toFixed(2)}%`,
        width: `${Math.round(30 + next() * 50 + k * 3)}px`,
        '--glint-duration': `${(1.8 + next() * 2.4).toFixed(2)}s`,
        '--glint-delay': `${(-next() * 3).toFixed(2)}s`,
      },
    })
  }
  return glints
}

// 烟花放映的节奏：第一枚 0.4s 升空，之后每 0.5s 一枚；最后一张照片亮起后 1.4s 放终章
export const fireworksFirstLaunch = 0.4
export const fireworksLaunchStep = 0.5

/** 终章金色菊花绽放的时间点（秒，从放映开始算）。 */
export function fireworksFinaleTime(photoCount: number) {
  return photoCount > 0 ? fireworksFirstLaunch + (photoCount - 1) * fireworksLaunchStep + 1.4 : 1
}
