<template>
  <article class="px-4 py-6 text-echo-text sm:px-6 lg:px-8 lg:py-9">
    <header class="mb-5 max-lg:mb-4">
      <div class="text-[0.76rem] font-bold uppercase tracking-[0.16em] text-echo-teal">
        {{ text.eyebrow }}
      </div>
      <h1
        class="mt-1.5 font-serif text-[clamp(1.9rem,5vw,2.9rem)] leading-tight text-echo-text-strong"
      >
        {{ text.title }}
      </h1>
      <p class="mt-2 max-w-[640px] text-[0.92rem] leading-[1.8] text-echo-muted">{{ text.lead }}</p>
    </header>

    <p v-if="unsupported" class="rounded-control bg-echo-paper p-4 text-sm">
      {{ text.errors.webgl }}
    </p>

    <div v-else class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:gap-7">
      <!-- 画面：手机上吸顶，调参数时始终能看到结果 -->
      <section
        class="z-10 max-lg:sticky max-lg:top-16 max-lg:-mx-4 max-lg:border-b max-lg:border-echo-line-soft max-lg:bg-white max-lg:px-4 max-lg:py-2 lg:sticky lg:top-4 lg:self-start"
      >
        <div
          ref="stageBoxRef"
          class="flex items-center justify-center"
          :class="device === 'phone' ? 'h-[44dvh] lg:h-[min(68dvh,760px)]' : 'max-h-[60dvh]'"
          :style="device === 'pc' ? { aspectRatio: `${size.width} / ${size.height}` } : undefined"
        >
          <div
            class="relative overflow-hidden shadow-[0_18px_50px_-24px_rgba(15,23,42,0.6)]"
            :class="device === 'phone' ? 'rounded-[18px]' : 'rounded-[6px]'"
            :style="{ width: `${stage.width}px`, height: `${stage.height}px` }"
          >
            <canvas
              ref="stageRef"
              class="block h-full w-full"
              :class="photos.length ? 'cursor-grab touch-none active:cursor-grabbing' : ''"
              role="img"
              :aria-label="text.title"
              @pointerdown="onPointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerEnd"
              @pointercancel="onPointerEnd"
              @wheel="onWheel"
            ></canvas>
            <div
              v-if="activeOutline && !screenPreview"
              class="pointer-events-none absolute border-2 border-echo-sky shadow-[0_0_0_1px_rgba(26,44,80,0.45)]"
              :style="activeOutline"
            ></div>
            <p
              v-if="!photos.length"
              class="pointer-events-none absolute inset-0 grid place-items-center p-4 text-center text-sm text-echo-muted"
            >
              {{ text.emptyStage }}
            </p>
            <div
              v-if="screenPreview"
              class="pointer-events-none absolute inset-0 text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.5)]"
              aria-hidden="true"
            >
              <template v-if="device === 'phone'">
                <div class="absolute inset-x-0 top-[9%] text-center">
                  <div :style="{ fontSize: `${stage.width * 0.055}px` }">{{ today }}</div>
                  <div
                    class="font-semibold leading-none"
                    :style="{ fontSize: `${stage.width * 0.25}px` }"
                  >
                    9:41
                  </div>
                </div>
                <div class="absolute inset-x-[12%] bottom-[5%] flex justify-between">
                  <span
                    v-for="item in 2"
                    :key="item"
                    class="aspect-square w-[15%] rounded-full bg-black/35"
                  ></span>
                </div>
              </template>
              <template v-else>
                <div class="absolute left-[1.5%] top-[3%] grid gap-[1.2vmin]">
                  <span
                    v-for="item in 4"
                    :key="item"
                    class="block rounded-[3px] bg-white/70"
                    :style="{ width: `${stage.width * 0.03}px`, height: `${stage.width * 0.03}px` }"
                  ></span>
                </div>
                <div class="absolute inset-x-0 bottom-0 h-[4.5%] bg-black/45"></div>
              </template>
            </div>
          </div>
        </div>
        <div class="mt-2 flex items-center justify-between gap-3 lg:mt-4">
          <label class="flex min-h-11 cursor-pointer items-center gap-2 text-[0.84rem]">
            <input v-model="screenPreview" type="checkbox" class="h-4 w-4 accent-echo-teal" />
            {{ text.screenPreview }}
          </label>
          <EchoButton track="sky" :disabled="!photos.length || exporting" @click="save">
            {{ exporting ? text.saving : text.save }}
          </EchoButton>
        </div>
        <p
          v-if="lowResolution.length"
          class="mt-1 text-[0.78rem] text-echo-gold-deep"
          role="status"
        >
          {{ fillText(text.lowResolution, { list: lowResolution.join('、') }) }}
        </p>
      </section>

      <section class="min-w-0">
        <div
          class="mb-5 grid grid-cols-5 border-b border-echo-line-soft"
          role="tablist"
          :aria-label="text.title"
        >
          <button
            v-for="tab in TABS"
            :id="`wallpaper-tab-${tab}`"
            :key="tab"
            type="button"
            role="tab"
            class="-mb-px min-h-11 cursor-pointer border-b-2 text-[0.88rem] font-bold"
            :class="
              activeTab === tab
                ? 'border-echo-teal text-echo-teal-deep'
                : 'border-transparent text-echo-muted hover:text-echo-text'
            "
            :aria-selected="activeTab === tab"
            aria-controls="wallpaper-panel"
            @click="activeTab = tab"
          >
            {{ text.tabs[tab] }}
          </button>
        </div>

        <p
          v-for="message in messages"
          :key="message"
          class="mb-3 rounded-control bg-echo-rose/10 px-3 py-2 text-[0.84rem] text-echo-rose"
          role="alert"
        >
          {{ message }}
        </p>

        <div
          id="wallpaper-panel"
          class="grid gap-5"
          role="tabpanel"
          :aria-labelledby="`wallpaper-tab-${activeTab}`"
        >
          <!-- 当前照片：除“版式”外的标签页都要知道正在改哪一张 -->
          <div v-if="photos.length" class="flex items-center gap-2.5">
            <button
              v-for="(photo, index) in photos"
              :key="photo.id"
              type="button"
              class="relative h-16 w-14 cursor-pointer overflow-hidden rounded-control"
              :class="
                index === activeIndex ? 'ring-3 ring-echo-teal' : 'opacity-75 hover:opacity-100'
              "
              :aria-label="`${index + 1}. ${photo.name}`"
              :aria-pressed="index === activeIndex"
              @click="activeIndex = index"
            >
              <WallpaperThumb :source="photo.preview" />
              <span
                v-if="photo.maskStatus === 'loading'"
                class="absolute inset-0 animate-pulse bg-white/60"
              ></span>
            </button>
          </div>

          <template v-if="activeTab === 'photos'">
            <div class="flex flex-wrap items-center gap-2.5">
              <EchoButton
                variant="outline"
                :disabled="loadingPhotos || photos.length >= MAX_PHOTOS"
                @click="pickerOpen = true"
              >
                {{ text.addAlbum }}
              </EchoButton>
              <EchoButton
                variant="outline"
                :disabled="loadingPhotos || photos.length >= MAX_PHOTOS"
                @click="fileInputRef?.click()"
              >
                {{ text.addLocal }}
              </EchoButton>
              <input
                ref="fileInputRef"
                type="file"
                class="hidden"
                multiple
                accept="image/jpeg,image/png,image/webp"
                @change="onFiles"
              />
              <span class="font-accent text-[0.78rem] text-echo-muted">
                {{ fillText(text.photoCount, { count: photos.length, max: MAX_PHOTOS }) }}
              </span>
            </div>
            <template v-if="active">
              <WallpaperSlider
                v-model="activeZoom"
                :label="text.zoom"
                :min="1"
                :max="4"
                :step="0.01"
                suffix="×"
              />
              <p class="text-[0.82rem] text-echo-muted">{{ text.gestureHint }}</p>
              <div class="flex flex-wrap gap-2">
                <button :class="chipClass()" :disabled="activeIndex === 0" @click="move(-1)">
                  {{ text.moveEarlier }}
                </button>
                <button
                  :class="chipClass()"
                  :disabled="activeIndex === photos.length - 1"
                  @click="move(1)"
                >
                  {{ text.moveLater }}
                </button>
                <button :class="chipClass()" @click="recenter">{{ text.recenter }}</button>
                <button :class="chipClass()" @click="removeActive">{{ text.remove }}</button>
              </div>
            </template>
            <p class="text-[0.78rem] leading-relaxed text-echo-muted">{{ text.personalUse }}</p>
          </template>

          <p
            v-else-if="!photos.length && activeTab !== 'layout'"
            class="py-6 text-center text-sm text-echo-muted"
          >
            {{ text.needPhoto }}
          </p>

          <template v-else-if="activeTab === 'style'">
            <div class="grid grid-cols-2 gap-2.5">
              <button
                v-for="preset in WALLPAPER_PRESETS"
                :key="preset.id"
                type="button"
                class="min-h-[76px] cursor-pointer rounded-control border p-3 text-left"
                :class="
                  activePreset === preset.id
                    ? 'border-echo-teal bg-echo-teal/8'
                    : 'border-echo-line-soft bg-white hover:border-echo-teal/50'
                "
                :aria-pressed="activePreset === preset.id"
                @click="choosePreset(preset.id)"
              >
                <strong class="block text-[0.94rem]">{{ text.presets[preset.id][0] }}</strong>
                <span class="mt-1 block text-[0.78rem] leading-snug text-echo-muted">
                  {{ text.presets[preset.id][1] }}
                </span>
              </button>
            </div>
            <p class="text-[0.82rem] text-echo-muted">{{ text.presetNote }}</p>
          </template>

          <template v-else-if="activeTab === 'subject' && active">
            <fieldset>
              <legend class="mb-2 text-[0.86rem]">{{ text.background }}</legend>
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="item in BACKGROUNDS"
                  :key="item"
                  type="button"
                  :class="chipClass(active.effect.background === item)"
                  :aria-pressed="active.effect.background === item"
                  @click="chooseBackground(item)"
                >
                  {{ text.backgrounds[item] }}
                </button>
              </div>
            </fieldset>
            <WallpaperSlider
              v-if="active.effect.background === 'blur'"
              v-model="active.effect.blur"
              :label="text.blur"
            />
            <WallpaperSlider
              v-if="['blur', 'mono', 'dim'].includes(active.effect.background)"
              v-model="active.effect.dim"
              :label="text.dim"
            />
            <div
              v-if="active.effect.background === 'color' || active.effect.background === 'gradient'"
              class="flex gap-5"
            >
              <label class="flex items-center gap-2 text-[0.86rem]">
                {{ text.color }}
                <input
                  v-model="active.effect.color"
                  type="color"
                  class="h-11 w-14 cursor-pointer"
                />
              </label>
              <label
                v-if="active.effect.background === 'gradient'"
                class="flex items-center gap-2 text-[0.86rem]"
              >
                {{ text.gradientTo }}
                <input
                  v-model="active.effect.color2"
                  type="color"
                  class="h-11 w-14 cursor-pointer"
                />
              </label>
            </div>
            <div>
              <label
                class="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.92rem] font-bold"
              >
                <input
                  v-model="active.effect.popOut"
                  type="checkbox"
                  class="h-5 w-5 accent-echo-teal"
                />
                {{ text.popOut }}
              </label>
              <p class="text-[0.8rem] text-echo-muted">{{ text.popOutNote }}</p>
            </div>
            <WallpaperSlider
              v-if="active.effect.popOut"
              v-model="active.effect.subjectScale"
              :label="text.subjectScale"
              :min="100"
              :max="160"
              suffix="%"
            />
            <template v-if="needsMask(active.effect)">
              <p
                v-if="maskMessage"
                class="text-[0.84rem]"
                :class="active.maskStatus === 'error' ? 'text-echo-rose' : 'text-echo-teal-deep'"
                role="status"
              >
                {{ maskMessage }}
              </p>
              <WallpaperSlider v-model="active.effect.feather" :label="text.feather" />
              <div class="flex flex-wrap gap-2">
                <EchoButton
                  variant="outline"
                  :disabled="active.maskStatus === 'loading'"
                  @click="maskEditorOpen = true"
                >
                  {{ text.editMask }}
                </EchoButton>
                <EchoButton
                  variant="link"
                  :disabled="active.maskStatus === 'loading'"
                  @click="extract(active, true)"
                >
                  {{ text.retryMask }}
                </EchoButton>
              </div>
            </template>
          </template>

          <template v-else-if="activeTab === 'tone' && active">
            <WallpaperSlider
              v-for="item in TONES"
              :key="item"
              v-model="active.effect[item]"
              :label="text[item]"
              :min="-100"
            />
            <div class="flex flex-wrap gap-2">
              <button :class="chipClass()" :disabled="photos.length < 2" @click="applyToneToAll">
                {{ text.applyAll }}
              </button>
              <button :class="chipClass()" @click="resetTone">{{ text.resetTone }}</button>
            </div>
            <div class="grid gap-4 border-t border-echo-line-soft pt-4">
              <div>
                <WallpaperSlider v-model="settings.unify" :label="text.unify" />
                <p class="text-[0.8rem] text-echo-muted">{{ text.unifyNote }}</p>
              </div>
              <WallpaperSlider v-model="settings.vignette" :label="text.vignette" />
              <WallpaperSlider v-model="settings.grain" :label="text.grain" />
            </div>
          </template>

          <template v-else-if="activeTab === 'layout'">
            <div class="grid grid-cols-2 gap-2">
              <button
                v-for="item in ['phone', 'pc'] as const"
                :key="item"
                type="button"
                :class="chipClass(device === item)"
                :aria-pressed="device === item"
                @click="chooseDevice(item)"
              >
                {{ text[item] }}
              </button>
            </div>
            <label class="grid gap-1.5 text-[0.86rem]">
              {{ text.size }}
              <select
                v-model="sizeId"
                class="h-11 rounded-control border border-echo-line bg-white px-3 text-base"
              >
                <option v-for="size in sizes" :key="size.id" :value="size.id">
                  {{ size.label }}
                </option>
              </select>
            </label>
            <fieldset>
              <legend class="mb-2 text-[0.86rem]">{{ text.layouts }}</legend>
              <div class="flex gap-3">
                <button
                  v-for="(layout, index) in layouts"
                  :key="index"
                  type="button"
                  class="relative cursor-pointer rounded-control border-2 bg-white"
                  :class="layoutIndex === index ? 'border-echo-teal' : 'border-echo-line-soft'"
                  :style="{
                    width: device === 'phone' ? '48px' : '92px',
                    height: device === 'phone' ? '92px' : '56px',
                  }"
                  :aria-label="`${text.layouts} ${index + 1}`"
                  :aria-pressed="layoutIndex === index"
                  @click="layoutIndex = index"
                >
                  <span
                    v-for="(cell, cellIndex) in layout"
                    :key="cellIndex"
                    class="absolute border border-white bg-echo-sky/60"
                    :style="{
                      left: `${cell[0] * 100}%`,
                      top: `${cell[1] * 100}%`,
                      width: `${cell[2] * 100}%`,
                      height: `${cell[3] * 100}%`,
                    }"
                  ></span>
                </button>
              </div>
            </fieldset>
            <WallpaperSlider
              v-model="settings.gap"
              :label="text.gap"
              :max="8"
              :step="0.1"
              suffix="%"
            />
            <WallpaperSlider
              v-model="settings.margin"
              :label="text.margin"
              :max="12"
              :step="0.1"
              suffix="%"
            />
            <WallpaperSlider
              v-model="settings.radius"
              :label="text.radius"
              :max="12"
              :step="0.1"
              suffix="%"
            />
            <label class="flex items-center gap-3 text-[0.86rem]">
              {{ text.backdrop }}
              <input v-model="settings.backdrop" type="color" class="h-11 w-14 cursor-pointer" />
            </label>
          </template>
        </div>
      </section>
    </div>

    <WallpaperAlbumPicker
      v-if="pickerOpen"
      :remaining="MAX_PHOTOS - photos.length"
      @close="pickerOpen = false"
      @pick="onAlbumPick"
    />
    <WallpaperMaskEditor
      v-if="maskEditorOpen && active"
      :photo="active"
      @close="maskEditorOpen = false"
      @save="onMaskSaved"
    />
    <WallpaperDialog
      v-if="result"
      :title="text.savedTitle"
      :close-label="text.close"
      @close="closeResult"
    >
      <div class="grid min-h-0 flex-1 place-items-center overflow-auto bg-echo-mist p-4">
        <img
          :src="result.url"
          :alt="text.savedTitle"
          class="max-h-full max-w-full object-contain shadow-lg [-webkit-touch-callout:default]"
        />
      </div>
      <footer
        class="flex shrink-0 flex-wrap items-center gap-3 border-t border-echo-line-soft px-4 py-3 sm:px-5"
      >
        <EchoButton v-if="canShare" @click="shareResult">{{ text.share }}</EchoButton>
        <a
          :href="result.url"
          :download="result.file.name"
          class="echo-btn echo-btn--outline echo-btn--md"
        >
          {{ text.download }}
        </a>
        <span class="font-accent text-[0.76rem] text-echo-muted">
          {{ size.width }} × {{ size.height }} · {{ (result.file.size / 1048576).toFixed(1) }} MB
        </span>
        <span class="w-full text-[0.8rem] text-echo-muted">{{ text.savedHint }}</span>
      </footer>
    </WallpaperDialog>
  </article>
