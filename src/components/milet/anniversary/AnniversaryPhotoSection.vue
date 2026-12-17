<template>
  <section
    :id="`anniversary-chapter-${chapter.id}`"
    class="anniversary-slide anniversary-slide-photos"
    :class="[compact ? 'is-compact-layout' : 'is-stage-layout', `is-${fireworksState}`, { 'is-paused': fireworksPaused }]"
    data-time="night"
    data-page-scroll-anchor="anniversary-chapter-photos"
    :inert="active ? undefined : true"
    :aria-hidden="active ? undefined : 'true'"
  >
    <!-- 背景：纵向布局时自带夜空与水面；烟花放映时在这里的画布上画远处的小烟花、被照亮的天空、烟和水面倒影 -->
    <div ref="backdropEl" class="fw-backdrop" aria-hidden="true">
      <template v-if="compact">
        <i v-for="star in stars" :key="star.id" class="fw-star" :style="star.style"></i>
      </template>
      <div ref="waterEl" class="fw-water">
        <template v-if="compact">
          <i class="fw-horizon"></i>
          <i v-for="glint in glints" :key="glint.id" class="fw-glint" :style="glint.style"></i>
        </template>
      </div>
      <canvas v-if="show" :key="`sky-${show.key}`" ref="skyCanvasEl" class="fw-canvas"></canvas>
    </div>

    <div class="mobile-slide-shell photos-shell mx-auto grid w-full items-center gap-8 md:gap-x-10">
      <div class="anniversary-copy">
        <p class="anniv-eyebrow">{{ chapter.eyebrow }}</p>
        <AnniversaryChapterHeading :title="chapter.title" />
        <p class="anniversary-body anniv-body-text photos-lead">
          {{
            lang === 'ja'
              ? 'この一年の milet の日をひとつずつ花火にして、記念日の夜空でいっしょに咲かせます。'
              : '把这一年的每一次 milet の日 点成一朵烟花，在周年的夜空里一起绽放。'
          }}
        </p>
        <div class="anniversary-actions photos-actions">
          <EchoButton v-if="canReplay" class="anniv-primary" @click="$emit('replay')">
            <span aria-hidden="true">✦</span>
            {{ lang === 'ja' ? 'もう一度花火を' : '再放一次烟花' }}
          </EchoButton>
          <EchoButton
            variant="outline"
            class="anniv-secondary"
            icon="arrow"
            :to="{ name: 'miletAnniversary', params: { lang: routeLang } }"
          >
            {{ lang === 'ja' ? 'アーカイブへ戻る' : '返回周年归档' }}
          </EchoButton>
        </div>
        <p v-if="photos.length" class="anniversary-body photos-hint">
          {{ lang === 'ja' ? '写真を選ぶと、その日のひとことが見られます。' : '点一张照片，看看那一天留下的话。' }}
        </p>
      </div>

      <div
        ref="stageEl"
        class="fw-stage anniversary-body"
        :class="{ 'has-focus': focusedIndex != null }"
        @pointerleave="handleStagePointerLeave"
        @click="handleStageClick"
        @keydown.esc="focusedIndex = null"
      >
        <!-- 照片烟花与终章画在叠在照片上方的画布里；画布和背景一样大，炸开的星点不会被舞台边缘裁掉 -->
        <div v-if="show" :key="`show-${show.key}`" class="fw-show" aria-hidden="true">
          <canvas ref="frontCanvasEl" class="fw-canvas" :style="show.frontBox"></canvas>
          <i ref="endMarkerEl" class="fw-end-marker" :style="show.endMarker" @animationend.self="emit('showEnd')"></i>
        </div>

        <p v-if="!photos.length" class="fw-empty" role="status">
          {{ lang === 'ja' ? 'この年の写真は準備中です。' : '这一年的照片仍在整理中。' }}
        </p>

        <button
          v-for="(photo, index) in photos"
          :key="photo.id"
          type="button"
          class="fw-photo"
          :class="{ 'is-focused': focusedIndex === index }"
          :style="photoStyle(index)"
          :aria-label="photoLabel(photo)"
          :aria-describedby="focusedIndex === index ? captionId : undefined"
          @pointerdown="lastPointerType = $event.pointerType"
          @pointerenter="handlePhotoPointerEnter(index, $event)"
          @focus="handlePhotoFocus(index, $event)"
          @blur="handlePhotoBlur"
          @click.stop="handlePhotoClick(index)"
        >
          <span class="fw-photo-frame">
            <img :src="anniversaryImageUrl(photo.image)" :alt="photo.alt" :loading="preload ? 'eager' : 'lazy'" decoding="async" />
            <span class="fw-stamp" aria-hidden="true">{{ photo.month }}</span>
          </span>
          <template v-if="focusedIndex === index">
            <i v-for="star in twinkles" :key="star" class="fw-twinkle" :class="`is-${star}`" aria-hidden="true"></i>
          </template>
        </button>

        <div class="fw-finale" :style="{ '--tf': `${finaleTime}s`, '--number-scale': numberBox.scale, '--number-k': numberBox.k }" aria-hidden="true">
          <svg class="fw-number" :viewBox="`0 0 ${numberBox.width} 220`">
            <g>
              <text class="is-fill" :x="numberBox.width / 2" y="192" text-anchor="middle" font-size="236">{{ anniversaryNo }}</text>
              <text class="is-dots" :x="numberBox.width / 2" y="192" text-anchor="middle" font-size="236">{{ anniversaryNo }}</text>
            </g>
          </svg>
          <p class="fw-greeting">
            <span class="fw-greeting-inner">
              <span class="fw-greeting-kicker">HAPPY {{ anniversaryNo }}{{ ordinalSuffix(anniversaryNo) }} ANNIVERSARY</span>
              <span class="fw-greeting-name">milet</span>
              <span class="fw-greeting-years">{{ yearsLabel }}</span>
              <i class="fw-sparkler"></i>
            </span>
          </p>
        </div>

        <div
          v-if="focusedPhoto"
          :id="captionId"
          class="fw-caption"
          :class="{ 'is-compact': compact }"
          :style="captionStyle"
        >
          <b>{{ focusedPhoto.month }} · milet の日</b>
          <p>{{ captionText(focusedPhoto) }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import type { AnniversaryChapter, AnniversaryLang, AnniversaryPhoto } from '@/composables/miletAnniversary'
import AnniversaryChapterHeading from './AnniversaryChapterHeading.vue'
import {
  addRocket,
  addShell,
  createFireworksRenderer,
  createFireworksScene,
  parseCssColor,
  type FireworksRenderer,
  type FireworksScene,
  type Rgb,
  type ShellKind,
} from './fireworksCanvas'
import {
  anniversaryImageUrl,
  fireworksFinaleTime,
  fireworksFirstLaunch as firstLaunch,
  fireworksLaunchStep as launchStep,
  ordinalSuffix,
  starField,
  waterGlints,
} from './anniversaryDisplay'

type FireworksState = 'static' | 'armed' | 'playing'

const props = defineProps<{
  chapter: AnniversaryChapter
  photos: AnniversaryPhoto[]
  lang: AnniversaryLang
  routeLang: string
  anniversaryNo: number
  yearsLabel: string
  active: boolean
  compact: boolean
  preload: boolean
  canReplay: boolean
  fireworksState: FireworksState
  fireworksRun: number
  fireworksPaused: boolean
}>()

const emit = defineEmits<{
  (event: 'replay'): void
  (event: 'showEnd'): void
  (event: 'stageVisibility', visible: boolean): void
}>()

interface FireworksShow {
  key: number
  frontBox: Record<string, string>
  endMarker: Record<string, string>
}

interface PhotoLayout {
  x: number
  y: number
  w: number
  r: string
}

const palette = [
  'var(--color-echo-spark-lilac)',
  'var(--color-echo-spark-gold)',
  'var(--color-echo-spark-sky)',
  'var(--color-echo-spark-rose)',
  'var(--color-echo-spark-white)',
]
// 画布用的颜色：前 5 个和照片的 --c 一一对应，之后是终章金色
const canvasColorNames = [
  '--color-echo-spark-lilac',
  '--color-echo-spark-gold',
  '--color-echo-spark-sky',
  '--color-echo-spark-rose',
  '--color-echo-spark-white',
  '--color-echo-spark-finale',
]
const GOLD = 1
const WHITE = 4
const FINALE = 5
const LILAC = 0
// 照片烟花轮流换四种：菊、牡丹（中途变色）、芯入菊、千轮（熄灭处噼啪闪光）
const shellKinds: ShellKind[] = ['chrysanthemum', 'peony', 'pistil', 'crackle']
const twinkles = ['top-left', 'top-right', 'bottom-right', 'middle-left']
const captionId = 'anniversary-photo-caption'

const backdropEl = ref<HTMLElement | null>(null)
const waterEl = ref<HTMLElement | null>(null)
const stageEl = ref<HTMLElement | null>(null)
const frontCanvasEl = ref<HTMLCanvasElement | null>(null)
const skyCanvasEl = ref<HTMLCanvasElement | null>(null)
const endMarkerEl = ref<HTMLElement | null>(null)
const show = shallowRef<FireworksShow | null>(null)
const focusedIndex = ref<number | null>(null)
const captionStyle = ref<Record<string, string>>({})
const lastPointerType = ref('mouse')

const stars = starField(23, 60, 88)
const glints = waterGlints(24, 26)

const finaleTime = computed(() => fireworksFinaleTime(props.photos.length))
// 点阵数字的画布随位数变宽（一位数 200，每多一位 +120）；两位数以上整体缩到 80%，不挤占四周的照片
const numberBox = computed(() => {
  const digits = Math.max(1, String(props.anniversaryNo).length)
  const width = 80 + digits * 120
  return { width, scale: width / 200, k: digits > 1 ? 0.8 : 1 }
})
const focusedPhoto = computed(() => (focusedIndex.value == null ? null : props.photos[focusedIndex.value] ?? null))

function percent(value: string, fallback: number) {
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function angle(value: string) {
  return /^-?\d+(\.\d+)?deg$/.test(value.trim()) ? value.trim() : '0deg'
}

// 横向舞台用数据里的 final 坐标；纵向布局改成三列错落，上下各留照片、中间空出一条给终章数字
const layouts = computed<PhotoLayout[]>(() => {
  const count = props.photos.length
  if (!props.compact) {
    return props.photos.map((photo) => ({
      x: percent(photo.final.x, 0),
      y: percent(photo.final.y, 0),
      w: percent(photo.final.w, 15),
      r: angle(photo.final.r),
    }))
  }
  const columns = count > 12 ? 4 : 3
  const width = columns === 3 ? 27 : 21
  const rows = Math.ceil(count / columns)
  const topRows = Math.ceil(rows / 2)
  const bottomRows = rows - topRows
  const step = Math.min(17.5, 33 / Math.max(1, topRows))
  const tilts = [-5, 3, -2, 5, -4, 2, 4, -3, 6, -5, 3, -2]
  return props.photos.map((_, index) => {
    const row = Math.floor(index / columns)
    const column = index % columns
    const inRow = Math.min(columns, count - row * columns)
    const gap = (100 - width * columns) / (columns + 1)
    const rowWidth = inRow * width + (inRow - 1) * gap
    const x = (100 - rowWidth) / 2 + column * (width + gap)
    const y = row < topRows ? 0.5 + row * step : 82.5 - (bottomRows - 1 - (row - topRows)) * step
    return { x, y: y + [0, 1.4, -0.6, 0.8][column], w: width, r: `${tilts[index % tilts.length]}deg` }
  })
})

function photoStyle(index: number) {
  const layout = layouts.value[index]
  return {
    '--x': `${layout.x}%`,
    '--y': `${layout.y}%`,
    '--w': `${layout.w}%`,
    '--r': layout.r,
    '--c': palette[index % palette.length],
    '--t': `${(firstLaunch + index * launchStep + 0.6).toFixed(2)}s`,
  }
}

function looksLikeFileName(text: string) {
  return /\.(jpe?g|png|webp|gif|avif)$/i.test(text.trim())
}

function captionText(photo: AnniversaryPhoto) {
  if (photo.caption && !looksLikeFileName(photo.caption)) return photo.caption
  if (photo.alt && !looksLikeFileName(photo.alt)) return photo.alt
  return props.lang === 'ja' ? 'この日のひとことは、まだ届いていません。' : '这一天还没有留下文字。'
}

function photoLabel(photo: AnniversaryPhoto) {
  return `${photo.month}: ${captionText(photo)}`
}

// 留言卡放在照片旁边：横向舞台按左右空间决定放哪边，纵向布局放在照片下方（靠底时放上方）
function placeCaption(index: number) {
  const stage = stageEl.value
  const layout = layouts.value[index]
  if (!stage || !layout) return
  const width = stage.clientWidth
  const height = stage.clientHeight
  const cardWidth = props.compact ? 200 : 210
  const photoWidth = (layout.w / 100) * width
  const photoHeight = photoWidth * 1.25
  const left = (layout.x / 100) * width
  const top = (layout.y / 100) * height
  const clampLeft = (value: number) => Math.max(-8, Math.min(width - cardWidth + 8, value))
  if (props.compact) {
    const centered = clampLeft(left + photoWidth / 2 - cardWidth / 2)
    const below = top + photoHeight + 12
    captionStyle.value =
      below + 120 > height
        ? { left: `${centered}px`, bottom: `${height - top + 12}px` }
        : { left: `${centered}px`, top: `${below}px` }
    return
  }
  const onLeftHalf = left + photoWidth / 2 < width / 2
  const x = onLeftHalf ? left + photoWidth + 14 : left - cardWidth - 14
  captionStyle.value = { left: `${clampLeft(x)}px`, top: `${Math.max(0, top + 6)}px` }
}

function focusPhoto(index: number) {
  focusedIndex.value = index
  placeCaption(index)
}

function handlePhotoPointerEnter(index: number, event: PointerEvent) {
  if (event.pointerType === 'mouse') focusPhoto(index)
}

function handlePhotoFocus(index: number, event: FocusEvent) {
  const target = event.target as HTMLElement | null
  if (target?.matches(':focus-visible')) focusPhoto(index)
}

function handlePhotoBlur(event: FocusEvent) {
  const next = event.relatedTarget
  if (next instanceof Element && next.closest('.fw-photo')) return
  if (lastPointerType.value !== 'mouse') return
  focusedIndex.value = null
}

function handlePhotoClick(index: number) {
  if (lastPointerType.value === 'mouse') {
    focusPhoto(index)
    return
  }
  if (focusedIndex.value === index) focusedIndex.value = null
  else focusPhoto(index)
}

function handleStagePointerLeave(event: PointerEvent) {
  if (event.pointerType === 'mouse') focusedIndex.value = null
}

function handleStageClick(event: MouseEvent) {
  if (!(event.target instanceof Element) || !event.target.closest('.fw-photo')) focusedIndex.value = null
}

// ---------- 烟花放映：只在客户端、放映开始的那一刻按舞台实际尺寸生成 ----------

interface BuiltShow {
  meta: FireworksShow
  scene: FireworksScene
  width: number
  height: number
}

function buildShow(key: number): BuiltShow | null {
  const stage = stageEl.value
  const backdrop = backdropEl.value
  const water = waterEl.value
  if (!stage || !backdrop || !water) return null
  const width = stage.clientWidth
  const height = stage.clientHeight
  if (!width || !height) return null
  const stageRect = stage.getBoundingClientRect()
  const backdropRect = backdrop.getBoundingClientRect()
  const waterRect = water.getBoundingClientRect()
  if (!backdropRect.width || !backdropRect.height) return null
  // 所有坐标都换算到背景（整个章节）上：两张画布都和背景一样大
  const offsetX = stageRect.left - backdropRect.left
  const offsetY = stageRect.top - backdropRect.top
  const horizon = waterRect.top - backdropRect.top
  const compact = props.compact
  const scale = compact ? Math.max(0.75, Math.min(1.2, width / 322)) : Math.max(0.8, Math.min(1.15, width / 700))
  const finale = finaleTime.value
  const scene = createFireworksScene({ top: horizon, height: waterRect.height })

  layouts.value.forEach((layout, index) => {
    const color = index % 5
    const photoWidth = (layout.w / 100) * width
    const cx = offsetX + (layout.x / 100) * width + photoWidth / 2
    const cy = offsetY + (layout.y / 100) * height + (photoWidth * 1.25) / 2
    const time = firstLaunch + index * launchStep
    addRocket(scene, { x: cx, y: cy, fromY: horizon, t: time, dur: 0.55, color: GOLD, scale, seed: 100 + index })
    addShell(scene, {
      kind: shellKinds[index % shellKinds.length],
      x: cx,
      y: cy,
      t: time + 0.55,
      radius: (compact ? 76 : 88 + photoWidth * 0.5) * scale,
      color,
      accent: color === GOLD ? WHITE : index % 4 === 1 ? (color + 2) % 5 : GOLD,
      sparkle: WHITE,
      count: compact ? 42 : 64,
      scale,
      seed: 200 + index,
    })
  })

  // 终章：金色冠菊（长拖尾慢慢垂下）+ 薰衣草色的芯 + 碎金闪光
  const fx = offsetX + width / 2
  const fy = offsetY + height * (compact ? 0.47 : 0.45)
  addRocket(scene, { x: fx, y: fy, fromY: horizon, t: finale - 0.62, dur: 0.62, color: FINALE, scale, seed: 777 })
  addShell(scene, {
    kind: 'kamuro',
    x: fx,
    y: fy,
    t: finale,
    radius: (compact ? 150 : 250) * scale,
    color: FINALE,
    accent: LILAC,
    sparkle: WHITE,
    count: compact ? 100 : 150,
    scale,
    seed: 777,
  })

  // 背景天空里的远处小烟花，只烘托气氛；终章前后再各补一发（纵向布局不放）
  if (!compact) {
    const background: Array<[number, number, number, number]> = [
      [0.16, 0.2, 1.7, 2],
      [0.9, 0.16, 3.3, 3],
      [0.3, 0.12, 4.9, 1],
    ]
    background
      .filter(([, , time]) => time < finale - 0.6)
      .concat([
        [0.07, 0.24, finale - 0.3, 0],
        [0.93, 0.2, finale + 0.45, 2],
      ])
      .forEach(([rx, ry, time, color], index) => {
        const x = rx * backdropRect.width
        const y = ry * backdropRect.height
        addRocket(scene, { x, y, fromY: horizon, t: time - 0.55, dur: 0.55, color: GOLD, scale: 0.8, seed: 300 + index, far: true })
        addShell(scene, {
          kind: index % 2 ? 'peony' : 'chrysanthemum',
          x,
          y,
          t: time,
          radius: 60,
          color,
          accent: (color + 2) % 5,
          sparkle: WHITE,
          count: 34,
          scale: 0.8,
          seed: 400 + index,
          far: true,
        })
      })
  }

  return {
    meta: {
      key,
      frontBox: {
        left: `${(-offsetX).toFixed(1)}px`,
        top: `${(-offsetY).toFixed(1)}px`,
        width: `${backdropRect.width.toFixed(1)}px`,
        height: `${backdropRect.height.toFixed(1)}px`,
      },
      // 最后一片纸屑落完的时间点：通知页面放映结束；它的动画时间也是画布的时钟
      endMarker: { '--t': `${(finale + 4.4).toFixed(2)}s` },
    },
    scene,
    width: backdropRect.width,
    height: backdropRect.height,
  }
}

let renderer: FireworksRenderer | null = null
let frame = 0
let lastTime = -1
let fallbackTime = 0
let fallbackNow = 0

/**
 * 画布的时钟直接读结束标记的 CSS 动画时间：暂停（翻走章节、切走标签页、滚出视口）时它和照片的动画一起停，
 * 不会错位。浏览器不支持 getAnimations 时退回自己计时，暂停期间不前进。
 */
function showTime(now: number) {
  const animation = endMarkerEl.value?.getAnimations?.()[0]
  const current = animation?.currentTime
  if (typeof current === 'number') return current / 1000
  if (fallbackNow && !props.fireworksPaused) fallbackTime += (now - fallbackNow) / 1000
  fallbackNow = now
  return fallbackTime
}

function renderFrame(now: number) {
  frame = requestAnimationFrame(renderFrame)
  if (!renderer) return
  const time = showTime(now)
  if (time === lastTime) return
  lastTime = time
  renderer.draw(time)
}

function stopRenderer() {
  if (frame) cancelAnimationFrame(frame)
  frame = 0
  renderer = null
  lastTime = -1
  fallbackTime = 0
  fallbackNow = 0
}

function startRenderer(built: BuiltShow) {
  const front = frontCanvasEl.value
  const sky = skyCanvasEl.value
  const stage = stageEl.value
  if (!front || !sky || !stage || typeof window === 'undefined') return
  const styles = getComputedStyle(stage)
  const colors = canvasColorNames.map((name) => parseCssColor(styles.getPropertyValue(name).trim(), [255, 236, 200]))
  const white: Rgb = [255, 255, 255]
  // 前景画布最多 2 倍像素，整张超过约 420 万像素时降低倍率；背景只有柔光和远处小烟花，用 1 倍
  const area = built.width * built.height
  const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4_200_000 / Math.max(1, area)))
  renderer = createFireworksRenderer({
    front,
    sky,
    scene: built.scene,
    colors,
    hot: white,
    smoke: parseCssColor(styles.getPropertyValue('--color-echo-night-ink').trim(), white),
    width: built.width,
    height: built.height,
    frontDpr: Math.max(1, dpr),
    skyDpr: 1,
  })
  if (renderer) frame = requestAnimationFrame(renderFrame)
}

