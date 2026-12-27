import { MAX_PLACE, MAX_ZOOM, MIN_ZOOM } from './layouts'
import { countCells, swapCells } from './cells'
import { resolveCells } from './dividers'
import {
  createEffect,
  createPlacement,
  createSettings,
  createStickerLook,
  type WallpaperDevice,
  type WallpaperEffect,
  type WallpaperLayout,
  type WallpaperMode,
  type WallpaperPhoto,
  type WallpaperPlacement,
  type WallpaperRect,
  type WallpaperSettings,
  type WallpaperSticker,
  type WallpaperStickerKind,
  type WallpaperStickerLook,
  type WallpaperTile,
} from './types'

/**
 * 一张壁纸的设计：版式、效果、图层位置、文字和背景，不含任何图片，也不含文件名。
 * 图片的位置只留编号，套用时按编号把新照片填进去。
 */
const TYPE = 'echo-wallpaper-design'
const VERSION = 1
const MAX_CELLS = 9
const MAX_SLOTS = 24
const MAX_LAYERS = 24
const MAX_TEXT = 500
/** 公开的设计不带文字，套用时先放这个，再由用户改成自己的 */
export const SAMPLE_TEXT = 'milet'

/** 照片的宽高比和平均颜色，只用来认出“还是原来那张”，看不出画面内容 */
export interface PhotoPrint {
  aspect: number
  luma: number
  deviation: number
  mean: [number, number, number]
}

export interface DesignSlot {
  id: string
  /** 格子里本来就没放照片时为 false，不提示补图 */
  required: boolean
  effect: WallpaperEffect
  /** 换成别的照片时不沿用，由自动构图决定 */
  placement: WallpaperPlacement
  print: PhotoPrint | null
  /** 公开的设计没有 print，只留照片的大致颜色画示意图 */
  tone: [number, number, number] | null
  /** 原来识别过人物，换上的照片也先识别再裁切 */
  masked: boolean
  /** 同时用作第几张铺底小图，0 表示没有；顺序会影响排列 */
  tile: number
  /** 同时用作模糊背景 */
  backdrop: boolean
}

export interface DesignLayer extends WallpaperStickerLook {
  kind: WallpaperStickerKind
  /** 对应哪个照片位置；同一张上传素材用同一个编号；文字为空 */
  slot: string | null
  /** 图层本身的宽高比 */
  aspect: number
  region: WallpaperRect | null
}

export interface WallpaperDesign {
  type: typeof TYPE
  version: number
  id: string
  /** 用户起的名字，没起过为空 */
  name: string
  savedAt: number
  mode: WallpaperMode
  device: WallpaperDevice
  width: number
  height: number
  settings: WallpaperSettings
  layout: WallpaperLayout
  slots: DesignSlot[]
  layers: DesignLayer[]
  /** 另外上传、需要重新添加的铺底小图数量 */
  tiles: number
}

/** 套用设计后还没填完的部分；格子拼接时第 i 项对应编号为「照片数量 + i」的格子 */
export interface PendingDesign {
  mode: WallpaperMode
  slots: DesignSlot[]
  tiles: number
  /** 已经填好的铺底小图在设计里的顺序 */
  tileOrder: Record<string, number>
}

export interface DesignSource {
  mode: WallpaperMode
  device: WallpaperDevice
  width: number
  height: number
  settings: WallpaperSettings
  layout: WallpaperLayout
  photos: WallpaperPhoto[]
  /** 当前模式的图层 */
  stickers: WallpaperSticker[]
  tiles: WallpaperTile[]
  pending: PendingDesign | null
}

/** 由照片生成的铺底小图用固定编号，和另外上传的区分开 */
const TILE_PREFIX = 'tile-of-'
export const isPhotoTile = ({ id }: Pick<WallpaperTile, 'id'>) => id.startsWith(TILE_PREFIX)
export const tileIdOf = (photo: Pick<WallpaperPhoto, 'id'>) => `${TILE_PREFIX}${photo.id}`

export function printOf({ source, stats }: Pick<WallpaperPhoto, 'source' | 'stats'>): PhotoPrint {
  const { luma, deviation, mean } = stats
  return { aspect: source.width / source.height, luma, deviation, mean: [...mean] }
}