</template>

<script setup lang="ts">
import {
  computed,
  defineComponent,
  h,
  markRaw,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
  watch,
} from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperAlbumPicker, {
  type AlbumImage,
} from '@/components/milet/wallpaper/WallpaperAlbumPicker.vue'
import WallpaperDialog from '@/components/milet/wallpaper/WallpaperDialog.vue'
import WallpaperMaskEditor from '@/components/milet/wallpaper/WallpaperMaskEditor.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import { usePetOverlay } from '@/composables/pet'
import { composeWallpaper, exportWallpaper } from '@/composables/wallpaper/composeWallpaper'
import {
  framePhoto,
  layoutsFor,
  MAX_PHOTOS,
  panPhoto,
  placePhoto,
  resolveCells,
  WALLPAPER_SIZES,
  zoomPhoto,
} from '@/composables/wallpaper/layouts'
import {
  averageTone,
  PhotoEffectRenderer,
  type PhotoLayers,
} from '@/composables/wallpaper/photoEffects'
import {
  createPhoto,
  createPhotoFromFile,
  PhotoError,
  releasePhoto,
} from '@/composables/wallpaper/photoSource'
import {
  applyPreset,
  WALLPAPER_PRESETS,
  type WallpaperPresetId,
} from '@/composables/wallpaper/presets'
import {
  createSettings,
  needsMask,
  type WallpaperBackground,
  type WallpaperDevice,
  type WallpaperPhoto,
  type WallpaperSize,
} from '@/composables/wallpaper/types'

