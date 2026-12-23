import { computed, reactive, ref, type Ref } from 'vue'

import {
  cutoutPhotos,
  fusionLayers,
  ghostLayers,
  lineupLayers,
  lineupPhotos,
  MAX_PEOPLE,
  moodboardLayers,
  type Composition,
  type CompositionId,
} from './compositions'
import { isSamePhoto, printOf, type DesignSlot } from './design'
import type { PhotoEffectRenderer } from './photoEffects'
import { PhotoError } from './photoSource'
import { fillPhotoLayer, fillSubjectLayer } from './placeholder'
import {
  clampSize,
  coverSize,
  createImageSticker,
  createPhotoSticker,
  createSubjectSticker,
  MAX_LAYERS,
  MAX_STICKERS,
  replaceSubject,
} from './stickers'
import { createTextSticker } from './stickerText'
import {
  createId,
  type WallpaperMode,
  type WallpaperPhoto,
  type WallpaperSettings,
  type WallpaperSize,
  type WallpaperSticker,
  type WallpaperTile,
} from './types'

/** 失败原因，由页面换成对应语言的提示 */
export type LayerIssue =
  | { code: 'mask' | 'no-subject' }
  | { code: 'decode' | 'too-large'; name: string }

interface Options {
  mode: Ref<WallpaperMode>
  photos: Ref<WallpaperPhoto[]>
  active: Ref<WallpaperPhoto | undefined>
  size: Ref<WallpaperSize>
  tiles: Ref<WallpaperTile[]>
  settings: WallpaperSettings
  renderer: () => PhotoEffectRenderer
  /** 需要时才真正计算，已有合适的遮罩会直接返回 */
  extract: (photo: WallpaperPhoto) => Promise<unknown>
  report: (issue: LayerIssue | null) => void
  disposed: () => boolean
}