watch(
  () => [props.fireworksRun, props.fireworksState] as const,
  ([run, state], previous) => {
    if (state !== 'playing') {
      stopRenderer()
      show.value = null
      return
    }
    if (previous && previous[0] === run && previous[1] === 'playing' && show.value) return
    focusedIndex.value = null
    stopRenderer()
    show.value = null
    void nextTick(async () => {
      if (props.fireworksState !== 'playing' || props.fireworksRun !== run) return
      const built = buildShow(run)
      show.value = built?.meta ?? null
      if (!built) return
      await nextTick()
      if (show.value?.key !== run || props.fireworksState !== 'playing') return
      startRenderer(built)
    })
  },
)

watch(
  () => props.compact,
  () => {
    focusedIndex.value = null
  },
)

// 纵向布局里舞台露出三分之一以上才开始（或继续）放烟花，滚走时暂停
let stageObserver: IntersectionObserver | null = null

onMounted(() => {
  if (typeof IntersectionObserver === 'undefined' || !stageEl.value) {
    emit('stageVisibility', true)
    return
  }
  stageObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1]
      if (entry) emit('stageVisibility', entry.isIntersecting && entry.intersectionRatio >= 0.35)
    },
    { threshold: [0, 0.35, 0.6] },
  )
  stageObserver.observe(stageEl.value)
})

