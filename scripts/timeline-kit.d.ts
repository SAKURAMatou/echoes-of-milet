/** 由 echoes-of-milet 的 npm run export:timeline-kit 生成，不要在这里修改 */

export type StageTheme = {
  mode: 'light' | 'dark'
  /** 天空、地平线、地面 */
  bg: [string, string, string]
  axis: string
  date: string
  title: string
}

export type StageSwatch = {
  hex: string
  L: number
  C: number
  hue: number
  /** 占图片的比例，0–1 */
  weight: number
}

export type StageSeed = Pick<StageSwatch, 'C' | 'hue'>
export type StageCandidateId = 'airy' | 'rich' | 'deep'

export const TIMELINE_SCENES: {
  id: string
  label: string
  description: string
  theme: StageTheme
}[]
export const BUILT_IN_STAGES: {
  id: string
  start: string
  title: { zh: string; jp: string }
  scene: string
  theme: null
}[]
/** 没有选场景，或编号认不出来时使用 */
export const DEFAULT_TIMELINE_SCENE: string
export const TEXT_CONTRAST: number
export const GRAPHIC_CONTRAST: number

export function lowestContrast(color: string, backgrounds: readonly string[]): number
export function extractSwatches(pixels: ArrayLike<number>): StageSwatch[]
export function pickBaseSwatch(swatches: readonly StageSwatch[]): StageSwatch
export function pickAccentSwatch(swatches: readonly StageSwatch[], base: StageSwatch): StageSwatch
export function seedColor(hex: string): StageSeed
export function buildStageCandidates(
  base: StageSeed,
  accent: StageSeed,
): { id: StageCandidateId; theme: StageTheme }[]

/** id 必须是 TIMELINE_SCENES 里的编号 */
export function createTimelineScene(
  id: string,
  theme: StageTheme,
  width: number,
  height: number,
): {
  /** 远景可能比画面宽 */
  backWidth: number
  paintBack: (ctx: CanvasRenderingContext2D) => void
  /** travel 是向前走了多少像素 */
  paintWay: (ctx: CanvasRenderingContext2D, travel: number) => void
  paintFront: ((ctx: CanvasRenderingContext2D) => void) | null
}