const TABS = ['photos', 'style', 'subject', 'tone', 'layout'] as const
const BACKGROUNDS: WallpaperBackground[] = ['original', 'blur', 'mono', 'dim', 'color', 'gradient']
const TONES = ['brightness', 'contrast', 'saturation', 'warmth'] as const
/** 预览按屏幕像素绘制即可，单张照片不需要更大 */
const PREVIEW_EDGE = 960
/** 照片实际放大超过这个倍数时提示可能模糊 */
const UPSCALE_WARNING = 1.7

const WallpaperThumb = defineComponent({
  props: { source: { type: Object as () => HTMLCanvasElement, required: true } },
  setup(props) {
    const draw = (element: unknown) => {
      if (!(element instanceof HTMLCanvasElement)) return
      const { source } = props
      const scale = Math.max(112 / source.width, 128 / source.height)
      element.width = 112
      element.height = 128
      element
        .getContext('2d')
        ?.drawImage(
          source,
          (112 - source.width * scale) / 2,
          (128 - source.height * scale) / 2,
          source.width * scale,
          source.height * scale,
        )
    }
    return () => h('canvas', { ref: draw, class: 'h-full w-full' })
  },
})

const text = useWallpaperText()
const today = `${new Date().getMonth() + 1} / ${new Date().getDate()}`
const photos = ref<WallpaperPhoto[]>([])
const activeIndex = ref(0)
const settings = reactive(createSettings())
const device = ref<WallpaperDevice>('phone')
const sizeId = ref(WALLPAPER_SIZES.phone[0].id)
const deviceSize = shallowRef<{ device: WallpaperDevice; width: number; height: number } | null>(
  null,
)
const layoutIndex = ref(0)
const activeTab = ref<(typeof TABS)[number]>('photos')
const activePreset = ref<WallpaperPresetId | null>('plain')
const screenPreview = ref(false)
const pickerOpen = ref(false)
const maskEditorOpen = ref(false)
const loadingPhotos = ref(false)
const exporting = ref(false)
const unsupported = ref(false)
const messages = ref<string[]>([])
const result = shallowRef<{ url: string; file: File } | null>(null)
const canShare = ref(false)
const unsaved = ref(false)
const stageRef = ref<HTMLCanvasElement | null>(null)
const stageBoxRef = ref<HTMLElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const stageBox = reactive({ width: 300, height: 400 })