/** 贴图和自由图层的增删、排序；两种模式各有一份列表，切换时互不影响 */
export function useWallpaperLayers(options: Options) {
  const { mode, photos, active, size } = options
  const lists = reactive<Record<WallpaperMode, WallpaperSticker[]>>({ grid: [], layers: [] })
  const stickers = computed({
    get: () => lists[mode.value],
    set: (value) => {
      lists[mode.value] = value
    },
  })
  const activeId = ref<string | null>(null)
  const activeSticker = computed({
    get: () => stickers.value.find((item) => item.id === activeId.value) || null,
    set: (value) => {
      activeId.value = value?.id ?? null
    },
  })
  const working = ref(false)
  /** 正在等抠图、准备填进设计的照片数量 */
  const filling = ref(0)
  const busy = computed(() => working.value || filling.value > 0)
  const full = computed(
    () => stickers.value.length >= (mode.value === 'layers' ? MAX_LAYERS : MAX_STICKERS),
  )

  function place(sticker: WallpaperSticker) {
    stickers.value.push(sticker)
    activeId.value = sticker.id
  }

  async function run(action: () => Promise<void>) {
    if (working.value) return
    working.value = true
    options.report(null)
    try {
      await action()
    } finally {
      working.value = false
    }
  }

  /** 确保照片已经抠好图；没有人物时报告原因并返回 false */
  async function ensureSubject(photo: WallpaperPhoto) {
    await options.extract(photo)
    while (photo.maskStatus === 'loading') await new Promise((done) => setTimeout(done, 80))
    if (options.disposed()) return false
    if (photo.subject) return true
    options.report({ code: photo.maskStatus === 'error' ? 'mask' : 'no-subject' })
    return false
  }

  const addSubject = () =>
    run(async () => {
      const photo = active.value
      if (!photo || !(await ensureSubject(photo))) return
      place(createSubjectSticker(options.renderer(), photo, mode.value))
    })

  const addPhoto = () => {
    if (active.value) place(createPhotoSticker(active.value))
  }

  const addImage = (file: File) =>
    run(async () => {
      try {
        const sticker = await createImageSticker(file)
        if (!options.disposed()) place(sticker)
      } catch (error) {
        const code = error instanceof PhotoError ? error.code : 'decode'
        options.report({ code, name: file.name })
      }
    })

  const addText = (content: string) =>
    run(async () => {
      const sticker = await createTextSticker(content)
      if (!options.disposed()) place(sticker)
    })

  const compose = (id: CompositionId) =>
    run(async () => {
      const { width, height } = size.value
      let composition: Composition
      if (id === 'fusion') {
        // 识别到人物后裁切会对准头肩；没有人物也能照常相融
        for (const photo of photos.value.slice(0, 3)) {
          await options.extract(photo)
        }
        if (options.disposed()) return
        composition = fusionLayers(photos.value, width, height)
      } else if (id === 'moodboard') {
        // 没有识别到人物的照片只用来铺底
        for (const photo of photos.value.slice(0, MAX_PEOPLE)) {
          await options.extract(photo)
        }
        if (options.disposed()) return
        composition = moodboardLayers(
          options.renderer(),
          photos.value,
          options.tiles.value,
          width,
          height,
        )
      } else if (id === 'lineup') {
        const wide = width > height
        const people = lineupPhotos(photos.value, wide)
        for (const photo of new Set([photos.value[0], ...people])) await options.extract(photo)
        if (options.disposed()) return
        // 个别照片没有识别到人物时跳过它，全都没有才提示
        if (!people.some((photo) => photo.subject)) {
          options.report({ code: 'no-subject' })
          return
        }
        composition = lineupLayers(options.renderer(), photos.value, width, height)
      } else {
        for (const photo of new Set([photos.value[0], ...cutoutPhotos(photos.value)])) {
          if (!(await ensureSubject(photo))) return
        }
        composition = ghostLayers(options.renderer(), photos.value, width, height)
      }
      stickers.value = composition.layers
      Object.assign(options.settings, composition.settings)
      if (composition.tiles) options.tiles.value = composition.tiles
      activeId.value = null
      composed = { id, key: layersKey() }
    })

  /** 刚生成、还没动过的一键构图；照片换了顺序就按新顺序重新生成，手动改过的不动 */
  let composed: { id: CompositionId; key: string } | null = null
  const layersKey = () =>
    JSON.stringify([
      mode.value,
      lists.layers.map((item) => ({ ...item, source: null })),
      options.settings,
    ])
  function recompose() {
    if (composed && composed.key === layersKey()) void compose(composed.id)
  }

  function transform(nextSize: number, rotation: number) {
    if (!activeSticker.value) return
    activeSticker.value.size = clampSize(nextSize)
    activeSticker.value.rotation = rotation
  }

  function fill() {
    const sticker = activeSticker.value
    if (!sticker) return
    sticker.x = sticker.y = 0.5
    sticker.rotation = 0
    sticker.size = clampSize(coverSize(sticker, size.value.width, size.value.height))
  }

  function center() {
    if (activeSticker.value) activeSticker.value.x = activeSticker.value.y = 0.5
  }

  /** 正数往上层移，负数往下层移，Infinity 移到最上层 */
  function reorder(step: number, id = activeId.value) {
    const list = stickers.value
    const from = list.findIndex((item) => item.id === id)
    if (from < 0) return
    const to = Math.min(list.length - 1, Math.max(0, from + step))
    if (to !== from) list.splice(to, 0, ...list.splice(from, 1))
  }

  function duplicate() {
    const sticker = activeSticker.value
    if (!sticker || full.value) return
    const copy = {
      ...sticker,
      id: createId('sticker'),
      x: sticker.x + 0.03,
      y: sticker.y + 0.03,
    }
    stickers.value.splice(stickers.value.indexOf(sticker) + 1, 0, copy)
    activeId.value = copy.id
  }

  function remove() {
    stickers.value = stickers.value.filter((item) => item.id !== activeId.value)
    activeId.value = null
  }

  /** 修补抠图后，已经放到画面上的人物也换成新的边缘 */
  function refreshSubject(photo: WallpaperPhoto) {
    if (!photo.subject) return
    const targets = lists[mode.value].filter(
      (item) => item.kind === 'subject' && item.photoId === photo.id && !item.slot,
    )
    if (!targets.length) return
    const next = createSubjectSticker(options.renderer(), photo, mode.value)
    for (const item of targets) replaceSubject(item, next, size.value.width, size.value.height)
  }

  /** 等着用这张照片的占位图层；抠图要等几秒，期间可能被撤销或删除，每次都重新找 */
  const waiting = (id: string) =>
    (['grid', 'layers'] as const).flatMap((own) =>
      lists[own]
        .filter((item) => item.slot && item.photoId === id && item.kind !== 'image')
        .map((item) => ({ item, own })),
    )

  /** 照片放进设计的某个位置后，把用到它的占位图层换成真正的图 */
  async function fillSlot(id: string, slot: DesignSlot | null) {
    const find = () => (options.disposed() ? undefined : photos.value.find((it) => it.id === id))
    const photo = find()
    if (!photo || !waiting(id).length) return
    const same = Boolean(slot && isSamePhoto(slot.print, printOf(photo)))
    filling.value += 1
    try {
      const needsSubject = waiting(id).some(({ item }) => item.kind === 'subject')
      if (needsSubject || (slot?.masked && !same)) {
        await options.extract(photo)
        while (photo.maskStatus === 'loading') await new Promise((done) => setTimeout(done, 80))
      }
      if (find() !== photo) return
      for (const { item, own } of waiting(id)) {
        if (item.kind === 'photo') fillPhotoLayer(item, photo, same)
        else if (photo.subject) fillSubjectLayer(item, options.renderer(), photo, own, size.value)
        else options.report({ code: photo.maskStatus === 'error' ? 'mask' : 'no-subject' })
      }
    } finally {
      filling.value -= 1
    }
  }

  /** 设计里另外上传的素材；复制出来的几层一起换 */
  async function fillImage(slot: string, file: File) {
    options.report(null)
    try {
      const { source } = await createImageSticker(file)
      if (options.disposed()) return
      for (const item of [...lists.grid, ...lists.layers]) {
        if (item.slot === slot) Object.assign(item, { source, name: file.name, slot: null })
      }
    } catch (error) {
      const code = error instanceof PhotoError ? error.code : 'decode'
      options.report({ code, name: file.name })
    }
  }

  return {
    lists,
    stickers,
    activeId,
    activeSticker,
    busy,
    full,
    addSubject,
    addPhoto,
    addImage,
    addText,
    compose,
    recompose,
    transform,
    fill,
    center,
    reorder,
    duplicate,
    remove,
    refreshSubject,
    fillSlot,
    fillImage,
  }
}
