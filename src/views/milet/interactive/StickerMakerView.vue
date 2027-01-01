<template>
  <article
    class="px-4 py-6 text-echo-text sm:px-6 lg:px-8 lg:py-9"
    @dragover.prevent="dropping = true"
    @dragleave.self="dropping = false"
    @drop.prevent="onDrop"
  >
    <header class="mb-6">
      <EchoRoomBack section="sticker" />
      <h1
        class="mt-3 font-serif text-[clamp(1.9rem,5vw,2.9rem)] leading-tight text-echo-text-strong"
      >
        {{ text.title }}
      </h1>
      <p class="mt-2 max-w-[640px] text-[0.92rem] leading-[1.8] text-echo-muted">{{ text.lead }}</p>
    </header>

    <div class="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
      <!-- 手机上预览和保存按钮左右并排，固定在顶部，调整选项时一直看得到效果 -->
      <section
        class="z-10 gap-3 max-lg:sticky max-lg:top-16 max-lg:-mx-4 max-lg:grid max-lg:grid-cols-2 max-lg:border-b max-lg:border-echo-line-soft max-lg:bg-white max-lg:px-4 max-lg:py-3 sm:max-lg:-mx-6 sm:max-lg:grid-cols-[16rem_1fr] sm:max-lg:px-6 md:max-lg:top-0 lg:sticky lg:top-6"
      >
        <StickerLinesStage v-if="mode === 'lines'" :source="lines" :mark="mark" />
        <StickerStage
          v-else
          v-model:current="current"
          :frames="frames"
          :look="look"
          :layouts="layouts"
          :shape="shape"
          :selected-id="texts.selectedId.value"
          :backdrop="backdrop"
          @move="(dx, dy) => movePlacement(placement, dx, dy)"
          @zoom="(factor, point) => zoomPlacement(placement, factor, point, shape)"
          @select="texts.selectedId.value = $event"
          @move-caption="moveCaption"
        >
          <p
            v-if="stageNote"
            class="pointer-events-none absolute inset-0 grid place-items-center bg-white/70 p-4 text-center text-[0.86rem] font-bold text-echo-teal-deep"
            role="status"
          >
            {{ stageNote }}
          </p>
        </StickerStage>
        <div class="grid content-start gap-2.5 lg:mt-3">
          <template v-if="mode !== 'lines'">
            <WallpaperSegmented
              v-model="backdrop"
              :label="text.stage.backdrop"
              :items="backdropItems"
            />
            <WallpaperSegmented v-model="format" :label="text.format" :items="formatItems" />
          </template>
          <p class="text-[0.76rem] leading-snug text-echo-muted">{{ sizeNote }}</p>
          <EchoButton track="sky" :disabled="!canSave" class="w-full" @click="save">
            {{ saving ? text.saving : mode === 'lines' ? text.lines.save : text.save }}
          </EchoButton>
          <p v-if="saveFailed" role="alert" class="text-[0.82rem] font-bold text-echo-rose">
            {{ text.failed }}
          </p>
        </div>
      </section>

      <div class="grid min-w-0 gap-7">
        <section>
          <h2 :class="HEADING">{{ text.sections.source }}</h2>
          <WallpaperSegmented
            v-model="mode"
            :label="text.modeLabel"
            :items="modeItems"
            class="mb-4"
          />
          <StickerJeanPanel
            v-show="mode === 'jean'"
            :action="action"
            :failed="jeanFailed"
            @select="selectAction"
          />
          <StickerImagePanel
            v-show="mode === 'image'"
            :source="images"
            @choose="imageInput?.click()"
            @repair="repairing = images.selected.value"
            @rewrite="rewriting = images.selected.value"
          />
          <StickerVideoPanel
            v-show="mode === 'video'"
            :source="video"
            @choose="videoInput?.click()"
            @clip="trimming = true"
            @crop="cropping = true"
          />
          <StickerLinesPanel
            v-if="mode === 'lines'"
            :source="lines"
            :has-video="shotUrl !== ''"
            @pick="picking = true"
            @choose-video="videoInput?.click()"
            @choose-images="imageInput?.click()"
          />
        </section>
        <section
          v-if="mode === 'lines' && lines.shots.value.length"
          class="border-t border-echo-line-soft pt-6"
        >
          <h2 :class="HEADING">{{ text.sections.lines }}</h2>
          <StickerLinesText :source="lines"
            ><StickerMarkToggle v-model="marked"
          /></StickerLinesText>
        </section>
        <template v-if="mode !== 'lines'">
          <section class="border-t border-echo-line-soft pt-6">
            <h2 :class="HEADING">{{ text.sections.caption }}</h2>
            <StickerCaptionPanel :source="texts" :captions="captions" @arrange="arrangeCaption" />
          </section>
          <section class="border-t border-echo-line-soft pt-6">
            <h2 :class="HEADING">{{ text.sections.look }}</h2>
            <StickerLookPanel
              v-model:ratio="ratio"
              :look="settings"
              :placement="placement"
              :ratio-ready="nativeSize !== null"
              @reset="resetPlacement"
            >
              <StickerMarkToggle v-if="rewritten" v-model="marked" />
            </StickerLookPanel>
          </section>
        </template>
        <p
          class="border-t border-echo-line-soft pt-4 text-[0.78rem] leading-relaxed text-echo-muted"
        >
          {{ text.notice }}
        </p>
      </div>
    </div>

    <input ref="imageInput" type="file" accept="image/*" multiple hidden @change="onChoose" />
    <input ref="videoInput" type="file" accept="video/*" hidden @change="onChoose" />

    <WallpaperMaskEditor
      v-if="repairing"
      :photo="repairing"
      @close="repairing = null"
      @save="onMaskSaved"
    />
    <StickerClipEditor
      v-if="trimming"
      :url="video.url.value"
      :initial="{ start: video.start.value, length: video.length.value }"
      :limits="video.limits.value"
      @close="trimming = false"
      @save="onClipSaved"
    />
    <StickerCropEditor
      v-if="cropping"
      :url="video.url.value"
      :frame="video.frame.value"
      :crop="video.crop.value"
      :start="video.start.value"
      :length="video.length.value"
      @close="cropping = false"
      @save="onCropSaved"
    />
    <StickerRewriteEditor
      v-if="rewriting"
      :image="rewriting"
      :captions="texts.captions.value.filter(({ imageId }) => imageId === rewriting?.id)"
      @close="rewriting = null"
      @save="onRewritten"
    />
    <StickerShotPicker
      v-if="picking"
      :url="shotUrl"
      :room="lines.room.value"
      @close="picking = false"
      @save="onPicked"
    />
    <StickerResult
      v-if="result"
      :result="result"
      :text="resultText"
      :size="resultSize.width"
      :height="resultSize.height"
      @close="result = null"
    />
  </article>
