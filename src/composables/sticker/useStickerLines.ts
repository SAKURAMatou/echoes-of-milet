import { computed, markRaw, reactive, ref, shallowRef } from 'vue'

import {
  context2d,
  createCanvas,
  loadImage,
  PhotoError,
  scaledCopy,
} from '@/composables/wallpaper/photoSource'
import { createId } from '@/composables/wallpaper/types'
import { drawCaption } from './caption'
import { toBlob } from './exportSticker'
import { DEFAULT_BAND, layoutLines, linesWidth, type LineBand } from './lineStrips'
import { drawMark } from './renderSticker'
import type { StickerCaption } from './types'
import { createCaption, useCaptionLayouts } from './useStickerCaptions'
import type { ImageIssue } from './useStickerImages'

export const MAX_SHOTS = 12
const SHOT_EDGE = 1600
const JPEG_QUALITY = 0.92

export interface LineShot {
  id: string
  source: HTMLCanvasElement
  width: number
  height: number
  /** 自己写的台词；画面里已经有字幕时留空 */
  caption: StickerCaption
}

/** 台词的样式，所有画面共用 */
export interface LineStyle {
  color: string
  stroke: string
  /** 占台词那一条高度的百分比 */
  size: number
}

/** 台词拼图的素材和设置 */
export function useStickerLines() {
  const shots = ref<LineShot[]>([])
  const selectedId = ref('')
  const issue = ref<ImageIssue | null>(null)
  const loading = ref(false)
  const band = shallowRef<LineBand>(DEFAULT_BAND)
  const style = reactive<LineStyle>({ color: '#ffffff', stroke: '#1a2c50', size: 46 })
  /** 取画面用的视频，本机文件的临时地址 */
  const url = ref('')
  const selected = computed(
    () => shots.value.find((shot) => shot.id === selectedId.value) ?? shots.value[0] ?? null,
  )
  const room = computed(() => MAX_SHOTS - shots.value.length)
  const written = computed(() => shots.value.some(({ caption }) => caption.text.trim()))
  const layouts = useCaptionLayouts(() => shots.value.map(({ caption }) => caption))

  /** 画面归这里管，不用时释放 */
  function addShots(sources: HTMLCanvasElement[]) {
    for (const source of sources) {
      if (room.value <= 0) {
        issue.value = 'too-many'
        source.width = source.height = 0
        continue
      }
      const shot: LineShot = {
        id: createId('shot'),
        source: markRaw(source),
        width: source.width,
        height: source.height,
        caption: createCaption({ y: 0.5 }),
      }
      shots.value.push(shot)
      selectedId.value = shot.id
    }
  }

  async function add(files: File[]) {
    issue.value = null
    loading.value = true
    try {
      for (const file of files) {
        if (room.value <= 0) {
          issue.value = 'too-many'
          break
        }
        const address = URL.createObjectURL(file)
        try {
          const source = await loadImage(address)
          addShots([scaledCopy(source, source.naturalWidth, source.naturalHeight, SHOT_EDGE)])
          source.src = ''
        } catch (error) {
          issue.value = error instanceof PhotoError ? error.code : 'decode'
        } finally {
          URL.revokeObjectURL(address)
        }
      }
    } finally {
      loading.value = false
    }
  }

  function openVideo(file: File) {
    if (url.value) URL.revokeObjectURL(url.value)
    url.value = URL.createObjectURL(file)
  }

  const release = ({ source }: LineShot) => (source.width = source.height = 0)

  function remove(id: string) {
    const index = shots.value.findIndex((shot) => shot.id === id)
    if (index < 0) return
    const [shot] = shots.value.splice(index, 1)
    if (selectedId.value === id) {
      selectedId.value = (shots.value[index] ?? shots.value[index - 1])?.id ?? ''
    }
    issue.value = null
    release(shot)
  }

  function move(id: string, step: -1 | 1) {
    const index = shots.value.findIndex((shot) => shot.id === id)
    const target = index + step
    if (index < 0 || target < 0 || target >= shots.value.length) return
    const [shot] = shots.value.splice(index, 1)
    shots.value.splice(target, 0, shot)
  }

  /** 把长图画到 canvas 上；width 不给时用成品的宽度 */
  function draw(canvas: HTMLCanvasElement, mark: string, width?: number) {
    const list = shots.value
    const wide = width ?? linesWidth(list, band.value)
    const { slices, height } = layoutLines(list, band.value, wide)
    canvas.width = wide
    canvas.height = height
    const context = context2d(canvas)
    context.imageSmoothingQuality = 'high'
    slices.forEach((slice, index) => {
      const { source, width: full, caption } = list[index]
      context.drawImage(source, 0, slice.from, full, slice.length, 0, slice.y, wide, slice.height)
      const layout = layouts.get(caption.id)
      if (!layout) return
      const area = { x: 0, y: slice.bandY, width: wide, height: slice.bandHeight }
      drawCaption(context, 1, { ...caption, ...style, strokeWidth: 20 }, layout, area)
    })
    if (mark) drawMark(context, mark, wide, height)
  }

  async function exportLines(mark: string) {
    const canvas = createCanvas(1, 1)
    draw(canvas, mark)
    const size = { width: canvas.width, height: canvas.height }
    const blob = await toBlob(canvas, 'image/jpeg', JPEG_QUALITY)
    canvas.width = canvas.height = 0
    return { blob, size }
  }

  function dispose() {
    shots.value.forEach(release)
    shots.value = []
    if (url.value) URL.revokeObjectURL(url.value)
    url.value = ''
  }

  return {
    shots,
    selectedId,
    selected,
    issue,
    loading,
    band,
    style,
    url,
    room,
    written,
    layouts,
    add,
    addShots,
    openVideo,
    remove,
    move,
    draw,
    exportLines,
    dispose,
  }
}

export type StickerLines = ReturnType<typeof useStickerLines>