// 编辑时整页都要拖动和涂抹，桌宠先休息
usePetOverlay(() => true, 'wallpaper-studio')

const active = computed<WallpaperPhoto | undefined>(() => photos.value[activeIndex.value])
const sizes = computed<WallpaperSize[]>(() => {
  const own = deviceSize.value
  const list = WALLPAPER_SIZES[device.value]
  if (own?.device !== device.value) return list
  return [
    { id: 'device', label: `${text.value.thisDevice} ${own.width} × ${own.height}`, ...own },
    ...list,
  ]
})
const size = computed(() => sizes.value.find((item) => item.id === sizeId.value) || sizes.value[0])
const layouts = computed(() => layoutsFor(device.value, photos.value.length))
const cells = computed(() => layouts.value[layoutIndex.value] || layouts.value[0])
const stage = computed(() => {
  const scale = Math.min(stageBox.width / size.value.width, stageBox.height / size.value.height)
  return { width: size.value.width * scale, height: size.value.height * scale, scale }
})
/** 以成品像素为坐标的格子，拖动、缩放、清晰度都按它计算 */
const rects = computed(() =>
  resolveCells(cells.value, size.value.width, size.value.height, settings),
)

const activeOutline = computed(() => {
  const rect = rects.value[activeIndex.value]
  if (!active.value || photos.value.length < 2 || !rect) return null
  const { scale } = stage.value
  return {
    left: `${rect.x * scale}px`,
    top: `${rect.y * scale}px`,
    width: `${rect.width * scale}px`,
    height: `${rect.height * scale}px`,
  }
})