</template>

<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
  watch,
} from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import EchoRoomBack from '@/components/milet/interactive/EchoRoomBack.vue'
import StickerCaptionPanel from '@/components/milet/sticker/StickerCaptionPanel.vue'
import StickerImagePanel from '@/components/milet/sticker/StickerImagePanel.vue'
import StickerJeanPanel from '@/components/milet/sticker/StickerJeanPanel.vue'
import StickerLinesPanel from '@/components/milet/sticker/StickerLinesPanel.vue'
import StickerLinesStage from '@/components/milet/sticker/StickerLinesStage.vue'
import StickerLinesText from '@/components/milet/sticker/StickerLinesText.vue'
import StickerLookPanel from '@/components/milet/sticker/StickerLookPanel.vue'
import StickerMarkToggle from '@/components/milet/sticker/StickerMarkToggle.vue'
import StickerResult, { type StickerOutput } from '@/components/milet/sticker/StickerResult.vue'
import StickerStage from '@/components/milet/sticker/StickerStage.vue'
import StickerVideoPanel from '@/components/milet/sticker/StickerVideoPanel.vue'
import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { anchorAt, hasText, placeCaption } from '@/composables/sticker/caption'
import type { Clip } from '@/composables/sticker/clipRange'
import { exportGif, exportStill, outputSize } from '@/composables/sticker/exportSticker'
import { movePlacement, shapeOf, zoomPlacement } from '@/composables/sticker/framing'
import { jeanBounds, loadJeanFrames, type JeanAction } from '@/composables/sticker/jeanFrames'
import { layoutLines, linesWidth } from '@/composables/sticker/lineStrips'
import { areaOf } from '@/composables/sticker/renderSticker'
import { motionLength, weaveSteps } from '@/composables/sticker/textMotion'
import { releaseFine } from '@/composables/sticker/cutoutMethods'
import type { TextPatch } from '@/composables/sticker/textPatch'
import { motionPoses, pingPong, STILL } from '@/composables/sticker/timeline'
import {
  createPlacement,
  SQUARE,
  VIDEO_FPS,
  type StickerCaption,
  type StickerFrame,
  type StickerLook,
  type StickerMode,
  type StickerPicture,
  type StickerRatio,
} from '@/composables/sticker/types'
import { useStickerCaptions } from '@/composables/sticker/useStickerCaptions'
import { useStickerImages, type StickerImage } from '@/composables/sticker/useStickerImages'
import { useStickerLines } from '@/composables/sticker/useStickerLines'
import { useStickerVideo } from '@/composables/sticker/useStickerVideo'
import type { WallpaperRect } from '@/composables/wallpaper/types'

