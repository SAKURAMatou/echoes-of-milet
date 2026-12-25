import { markRaw } from 'vue'

import { context2d, createCanvas, createPreview, loadImage, scaledCopy } from './photoSource'
import type { PendingDesign } from './design'
import type {
  WallpaperDevice,
  WallpaperLayout,
  WallpaperMode,
  WallpaperPhoto,
  WallpaperSettings,
  WallpaperSticker,
  WallpaperTile,
} from './types'

/**
 * 没做完的壁纸存在浏览器的 IndexedDB 里，刷新或误关页面后可以接着做，不会上传。
 * 图片按画布各存一份、用编号引用：调滑块只需要重写几 KB 的参数，不用重存所有照片。
 */
const DATABASE = 'echo-wallpaper'
const STATE = 'state'
const IMAGES = 'images'
const KEY = 'draft'
const VERSION = 1
const KEEP_DAYS = 30

export interface DraftContent {
  photos: WallpaperPhoto[]
  mode: WallpaperMode
  stickers: Record<WallpaperMode, WallpaperSticker[]>
  tiles: WallpaperTile[]
  textureImage: WallpaperTile | null
  settings: WallpaperSettings
  layout: WallpaperLayout
  layoutIndex: number
  device: WallpaperDevice
  sizeId: string
  preset: string | null
  /** 旧草稿没有 */
  filmSeed?: number
  pending: PendingDesign | null
}

/** 画布换成图片编号后的内容，可以直接存进数据库 */
type Stored<T> = { [K in keyof T]: T[K] extends HTMLCanvasElement | null ? string | null : T[K] }

interface DraftRecord extends Omit<DraftContent, 'photos' | 'stickers' | 'tiles' | 'textureImage'> {
  version: number
  savedAt: number
  photos: Stored<Omit<WallpaperPhoto, 'preview'>>[]
  stickers: Record<WallpaperMode, Stored<WallpaperSticker>[]>
  tiles: Stored<WallpaperTile>[]
  textureImage: Stored<WallpaperTile> | null
}

interface Encoded {
  key: string
  blob: Blob
}

/** 同一张画布只编码一次；恢复出来的画布直接沿用原来的文件，反复保存不会越来越糊 */
const encoded = new WeakMap<HTMLCanvasElement, Promise<Encoded>>()
let keyCount = 0

function hasTransparency(canvas: HTMLCanvasElement) {
  const sample = scaledCopy(canvas, canvas.width, canvas.height, 128)
  const { data } = context2d(sample).getImageData(0, 0, sample.width, sample.height)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 254) return true
  return false
}

function encode(canvas: HTMLCanvasElement) {
  const cached = encoded.get(canvas)
  if (cached) return cached
  const task = new Promise<Encoded>((resolve, reject) => {
    const type = hasTransparency(canvas) ? 'image/png' : 'image/jpeg'
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error('DRAFT_ENCODE_FAILED'))
        resolve({ key: `${Date.now().toString(36)}-${(keyCount += 1)}`, blob })
      },
      type,
      0.95,
    )
  })
  encoded.set(canvas, task)
  task.catch(() => encoded.delete(canvas))
  return task
}

const settle = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

const finish = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = transaction.onerror = () => reject(transaction.error)
  })

async function withDatabase<T>(action: (database: IDBDatabase) => Promise<T>) {
  const request = indexedDB.open(DATABASE, 1)
  request.onupgradeneeded = () => {
    request.result.createObjectStore(STATE)
    request.result.createObjectStore(IMAGES)
  }
  const database = await settle(request)
  try {
    return await action(database)
  } finally {
    database.close()
  }
}

