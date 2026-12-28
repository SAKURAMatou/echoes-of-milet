<template>
  <article
    class="px-4 py-6 text-echo-text sm:px-6 lg:px-8 lg:py-9"
    @dragover.prevent="dropping = true"
    @dragleave.self="dropping = false"
    @drop.prevent="onDrop"
  >
    <header class="mb-6">
      <div class="text-[0.76rem] font-bold uppercase tracking-[0.16em] text-echo-teal">
        <RouterLink
          :to="{ name: 'miletEchoRoom', params: { lang: route.params.lang || 'zh' } }"
          class="hover:underline"
          >echo room</RouterLink
        >
        / sticker
      </div>
      <h1
        class="mt-1.5 font-serif text-[clamp(1.9rem,5vw,2.9rem)] leading-tight text-echo-text-strong"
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
        <StickerStage
          v-model:current="current"
          :frames="frames"
          :look="look"
          :layout="layout"
          :backdrop="backdrop"
          @move="(dx, dy) => movePlacement(placement, dx, dy)"
          @zoom="(factor, point) => zoomPlacement(placement, factor, point)"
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
          <WallpaperSegmented
            v-model="backdrop"
            :label="text.stage.backdrop"
            :items="backdropItems"
          />
          <WallpaperSegmented v-model="format" :label="text.format" :items="formatItems" />
          <p class="text-[0.76rem] leading-snug text-echo-muted">
            {{ text.formatNotes[format] }}
          </p>
          <EchoButton track="sky" :disabled="!canSave" class="w-full" @click="save">
            {{ saving ? text.saving : text.save }}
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
          />
          <StickerVideoPanel
            v-show="mode === 'video'"
            :source="video"
            @choose="videoInput?.click()"
            @clip="trimming = true"
            @crop="cropping = true"
          />
        </section>
        <section class="border-t border-echo-line-soft pt-6">
          <h2 :class="HEADING">{{ text.sections.caption }}</h2>
          <StickerCaptionPanel :caption="look.caption" />
        </section>
        <section class="border-t border-echo-line-soft pt-6">
          <h2 :class="HEADING">{{ text.sections.look }}</h2>
          <StickerLookPanel :look="look" :placement="placement" @reset="resetPlacement" />
        </section>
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
    <StickerResult
      v-if="result"
      :result="result"
      :text="text.result"
      :size="240"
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
import { RouterLink, useRoute } from 'vue-router'

import EchoButton from '@/components/interaction/EchoButton.vue'
import StickerCaptionPanel from '@/components/milet/sticker/StickerCaptionPanel.vue'
import StickerImagePanel from '@/components/milet/sticker/StickerImagePanel.vue'
import StickerJeanPanel from '@/components/milet/sticker/StickerJeanPanel.vue'
import StickerLookPanel from '@/components/milet/sticker/StickerLookPanel.vue'
import StickerResult, { type StickerOutput } from '@/components/milet/sticker/StickerResult.vue'
import StickerStage from '@/components/milet/sticker/StickerStage.vue'
import StickerVideoPanel from '@/components/milet/sticker/StickerVideoPanel.vue'
import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import { useStickerText } from '@/composables/lang/sticker'
import { fillText } from '@/composables/lang/wallpaper'
import { captionBox, layoutCaption, type CaptionLayout } from '@/composables/sticker/caption'
import type { Clip } from '@/composables/sticker/clipRange'
import { exportGif, exportPng } from '@/composables/sticker/exportSticker'
import { movePlacement, zoomPlacement } from '@/composables/sticker/framing'
import { jeanBounds, loadJeanFrames, type JeanAction } from '@/composables/sticker/jeanFrames'
import { CAPTION_COLORS } from '@/composables/sticker/palette'
import { motionPoses, pingPong, STILL } from '@/composables/sticker/timeline'
import {
  createPlacement,
  VIDEO_FPS,
  type StickerFrame,
  type StickerLook,
  type StickerMode,
  type StickerPicture,
} from '@/composables/sticker/types'
import { useStickerImages, type StickerImage } from '@/composables/sticker/useStickerImages'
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

const HEADING = 'mb-3 font-serif text-[1.25rem] text-echo-text-strong'

const route = useRoute()
const text = useStickerText()

/* ---------- 素材 ---------- */

