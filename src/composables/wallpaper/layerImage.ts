import { context2d, createCanvas, scaledCopy } from './photoSource'
import type { PhotoEffectRenderer } from './photoEffects'
import { stickerBox } from './stickers'
import type { WallpaperSticker } from './types'

/** 处理好、可以直接画上去的图层；pad 是描边在四周多出来的像素 */
export interface LayerImage {
  canvas: HTMLCanvasElement
  pad: number
}

const isGraded = (sticker: WallpaperSticker) =>
  Boolean(
    sticker.tintAmount ||
      sticker.brightness ||
      sticker.contrast ||
      sticker.saturation ||
      sticker.warmth,
  )

/** 白色描边：把剪影沿一圈方向各画一次，再叠上原图 */
function outlineLayer(source: HTMLCanvasElement, outline: number): LayerImage {
  const pad = Math.round((outline / 100) * Math.max(source.width, source.height) * 0.05)
  if (!pad) return { canvas: source, pad: 0 }
  const silhouette = createCanvas(source.width, source.height)
  const tint = context2d(silhouette)
  tint.drawImage(source, 0, 0)
  tint.globalCompositeOperation = 'source-in'
  tint.fillStyle = '#ffffff'
  tint.fillRect(0, 0, source.width, source.height)
  const canvas = createCanvas(source.width + pad * 2, source.height + pad * 2)
  const context = context2d(canvas)
  for (let i = 0; i < 40; i += 1) {
    const angle = (i / 40) * Math.PI * 2
    context.drawImage(silhouette, pad + Math.cos(angle) * pad, pad + Math.sin(angle) * pad)
  }
  context.drawImage(source, pad, pad)
  silhouette.width = silhouette.height = 0
  return { canvas, pad }
}

/** 缓入缓出的透明度，直线渐变会在起止处看到明显的边 */
function addFadeStops(gradient: CanvasGradient, from: number, to: number) {
  const steps = 8
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    gradient.addColorStop(from + (to - from) * t, `rgba(0, 0, 0, ${t * t * (3 - 2 * t)})`)
  }
}

function fadeLayer(source: HTMLCanvasElement, sticker: WallpaperSticker) {
  const { width, height } = source
  const { fadeLeft, fadeTop, fadeRight, fadeBottom, fadeRound } = sticker
  if (!(fadeLeft || fadeTop || fadeRight || fadeBottom || fadeRound)) return source
  const canvas = createCanvas(width, height)
  const context = context2d(canvas)
  context.drawImage(source, 0, 0)
  context.globalCompositeOperation = 'destination-in'
  const edges = [
    [fadeLeft, 0, 0, width, 0],
    [fadeTop, 0, 0, 0, height],
    [fadeRight, width, 0, 0, 0],
    [fadeBottom, 0, height, 0, 0],
  ] as const
  for (const [amount, x0, y0, x1, y1] of edges) {
    if (!amount) continue
    const gradient = context.createLinearGradient(x0, y0, x1, y1)
    addFadeStops(gradient, 0, amount / 100)
    context.fillStyle = gradient
    context.fillRect(0, 0, width, height)
  }
  if (fadeRound) {
    context.translate(width / 2, height / 2)
    context.scale(width / 2, height / 2)
    const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1)
    addFadeStops(gradient, 1, 1 - fadeRound / 100)
    context.fillStyle = gradient
    context.fillRect(-1, -1, 2, 2)
  }
  return canvas
}

function resize(source: HTMLCanvasElement, maxEdge: number) {
  if (Math.max(source.width, source.height) <= maxEdge) return source
  return scaledCopy(source, source.width, source.height, maxEdge)
}

/** 缩放 → 调色着色 → 描边 → 渐隐；导出时一次算完 */
export function renderLayerImage(
  effects: PhotoEffectRenderer,
  sticker: WallpaperSticker,
  drawnEdge: number,
): LayerImage {
  const scaled = resize(sticker.source, Math.min(effects.maxEdge, Math.ceil(drawnEdge)))
  const graded = isGraded(sticker) ? effects.gradeLayer(scaled, sticker) : scaled
  const { canvas: outlined, pad } = outlineLayer(graded, sticker.outline)
  const canvas = fadeLayer(outlined, sticker)
  for (const step of new Set([scaled, graded, outlined])) {
    if (step !== canvas && step !== sticker.source) step.width = step.height = 0
  }
  return { canvas, pad }
}

interface CacheEntry {
  keys: string[]
  scaled: HTMLCanvasElement
  graded: HTMLCanvasElement
  outlined: LayerImage
  image: LayerImage
}

/** 预览用：每一步分别缓存，拖动渐隐滑块时不用重新调色和描边 */
export class LayerImageCache {
  private readonly entries = new Map<string, CacheEntry & { source: HTMLCanvasElement }>()

