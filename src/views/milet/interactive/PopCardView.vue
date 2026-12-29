<template>
  <article
    class="px-4 py-6 text-echo-text sm:px-6 lg:px-8 lg:py-9"
    @dragover.prevent="dropping = true"
    @dragleave.self="dropping = false"
    @drop.prevent="onDrop"
  >
    <header class="mb-6">
      <EchoRoomBack section="pop card" />
      <h1
        class="mt-3 font-serif text-[clamp(1.9rem,5vw,2.9rem)] leading-tight text-echo-text-strong"
      >
        {{ text.title }}
      </h1>
      <p class="mt-2 max-w-[640px] text-[0.92rem] leading-[1.8] text-echo-muted">{{ text.lead }}</p>
    </header>

    <div class="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
      <!-- 手机上只有预览固定在顶部，保存放在最后；电脑上两块一起固定在左边 -->
      <div class="max-lg:contents lg:sticky lg:top-6">
        <section
          class="z-10 max-lg:sticky max-lg:top-16 max-lg:-mx-4 max-lg:border-b max-lg:border-echo-line-soft max-lg:bg-white sm:max-lg:-mx-6 md:max-lg:top-0"
        >
          <PopCardStage
            ref="stageRef"
            class="h-[clamp(270px,44svh,420px)] max-lg:rounded-none lg:aspect-[5/6] lg:h-auto lg:max-h-[72svh] lg:w-full"
            :kind="kind"
            :picture="photo.picture.value"
            :spec="spec"
            :adjust="adjust"
            :stand="standOptions"
            :note="stageNote"
            @ready="ready = $event"
          />
        </section>
        <section
          class="grid content-start gap-2.5 max-lg:order-last max-lg:border-t max-lg:border-echo-line-soft max-lg:pt-6 lg:mt-3"
        >
          <WallpaperSegmented v-model="format" :label="text.format" :items="formatItems" />
          <p class="text-[0.76rem] leading-snug text-echo-muted">
            {{ format === 'print' ? text.print.note : text.formatNotes[kind][format] }}
          </p>
          <template v-if="format === 'print'">
            <p v-if="blurry" class="text-[0.8rem] font-bold leading-snug text-echo-rose">
              {{ printInfo?.clarity }}
            </p>
            <p v-if="roughCut" class="text-[0.8rem] leading-snug text-echo-text">
              {{ text.print.roughCut }}
            </p>
          </template>
          <EchoButton track="sky" :disabled="!canSave" class="w-full" @click="save">
            {{ saving ? text.saving : text.save }}
          </EchoButton>
          <p v-if="saveFailed" role="alert" class="text-[0.82rem] font-bold text-echo-rose">
            {{ text.failed }}
          </p>
        </section>
      </div>

      <div class="grid min-w-0 gap-7">
        <WallpaperSegmented v-model="kind" :label="text.kindLabel" :items="kindItems" />
        <section>
          <h2 :class="HEADING">{{ text.sections.photo }}</h2>
          <PopCardPhotoPanel
            :photo="photo"
            :adjust="adjust"
            :adjustable="kind === 'card' && Boolean(photo.picture.value?.mask)"
            @choose="fileInput?.click()"
            @album="picking = true"
            @repair="repairing = photo.picture.value"
          />
        </section>

        <section v-if="kind === 'stand'" class="border-t border-echo-line-soft pt-6">
          <h2 :class="HEADING">{{ text.print.heading }}</h2>
          <WallpaperSegmented v-model="standSize" :label="text.print.size" :items="sizeItems" />
          <p class="mt-2 text-[0.8rem] leading-relaxed text-echo-muted">
            {{ text.print.sizeNote }}
          </p>
          <div class="mt-4 grid items-end gap-x-6 gap-y-3 sm:grid-cols-2">
            <WallpaperSlider
              v-model="standOptions.tongue"
              :label="text.print.tongue"
              :min="TONGUE.min"
              :max="TONGUE.max"
              suffix=" mm"
            />
            <p class="text-[0.8rem] leading-relaxed text-echo-muted">{{ text.print.tongueNote }}</p>
          </div>
          <div v-if="printInfo" class="mt-4 grid gap-1 text-[0.84rem] leading-relaxed">
            <p>{{ printInfo.sizes }}</p>
            <p class="text-echo-muted">
              {{ printInfo.clarity }}
            </p>
          </div>
        </section>

        <section class="border-t border-echo-line-soft pt-6">
          <h2 :class="HEADING">{{ text.sections.look }}</h2>
          <div class="flex flex-wrap gap-2" role="group" :aria-label="text.look.pattern">
            <StickerChip
              v-for="id in ['auto', ...PATTERNS] as const"
              :key="id"
              :active="style.pattern === id"
              @click="style.pattern = id"
            >
              {{ text.look.patterns[id] }}
            </StickerChip>
          </div>
          <div class="mt-3 flex flex-wrap gap-2.5">
            <EchoButton variant="outline" @click="style.patternRoll += 1">
              {{ text.look.rollPattern }}
            </EchoButton>
            <EchoButton variant="outline" @click="style.colorRoll += 1">
              {{ text.look.rollColor }}
            </EchoButton>
          </div>
          <p class="mt-2 text-[0.8rem] leading-relaxed text-echo-muted">{{ text.look.note }}</p>
        </section>

        <section class="border-t border-echo-line-soft pt-6">
          <h2 :class="HEADING">{{ text.sections.words }}</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="grid gap-1.5 text-[0.86rem]">
              {{ text.words.title }}
              <input
                v-model="words.title"
                type="text"
                :maxlength="TITLE_MAX"
                :class="FIELD"
                :placeholder="text.words.titlePlaceholder"
                @input="titleTouched = true"
              />
            </label>
            <label class="grid gap-1.5 text-[0.86rem]">
              {{ text.words.date }}
              <input v-model="words.date" type="date" max="9999-12-31" :class="FIELD" />
              <span class="text-[0.76rem] text-echo-muted">{{ text.words.dateNote }}</span>
            </label>
            <label class="grid gap-1.5 text-[0.86rem] sm:col-span-2">
              {{ text.words.line }}
              <input
                v-model="words.line"
                type="text"
                :maxlength="LINE_MAX"
                :class="FIELD"
                :placeholder="text.words.linePlaceholder"
              />
            </label>
            <div class="grid gap-1.5 text-[0.86rem] sm:col-span-2">
              {{ text.words.signature }}
              <WallpaperSegmented
                v-model="style.signature"
                :label="text.words.signature"
                :items="signatureItems"
              />
            </div>
          </div>
        </section>
        <p
          class="border-t border-echo-line-soft pt-4 text-[0.78rem] leading-relaxed text-echo-muted"
        >
          {{ text.notice }}
        </p>
      </div>
    </div>

    <input ref="fileInput" type="file" accept="image/*" hidden @change="onChoose" />

    <WallpaperAlbumPicker
      v-if="picking"
      :remaining="1"
      @close="picking = false"
      @pick="onAlbumPick"
    />
    <WallpaperMaskEditor
      v-if="repairing"
      :photo="{ preview: repairing.image, mask: repairing.mask }"
      @close="repairing = null"
      @save="onMaskSaved"
    />
    <StickerResult
      v-if="result"
      :result="result"
      :text="resultText"
      :size="320"
      @close="closeResult"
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
import PopCardPhotoPanel from '@/components/milet/popCard/PopCardPhotoPanel.vue'
import PopCardStage from '@/components/milet/popCard/PopCardStage.vue'
import StickerChip from '@/components/milet/sticker/StickerChip.vue'
import StickerResult, { type StickerOutput } from '@/components/milet/sticker/StickerResult.vue'
import type { AlbumImage } from '@/components/milet/wallpaper/WallpaperAlbumPicker.vue'
import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { usePopCardText } from '@/composables/lang/popCard'
import { fillText } from '@/composables/lang/wallpaper'
import { type FaceSpec, loadPopFonts } from '@/composables/popCard/face'
import { cardColors, type PhotoPalette, readPalette } from '@/composables/popCard/palette'
import { popSeeds } from '@/composables/popCard/random'
import { photoDpi, prepareStand, type StandOptions } from '@/composables/popCard/standArt'
import { STAND_SIZES, THICKNESS, TONGUE } from '@/composables/popCard/standPlan'
import {
  createAdjust,
  LINE_MAX,
  PATTERNS,
  type PopKind,
  type PopPicture,
  type PopStyle,
  type PopWords,
  TITLE_MAX,
} from '@/composables/popCard/types'
import { usePopPhoto } from '@/composables/popCard/usePopPhoto'
import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'

