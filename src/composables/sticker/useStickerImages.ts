import { computed, markRaw, ref } from 'vue'

import { loadImage, PhotoError, scaledCopy } from '@/composables/wallpaper/photoSource'
import { createId, type WallpaperRect } from '@/composables/wallpaper/types'
import { tightenMask } from './tightenMask'
import type { StickerMotion } from './timeline'
import { createPlacement, MAX_IMAGES, type StickerPlacement } from './types'

/** 成品最大 512，留出放大取景的余地 */
const IMAGE_EDGE = 1080

export interface StickerImage {
  id: string
  name: string
  /** 字段名和壁纸照片一致，可以直接用同一个抠图修补窗口 */
  preview: HTMLCanvasElement
  mask: HTMLCanvasElement | null
  subject: WallpaperRect | null
  cutout: boolean
  status: 'idle' | 'cutting'
  issue: 'no-person' | 'cutout' | null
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
  /** 同一时间只抠一张 */
  let queue: Promise<unknown> = Promise.resolve()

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
            cutout: false,
            status: 'idle',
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

  function setCutout(image: StickerImage, on: boolean) {
    image.cutout = on
    image.issue = null
    Object.assign(image.placement, createPlacement())
    if (!on || image.mask || image.status === 'cutting') return
    image.status = 'cutting'
    queue = queue.then(async () => {
      try {
        const { extractSubject } = await import('@/composables/wallpaper/subjectMask')
        if (!images.value.includes(image)) return
        const { mask, subject } = await extractSubject(image.preview)
        if (subject) {
          tightenMask(mask)
          image.mask = markRaw(mask)
          image.subject = subject
        } else {
          image.cutout = false
          image.issue = 'no-person'
        }
      } catch (error) {
        console.error('sticker cutout failed', error)
        image.cutout = false
        image.issue = 'cutout'
      } finally {
        image.status = 'idle'
      }
    })
  }

  /** 手动修补后的遮罩；没抠出人物的图片也可以从头涂 */
  async function saveMask(image: StickerImage, mask: HTMLCanvasElement) {
    const { measureSubject } = await import('@/composables/wallpaper/subjectMask')
    image.mask = markRaw(mask)
    image.subject = measureSubject(mask)
    image.cutout = true
    image.issue = null
  }

  function release(image: StickerImage) {
    for (const canvas of [image.preview, image.mask]) {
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
    remove,
    move,
    dispose,
  }
}

export type StickerImages = ReturnType<typeof useStickerImages>