const WallpaperMaskEditor = defineAsyncComponent(
  () => import('@/components/milet/wallpaper/WallpaperMaskEditor.vue'),
)

const StickerClipEditor = defineAsyncComponent(
  () => import('@/components/milet/sticker/StickerClipEditor.vue'),
)
const StickerCropEditor = defineAsyncComponent(
  () => import('@/components/milet/sticker/StickerCropEditor.vue'),
)

const StickerRewriteEditor = defineAsyncComponent(
  () => import('@/components/milet/sticker/StickerRewriteEditor.vue'),
)
const StickerShotPicker = defineAsyncComponent(
  () => import('@/components/milet/sticker/StickerShotPicker.vue'),
)

const HEADING = 'mb-3 font-serif text-[1.25rem] text-echo-text-strong'

const text = useStickerText()

/* ---------- 素材 ---------- */

const mode = ref<StickerMode>('jean')
const images = useStickerImages()
const video = useStickerVideo()
const lines = useStickerLines()
const texts = useStickerCaptions(text.value.caption.phrases[0])

const action = ref<JeanAction>('happy')
const jeanFailed = ref(false)
const jeanFrames = shallowRef<{ picture: StickerPicture; delay: number }[]>([])
const jeanRect = shallowRef<WallpaperRect | null>(null)
const jeanPlacement = reactive(createPlacement())

async function selectAction(next: JeanAction) {
  action.value = next
  jeanFailed.value = false
  try {
    const loaded = await loadJeanFrames(next)
    // 等加载时又换了别的动作
    if (action.value !== next) return
    jeanRect.value = jeanBounds(loaded.map(({ picture }) => picture))
    jeanFrames.value = loaded
  } catch {
    if (action.value === next) jeanFailed.value = true
  }
}

const imageInput = ref<HTMLInputElement | null>(null)
const videoInput = ref<HTMLInputElement | null>(null)
const dropping = ref(false)

/** 选择、拖放、粘贴都走这里；图片和视频混在一起时以视频为准 */
function takeFiles(files: File[]) {
  const clip = files.find((file) => file.type.startsWith('video/'))
  const pictures = files.filter((file) => file.type.startsWith('image/'))
  if (mode.value === 'lines') {
    if (clip) {
      lines.openVideo(clip)
      picking.value = true
    } else if (pictures.length) void lines.add(pictures)
    return
  }
  if (clip) {
    mode.value = 'video'
    void video.open(clip)
  } else if (pictures.length) {
    mode.value = 'image'
    void images.add(pictures)
  }
}

function onChoose(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files ?? [])]
  // 清空后再次选择同一个文件也会触发
  input.value = ''
  takeFiles(files)
}