onBeforeUnmount(() => {
  stopRenderer()
  stageObserver?.disconnect()
  stageObserver = null
})
</script>

<style scoped>
.photos-shell { position: relative; z-index: 1; grid-template-columns: minmax(0, 1fr); }
.is-stage-layout .photos-shell { grid-template-columns: minmax(0, 0.72fr) minmax(0, 1.28fr); }

.photos-lead { margin-top: 1.25rem; max-width: 25rem; }
.photos-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 1.6rem; }
.photos-hint { margin-top: 1.1rem; color: var(--anniv-soft); font-size: 0.8125rem; letter-spacing: 0.04em; }

.anniversary-slide-photos { overflow-x: clip; }

/* ---------- 背景 ---------- */
.fw-backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.is-compact-layout .fw-backdrop {
  background:
    radial-gradient(90% 20% at 60% 92%, color-mix(in srgb, var(--color-echo-night-horizon) 35%, transparent), transparent 70%),
    linear-gradient(180deg, var(--color-echo-dusk-sky-top) 0, var(--color-echo-night-glow) 5rem, var(--color-echo-night-sky-low) 11rem, var(--color-echo-night-sky-mid) 24rem, var(--color-echo-night-sky-upper) 52%, var(--color-echo-night-sky-mid) 80%, var(--color-echo-night-glow) 90%, var(--color-echo-night-afterglow) 100%);
}