const lowResolution = computed(() =>
  photos.value
    .map((photo, index) => {
      const rect = rects.value[index]
      return rect && placePhoto(photo, rect).width / photo.source.width > UPSCALE_WARNING
        ? index + 1
        : 0
    })
    .filter(Boolean),
)

const maskMessage = computed(() => {
  if (active.value?.maskStatus === 'loading') return text.value.maskLoading
  if (active.value?.maskStatus === 'empty') return text.value.maskEmpty
  if (active.value?.maskStatus === 'error') return text.value.maskError
  return ''
})

const activeZoom = computed({
  get: () => active.value?.placement.zoom ?? 1,
  set: (value) => {
    const rect = rects.value[activeIndex.value]
    if (active.value && rect) zoomPhoto(active.value, rect, value / active.value.placement.zoom)
  },
})

function chipClass(selected = false) {
  return [
    'min-h-11 cursor-pointer rounded-full border px-4 text-[0.86rem] font-bold disabled:cursor-not-allowed disabled:opacity-40',
    selected
      ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
      : 'border-echo-line bg-white hover:border-echo-teal',
  ]
}

/* ---------- 绘制 ---------- */

let renderer: PhotoEffectRenderer | null = null
let frame = 0
let disposed = false
const layerCache = new Map<string, { key: string; layers: PhotoLayers }>()