function onDrop(event: DragEvent) {
  dropping.value = false
  takeFiles([...(event.dataTransfer?.files ?? [])])
}

function onPaste(event: ClipboardEvent) {
  takeFiles([...(event.clipboardData?.files ?? [])])
}

const repairing = shallowRef<StickerImage | null>(null)

function onMaskSaved(mask: HTMLCanvasElement) {
  if (repairing.value) void images.saveMask(repairing.value, mask)
  repairing.value = null
}

const rewriting = shallowRef<StickerImage | null>(null)

function onRewritten(
  patches: TextPatch[],
  next: StickerCaption[],
  patched: HTMLCanvasElement | null,
) {
  const image = rewriting.value
  rewriting.value = null
  if (!image) return
  // 第一次换字：截图通常要完整保留，默认的那句话也用不上
  if (patches.length && !images.images.value.some((item) => item.patches.length)) {
    ratio.value = 'original'
    texts.dropUntouched()
    if (imageFrames.value.length === 1) format.value = 'png'
  }
  images.savePatches(image, patches, patched)
  texts.replaceFor(image.id, next)
}
watch(
  () => images.images.value.map(({ id }) => id),
  (ids) => texts.keepFor(ids),
)

const picking = ref(false)
/** 已经在“视频”里选过的视频可以直接用 */
const shotUrl = computed(() => lines.url.value || video.url.value)

function onPicked(sources: HTMLCanvasElement[]) {
  picking.value = false
  lines.addShots(sources)
}

const trimming = ref(false)
const cropping = ref(false)

function onClipSaved(clip: Clip) {
  trimming.value = false
  video.setClip(clip)
}

function onCropSaved(crop: WallpaperRect | null) {
  cropping.value = false
  video.setCrop(crop)
}

/* ---------- 画面 ---------- */

const settings = reactive<Omit<StickerLook, 'captions' | 'mark'>>({
  background: null,
  outline: 12,
  outlineColor: '#ffffff',
})
const { layouts } = texts
/** 当前素材上看得到的文字；换上去的字只属于它那张图 */
const captions = computed(() =>
  texts.captions.value.filter(({ imageId }) => imageId === null || mode.value === 'image'),
)
const rewritten = computed(() => captions.value.some(({ imageId }) => imageId !== null))
/** 换过字、写过台词的图，默认在角落标明是自制的 */
const marked = ref(true)
const mark = computed(() => {
  const needed = mode.value === 'lines' ? lines.written.value : rewritten.value
  return needed && marked.value ? text.value.look.markText : ''
})
const look = computed<StickerLook>(() => ({
  ...settings,
  captions: captions.value,
  mark: mark.value,
}))

const ratio = ref<StickerRatio>('square')
/** 素材原来的尺寸；Jean 没有这个选项 */
const nativeSize = computed(() => {
  if (mode.value === 'image') return images.images.value[0]?.preview ?? null
  return (mode.value === 'video' && video.pictures.value[0]) || null
})
const outline = computed(() => {
  const native = ratio.value === 'original' ? nativeSize.value : null
  return native
    ? { shape: shapeOf(native.width, native.height), ratio: 'original' as const }
    : { shape: SQUARE, ratio: 'square' as const }
})
const shape = computed(() => outline.value.shape)

const imageFrames = computed<StickerFrame[]>(() => {
  const list = images.images.value
  const frameOf = (image: StickerImage) => {
    const cut = image.cutout && image.mask !== null
    return {
      picture: {
        source: image.patched ?? image.preview,
        x: 0,
        y: 0,
        width: image.preview.width,
        height: image.preview.height,
        mask: cut ? image.mask : null,
      },
      fit: cut ? ('subject' as const) : ('cover' as const),
      subject: image.subject,
      placement: image.placement,
      imageId: image.id,
    }
  }
  if (list.length === 1) {
    const base = frameOf(list[0])
    return motionPoses(images.motion.value, base.fit === 'cover').map((step) => ({
      ...base,
      ...step,
    }))
  }
  return list.map((image) => ({
    ...frameOf(image),
    pose: STILL,
    delay: images.interval.value * 1000,
  }))
})