.fw-water {
  position: absolute;
  inset: auto 0 0;
  height: 9.4%;
}

.is-compact-layout .fw-water {
  height: clamp(3rem, 9vh, 5rem);
  overflow: hidden;
  background: linear-gradient(180deg, var(--color-echo-night-water), var(--color-echo-night-water-deep));
}

.fw-star {
  position: absolute;
  width: var(--star-size);
  height: var(--star-size);
  border-radius: 50%;
  background: #fff;
  opacity: var(--star-opacity);
  box-shadow: 0 0 4px rgba(255, 255, 255, 0.7);
  animation: fw-twinkle-star var(--star-duration) ease-in-out var(--star-delay) infinite alternate;
}

.fw-horizon {
  position: absolute;
  inset: 0 0 auto;
  height: 1px;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-echo-night-horizon) 75%, transparent) 30%, color-mix(in srgb, var(--color-echo-dusk-horizon) 90%, transparent) 62%, transparent);
}

.fw-glint {
  position: absolute;
  height: 1.5px;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-echo-spark-white) 75%, transparent), transparent);
  opacity: 0.25;
  animation: fw-glint var(--glint-duration) ease-in-out var(--glint-delay) infinite alternate;
}

.fw-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

/* ---------- 舞台 ---------- */
.fw-stage {
  position: relative;
  width: 100%;
  height: min(38.75rem, calc(100dvh - 9.5rem));
}