/** 不同浏览器解码会有细微差别，留一点余量 */
export function isSamePhoto(a: PhotoPrint | null, b: PhotoPrint) {
  if (!a || Math.abs(a.aspect / b.aspect - 1) > 0.004) return false
  const pairs = [
    [a.luma, b.luma],
    [a.deviation, b.deviation],
    ...a.mean.map((value, index) => [value, b.mean[index]]),
  ]
  return pairs.every(([x, y]) => Math.abs(x - y) < 0.006)
}

export const blankSlot = (id: string): DesignSlot => ({
  id,
  required: false,
  effect: createEffect(),
  placement: createPlacement(),
  print: null,
  tone: null,
  masked: false,
  tile: 0,
  backdrop: false,
})

const round = (value: number) => Math.round(value * 1e5) / 1e5
/** 去掉响应式代理，并把小数截短，文件更小 */
const plain = <T>(value: T): T =>
  JSON.parse(
    JSON.stringify(value, (_, item) => (typeof item === 'number' ? round(item) : item)),
  ) as T

function lookOf(sticker: WallpaperSticker): WallpaperStickerLook {
  const look = createStickerLook()
  for (const key of Object.keys(look)) {
    Object.assign(look, { [key]: sticker[key as keyof WallpaperStickerLook] })
  }
  return look
}

