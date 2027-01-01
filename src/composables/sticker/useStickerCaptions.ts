import { computed, markRaw, ref, shallowReactive, watch } from 'vue'

import { createId } from '@/composables/wallpaper/types'
import { layoutCaption, type CaptionLayout } from './caption'
import { CAPTION_COLORS } from './palette'
import { MAX_CAPTIONS, type StickerCaption } from './types'

export const createCaption = (change: Partial<StickerCaption> = {}): StickerCaption => ({
  id: createId('caption'),
  text: '',
  font: 'sans',
  bold: true,
  color: CAPTION_COLORS[0][0],
  stroke: CAPTION_COLORS[0][1],
  strokeWidth: 24,
  size: 17,
  x: 0.5,
  y: 0.88,
  align: 'center',
  rotate: 0,
  vertical: false,
  plate: 'none',
  plateColor: '#ffffff',
  motion: 'none',
  imageId: null,
  fit: 0,
  ...change,
})

const layoutKey = ({ text, font, bold, vertical, imageId }: StickerCaption) =>
  JSON.stringify([text, font, bold, vertical, imageId !== null])

/** 量好每段文字；内容、字体、方向变化时自动重做 */
export function useCaptionLayouts(captions: () => StickerCaption[]) {
  const layouts = shallowReactive(new Map<string, CaptionLayout>())
  const done = new Map<string, string>()
  watch(
    () => captions().map((caption) => [caption, layoutKey(caption)] as const),
    (list) => {
      const ids = new Set(list.map(([{ id }]) => id))
      for (const id of [...done.keys()]) {
        if (ids.has(id)) continue
        done.delete(id)
        layouts.delete(id)
      }
      for (const [caption, key] of list) {
        if (done.get(caption.id) === key) continue
        done.set(caption.id, key)
        void layoutCaption(caption).then((layout) => {
          // 字体下载慢时，只用最后一次的结果
          if (done.get(caption.id) === key) layouts.set(caption.id, markRaw(layout))
        })
      }
    },
    { immediate: true },
  )
  return layouts
}

/** 每段新文字放的高度，避免叠在一起 */
const ROWS = [0.88, 0.14, 0.5, 0.7, 0.32, 0.6]

/** 画面上的几段文字 */
export function useStickerCaptions(first: string) {
  const captions = ref<StickerCaption[]>([createCaption({ text: first })])
  const selectedId = ref(captions.value[0].id)
  /** 自己加的文字；换上去的字由换字窗口增减，不算在上限里 */
  const free = computed(() => captions.value.filter(({ imageId }) => imageId === null))
  const full = computed(() => free.value.length >= MAX_CAPTIONS)
  const layouts = useCaptionLayouts(() => captions.value)

  function add() {
    if (full.value) return
    const last = free.value[free.value.length - 1]
    const row =
      ROWS.find((y) => free.value.every((caption) => Math.abs(caption.y - y) > 0.1)) ?? 0.5
    // 沿用上一段的样式，只换位置
    const caption = createCaption(
      last
        ? { ...last, id: createId('caption'), text: '', x: 0.5, y: row, align: 'center', rotate: 0 }
        : {},
    )
    captions.value.push(caption)
    selectedId.value = caption.id
  }

  function remove(id: string) {
    captions.value = captions.value.filter((caption) => caption.id !== id)
  }

  /** 还是刚打开页面时的样子，没有动过 */
  function dropUntouched() {
    const [caption] = free.value
    if (free.value.length !== 1 || caption.text !== first) return
    if (caption.x === 0.5 && caption.y === ROWS[0] && !caption.rotate) remove(caption.id)
  }

  /** 换字窗口保存后，这张图上的字全部以窗口里的为准 */
  function replaceFor(imageId: string, next: StickerCaption[]) {
    captions.value = [...captions.value.filter((caption) => caption.imageId !== imageId), ...next]
    if (next.length) selectedId.value = next[next.length - 1].id
  }

  /** 图片移除后，换在上面的字也一起去掉 */
  function keepFor(imageIds: string[]) {
    const kept = captions.value.filter(
      ({ imageId }) => imageId === null || imageIds.includes(imageId),
    )
    if (kept.length !== captions.value.length) captions.value = kept
  }

  return {
    captions,
    selectedId,
    full,
    layouts,
    add,
    remove,
    dropUntouched,
    replaceFor,
    keepFor,
  }
}

export type StickerCaptions = ReturnType<typeof useStickerCaptions>