.is-compact-layout .fw-stage {
  width: min(100%, 26rem);
  height: auto;
  aspect-ratio: 9 / 19;
  margin-inline: auto;
}

.fw-show { position: absolute; inset: 0; pointer-events: none; }
/* 前景画布的位置和尺寸由脚本按背景算出（覆盖整个章节），叠在照片（2）之上、终章数字（4）之下 */
.fw-show .fw-canvas { inset: auto; z-index: 3; }

/* 外层负责位置、倾斜、悬停放大和变暗；内层相框负责放映时的显影动画，两者互不覆盖 */
.fw-photo {
  position: absolute;
  left: var(--x);
  top: var(--y);
  z-index: 2;
  width: var(--w);
  aspect-ratio: 4 / 5;
  border: 0;
  border-radius: 9px;
  background: transparent;
  padding: 0;
  transform: rotate(var(--r));
  transition: rotate 260ms var(--anniversary-ease-out, ease-out), scale 260ms var(--anniversary-ease-out, ease-out), opacity 220ms ease, filter 220ms ease;
}

.fw-photo-frame {
  position: absolute;
  inset: 0;
  display: block;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.94);
  padding: 3px;
  box-shadow: 0 18px 40px -16px rgba(0, 0, 0, 0.75), 0 0 36px -6px var(--c);
  transition: box-shadow 220ms ease;
}