export async function saveDraft(content: DraftContent) {
  const images = new Map<string, Blob>()
  const store = async (canvas: HTMLCanvasElement) => {
    const { key, blob } = await encode(canvas)
    images.set(key, blob)
    return key
  }
  const storeTile = async (tile: WallpaperTile) => ({ ...tile, source: await store(tile.source) })
  const storeStickers = (list: WallpaperSticker[]) =>
    Promise.all(list.map(async (item) => ({ ...item, source: await store(item.source) })))

  const [photos, grid, layers, tiles, textureImage] = await Promise.all([
    Promise.all(
      content.photos.map(async ({ preview: _preview, ...photo }) => ({
        ...photo,
        source: await store(photo.source),
        mask: photo.mask && (await store(photo.mask)),
        // 正在抠图时存下的草稿，恢复后重新识别
        maskStatus: photo.mask ? photo.maskStatus : ('none' as const),
      })),
    ),
    storeStickers(content.stickers.grid),
    storeStickers(content.stickers.layers),
    Promise.all(content.tiles.map(storeTile)),
    content.textureImage && storeTile(content.textureImage),
  ])
  const record: DraftRecord = {
    ...content,
    version: VERSION,
    savedAt: Date.now(),
    photos,
    stickers: { grid, layers },
    tiles,
    textureImage,
  }
  // 去掉 Vue 的响应式代理，否则浏览器无法存储
  const plain = JSON.parse(JSON.stringify(record))

  await withDatabase(async (database) => {
    const transaction = database.transaction([STATE, IMAGES], 'readwrite')
    const done = finish(transaction)
    const store = transaction.objectStore(IMAGES)
    const stored = new Set((await settle(store.getAllKeys())).map(String))
    for (const key of stored) if (!images.has(key)) store.delete(key)
    for (const [key, blob] of images) if (!stored.has(key)) store.put(blob, key)
    transaction.objectStore(STATE).put(plain, KEY)
    await done
  })
}

const readRecord = () =>
  withDatabase((database) =>
    settle<DraftRecord | undefined>(database.transaction(STATE).objectStore(STATE).get(KEY)),
  )

/** 有没有能接着做的草稿；太久以前的直接清掉 */
export async function findDraft() {
  const record = await readRecord()
  if (!record) return null
  if (record.version !== VERSION || Date.now() - record.savedAt > KEEP_DAYS * 86_400_000) {
    await clearDraft()
    return null
  }
  return { savedAt: record.savedAt }
}

export const clearDraft = () =>
  withDatabase((database) => {
    const transaction = database.transaction([STATE, IMAGES], 'readwrite')
    transaction.objectStore(STATE).clear()
    transaction.objectStore(IMAGES).clear()
    return finish(transaction)
  })

async function decode(key: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  try {
    const image = await loadImage(url)
    const canvas = createCanvas(image.naturalWidth, image.naturalHeight)
    context2d(canvas).drawImage(image, 0, 0)
    encoded.set(canvas, Promise.resolve({ key, blob }))
    return markRaw(canvas)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function loadDraft(): Promise<DraftContent> {
  const record = await readRecord()
  if (!record) throw new Error('DRAFT_MISSING')
  const canvases = new Map<string, HTMLCanvasElement>()
  // 图层和照片可能共用同一张画布；逐张解码，避免手机内存突然升高
  const restore = async (key: string) => {
    const known = canvases.get(key)
    if (known) return known
    const blob = await withDatabase((database) =>
      settle<Blob | undefined>(database.transaction(IMAGES).objectStore(IMAGES).get(key)),
    )
    if (!blob) throw new Error('DRAFT_IMAGE_MISSING')
    const canvas = await decode(key, blob)
    canvases.set(key, canvas)
    return canvas
  }
  const restoreTile = async (tile: Stored<WallpaperTile>) => ({
    ...tile,
    source: await restore(tile.source!),
  })
  const inOrder = async <T, R>(list: T[], action: (item: T) => Promise<R>) => {
    const result: R[] = []
    for (const item of list) result.push(await action(item))
    return result
  }
  const restoreSticker = async (item: Stored<WallpaperSticker>) =>
    ({ ...item, source: await restore(item.source!) }) as WallpaperSticker

  const photos = await inOrder(record.photos, async (photo) => {
    const source = await restore(photo.source!)
    return {
      ...photo,
      source,
      preview: markRaw(createPreview(source)),
      mask: photo.mask && (await restore(photo.mask)),
    } as WallpaperPhoto
  })
  const { version: _version, savedAt: _savedAt, ...rest } = record
  return {
    ...rest,
    // 旧草稿没有这一项
    pending: record.pending ?? null,
    photos,
    stickers: {
      grid: await inOrder(record.stickers.grid, restoreSticker),
      layers: await inOrder(record.stickers.layers, restoreSticker),
    },
    tiles: await inOrder(record.tiles, restoreTile),
    textureImage: record.textureImage && (await restoreTile(record.textureImage)),
  }
}