const videoFrames = computed<StickerFrame[]>(() => {
  const list = video.pictures.value
  const cut = video.cutout.value && Boolean(list[0]?.mask)
  const delay = 1000 / VIDEO_FPS / Number(video.speed.value)
  // 框选过的画面完整显示，不再自动裁成方形
  const whole = video.crop.value ? ('contain' as const) : ('cover' as const)
  const steps = list.map((picture) => ({
    picture: cut ? picture : { ...picture, mask: null },
    delay,
    pose: STILL,
    fit: cut ? ('subject' as const) : whole,
    subject: video.subject.value,
    placement: video.placement,
  }))
  return video.boomerang.value ? pingPong(steps) : steps
})

const sourceFrames = computed<StickerFrame[]>(() => {
  if (mode.value === 'lines') return []
  if (mode.value === 'image') return imageFrames.value
  if (mode.value === 'video') return videoFrames.value
  return jeanFrames.value.map((step) => ({
    ...step,
    pose: STILL,
    fit: 'subject',
    subject: jeanRect.value,
    placement: jeanPlacement,
  }))
})
const format = ref<'gif' | 'png'>('gif')
/** 动图里编进文字的动效；静态图不需要 */
const frames = computed<StickerFrame[]>(() => {
  const list = sourceFrames.value
  if (format.value === 'png') return list
  const need = Math.max(
    0,
    ...captions.value.map(({ id, motion }) => motionLength(motion, layouts.get(id)?.letters ?? 0)),
  )
  if (!need) return list
  return weaveSteps(
    list.map(({ delay }) => delay),
    need,
  ).map(({ index, delay, clock }) => ({ ...list[index], delay, clock }))
})
const current = ref(0)

/** 当前素材的位置；图片每张各有一份 */
const placement = computed(() => {
  if (mode.value === 'image') return images.selected.value?.placement ?? jeanPlacement
  return mode.value === 'video' ? video.placement : jeanPlacement
})

/** 文字此刻的位置，以及它可以放的范围 */
function locateCaption(caption: StickerCaption) {
  const layout = layouts.get(caption.id)
  const frame =
    caption.imageId === null
      ? sourceFrames.value[0]
      : sourceFrames.value.find(({ imageId }) => imageId === caption.imageId)
  if (!frame || !hasText(layout)) return null
  const area = areaOf(caption, frame, shape.value)
  return { area, place: placeCaption(caption, layout, area) }
}

function moveCaption(id: string, dx: number, dy: number) {
  const caption = captions.value.find((item) => item.id === id)
  const found = caption && locateCaption(caption)
  if (!found) return
  // 从实际显示的位置算起，拖到边上再往回拖时立刻跟手
  const center = { x: found.place.x + dx, y: found.place.y + dy }
  Object.assign(caption, anchorAt(caption, found.place, found.area, center))
}

/** 换对齐或横竖方向时，文字留在原处 */
function arrangeCaption(
  caption: StickerCaption,
  change: Partial<Pick<StickerCaption, 'align' | 'vertical'>>,
) {
  const found = locateCaption(caption)
  const place = found && anchorAt(caption, found.place, found.area, found.place, change)
  Object.assign(caption, place, change)
}

function resetPlacement() {
  Object.assign(placement.value, createPlacement())
  const free = captions.value.filter(({ imageId }) => imageId === null)
  if (free.length === 1) Object.assign(free[0], { x: 0.5, y: 0.88, align: 'center', rotate: 0 })
}

const stageNote = computed(() => {
  if (dropping.value) return text.value.stage.drop
  if (mode.value === 'video' && video.busy.value) {
    const status = video.status.value as 'opening' | 'reading' | 'downloading' | 'cutting'
    const { statuses } = text.value.video
    const total = video.pictures.value.length
    const fine = status === 'cutting' && video.method.value === 'fine'
    return fillText(fine ? statuses.refining : statuses[status], {
      percent: Math.round(video.progress.value * 100),
      done: Math.round(video.progress.value * total),
      total,
      minutes: Math.max(1, Math.ceil(video.remaining.value / 60)),
    })
  }
  if (frames.value.length || mode.value === 'jean') return ''
  return fillText(text.value.stage.empty, { mode: text.value.modes[mode.value] })
})