function getRenderer() {
  if (!renderer || renderer.lost) {
    renderer = new PhotoEffectRenderer()
    layerCache.clear()
  }
  return renderer
}

function draw() {
  frame = 0
  const canvas = stageRef.value
  if (!canvas || disposed) return
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  const target = averageTone(photos.value)
  const targetKey = settings.unify ? JSON.stringify([settings.unify, target]) : ''
  try {
    const effects = getRenderer()
    composeWallpaper(canvas, {
      width: Math.max(1, Math.round(stage.value.width * ratio)),
      height: Math.max(1, Math.round(stage.value.height * ratio)),
      cells: cells.value,
      photos: photos.value,
      settings,
      layersOf: (photo) => {
        // 拖动和换版式不会改变单张照片的效果，命中缓存就不用重算
        const key = JSON.stringify([photo.effect, photo.maskVersion, targetKey])
        const cached = layerCache.get(photo.id)
        if (cached?.key === key) return cached.layers
        const layers = effects.render(photo, photo.preview, target, settings.unify, PREVIEW_EDGE)
        layerCache.set(photo.id, { key, layers })
        return layers
      },
    })
  } catch (error) {
    console.error('wallpaper render failed', error)
    unsupported.value = true
  }
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(draw)
}

watch([photos, settings, stage, cells], schedule, { deep: true })
watch(
  [photos, settings, cells, size],
  () => {
    if (photos.value.length) unsaved.value = true
  },
  { deep: true },
)

/* ---------- 照片 ---------- */

async function addPhotos(sources: { name: string; load: () => Promise<WallpaperPhoto> }[]) {
  loadingPhotos.value = true
  messages.value = []
  const preset = activePreset.value
  try {
    // 逐张解码，避免几张大图同时占用手机内存
    for (const source of sources.slice(0, MAX_PHOTOS - photos.value.length)) {
      try {
        const photo = await source.load()
        if (disposed) {
          releasePhoto(photo)
          return
        }
        photos.value.push(photo)
        layoutIndex.value = 0
        activeIndex.value = photos.value.length - 1
        if (preset && preset !== 'plain') applyPreset(preset, photos.value, settings)
      } catch (error) {
        const code = error instanceof PhotoError ? error.code : 'decode'
        messages.value.push(fillText(text.value.errors[code], { name: source.name }))
      }
    }
  } finally {
    loadingPhotos.value = false
  }
}

function onFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files || [])]
  input.value = ''
  void addPhotos(files.map((file) => ({ name: file.name, load: () => createPhotoFromFile(file) })))
}

function onAlbumPick(images: AlbumImage[]) {
  pickerOpen.value = false
  void addPhotos(
    images.map((image) => ({ name: image.name, load: () => createPhoto(image.url, image.name) })),
  )
}