const WallpaperAlbumPicker = defineAsyncComponent(
  () => import('@/components/milet/wallpaper/WallpaperAlbumPicker.vue'),
)
const WallpaperMaskEditor = defineAsyncComponent(
  () => import('@/components/milet/wallpaper/WallpaperMaskEditor.vue'),
)

const HEADING = 'mb-3 font-serif text-[1.25rem] text-echo-text-strong'
const FIELD =
  'h-11 w-full min-w-0 rounded-control border border-echo-line bg-white px-3 text-base text-echo-text'
/** 打字时等停下来再重做，不用每个字都重画 */
const REBUILD_DELAY = 220

const text = usePopCardText()

/* ---------- 照片 ---------- */

const photo = usePopPhoto()
const adjust = reactive(createAdjust())
const fileInput = ref<HTMLInputElement | null>(null)
const dropping = ref(false)
const picking = ref(false)
const repairing = shallowRef<PopPicture | null>(null)

function takeFiles(files: Iterable<File>) {
  const file = [...files].find(({ type }) => type.startsWith('image/'))
  if (file) void photo.openFile(file)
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
  takeFiles(event.dataTransfer?.files ?? [])
}

const onPaste = (event: ClipboardEvent) => takeFiles(event.clipboardData?.files ?? [])

function onAlbumPick([image]: AlbumImage[]) {
  picking.value = false
  if (image) void photo.openAlbum(image.url)
}