.fw-photo img {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 6px;
  object-fit: cover;
}

.fw-photo:focus-visible {
  outline: 3px solid var(--color-echo-lavender-soft);
  outline-offset: 4px;
}

.fw-stamp {
  position: absolute;
  right: 8px;
  bottom: 7px;
  color: var(--color-echo-film-stamp);
  font: 700 0.625rem/1 var(--font-mono);
  letter-spacing: 0.06em;
  text-shadow: 0 0 4px color-mix(in srgb, var(--color-echo-film-stamp) 95%, transparent), 0 0 10px color-mix(in srgb, var(--color-echo-film-stamp) 60%, transparent);
}

.fw-photo.is-focused {
  z-index: 6;
  rotate: calc(var(--r) * -1);
  scale: 1.16;
}

.fw-photo.is-focused .fw-photo-frame {
  box-shadow: 0 26px 50px -18px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.9), 0 0 48px -2px var(--c);
}

.fw-stage.has-focus .fw-photo:not(.is-focused) { opacity: 0.42; filter: saturate(0.7); }
.fw-stage.has-focus .fw-finale { opacity: 0.55; }

.fw-twinkle {
  position: absolute;
  width: 14px;
  height: 14px;
  background: color-mix(in srgb, var(--color-echo-spark-finale) 70%, white);
  clip-path: polygon(50% 0, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0 50%, 40% 40%);
  filter: drop-shadow(0 0 4px var(--color-echo-spark-gold));
  pointer-events: none;
}