function removeActive() {
  const [removed] = photos.value.splice(activeIndex.value, 1)
  if (!removed) return
  layerCache.delete(removed.id)
  releasePhoto(removed)
  layoutIndex.value = 0
  activeIndex.value = Math.max(0, Math.min(activeIndex.value, photos.value.length - 1))
  if (!photos.value.length) unsaved.value = false
}

function move(step: -1 | 1) {
  const from = activeIndex.value
  const to = from + step
  if (to < 0 || to >= photos.value.length) return
  const list = photos.value
  ;[list[from], list[to]] = [list[to], list[from]]
  activeIndex.value = to
}

function recenter() {
  if (!active.value) return
  active.value.placement = { zoom: 1, x: 0, y: 0, touched: false }
  frameAt(activeIndex.value)
}

function frameAt(index: number) {
  const photo = photos.value[index]
  const rect = rects.value[index]
  if (photo && rect) framePhoto(photo, rect)
}

// 换版式或尺寸后，没有手动调过位置的照片重新对准人物
watch([rects, () => photos.value.map((photo) => photo.id).join()], () => {
  photos.value.forEach((_, index) => frameAt(index))
})

/* ---------- 人物 ---------- */

async function extract(photo: WallpaperPhoto, force = false) {
  if (photo.maskStatus === 'loading' || (photo.mask && !force)) return
  photo.maskStatus = 'loading'
  // 让“正在提取”先显示出来，再开始占用主线程
  await new Promise((resolve) => setTimeout(resolve, 30))
  try {
    const { extractSubject } = await import('@/composables/wallpaper/subjectMask')
    const { mask, subject } = await extractSubject(photo.preview)
    if (disposed || !photos.value.includes(photo)) return
    photo.mask = markRaw(mask)
    photo.maskVersion += 1
    photo.subject = subject
    photo.maskStatus = subject ? 'ready' : 'empty'
    frameAt(photos.value.indexOf(photo))
  } catch (error) {
    console.error('subject extraction failed', error)
    photo.maskStatus = 'error'
  }
}

/** 逐张提取：分割会占用主线程，并行没有好处 */
let extracting = false
async function extractPending() {
  if (extracting) return
  extracting = true
  try {
    for (;;) {
      const next = photos.value.find(
        (photo) => needsMask(photo.effect) && !photo.mask && photo.maskStatus === 'none',
      )
      if (!next || disposed) return
      await extract(next)
    }
  } finally {
    extracting = false
  }
}

watch(
  () =>
    photos.value.map((photo) => `${photo.id}${needsMask(photo.effect)}${photo.maskStatus}`).join(),
  () => void extractPending(),
)

async function onMaskSaved(mask: HTMLCanvasElement) {
  maskEditorOpen.value = false
  if (!active.value) return
  const { measureSubject } = await import('@/composables/wallpaper/subjectMask')
  active.value.mask = markRaw(mask)
  active.value.maskVersion += 1
  active.value.subject = measureSubject(mask)
  active.value.maskStatus = active.value.subject ? 'ready' : 'empty'
}

function chooseBackground(background: WallpaperBackground) {
  if (!active.value) return
  active.value.effect.background = background
  active.value.effect.dim = background === 'dim' ? 55 : 0
}

function choosePreset(id: WallpaperPresetId) {
  activePreset.value = id
  applyPreset(id, photos.value, settings)
}

function applyToneToAll() {
  if (!active.value) return
  for (const photo of photos.value) {
    for (const key of TONES) photo.effect[key] = active.value.effect[key]
  }
}

function resetTone() {
  if (!active.value) return
  for (const key of TONES) active.value.effect[key] = 0
}

/* ---------- 版式 ---------- */

function chooseDevice(value: WallpaperDevice) {
  device.value = value
  layoutIndex.value = 0
  sizeId.value = deviceSize.value?.device === value ? 'device' : WALLPAPER_SIZES[value][0].id
}

/* ---------- 手势 ---------- */

const pointers = new Map<number, { x: number; y: number }>()

function stagePoint(event: MouseEvent) {
  const box = stageRef.value!.getBoundingClientRect()
  return {
    x: ((event.clientX - box.left) / box.width) * size.value.width,
    y: ((event.clientY - box.top) / box.height) * size.value.height,
  }
}

function cellAt(point: { x: number; y: number }) {
  return rects.value.findIndex(
    (rect) =>
      point.x >= rect.x &&
      point.x <= rect.x + rect.width &&
      point.y >= rect.y &&
      point.y <= rect.y + rect.height,
  )
}