/** 从当前画面取出设计。还没填完的设计也能再存，空位照样保留 */
export function captureDesign(source: DesignSource): WallpaperDesign {
  const { mode, photos, stickers, settings, layout, pending } = source
  const slots: DesignSlot[] = []
  /** 照片、未填位置或素材的编号 → 设计里的编号 */
  const ids = new Map<string, string>()
  const add = (key: string, slot: DesignSlot) => {
    ids.set(key, slot.id)
    slots.push(slot)
  }
  const nextId = () => `p${slots.length + 1}`
  const tileIds = settings.backdropMode === 'tiles' ? source.tiles.map(({ id }) => id) : []
  const waiting = pending?.mode === mode ? pending.slots : []
  const backdropId =
    settings.backdropMode === 'photo' && !waiting.some(({ backdrop }) => backdrop)
      ? (photos.find(({ id }) => id === settings.backdropPhoto) ?? photos[0])?.id
      : undefined
  const slotOf = (photo: WallpaperPhoto): DesignSlot => ({
    id: nextId(),
    required: true,
    effect: photo.effect,
    placement: photo.placement,
    print: printOf(photo),
    tone: null,
    masked: Boolean(photo.subject),
    tile: tileIds.indexOf(tileIdOf(photo)) + 1,
    backdrop: photo.id === backdropId,
  })

  if (mode === 'grid') {
    const cells = countCells(layout)
    for (let i = 0; i < cells; i += 1) {
      const photo = photos[i]
      const slot = waiting[i - photos.length]
      if (photo) add(photo.id, slotOf(photo))
      else if (slot) add(slot.id, { ...slot, id: nextId() })
      else slots.push(blankSlot(nextId()))
    }
  } else {
    // 素材里没用到的照片不属于设计
    const used = new Set(stickers.map(({ photoId }) => photoId))
    for (const photo of photos) {
      if (used.has(photo.id) || photo.id === backdropId || tileIds.includes(tileIdOf(photo)))
        add(photo.id, slotOf(photo))
    }
    for (const slot of waiting) add(slot.id, { ...slot, id: nextId() })
  }

  // 清空了内容的文字图层看不见，不记进设计
  const seen = stickers.filter(({ kind, text }) => kind !== 'text' || text.trim())
  const layers = seen.map((sticker): DesignLayer => {
    let { kind } = sticker
    let slot: string | null = null
    if (kind !== 'text') {
      const own =
        (sticker.photoId && ids.get(sticker.photoId)) || (sticker.slot && ids.get(sticker.slot))
      if (own) slot = own
      else if (kind !== 'image' && mode === 'layers') {
        // 照片已经从素材里移除，但图层还在画面上
        const id = nextId()
        add(sticker.photoId ?? sticker.id, {
          ...blankSlot(id),
          required: true,
          masked: kind === 'subject',
        })
        slot = id
      } else {
        // 复制出来的几层共用一张素材；格子里照片已移除的人物贴图也按素材补
        kind = 'image'
        const first = stickers.findIndex(
          (item) => item.source === sticker.source || (item.slot && item.slot === sticker.slot),
        )
        slot = `i${first + 1}`
      }
    }
    return {
      ...lookOf(sticker),
      kind,
      slot,
      aspect: sticker.source.width / sticker.source.height,
      region: kind === 'image' ? null : sticker.region,
    }
  })

  const own = source.tiles.filter((tile) => !isPhotoTile(tile)).length
  return plain({
    type: TYPE,
    version: VERSION,
    id: `design-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    savedAt: Date.now(),
    mode,
    device: source.device,
    width: source.width,
    height: source.height,
    settings: { ...settings, backdropPhoto: null },
    layout: mode === 'grid' ? layout : 0,
    slots,
    layers,
    tiles: settings.backdropMode === 'tiles' ? Math.max(own, pending?.tiles ?? 0) : 0,
  })
}

/** 除去名字和时间；同一张壁纸反复保存只留一份，换过照片或调整过的各留一份，都能还原 */
export const designKey = (design: WallpaperDesign) =>
  JSON.stringify({ ...design, id: '', name: '', savedAt: 0 })

/**
 * 准备公开的一份：去掉编号、名称、时间、文字，以及能认出原照片的数据（宽高比、明暗、取景位置）。
 * 颜色只保留一位小数，够画示意图就行。
 */
export function anonymizeDesign(design: WallpaperDesign) {
  const { id: _id, name: _name, savedAt: _savedAt, ...rest } = design
  return plain({
    ...rest,
    slots: design.slots.map(({ print, tone, placement: _placement, ...slot }) => ({
      ...slot,
      tone: (print?.mean ?? tone)?.map((value) => Math.round(value * 10) / 10) ?? null,
    })),
    layers: design.layers.map((layer) => ({ ...layer, text: '' })),
  })
}

export const requiredSlots = (slots: DesignSlot[]) =>
  slots.filter(({ required }) => required).length

/** 需要另外上传的图片素材（不是照片）有几张 */
export const imageSlots = (design: WallpaperDesign) =>
  new Set(design.layers.filter(({ kind }) => kind === 'image').map(({ slot }) => slot)).size

/* ---------- 填图 ---------- */

/** 新照片该放进哪个空位：指定了就用第一个，其次认出原来那张，最后按顺序 */
export function chooseSlot(slots: DesignSlot[], print: PhotoPrint, picked: boolean) {
  if (!slots.length) return -1
  if (picked) return 0
  const known = slots.findIndex((slot) => isSamePhoto(slot.print, print))
  if (known >= 0) return known
  return Math.max(
    0,
    slots.findIndex(({ required }) => required),
  )
}

/** 把第 index 个空位换到最前面；格子的编号要一起换，画面上的位置才不变 */
export function bringSlotForward(
  pending: PendingDesign,
  layout: WallpaperLayout,
  photoCount: number,
  index: number,
) {
  const slots = [...pending.slots]
  const cells = countCells(layout)
  const grid = pending.mode === 'grid'
  while (grid && slots.length <= index) slots.push(blankSlot(`blank-${slots.length}`))
  ;[slots[0], slots[index]] = [slots[index], slots[0]]
  return {
    pending: { ...pending, slots },
    layout:
      grid && photoCount + index < cells
        ? swapCells(layout, photoCount, photoCount + index)
        : layout,
  }
}

type Box = Pick<WallpaperSticker, 'x' | 'y' | 'size' | 'rotation'>

/** 换了人物后剪影的宽高比会变：身高不变、脚下对齐，太宽时再缩小 */
export function fitSubject(box: Box, from: number, to: number, width: number, height: number) {
  const short = Math.min(width, height)
  const long = (box.size / 100) * short
  const [oldWidth, oldHeight] = from > 1 ? [long, long / from] : [long * from, long]
  const newHeight = Math.min(oldHeight, (oldWidth * 1.35) / to)
  const newWidth = newHeight * to
  const drop = (oldHeight - newHeight) / 2
  const angle = (box.rotation * Math.PI) / 180
  return {
    x: box.x - (Math.sin(angle) * drop) / width,
    y: box.y + (Math.cos(angle) * drop) / height,
    size: (Math.max(newWidth, newHeight) / short) * 100,
  }
}

/* ---------- 读取文件 ---------- */

type Json = Record<string, unknown>
type Range = [number, number]

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const listOf = (value: unknown) => (Array.isArray(value) ? value : [])

function numberIn(value: unknown, fallback: number, [low, high]: Range) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(high, Math.max(low, value))
    : fallback
}

const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T) =>
  options.includes(value as T) ? (value as T) : fallback

const RANGES: Record<string, Range> = {
  gap: [0, 8],
  margin: [0, 12],
  radius: [0, 12],
  backdropAngle: [0, 360],
  tileCount: [1, 80],
  tileGap: [0, 4],
  tileSeed: [0, 1e9],
  textureSeed: [0, 1e9],
  textureScale: [40, 300],
  tileSaturation: [-100, 100],
  subjectScale: [100, 160],
  brightness: [-100, 100],
  contrast: [-100, 100],
  saturation: [-100, 100],
  warmth: [-100, 100],
  size: [6, 600],
  rotation: [-180, 180],
  spacing: [0, 120],
  zoom: [MIN_ZOOM, MAX_ZOOM],
  tilt: [-45, 45],
}
const OPTIONS: Record<string, readonly string[]> = {
  backdropMode: ['color', 'gradient', 'photo', 'tiles'],
  texture: ['none', 'image', 'marble', 'paper', 'crumple', 'linen', 'plaster', 'film', 'leak'],
  textureScope: ['backdrop', 'all'],
  spare: ['blur', 'backdrop'],
  textureBlend: ['hard-light', 'soft-light', 'multiply', 'screen'],
  background: ['original', 'blur', 'mono', 'dim', 'color', 'gradient'],
  blend: [
    'source-over',
    'screen',
    'multiply',
    'soft-light',
    'overlay',
    'lighten',
    'darken',
    'luminosity',
    'color',
  ],
  font: ['display', 'hand', 'sans', 'script', 'formal'],
}
const COLOR = /^#[0-9a-f]{6}$/i

/** 按默认值的字段逐个读取：多余的丢掉，缺少或不合理的用默认值 */
function read<T extends object>(
  value: unknown,
  defaults: T,
  ranges: Record<string, Range> = {},
): T {
  if (!isObject(value)) return defaults
  const result: Json = {}
  for (const [key, fallback] of Object.entries(defaults)) {
    const item = value[key]
    if (typeof fallback === 'number') {
      result[key] = numberIn(item, fallback, ranges[key] ?? RANGES[key] ?? [0, 100])
    } else if (typeof fallback === 'boolean') {
      result[key] = typeof item === 'boolean' ? item : fallback
    } else if (typeof fallback === 'string') {
      const valid = OPTIONS[key]
        ? OPTIONS[key].includes(item as string)
        : key === 'text'
          ? typeof item === 'string'
          : typeof item === 'string' && COLOR.test(item)
      result[key] = valid ? (item as string).slice(0, MAX_TEXT) : fallback
    } else result[key] = fallback
  }
  return result as T
}

const layerText = (value: unknown) =>
  typeof value === 'string' && value ? value.slice(0, MAX_TEXT) : SAMPLE_TEXT

function readRegion(value: unknown): WallpaperRect | null {
  if (!isObject(value)) return null
  const x = numberIn(value.x, 0, [0, 0.99])
  const y = numberIn(value.y, 0, [0, 0.99])
  return {
    x,
    y,
    width: numberIn(value.width, 1, [0.01, 1 - x]),
    height: numberIn(value.height, 1, [0.01, 1 - y]),
  }
}

function readTone(value: unknown): [number, number, number] {
  const [red, green, blue] = listOf(value).map((item) => numberIn(item, 0, [0, 1]))
  return [red ?? 0, green ?? 0, blue ?? 0]
}

function readPrint(value: unknown): PhotoPrint | null {
  if (!isObject(value)) return null
  const unit = (item: unknown) => numberIn(item, 0, [0, 1])
  return {
    aspect: numberIn(value.aspect, 1, [0.05, 20]),
    luma: unit(value.luma),
    deviation: unit(value.deviation),
    mean: readTone(value.mean),
  }
}

/** 格子编号必须连续不重复，每一格都有面积，否则整份设计不可用 */
function readLayout(value: unknown): WallpaperLayout | undefined {
  const leaves: number[] = []
  let broken = false
  const visit = (node: unknown, depth: number): WallpaperLayout => {
    if (node === null) return null
    if (typeof node === 'number') {
      leaves.push(node)
      return node
    }
    if (!isObject(node) || depth > 12) {
      broken = true
      return null
    }
    return {
      axis: oneOf(node.axis, ['x', 'y'], 'x'),
      position: numberIn(node.position, 0.5, [0, 1]),
      slant: numberIn(node.slant, 0, [-1, 1]),
      curve: oneOf(node.curve, ['line', 'arc', 'wave'], 'line'),
      bend: numberIn(node.bend, 0, [-1, 1]),
      waves: Math.round(numberIn(node.waves, 2, [1, 6])),
      before: visit(node.before, depth + 1),
      after: visit(node.after, depth + 1),
    }
  }
  const layout = visit(value, 0)
  const sorted = [...leaves].sort((a, b) => a - b)
  if (broken || !leaves.length || leaves.length > MAX_CELLS) return undefined
  if (sorted.some((leaf, index) => leaf !== index)) return undefined
  const cells = resolveCells(layout, 1000, 1000, { gap: 0, margin: 0, radius: 0 })
  const solid = cells.every((cell) => cell.width > 1 && cell.height > 1)
  return solid ? layout : undefined
}

/** 设计文件可能来自别人或旧版本：逐项检查后重新组装，不认识的内容不会带进页面 */
export function parseDesign(value: unknown): WallpaperDesign | null {
  if (!isObject(value) || value.type !== TYPE) return null
  if (typeof value.version !== 'number' || value.version > VERSION) return null
  const mode = oneOf(value.mode, ['grid', 'layers'], 'grid')
  const layout = mode === 'grid' ? readLayout(value.layout) : 0
  if (layout === undefined) return null

  const slots = listOf(value.slots)
    .slice(0, MAX_SLOTS)
    .filter(isObject)
    .map((slot, index): DesignSlot => {
      const quarter = isObject(slot.placement) ? Number(slot.placement.quarter) : 0
      return {
        id: typeof slot.id === 'string' ? slot.id.slice(0, 40) : `p${index + 1}`,
        required: slot.required !== false,
        effect: read(slot.effect, createEffect()),
        placement: {
          ...read(slot.placement, createPlacement(), {
            x: [-MAX_PLACE, MAX_PLACE],
            y: [-MAX_PLACE, MAX_PLACE],
          }),
          quarter: [0, 90, 180, 270].includes(quarter) ? quarter : 0,
        },
        print: readPrint(slot.print),
        tone: Array.isArray(slot.tone) ? readTone(slot.tone) : null,
        masked: slot.masked === true,
        tile: Math.round(numberIn(slot.tile, 0, [0, 60])),
        backdrop: slot.backdrop === true,
      }
    })
  const known = new Set(slots.map(({ id }) => id))
  if (known.size !== slots.length) return null
  if (mode === 'grid' && slots.length !== countCells(layout)) return null

  const layers = listOf(value.layers)
    .slice(0, MAX_LAYERS)
    .filter(isObject)
    .flatMap((layer): DesignLayer[] => {
      const kind = oneOf(layer.kind, ['photo', 'subject', 'image', 'text'], 'image')
      const slot = typeof layer.slot === 'string' ? layer.slot.slice(0, 40) : null
      if (kind !== 'text' && !slot) return []
      if ((kind === 'photo' || kind === 'subject') && !known.has(slot!)) return []
      const area: Range = [-2, 3]
      return [
        {
          ...read(layer, createStickerLook(), { x: area, y: area }),
          kind,
          text: kind === 'text' ? layerText(layer.text) : '',
          slot: kind === 'text' ? null : slot,
          aspect: numberIn(layer.aspect, 1, [0.02, 50]),
          region: readRegion(layer.region),
        },
      ]
    })

  const edge: Range = [200, 4096]
  return {
    type: TYPE,
    version: VERSION,
    id: typeof value.id === 'string' ? value.id.slice(0, 60) : '',
    name: typeof value.name === 'string' ? value.name.slice(0, 40) : '',
    savedAt: numberIn(value.savedAt, Date.now(), [0, 8.64e15]),
    mode,
    device: oneOf(value.device, ['phone', 'pc'], 'pc'),
    width: Math.round(numberIn(value.width, 1920, edge)),
    height: Math.round(numberIn(value.height, 1080, edge)),
    settings: { ...read(value.settings, createSettings()), backdropPhoto: null },
    layout,
    slots,
    layers,
    tiles: Math.round(numberIn(value.tiles, 0, [0, 60])),
  }
}