/* ---------- 选项 ---------- */

const backdrop = ref<'checker' | 'light' | 'dark'>('checker')
const itemsOf = <T extends string>(ids: T[], labels: Record<T, string>) =>
  ids.map((id) => ({ id, label: labels[id] }))
const modeItems = computed(() => itemsOf(['jean', 'image', 'video', 'lines'], text.value.modes))
const formatItems = computed(() => itemsOf(['gif', 'png'], text.value.formats))
const backdropItems = computed(() =>
  itemsOf(['checker', 'light', 'dark'], text.value.stage.backdrops),
)

const size = computed(() => {
  const { width, height } = nativeSize.value ?? SQUARE
  return outputSize(format.value, outline.value, Math.max(width, height))
})
const sizeNote = computed(() => {
  if (mode.value === 'lines') {
    const shots = lines.shots.value
    if (!shots.length) return ''
    const width = linesWidth(shots, lines.band.value)
    const { height } = layoutLines(shots, lines.band.value, width)
    return fillText(text.value.lines.note, { width, height })
  }
  const notes = text.value.formatNotes
  if (format.value === 'gif' && frames.value.length === 1) return notes.still
  return fillText(notes[format.value], size.value)
})
// 动效只在动图里有，选了就切过去
watch(
  () => captions.value.some(({ motion }) => motion !== 'none'),
  (moving) => {
    if (moving) format.value = 'gif'
  },
)

/* ---------- 保存 ---------- */

const saving = ref(false)
const saveFailed = ref(false)
const result = shallowRef<StickerOutput | null>(null)
const resultSize = shallowRef({ width: 240, height: 240 })
const resultText = computed(() => {
  const { result: base, lines: own } = text.value
  return mode.value === 'lines' ? { ...base, title: own.title, app: own.app } : base
})
const canSave = computed(() => {
  if (saving.value) return false
  if (mode.value === 'lines') return lines.shots.value.length > 0
  return frames.value.length > 0 && !(mode.value === 'video' && video.busy.value)
})

function readDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

async function save() {
  if (!canSave.value) return
  saving.value = true
  saveFailed.value = false
  // 先让按钮显示“正在生成”
  await new Promise((resolve) => window.setTimeout(resolve, 30))
  try {
    let blob: Blob
    let pixels = size.value
    let [oversize, reduced] = [false, false]
    if (mode.value === 'lines') {
      const long = await lines.exportLines(mark.value)
      blob = long.blob
      pixels = long.size
    } else if (format.value === 'gif') {
      const gif = await exportGif(frames.value, look.value, layouts, pixels)
      blob = gif.blob
      oversize = gif.oversize
      // 128 色以上肉眼看不出差别，不用提醒
      reduced = gif.colors < 128
    } else {
      const frame = frames.value[Math.min(current.value, frames.value.length - 1)]
      blob = await exportStill(frame, look.value, layouts, pixels)
    }
    // 动图按原尺寸看，静态图缩小到放得进窗口
    const shrink = Math.min(1, 320 / pixels.width)
    resultSize.value = { width: pixels.width * shrink, height: pixels.height * shrink }
    const extension = { 'image/gif': 'gif', 'image/png': 'png' }[blob.type] ?? 'jpg'
    const name = `echoes-sticker-${mode.value}-${Date.now()}.${extension}`
    result.value = {
      url: await readDataUrl(blob),
      file: new File([blob], name, { type: blob.type }),
      oversize,
      reduced,
    }
  } catch (error) {
    console.error('sticker export failed', error)
    saveFailed.value = true
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void selectAction(action.value)
  window.addEventListener('paste', onPaste)
})
onBeforeUnmount(() => {
  window.removeEventListener('paste', onPaste)
  images.dispose()
  video.dispose()
  lines.dispose()
  releaseFine()
})
</script>