  get(effects: PhotoEffectRenderer, sticker: WallpaperSticker, drawnEdge: number): LayerImage {
    const { source } = sticker
    // 分档缩放，拖动大小时不用每一帧都重新生成
    const edge = [256, 512, 1024, 2048].find((size) => size >= drawnEdge) ?? 4096
    const keys: string[] = [String(edge)]
    const { tint, tintAmount, brightness, contrast, saturation, warmth } = sticker
    keys.push(`${keys[0]}/${[tint, tintAmount, brightness, contrast, saturation, warmth]}`)
    keys.push(`${keys[1]}/${sticker.outline}`)
    const { fadeLeft, fadeTop, fadeRight, fadeBottom, fadeRound } = sticker
    keys.push(`${keys[2]}/${[fadeLeft, fadeTop, fadeRight, fadeBottom, fadeRound]}`)

    const cached = this.entries.get(sticker.id)
    const old = cached?.source === source ? cached : null
    const same = (step: number) => old?.keys[step] === keys[step]
    const scaled = old && same(0) ? old.scaled : resize(source, Math.min(edge, effects.maxEdge))
    const graded =
      old && same(1) ? old.graded : isGraded(sticker) ? effects.gradeLayer(scaled, sticker) : scaled
    const outlined = old && same(2) ? old.outlined : outlineLayer(graded, sticker.outline)
    const image =
      old && same(3)
        ? old.image
        : { canvas: fadeLayer(outlined.canvas, sticker), pad: outlined.pad }
    this.entries.set(sticker.id, { source, keys, scaled, graded, outlined, image })
    return image
  }

  /** 已经画过的图层，点选时用来判断点到的是不是透明处 */
  peek(id: string) {
    return this.entries.get(id)?.image ?? null
  }

  prune(stickers: WallpaperSticker[]) {
    const kept = new Set(stickers.map(({ id }) => id))
    for (const id of this.entries.keys()) if (!kept.has(id)) this.entries.delete(id)
  }

  clear() {
    this.entries.clear()
  }
}

export function drawLayer(
  context: CanvasRenderingContext2D,
  sticker: WallpaperSticker,
  { canvas, pad }: LayerImage,
  width: number,
  height: number,
) {
  const box = stickerBox(sticker, width, height)
  const scale = box.width / (canvas.width - pad * 2)
  const drawnWidth = canvas.width * scale
  const drawnHeight = canvas.height * scale
  context.save()
  context.globalAlpha = sticker.opacity / 100
  context.globalCompositeOperation = sticker.blend
  if (sticker.shadow) {
    const unit = Math.min(width, height)
    context.shadowColor = 'rgba(11, 18, 40, 0.42)'
    context.shadowBlur = unit * 0.022
    context.shadowOffsetY = unit * 0.008
  }
  context.translate(box.x, box.y)
  context.rotate((sticker.rotation * Math.PI) / 180)
  if (sticker.flip) context.scale(-1, 1)
  context.imageSmoothingQuality = 'high'
  context.drawImage(canvas, -drawnWidth / 2, -drawnHeight / 2, drawnWidth, drawnHeight)
  context.restore()
}

/** 画面上某一点在图层图片里的比例坐标，含描边 */
export function layerPoint(
  sticker: WallpaperSticker,
  point: { x: number; y: number },
  width: number,
  height: number,
) {
  const box = stickerBox(sticker, width, height)
  const angle = (sticker.rotation * Math.PI) / 180
  const dx = point.x - box.x
  const dy = point.y - box.y
  const localX = (dx * Math.cos(angle) + dy * Math.sin(angle)) * (sticker.flip ? -1 : 1)
  const localY = dy * Math.cos(angle) - dx * Math.sin(angle)
  return { u: localX / box.width + 0.5, v: localY / box.height + 0.5 }
}

let probe: CanvasRenderingContext2D | null = null

/** 点到的位置是否看得见这一层；透明或渐隐掉的地方让给下面的图层 */
export function isLayerVisibleAt(
  sticker: WallpaperSticker,
  { canvas, pad }: LayerImage,
  point: { x: number; y: number },
  width: number,
  height: number,
) {
  const { u, v } = layerPoint(sticker, point, width, height)
  const x = Math.floor(pad + u * (canvas.width - pad * 2))
  const y = Math.floor(pad + v * (canvas.height - pad * 2))
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return false
  probe ??= context2d(createCanvas(1, 1), { willReadFrequently: true })
  probe.clearRect(0, 0, 1, 1)
  probe.drawImage(canvas, x, y, 1, 1, 0, 0, 1, 1)
  return probe.getImageData(0, 0, 1, 1).data[3] > 40
}
