import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import { cutOut } from './cutOut'
import { type FaceSpec, paintBase } from './face'
import {
  type Box,
  CLEAR,
  GRID,
  GRID_PAD,
  type PathStep,
  planStand,
  roundedPath,
  type StandPlan,
} from './standPlan'
import type { PopPicture } from './types'

/** 插槽周围不印画面，留给切割误差 */
const SLOT_CLEAR = 1.5

export interface StandOptions {
  /** 人物最长一边，毫米 */
  size: number
  /** 插脚宽度，毫米 */
  tongue: number
}

export interface Stand {
  /** 裁掉四周空白的人物，预览用的大小 */
  art: HTMLCanvasElement
  /** art 在照片里的位置，按预览的像素 */
  crop: Box
  plan: StandPlan
}

/** 只留人物，四周的空白不占立牌的高度 */
function trimPicture({ image, mask, subject }: PopPicture) {
  const art = mask ? cutOut(image, mask) : image
  const whole = { x: 0, y: 0, width: art.width, height: art.height }
  if (!mask || !subject) return { art, crop: whole }
  // subject 不含最边上的零星像素（鼻尖、发梢），放宽一圈后再找真正的边界
  const slack = 0.06
  const x = Math.floor(Math.max(0, subject.x - slack) * art.width)
  const y = Math.floor(Math.max(0, subject.y - slack) * art.height)
  const width = Math.ceil(Math.min(1, subject.x + subject.width + slack) * art.width) - x
  const height = Math.ceil(Math.min(1, subject.y + subject.height + slack) * art.height) - y
  const { data } = art.getContext('2d')!.getImageData(x, y, width, height)
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 60) continue
    const column = ((i - 3) / 4) % width
    const row = Math.floor((i - 3) / 4 / width)
    left = Math.min(left, column)
    right = Math.max(right, column + 1)
    top = Math.min(top, row)
    bottom = Math.max(bottom, row + 1)
  }
  if (right <= left) return { art, crop: whole }
  const crop = { x: x + left, y: y + top, width: right - left, height: bottom - top }
  const canvas = createCanvas(crop.width, crop.height)
  context2d(canvas).drawImage(art, -crop.x, -crop.y)
  return { art: canvas, crop }
}

/** 同一张照片的几种尺寸；改文字、换花纹时不用重新算轮廓 */
const known = new WeakMap<PopPicture, { trimmed: Omit<Stand, 'plan'>; plans: Map<string, Stand> }>()

export function prepareStand(picture: PopPicture, { size, tongue }: StandOptions): Stand | null {
  const cached = known.get(picture) ?? { trimmed: trimPicture(picture), plans: new Map() }
  known.set(picture, cached)
  const key = `${size}/${tongue}`
  const ready = cached.plans.get(key)
  if (ready) return ready

  const { art } = cached.trimmed
  const shrink = GRID / Math.max(art.width, art.height)
  const inner = {
    width: Math.max(1, Math.round(art.width * shrink)),
    height: Math.max(1, Math.round(art.height * shrink)),
  }
  const grid = createCanvas(inner.width + GRID_PAD * 2, inner.height + GRID_PAD * 2)
  const sketch = context2d(grid, { willReadFrequently: true })
  sketch.drawImage(art, GRID_PAD, GRID_PAD, inner.width, inner.height)
  const { data } = sketch.getImageData(0, 0, grid.width, grid.height)
  const alpha = new Uint8ClampedArray(grid.width * grid.height)
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3]
  const plan = planStand(alpha, grid.width, grid.height, size / GRID, tongue)
  if (!plan) return null
  const stand = { ...cached.trimmed, plan }
  cached.plans.set(key, stand)
  return stand
}

/** 照片里的人物放到这么大时，每英寸有多少像素 */
export function photoDpi(picture: PopPicture, { crop, plan }: Stand) {
  return Math.round((crop.width * picture.original.scale) / (plan.art.width / 25.4))
}

export function tracePath(context: CanvasRenderingContext2D, steps: PathStep[]) {
  context.beginPath()
  for (const step of steps) {
    if (step[0] === 'M') context.moveTo(step[1], step[2])
    else if (step[0] === 'L') context.lineTo(step[1], step[2])
    else if (step[0] === 'C') {
      context.bezierCurveTo(step[1], step[2], step[3], step[4], step[5], step[6])
    } else context.closePath()
  }
}

/** 底座的画面：四周和插槽旁边留透明边，和立牌一样。scale 是每毫米多少像素 */
export function paintBaseArt(
  spec: FaceSpec,
  { base }: StandPlan,
  { scale = 12, stretch }: { scale?: number; stretch?: number } = {},
) {
  const inside = {
    x: CLEAR,
    y: CLEAR,
    width: base.width - CLEAR * 2,
    height: base.depth - CLEAR * 2,
  }
  const canvas = createCanvas(base.width * scale, base.depth * scale)
  const context = context2d(canvas)
  context.scale(canvas.width / base.width, canvas.height / base.depth)
  tracePath(context, roundedPath(inside, Math.max(1, base.radius - CLEAR)))
  context.fill()
  context.globalCompositeOperation = 'source-in'
  const face = paintBase(spec, inside.width, inside.height, {
    stretch,
    sharp: Math.max(1, (inside.width * scale) / 1000),
  })
  context.imageSmoothingQuality = 'high'
  context.drawImage(face, inside.x, inside.y, inside.width, inside.height)
  const { x, y, width, height } = base.slot
  const around = {
    x: x - SLOT_CLEAR,
    y: y - SLOT_CLEAR,
    width: width + SLOT_CLEAR * 2,
    height: height + SLOT_CLEAR * 2,
  }
  context.globalCompositeOperation = 'destination-out'
  tracePath(context, roundedPath(around, 1))
  context.fill()
  return canvas
}
