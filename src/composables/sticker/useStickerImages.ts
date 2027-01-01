import { computed, markRaw, ref } from 'vue'

import { loadImage, PhotoError, scaledCopy } from '@/composables/wallpaper/photoSource'
import { createId, type WallpaperRect } from '@/composables/wallpaper/types'
import { extractBy, type CutoutChoice, type CutoutIssue, type CutoutMethod } from './cutoutMethods'
import { tightenMask } from './tightenMask'
import type { TextPatch } from './textPatch'
import type { StickerMotion } from './timeline'
import { createPlacement, MAX_IMAGES, type StickerPlacement } from './types'

/** 保留原图比例的静态图最大到这么大；截图太小字会糊 */
const IMAGE_EDGE = 1600

interface ImageCut {
  mask: HTMLCanvasElement
  subject: WallpaperRect
}

export interface StickerImage {
  id: string
  name: string
  /** 字段名和壁纸照片一致，可以直接用同一个抠图修补窗口 */
  preview: HTMLCanvasElement
  mask: HTMLCanvasElement | null
  subject: WallpaperRect | null
  /** 换字时盖掉的地方，以及盖好之后的画面 */
  patches: TextPatch[]
  patched: HTMLCanvasElement | null
  cutout: boolean
  method: CutoutMethod
  /** 两种抠图的结果都留着，来回切换对比时不用重算；手动修补算在当前的方式里 */
  cuts: Partial<Record<CutoutMethod, ImageCut>>
  status: 'idle' | 'cutting' | 'downloading'
  /** 下载模型的进度 */
  percent: number
  issue: CutoutIssue | null
  placement: StickerPlacement
}

export type ImageIssue = 'decode' | 'too-large' | 'too-many'

/** 图片素材：一张图加动效，或多张图轮播 */
export function useStickerImages() {
  const images = ref<StickerImage[]>([])
  const selectedId = ref('')
  const issue = ref<ImageIssue | null>(null)
  const loading = ref(false)
  const motion = ref<StickerMotion>('none')
  /** 多张图时每张停留的秒数 */
  const interval = ref(0.4)
  const selected = computed(
    () => images.value.find((image) => image.id === selectedId.value) ?? images.value[0] ?? null,
  )
  /** 每种方式同一时间只抠一张。快速的不用等精细的 */
  const queues: Record<CutoutMethod, Promise<unknown>> = {
    fast: Promise.resolve(),
    fine: Promise.resolve(),
  }
  const waiting = new Set<string>()

  async function add(files: File[]) {
    issue.value = null
    const room = MAX_IMAGES - images.value.length
    if (files.length > room) issue.value = 'too-many'
    loading.value = true
    try {
      for (const file of files.slice(0, Math.max(0, room))) {
        const url = URL.createObjectURL(file)
        try {
          const source = await loadImage(url)
          const preview = scaledCopy(source, source.naturalWidth, source.naturalHeight, IMAGE_EDGE)
          source.src = ''
          const image: StickerImage = {
            id: createId('sticker'),
            name: file.name,
            preview: markRaw(preview),
            mask: null,
            subject: null,
            patches: [],
            patched: null,
            cutout: false,
            method: 'fast',
            cuts: {},
            status: 'idle',
            percent: 0,
            issue: null,
            placement: createPlacement(),
          }
          images.value.push(image)
          selectedId.value = image.id
        } catch (error) {
          issue.value = error instanceof PhotoError ? error.code : 'decode'
        } finally {
          URL.revokeObjectURL(url)
        }
      }
    } finally {
      loading.value = false
    }
  }

  function setCutout(image: StickerImage, choice: CutoutChoice) {
    const on = choice !== 'off'
    // 换一种抠法时人物还在原来的位置，只有开关时才重新摆放
    if (on !== image.cutout) Object.assign(image.placement, createPlacement())
    image.cutout = on
    image.issue = null
    if (on) image.method = choice
    request(image)
  }

  /** 这张图现在要用的那种结果还在算 */
  const wants = (image: StickerImage, method: CutoutMethod) =>
    image.cutout && image.method === method && images.value.includes(image)

  function request(image: StickerImage) {
    const { method } = image
    const ready = image.cuts[method]
    image.status = 'idle'
    if (!image.cutout) return
    if (ready) {
      Object.assign(image, ready)
      return
    }
    // 算好之前先用另一种方式的结果
    image.status = 'cutting'
    const key = `${image.id}:${method}`
    if (waiting.has(key)) return
    waiting.add(key)
    queues[method] = queues[method].then(async () => {
      // 排队的时候又改了主意
      if (wants(image, method)) await cut(image, method)
      waiting.delete(key)
    })
  }

  async function cut(image: StickerImage, method: CutoutMethod) {
    try {
      const { mask, subject } = await extractBy(method, image.preview, (percent) => {
        if (!wants(image, method)) return
        image.status = percent === null ? 'cutting' : 'downloading'
        image.percent = percent ?? 0
      })
      if (!images.value.includes(image)) return
      if (subject) {
        tightenMask(mask)
        // 抠的过程中手动修补过，以修补的为准
        image.cuts[method] ??= { mask: markRaw(mask), subject }
      }
      if (!wants(image, method)) return
      if (!subject) {
        image.cutout = false
        image.issue = 'no-person'
      }
      request(image)
    } catch (error) {
      console.error(`sticker ${method} cutout failed`, error)
      if (!wants(image, method)) return
      if (method === 'fine') image.method = 'fast'
      else image.cutout = false
      request(image)
      image.issue = method === 'fine' ? 'fine' : 'cutout'
    }
  }

  /** 手动修补后的遮罩；没抠出人物的图片也可以从头涂 */
  async function saveMask(image: StickerImage, mask: HTMLCanvasElement) {
    const { measureSubject } = await import('@/composables/wallpaper/subjectMask')
    const subject = measureSubject(mask)
    image.issue = null
    if (subject) image.cuts[image.method] = { mask: markRaw(mask), subject }
    else delete image.cuts[image.method]
    image.mask = markRaw(mask)
    image.subject = subject
    image.cutout = true
    image.status = 'idle'
  }

  function savePatches(
    image: StickerImage,
    patches: TextPatch[],
    patched: HTMLCanvasElement | null,
  ) {
    if (image.patched) image.patched.width = image.patched.height = 0
    image.patches = patches
    image.patched = patched && markRaw(patched)
  }

  function release(image: StickerImage) {
    const masks = Object.values(image.cuts).map((item) => item.mask)
    for (const canvas of [image.preview, image.mask, image.patched, ...masks]) {
      if (canvas) canvas.width = canvas.height = 0
    }
  }

  function remove(id: string) {
    const index = images.value.findIndex((image) => image.id === id)
    if (index < 0) return
    const [image] = images.value.splice(index, 1)
    if (selectedId.value === id) {
      selectedId.value = (images.value[index] ?? images.value[index - 1])?.id ?? ''
    }
    issue.value = null
    release(image)
  }

  function move(id: string, step: -1 | 1) {
    const index = images.value.findIndex((image) => image.id === id)
    const target = index + step
    if (index < 0 || target < 0 || target >= images.value.length) return
    const [image] = images.value.splice(index, 1)
    images.value.splice(target, 0, image)
  }

  function dispose() {
    images.value.forEach(release)
    images.value = []
  }

  return {
    images,
    selectedId,
    selected,
    issue,
    loading,
    motion,
    interval,
    add,
    setCutout,
    saveMask,
    savePatches,
    remove,
    move,
    dispose,
  }
}

export type StickerImages = ReturnType<typeof useStickerImages>
