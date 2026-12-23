import { computed, reactive, ref, type Ref } from 'vue'

import {
  createGhost,
  cutoutPhotos,
  fusionLayers,
  ghostLayers,
  lineupLayers,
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

  /** quiet：不是用户点出来的操作，保留已有的提示 */
  async function run(action: () => Promise<void>, quiet = false) {
    if (working.value) return
    working.value = true
    if (!quiet) options.report(null)
    try {
      await action()
    } finally {
      working.value = false
    }
  }

  /** 抠好图再继续；别处已经在抠这张时等它结束 */
  async function settle(photo: WallpaperPhoto) {
    await options.extract(photo)
    while (photo.maskStatus === 'loading') await new Promise((done) => setTimeout(done, 80))
  }

  /** 确保照片已经抠好图；没有人物时报告原因并返回 false */
  async function ensureSubject(photo: WallpaperPhoto) {
    await settle(photo)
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

  /** 大幅虚影是用来衬托的：放在照片之上、人物和文字之下 */
  const addGhost = () =>
    run(async () => {
      const photo = active.value
      if (!photo) return
      await settle(photo)
      if (options.disposed()) return
      const ghost = createGhost(photo, size.value.width, size.value.height)
      const list = stickers.value
      list.splice(list.map(({ kind }) => kind).lastIndexOf('photo') + 1, 0, ghost)
      activeId.value = ghost.id
    })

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

  const compose = (id: CompositionId, quiet = false) =>
    run(async () => {
      const ids = () => photos.value.map((photo) => photo.id).join()
      let used: string
      do {
        used = ids()
        // 识别到人物后裁切会对准头肩；没有识别到的照片只用来相融、铺底或做虚影
        for (const photo of [...photos.value]) await settle(photo)
        if (options.disposed() || !photos.value.length) return
        // 等待抠图时照片有增减，就把新的也算进去
      } while (used !== ids())

      const { width, height } = size.value
      const list = photos.value
      if (id !== 'fusion' && id !== 'moodboard') {
        const people = cutoutPhotos(list)
        // 个别照片没有识别到人物时跳过它，全都没有才提示
        if (!people.some((photo) => photo.subject)) {
          const failed = people.some((photo) => photo.maskStatus === 'error')
          options.report({ code: failed ? 'mask' : 'no-subject' })
          return
        }
      }
      let composition: Composition
      if (id === 'fusion') composition = fusionLayers(list, width, height)
      else if (id === 'moodboard')
        composition = moodboardLayers(options.renderer(), list, options.tiles.value, width, height)
      else if (id === 'lineup') composition = lineupLayers(options.renderer(), list, width, height)
      else composition = ghostLayers(options.renderer(), list, width, height)

      // 大理石纹是“人物群像”自带的，换成别的构图时一起去掉
      if (composed?.id === 'lineup' && options.settings.texture === 'marble')
        options.settings.texture = 'none'
      stickers.value = composition.layers
      Object.assign(options.settings, composition.settings)
      if (composition.tiles) options.tiles.value = composition.tiles
      activeId.value = null
      composed = { id, key: layersKey() }
    }, quiet)

  /** 刚生成、还没动过的一键构图；照片增减或换了顺序就重新生成，手动改过的不动 */
  let composed: { id: CompositionId; key: string } | null = null
  const layersKey = () =>
    JSON.stringify([
      mode.value,
      lists.layers.map((item) => ({ ...item, source: null })),
      options.settings,
    ])
  function recompose() {
    if (photos.value.length && composed?.key === layersKey()) void compose(composed.id, true)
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
    addGhost,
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