const mode = ref<StickerMode>('jean')
const images = useStickerImages()
const video = useStickerVideo()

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
  if (clip) {
    mode.value = 'video'
    void video.open(clip)
    return
  }
  const pictures = files.filter((file) => file.type.startsWith('image/'))
  if (!pictures.length) return
  mode.value = 'image'
  void images.add(pictures)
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

const look = reactive<StickerLook>({
  background: null,
  outline: 12,
  outlineColor: '#ffffff',
  caption: {
    text: text.value.caption.phrases[0],
    font: 'sans',
    color: CAPTION_COLORS[0][0],
    stroke: CAPTION_COLORS[0][1],
    size: 17,
    x: 0.5,
    y: 0.88,
  },
})
const layout = shallowRef<CaptionLayout | null>(null)
watch(
  () => [look.caption.text, look.caption.font] as const,
  async ([content, font]) => {
    const next = await layoutCaption(content, font)
    // 字体下载慢时，只用最后一次输入的结果
    if (content === look.caption.text && font === look.caption.font) layout.value = next
  },
  { immediate: true },
)

const imageFrames = computed<StickerFrame[]>(() => {
  const list = images.images.value
  const frameOf = (image: StickerImage) => {
    const cut = image.cutout && image.mask !== null
    return {
      picture: {
        source: image.preview,
        x: 0,
        y: 0,
        width: image.preview.width,
        height: image.preview.height,
        mask: cut ? image.mask : null,
      },
      fit: cut ? ('subject' as const) : ('cover' as const),
      subject: image.subject,
      placement: image.placement,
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

const frames = computed<StickerFrame[]>(() => {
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
const current = ref(0)

/** 当前素材的位置；图片每张各有一份 */
const placement = computed(() => {
  if (mode.value === 'image') return images.selected.value?.placement ?? jeanPlacement
  return mode.value === 'video' ? video.placement : jeanPlacement
})

function moveCaption(dx: number, dy: number) {
  const { caption } = look
  if (!layout.value) return
  const box = captionBox(caption, layout.value)
  // 从实际显示的位置算起，拖到边上再往回拖时立刻跟手
  caption.x = box.x + box.width / 2 + dx
  caption.y = box.y + box.height / 2 + dy
}

function resetPlacement() {
  Object.assign(placement.value, createPlacement())
  Object.assign(look.caption, { x: 0.5, y: 0.88 })
}

const stageNote = computed(() => {
  if (dropping.value) return text.value.stage.drop
  if (mode.value === 'video' && video.busy.value) {
    const status = video.status.value as 'opening' | 'reading' | 'cutting'
    return fillText(text.value.video.statuses[status], {
      percent: Math.round(video.progress.value * 100),
    })
  }
  if (frames.value.length || mode.value === 'jean') return ''
  return fillText(text.value.stage.empty, { mode: text.value.modes[mode.value] })
})

/* ---------- 选项 ---------- */

const backdrop = ref<'checker' | 'light' | 'dark'>('checker')
const format = ref<'gif' | 'png'>('gif')
const itemsOf = <T extends string>(ids: T[], labels: Record<T, string>) =>
  ids.map((id) => ({ id, label: labels[id] }))
const modeItems = computed(() => itemsOf(['jean', 'image', 'video'], text.value.modes))
const formatItems = computed(() => itemsOf(['gif', 'png'], text.value.formats))
const backdropItems = computed(() =>
  itemsOf(['checker', 'light', 'dark'], text.value.stage.backdrops),
)

/* ---------- 保存 ---------- */

const saving = ref(false)
const saveFailed = ref(false)
const result = shallowRef<StickerOutput | null>(null)
const canSave = computed(
  () => frames.value.length > 0 && !saving.value && !(mode.value === 'video' && video.busy.value),
)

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
    let [oversize, reduced] = [false, false]
    if (format.value === 'gif') {
      const gif = await exportGif(frames.value, look, layout.value)
      blob = gif.blob
      oversize = gif.oversize
      // 128 色以上肉眼看不出差别，不用提醒
      reduced = gif.colors < 128
    } else {
      const frame = frames.value[Math.min(current.value, frames.value.length - 1)]
      blob = await exportPng(frame, look, layout.value)
    }
    const name = `echoes-sticker-${mode.value}-${Date.now()}.${format.value}`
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
})
</script>