function onMaskSaved(mask: HTMLCanvasElement) {
  repairing.value = null
  void photo.saveMask(mask)
}

/* ---------- 内容 ---------- */

function today() {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const kind = ref<PopKind>('card')
const words = reactive<PopWords>({ title: 'Jean', date: today(), line: '' })
const titleTouched = ref(false)
const style = reactive<PopStyle>({
  pattern: 'auto',
  patternRoll: 0,
  colorRoll: 0,
  signature: 'both',
})

const palette = shallowRef<PhotoPalette | null>(null)

/** 缩小后取色，够准也很快 */
function samplePalette({ image, mask }: PopPicture) {
  const [width, height] = [96, 96]
  const read = (source: HTMLCanvasElement) => {
    const context = context2d(createCanvas(width, height))
    context.drawImage(source, 0, 0, width, height)
    return context.getImageData(0, 0, width, height).data
  }
  return readPalette(read(image), mask && read(mask))
}

watch(photo.picture, (picture, previous) => {
  if (!picture) return
  palette.value = samplePalette(picture)
  // 同一张照片重新抠图时保留已经调好的位置
  if (picture.image === previous?.image) return
  Object.assign(adjust, createAdjust())
  if (!titleTouched.value) {
    const names = { jean: 'Jean', 'milet-jean': 'milet & Jean' }
    words.title = photo.sample.value ? names[photo.sample.value] : 'milet'
  }
})

const spec = shallowRef<FaceSpec | null>(null)
let rebuildTimer = 0
let rebuildTicket = 0

async function rebuild() {
  const picture = photo.picture.value
  if (!picture || !palette.value) return
  const ticket = (rebuildTicket += 1)
  const content = { ...words }
  const seeds = popSeeds(picture.fingerprint, content, style)
  const colors = cardColors(palette.value, seeds.colorSeed)
  const { signature } = style
  const fonts = await loadPopFonts(content)
  // 字体下载慢时，只用最后一次的结果
  if (ticket === rebuildTicket) spec.value = { seeds, colors, words: content, signature, fonts }
}

watch(
  [palette, () => ({ ...style })],
  () => {
    window.clearTimeout(rebuildTimer)
    void rebuild()
  },
  { flush: 'post' },
)
watch(
  () => ({ ...words }),
  () => {
    window.clearTimeout(rebuildTimer)
    rebuildTimer = window.setTimeout(rebuild, REBUILD_DELAY)
  },
)

const stageNote = computed(() => {
  if (dropping.value) return text.value.stage.drop
  const status = photo.status.value
  if (status === 'idle') return ''
  return fillText(text.value.photo.statuses[status], { percent: photo.percent.value })
})

/* ---------- 立牌的实物尺寸 ---------- */

const standOptions = reactive<StandOptions>({ size: 100, tongue: TONGUE.normal })
const standSize = computed({
  get: () => String(standOptions.size),
  set: (value) => {
    standOptions.size = Number(value)
  },
})
const sizeItems = STAND_SIZES.map((size) => ({ id: String(size), label: `${size / 10} cm` }))
const stand = computed(() =>
  kind.value === 'stand' && photo.picture.value
    ? prepareStand(photo.picture.value, standOptions)
    : null,
)

/** 尺寸和清晰度，页面和说明文件共用 */
const printInfo = computed(() => {
  if (!stand.value || !photo.picture.value) return null
  const { box, base, tongue } = stand.value.plan
  const dpi = photoDpi(photo.picture.value, stand.value)
  const level = dpi >= 250 ? 'good' : dpi >= 150 ? 'fair' : 'low'
  const values = {
    width: box.width.toFixed(1),
    height: box.height.toFixed(1),
    baseWidth: base.width,
    baseDepth: base.depth,
    tongue: Math.round((tongue.right - tongue.left) * 10) / 10,
    thickness: THICKNESS,
    dpi,
  }
  const { sizes, clarity } = text.value.print
  return {
    level,
    values,
    sizes: fillText(sizes, values),
    clarity: fillText(clarity[level], values),
  }
})

/* ---------- 选项 ---------- */

type SaveFormat = 'gif' | 'png' | 'print'
const format = ref<SaveFormat>('gif')
// 立体卡没有印刷文件
watch(kind, () => {
  if (kind.value === 'card' && format.value === 'print') format.value = 'gif'
})
const itemsOf = <T extends string>(ids: T[], labels: Record<T, string>) =>
  ids.map((id) => ({ id, label: labels[id] }))
const kindItems = computed(() => itemsOf(['card', 'stand'], text.value.kinds))
const formatItems = computed(() =>
  itemsOf<SaveFormat>(
    kind.value === 'stand' ? ['gif', 'png', 'print'] : ['gif', 'png'],
    text.value.formats,
  ),
)
const signatureItems = computed(() =>
  itemsOf(['both', 'front', 'back'], text.value.words.signatures),
)

/* ---------- 保存 ---------- */

const stageRef = ref<InstanceType<typeof PopCardStage> | null>(null)
const ready = ref(false)
const saving = ref(false)
const saveFailed = ref(false)
const result = shallowRef<StickerOutput | null>(null)
/** 快速抠图的边缘比较粗，印出来看得见 */
const roughCut = computed(
  () => Boolean(photo.picture.value?.mask) && !photo.transparent.value && !photo.fine.value,
)
/** 要拿去印时才提醒 */
const blurry = computed(() => format.value === 'print' && printInfo.value?.level === 'low')
const resultText = computed(() =>
  result.value?.image ? { ...text.value.result, ...text.value.print.result } : text.value.result,
)
const canSave = computed(() => ready.value && !saving.value && photo.status.value === 'idle')

function readDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

function closeResult() {
  if (result.value?.url.startsWith('blob:')) URL.revokeObjectURL(result.value.url)
  result.value = null
}

async function createPrintFile(code: string): Promise<StickerOutput> {
  const [picture, face, plan, info] = [
    photo.picture.value,
    spec.value,
    stand.value,
    printInfo.value,
  ]
  if (!picture || !face || !plan || !info) throw new Error('STAND_UNAVAILABLE')
  const { exportStandPrint, PRINT_DPI, WHITE_INSET } = await import(
    '@/composables/popCard/exportPrint'
  )
  const { files, readme } = text.value.print
  const details = { ...info.values, ...files, code, print: PRINT_DPI, inset: WHITE_INSET }
  const { blob, image } = await exportStandPrint(
    picture,
    face,
    plan,
    files,
    fillText(readme, details),
  )
  const file = new File([blob], `echoes-stand-print-${code}.zip`, { type: blob.type })
  return { url: URL.createObjectURL(file), image, file, oversize: false, reduced: false }
}

async function save() {
  const stage = stageRef.value?.stage
  if (!canSave.value || !stage) return
  saving.value = true
  saveFailed.value = false
  // 先让按钮显示“正在生成”
  await new Promise((resolve) => window.setTimeout(resolve, 30))
  try {
    const code = spec.value?.seeds.code ?? String(Date.now())
    const extension = format.value
    if (extension === 'print') {
      result.value = await createPrintFile(code)
      return
    }
    const { exportPopGif, exportPopPng } = await import('@/composables/popCard/exportPop')
    const { blob, ...info } = await (extension === 'gif' ? exportPopGif : exportPopPng)(stage)
    const name = `echoes-${kind.value}-${code}.${extension}`
    result.value = {
      ...info,
      url: await readDataUrl(blob),
      file: new File([blob], name, { type: blob.type }),
    }
  } catch (error) {
    console.error('pop card export failed', error)
    saveFailed.value = true
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void photo.openSample('jean')
  window.addEventListener('paste', onPaste)
})
onBeforeUnmount(() => {
  window.clearTimeout(rebuildTimer)
  rebuildTicket += 1
  window.removeEventListener('paste', onPaste)
})
</script>