function onPointerDown(event: PointerEvent) {
  if (!photos.value.length || event.button !== 0) return
  stageRef.value?.setPointerCapture(event.pointerId)
  const point = stagePoint(event)
  if (!pointers.size) {
    const index = cellAt(point)
    if (index >= 0 && photos.value[index]) activeIndex.value = index
  }
  pointers.set(event.pointerId, point)
}

function onPointerMove(event: PointerEvent) {
  const previous = pointers.get(event.pointerId)
  const rect = rects.value[activeIndex.value]
  if (!previous || !active.value || !rect) return
  const point = stagePoint(event)
  const dx = point.x - previous.x
  const dy = point.y - previous.y
  if (pointers.size >= 2) {
    const other = [...pointers].find(([id]) => id !== event.pointerId)![1]
    const before = Math.hypot(previous.x - other.x, previous.y - other.y)
    const after = Math.hypot(point.x - other.x, point.y - other.y)
    panPhoto(active.value, rect, dx / 2, dy / 2)
    if (before > 0) {
      const focus = { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 }
      zoomPhoto(active.value, rect, after / before, focus.x, focus.y)
    }
  } else if (dx || dy) {
    panPhoto(active.value, rect, dx, dy)
  }
  pointers.set(event.pointerId, point)
}

function onPointerEnd(event: PointerEvent) {
  pointers.delete(event.pointerId)
}

function onWheel(event: WheelEvent) {
  const point = photos.value.length ? stagePoint(event) : null
  const index = point ? cellAt(point) : -1
  const photo = photos.value[index]
  if (!point || !photo) return
  event.preventDefault()
  activeIndex.value = index
  zoomPhoto(photo, rects.value[index], Math.exp(-event.deltaY * 0.0012), point.x, point.y)
}

/* ---------- 导出 ---------- */

async function save() {
  if (!photos.value.length || exporting.value) return
  exporting.value = true
  messages.value = []
  await new Promise((resolve) => setTimeout(resolve, 30))
  try {
    const blob = await exportWallpaper(
      getRenderer(),
      {
        width: size.value.width,
        height: size.value.height,
        cells: cells.value,
        photos: photos.value,
        settings,
      },
      'image/jpeg',
    )
    const file = new File([blob], `milet-wallpaper-${size.value.width}x${size.value.height}.jpg`, {
      type: blob.type,
    })
    canShare.value =
      window.matchMedia('(pointer: coarse)').matches &&
      Boolean(navigator.canShare?.({ files: [file] }))
    result.value = { url: URL.createObjectURL(blob), file }
    unsaved.value = false
  } catch (error) {
    console.error('wallpaper export failed', error)
    messages.value = [text.value.errors.export]
  } finally {
    exporting.value = false
  }
}

async function shareResult() {
  if (!result.value) return
  try {
    await navigator.share({ files: [result.value.file] })
  } catch {
    // 用户取消分享，不需要提示
  }
}

function closeResult() {
  if (result.value) URL.revokeObjectURL(result.value.url)
  result.value = null
}

/* ---------- 生命周期 ---------- */

let resizeObserver: ResizeObserver | null = null

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (unsaved.value) event.preventDefault()
}

onBeforeRouteLeave(() => !unsaved.value || window.confirm(text.value.leave))

onMounted(() => {
  const ratio = window.devicePixelRatio || 1
  const width = Math.round(window.screen.width * ratio)
  const height = Math.round(window.screen.height * ratio)
  const own: WallpaperDevice = window.matchMedia('(pointer: coarse)').matches ? 'phone' : 'pc'
  // 手机横屏打开时宽高会对调；过大的屏幕限制在 4K 以内
  const [long, short] = [Math.max(width, height), Math.min(width, height)]
  const limit = Math.min(1, 3840 / long)
  deviceSize.value = {
    device: own,
    width: Math.round((own === 'phone' ? short : long) * limit),
    height: Math.round((own === 'phone' ? long : short) * limit),
  }
  chooseDevice(own)

  resizeObserver = new ResizeObserver(([entry]) => {
    stageBox.width = entry.contentRect.width
    stageBox.height = entry.contentRect.height
  })
  if (stageBoxRef.value) resizeObserver.observe(stageBoxRef.value)
  window.addEventListener('beforeunload', onBeforeUnload)
  schedule()
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  window.removeEventListener('beforeunload', onBeforeUnload)
  closeResult()
  photos.value.forEach(releasePhoto)
  layerCache.clear()
  renderer?.dispose()
})
</script>