.fw-twinkle.is-top-left { left: -9px; top: -9px; }
.fw-twinkle.is-top-right { right: -7px; top: -11px; transform: scale(0.7); }
.fw-twinkle.is-bottom-right { right: -9px; bottom: 8px; transform: scale(0.85); }
.fw-twinkle.is-middle-left { left: -12px; top: 55%; transform: scale(0.6); }

.fw-caption {
  position: absolute;
  z-index: 7;
  width: 13.125rem;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 12px;
  background: color-mix(in srgb, var(--color-echo-night-water-deep) 88%, transparent);
  padding: 0.75rem 0.875rem 0.8rem;
  box-shadow: 0 20px 40px -20px rgba(0, 0, 0, 0.9);
  backdrop-filter: blur(6px);
  pointer-events: none;
}

.fw-caption.is-compact { width: 12.5rem; }

.fw-caption b {
  display: block;
  color: var(--color-echo-gold-soft);
  font: 600 0.625rem/1 var(--font-accent);
  letter-spacing: 0.2em;
}

.fw-caption p {
  margin: 0.5rem 0 0;
  color: var(--color-echo-night-ink);
  font-family: var(--font-hand);
  font-size: 0.94rem;
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.fw-empty {
  position: absolute;
  left: 50%;
  bottom: 10%;
  z-index: 5;
  margin: 0;
  color: var(--anniv-soft);
  font-size: 0.875rem;
  text-align: center;
  white-space: nowrap;
  transform: translateX(-50%);
}

/* ---------- 终章：点阵数字与贺词 ---------- */
.fw-finale {
  --number-w: 10.625rem;
  position: absolute;
  left: 50%;
  top: 45%;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
  transform: translate(-50%, calc(var(--number-w) * var(--number-k, 1) * -0.55 - 0.875rem));
  transition: opacity 220ms ease;
}

.is-compact-layout .fw-finale { --number-w: min(8rem, 36vw); top: 47%; }

.fw-number {
  width: calc(var(--number-w) * var(--number-k, 1) * var(--number-scale, 1));
  height: calc(var(--number-w) * var(--number-k, 1) * 1.1);
  overflow: visible;
}

.fw-number text {
  font-family: var(--font-display);
  font-weight: 600;
  font-variant-numeric: lining-nums;
}

.fw-number .is-fill {
  fill: color-mix(in srgb, var(--color-echo-spark-finale) 10%, transparent);
  stroke: color-mix(in srgb, var(--color-echo-spark-finale) 30%, transparent);
  stroke-width: 1;
}

.fw-number .is-dots {
  fill: none;
  stroke: color-mix(in srgb, var(--color-echo-spark-finale) 60%, white);
  stroke-dasharray: 0.1 8.4;
  stroke-linecap: round;
  stroke-width: 3.4;
  filter: drop-shadow(0 0 3px var(--color-echo-spark-finale)) drop-shadow(0 0 10px color-mix(in srgb, var(--color-echo-spark-finale) 75%, transparent));
}

.fw-number g { animation: fw-glimmer 2.6s ease-in-out infinite alternate; }

.fw-greeting {
  margin: 0;
  text-align: center;
  white-space: nowrap;
}

.fw-greeting-inner { position: relative; display: inline-block; }

.fw-greeting-kicker {
  display: block;
  color: var(--color-echo-gold-soft);
  font: 600 0.69rem/1 var(--font-accent);
  letter-spacing: 0.34em;
  text-shadow: 0 0 10px color-mix(in srgb, var(--color-echo-spark-gold) 60%, transparent);
}

.fw-greeting-name {
  display: block;
  margin-top: 0.25rem;
  color: #fff;
  font-family: var(--font-display);
  font-size: 2.125rem;
  font-style: italic;
  font-weight: 600;
  line-height: 1.05;
  text-shadow: 0 0 16px color-mix(in srgb, var(--color-echo-spark-lilac) 80%, transparent);
}

.fw-greeting-years {
  display: block;
  margin-top: 0.25rem;
  color: color-mix(in srgb, var(--color-echo-night-ink) 60%, transparent);
  font: 600 0.625rem/1 var(--font-accent);
  letter-spacing: 0.24em;
}

.fw-sparkler {
  position: absolute;
  left: 0;
  top: 1.65rem;
  width: 6px;
  height: 6px;
  margin: -3px;
  border-radius: 50%;
  background: #fff;
  box-shadow:
    0 0 6px 2px color-mix(in srgb, var(--color-echo-spark-finale) 50%, white),
    0 0 16px 6px color-mix(in srgb, var(--color-echo-spark-gold) 80%, transparent),
    7px -5px 0 -1px var(--color-echo-spark-finale),
    -6px 6px 0 -1px var(--color-echo-spark-finale),
    9px 4px 0 -1.5px #fff,
    -4px -8px 0 -1.5px #fff;
  opacity: 0;
}

/* ---------- 放映：未开始时藏起照片与终章，放映中按时间轴依次亮起 ---------- */
.is-armed .fw-photo,
.is-armed .fw-finale { visibility: hidden; opacity: 0; }

.is-playing .fw-photo-frame { animation: fw-photo-in 0.95s cubic-bezier(0.2, 0.8, 0.2, 1) var(--t) both; }
.is-playing .fw-number { animation: fw-number-in 1.1s cubic-bezier(0.2, 0.8, 0.2, 1) calc(var(--tf) + 0.35s) both; }
.is-playing .fw-number g { animation-delay: calc(var(--tf) + 1.6s); }
.is-playing .fw-greeting-inner { animation: fw-wipe 1.3s linear calc(var(--tf) + 1s) both; }
.is-playing .fw-sparkler { animation: fw-sparkler 1.3s linear calc(var(--tf) + 1s) both; }

.is-paused,
.is-paused * { animation-play-state: paused !important; }

.fw-end-marker {
  position: absolute;
  width: 0;
  height: 0;
  animation: fw-end-marker 10ms linear var(--t) both;
}

@keyframes fw-twinkle-star { from { opacity: var(--star-opacity); } to { opacity: calc(var(--star-opacity) * 0.25); } }
@keyframes fw-glint { from { opacity: 0.12; transform: translateX(-6px); } to { opacity: 0.55; transform: translateX(6px); } }

@keyframes fw-photo-in {
  0% { opacity: 0; transform: scale(0.2); filter: brightness(3) blur(8px); }
  35% { opacity: 1; transform: scale(1.1); filter: brightness(1.8) blur(1.5px); }
  100% { opacity: 1; transform: scale(1); filter: brightness(1) blur(0); }
}


@keyframes fw-number-in {
  0% { opacity: 0; transform: scale(1.35); filter: blur(10px); }
  100% { opacity: 1; transform: scale(1); filter: blur(0); }
}

@keyframes fw-glimmer { from { opacity: 1; } to { opacity: 0.72; } }
@keyframes fw-wipe { from { clip-path: inset(-20% 100% -20% 0); } to { clip-path: inset(-20% 0 -20% 0); } }
@keyframes fw-sparkler { 0% { left: 0; opacity: 0; } 5% { opacity: 1; } 92% { opacity: 1; } 100% { left: 100%; opacity: 0; } }
@keyframes fw-end-marker { from { opacity: 0; } to { opacity: 0; } }

@media (max-width: 767px), (max-height: 640px) {
  .fw-stamp { right: 6px; bottom: 5px; font-size: 0.56rem; }
  .fw-greeting-name { font-size: 1.625rem; }
  .fw-greeting-kicker { font-size: 0.56rem; letter-spacing: 0.28em; }
}

@media (prefers-reduced-motion: reduce) {
  .fw-photo { transition: none; }

  .fw-star,
  .fw-glint,
  .fw-number g { animation: none; }
}
</style>
