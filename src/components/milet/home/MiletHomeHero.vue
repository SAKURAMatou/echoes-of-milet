<template>
  <section
    id="hero"
    ref="heroRoot"
    class="hero-cover relative isolate flex w-full max-w-full flex-col justify-center overflow-hidden px-5 pb-[4.25rem] pt-7 sm:px-8 md:px-10 md:pb-[4.5rem] md:pt-12"
    :class="{ 'is-live': live, 'is-switching': switching }"
    :style="{ '--track': `var(--color-echo-track-${catalog.color})` }"
  >
    <!-- 背景与 Timeline / News / Live Archive 等页头相同：右上角一团浅天蓝光，向下淡到白，不留底边 -->
    <div
      class="pointer-events-none absolute inset-0 -z-10 rounded-t-lg bg-[radial-gradient(circle_at_76%_7%,rgba(186,230,253,0.64),transparent_30%),linear-gradient(135deg,rgba(255,255,255,0.94),rgba(240,249,255,0.5))]"
      aria-hidden="true"
    ></div>

    <!-- 顶部编目行：像 CD 侧标 -->
    <p class="hero-cover__catalog" aria-hidden="true">
      <span>SIDE {{ catalog.side }} · TRACK {{ catalog.number }}</span>
      <span class="hero-cover__catalog-rule"></span>
      <span>{{ HERO_CATALOG_NO }}</span>
    </p>

    <div class="hero-cover__layout">
      <!-- 封套 + 唱片；点封面等同于当前曲目的按钮（键盘用户走右侧按钮） -->
      <div class="hero-cover__stage" @click="runTrackAction(activeTrack)">
        <div
          v-for="(track, index) in tracks"
          :key="track.key"
          class="hero-cover__disc"
          :class="[
            track.kind === 'site' ? 'is-cdr' : 'is-pressed',
            { 'is-active': index === activeIndex },
          ]"
          :style="{ '--disc-tint': `var(--color-echo-track-${track.color})` }"
          :data-hero-disc="index"
          aria-hidden="true"
        >
          <span class="hero-cover__disc-print" data-hero-print>
            <template v-if="track.kind === 'site'">
              <!-- 网站主题曲：乐迷手写的 CD-R -->
              <span class="hero-cover__cdr-line"></span>
              <span class="hero-cover__cdr-title">{{ track.title }}</span>
              <span class="hero-cover__cdr-note">track 00</span>
              <span class="hero-cover__cdr-sign">for miles ♡</span>
            </template>
            <svg v-else class="hero-cover__disc-etch" viewBox="0 0 200 200" focusable="false">
              <defs>
                <path
                  :id="`${etchId}-${index}`"
                  d="M100,100 m-27,0 a27,27 0 1,1 54,0 a27,27 0 1,1 -54,0"
                />
              </defs>
              <text>
                <textPath :href="`#${etchId}-${index}`" textLength="166" lengthAdjust="spacing">
                  {{ track.etch }}
                </textPath>
              </text>
              <path d="M100 57 A43 43 0 0 1 143 100" class="hero-cover__disc-arc" />
            </svg>
          </span>
        </div>

        <MiletHomeHeroSleeve
          :lead="lead"
          :obi-sub="copy.obiSub"
          :sticker-sub="copy.stickerSub"
          :track-count="menuTracks.length"
          :ring="staticRing"
          :live="live"
        />
      </div>

      <div
        class="hero-cover__credits"
        @focusin="focusInside = true"
        @focusout="onCreditsFocusOut"
        @pointerenter="onCreditsPointer($event, true)"
        @pointerleave="onCreditsPointer($event, false)"
      >
        <!-- 曲目信息：全部叠在同一格里，切换时高度不跳 -->
        <div class="hero-cover__tracks">
          <div
            v-for="(track, index) in tracks"
            :key="track.key"
            class="hero-cover__track"
            :class="{ 'is-active': index === activeIndex }"
            :style="{ '--track': `var(--color-echo-track-${track.color})` }"
            :data-hero-panel="index"
          >
            <p class="hero-cover__kicker">{{ track.kicker }}</p>
            <p class="hero-cover__track-title">{{ track.title }}</p>
            <p class="hero-cover__track-meta">{{ track.meta }}</p>
            <p v-if="track.description" class="hero-cover__desc">{{ track.description }}</p>
            <div class="hero-cover__actions">
              <RouterLink v-if="track.to" :to="track.to" class="hero-cover__play">
                <span aria-hidden="true">✎</span>{{ track.action }}
              </RouterLink>
              <button v-else type="button" class="hero-cover__play" @click="runTrackAction(track)">
                <span aria-hidden="true">▶</span>{{ track.action }}
              </button>
            </div>
          </div>
        </div>

        <div class="hero-cover__deck">
          <button
            type="button"
            class="hero-cover__pause"
            :aria-pressed="paused ? 'true' : 'false'"
            :aria-label="copy.pause"
            @click="togglePause"
          >
            <svg v-if="paused" viewBox="0 0 10 10" aria-hidden="true" focusable="false">
              <path d="M2 1l7 4-7 4z" />
            </svg>
            <svg v-else viewBox="0 0 10 10" aria-hidden="true" focusable="false">
              <rect x="1.5" y="1" width="2.4" height="8" />
              <rect x="6.1" y="1" width="2.4" height="8" />
            </svg>
          </button>
          <span class="hero-cover__deck-label" aria-hidden="true">TRACK</span>
          <button
            v-for="(track, index) in tracks"
            :key="track.key"
            type="button"
            class="hero-cover__deck-num"
            :class="{ 'is-on': index === activeIndex }"
            :data-hero-num="index"
            :aria-current="index === activeIndex ? 'true' : undefined"
            :aria-label="`TRACK ${track.number} ${track.title}`"
            @click="select(index)"
          >
            {{ track.number }}
          </button>
        </div>

        <RouterLink v-if="latest?.to" :to="latest.to" class="hero-cover__latest">
          <span class="hero-cover__latest-label">{{ copy.timeline }}</span>
          <time class="hero-cover__latest-date" :datetime="latest.dateLabel">
            {{ latest.dateLabel.replace(/-/g, '.') }}
          </time>
          <span class="hero-cover__latest-title">{{ latest.title }}</span>
        </RouterLink>
      </div>
    </div>

    <button type="button" class="hero-cover__cue" @click="$emit('scrollToHighlight')">
      {{ buttonLabel }}<span aria-hidden="true">↓</span>
      <span class="sr-only">（{{ scrollLabel }}）</span>
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'

import MiletHomeHeroSleeve from '@/components/milet/home/MiletHomeHeroSleeve.vue'
import type {
  MiletHomeHighlightViewItem,
  MiletHomeTimelineViewItem,
  MiletLang,
} from '@/components/milet/home/types'
import { buildStaticHeroRing } from '@/composables/miletHeroVisual'
import { getMenuTracks, type MenuTrackColor } from '@/composables/SideMenueData'
import { withLangParam } from '@/composables/useLangRoute'
import { useMiletHeroPlayer } from '@/composables/useMiletHeroPlayer'
import { HERO_CATALOG_NO, HERO_SITE_CLIP_KEY, miletHeroCopy } from '@/config/miletHero'

interface HeroTrack {
  key: string
  kind: 'site' | 'music'
  color: MenuTrackColor
  number: string
  kicker: string
  title: string
  meta: string
  description: string
  action: string
  etch: string
  /** TRACK 00 的 Liner Notes 链接 */
  to?: RouteLocationRaw
  /** 选曲对应的 highlight 条目，点按钮时交给父组件打开曲目弹窗 */
  item?: MiletHomeHighlightViewItem
}

const props = defineProps<{
  lang: MiletLang
  routeLang: string
  lead: string
  buttonLabel: string
  scrollLabel: string
  /** highlight 里的 music / release 条目，按优先级排好 */
  featured: MiletHomeHighlightViewItem[]
  /** 时间线上的第一条 */
  latest?: MiletHomeTimelineViewItem | null
}>()

const emit = defineEmits<{
  scrollToHighlight: []
  selectFeatured: [item: MiletHomeHighlightViewItem]
}>()

const router = useRouter()
const etchId = `hero-etch-${useId()}`
const heroRoot = ref<HTMLElement | null>(null)
const copy = computed(() => miletHeroCopy[props.lang])

/** 侧栏曲目单：封面环按曲目分段着色，编目行显示 /milet 所在的曲目号 */
const menuTracks = computed(() => getMenuTracks(props.lang))
const segmentColors = computed(() => menuTracks.value.map((track) => track.item.color))
const staticRing = computed(() => buildStaticHeroRing(segmentColors.value))
const catalog = computed(() => {
  const track = menuTracks.value.find((entry) => entry.item.key === 'milet')
  return {
    side: track?.item.side ?? 'A',
    number: track?.number ?? '02',
    color: track?.item.color ?? 'rose',
  }
})

const trackNumber = (index: number) => String(index).padStart(2, '0')

const tracks = computed<HeroTrack[]>(() => {
  const text = copy.value
  const site: HeroTrack = {
    key: HERO_SITE_CLIP_KEY,
    kind: 'site',
    color: catalog.value.color,
    number: trackNumber(0),
    kicker: 'TRACK 00 · INTRO',
    title: text.siteTitle,
    meta: 'SITE THEME · ECHOES OF MILET',
    description: text.siteDescription,
    action: text.siteAction,
    etch: '',
    to: withLangParam({ name: 'aboutMe' }, props.routeLang),
  }

  const music = props.featured.map<HeroTrack>((item, offset) => {
    const index = offset + 1
    const title = item.trackTitle || item.title
    const catalogNo = `EOM-${String(index).padStart(4, '0')}`
    const etchUnit = `${catalogNo} · ${title.toUpperCase()} · MILET · `
    return {
      key: item.id,
      kind: 'music',
      color: 'lavender',
      number: trackNumber(index),
      kicker: `TRACK ${trackNumber(index)} · ${(item.badge || 'music selected').toUpperCase()}`,
      title,
      meta: 'MILET',
      description: item.description,
      action: item.actionLabel,
      // 内圈刻字放得下两遍就重复一次，标题太长时只刻一遍
      etch: etchUnit.length <= 38 ? etchUnit.repeat(2) : etchUnit,
      item,
    }
  })

  return [site, ...music]
})

const playerTracks = computed(() =>
  tracks.value.map((track) => ({ clipKey: track.key, kind: track.kind })),
)

const focusInside = ref(false)
const pointerInside = ref(false)
const hold = computed(() => focusInside.value || pointerInside.value)

const { activeIndex, paused, live, switching, select, togglePause } = useMiletHeroPlayer({
  tracks: playerTracks,
  root: heroRoot,
  segmentColors,
  hold,
})

const activeTrack = computed(() => tracks.value[activeIndex.value] ?? tracks.value[0]!)

function runTrackAction(track: HeroTrack) {
  if (track.item) {
    emit('selectFeatured', track.item)
    return
  }
  if (track.to) {
    void router.push(track.to)
  }
}

function onCreditsFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  const container = event.currentTarget as HTMLElement
  focusInside.value = Boolean(next && container.contains(next))
}

function onCreditsPointer(event: PointerEvent, inside: boolean) {
  if (event.pointerType === 'mouse') pointerInside.value = inside
}
</script>

<style scoped>
.hero-cover {
  container: hero-cover / inline-size;
}

/* 底部收尾线：与顶部编目行一上一下，两端淡出，左右与内边距对齐 */
.hero-cover::after {
  content: '';
  position: absolute;
  right: 1.25rem;
  bottom: 0;
  left: 1.25rem;
  height: 1px;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    transparent,
    var(--color-echo-line-soft) 16%,
    var(--color-echo-line-soft) 84%,
    transparent
  );
}

@media (min-width: 640px) {
  .hero-cover::after {
    right: 2rem;
    left: 2rem;
  }
}

@media (min-width: 768px) {
  .hero-cover::after {
    right: 2.5rem;
    left: 2.5rem;
  }
}

/* ---------- 编目行 ---------- */
.hero-cover__catalog {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin: 0 0 1.6rem;
  font-family: var(--font-accent);
  font-size: 0.66rem;
  font-weight: 600;
  letter-spacing: 0.24em;
  color: color-mix(in srgb, var(--track) 55%, var(--color-echo-navy));
}

.hero-cover__catalog-rule {
  flex: 1;
  height: 1px;
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--track) 45%, transparent),
    transparent
  );
}

/* ---------- 布局：窄时上下排，内容区够宽时封套在左、曲目信息在右 ---------- */
.hero-cover__layout {
  --sleeve: min(300px, calc((100cqi - 1rem) / 1.26));
  --disc: calc(var(--sleeve) * 0.9);
  --disc-out: 0.24;
  display: grid;
  justify-items: center;
  gap: 2.4rem;
}

@container hero-cover (min-width: 640px) {
  .hero-cover__layout {
    --sleeve: clamp(260px, 42cqi, 380px);
    --disc-out: 0.3;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    justify-items: start;
    gap: 2.75rem;
  }
}

/* ---------- 封套 + 唱片 ---------- */
.hero-cover__stage {
  position: relative;
  isolation: isolate;
  width: calc(var(--sleeve) + var(--disc) * var(--disc-out));
  height: var(--sleeve);
  cursor: pointer;
}

/* 唱片店的展示台 */
.hero-cover__stage::after {
  content: '';
  position: absolute;
  z-index: -2;
  left: -8%;
  right: -8%;
  bottom: -16px;
  height: 12px;
  border-radius: 3px;
  background: linear-gradient(180deg, rgb(255 255 255 / 0.95), #dbe6ee);
  box-shadow: 0 22px 32px -20px rgb(26 44 80 / 0.5);
}

.hero-cover__disc {
  position: absolute;
  z-index: 0;
  top: calc((var(--sleeve) - var(--disc)) / 2);
  left: calc(var(--sleeve) - var(--disc));
  width: var(--disc);
  height: var(--disc);
  border-radius: 50%;
  opacity: 0;
  background:
    radial-gradient(
      circle,
      transparent 0 18%,
      rgb(255 255 255 / 0.55) 18.5% 19.5%,
      transparent 20% 31%,
      rgb(26 44 80 / 0.08) 31.5% 32%,
      transparent 32.5%
    ),
    conic-gradient(
      from 200deg,
      rgb(255 150 190 / 0.42),
      rgb(140 196 255 / 0.46),
      rgb(170 236 196 / 0.38),
      rgb(255 224 140 / 0.42),
      rgb(255 150 190 / 0.42)
    ),
    conic-gradient(
      from 30deg,
      #e3e9ee,
      #aebcc7 12%,
      #f6f8fa 25%,
      #b8c5cf 38%,
      #e3e9ee 50%,
      #aab8c3 62%,
      #f4f7f9 75%,
      #b6c3cd 88%,
      #e3e9ee
    );
  box-shadow:
    0 22px 34px -20px rgb(26 44 80 / 0.75),
    inset 0 0 0 1.5px rgb(26 44 80 / 0.16),
    inset 0 0 0 4px rgb(255 255 255 / 0.65);
  mask: radial-gradient(circle, transparent 0 7.5%, #000 8%);
  /* 未播放的唱片收在封套里 */
  transform: translateX(0) rotate(80deg);
  transition: transform 560ms var(--echo-ease-out);
}

.hero-cover__disc.is-active {
  opacity: 1;
  transform: translateX(calc(var(--disc) * var(--disc-out))) rotate(var(--disc-spin, 0deg));
}

/* 切换由脚本动画接管，避免和悬停的过渡叠加 */
.hero-cover.is-switching .hero-cover__disc {
  transition: none;
}

.hero-cover__disc-print {
  position: absolute;
  inset: 0;
  border-radius: 50%;
}

.hero-cover.is-live .hero-cover__disc-print {
  will-change: transform;
}

/* 网站主题曲：乐迷手写的 CD-R */
.hero-cover__disc.is-cdr {
  background:
    radial-gradient(circle, transparent 0 18%, rgb(26 44 80 / 0.14) 18.4% 19%, transparent 19.4%),
    radial-gradient(circle, rgb(206 216 225 / 0.92) 0 18.2%, transparent 18.6%),
    radial-gradient(circle at 72% 32%, #ffffff, #f7f4ef 58%, #ebe5dc 100%);
  box-shadow:
    0 22px 34px -20px rgb(26 44 80 / 0.6),
    inset 0 0 0 1.5px rgb(26 44 80 / 0.14),
    inset 0 0 0 3.5px rgb(255 255 255 / 0.9);
}

.hero-cover__cdr-line {
  position: absolute;
  top: 26%;
  right: 4%;
  width: 2px;
  height: 46%;
  border-radius: 2px;
  background: var(--color-echo-track-rose);
  opacity: 0.55;
  transform: rotate(4deg);
}

.hero-cover__cdr-title,
.hero-cover__cdr-note,
.hero-cover__cdr-sign {
  position: absolute;
  top: 50%;
  font-family: var(--font-hand);
  line-height: 1;
  color: #24386a;
}

.hero-cover__cdr-title {
  right: 7.5%;
  font-size: calc(var(--disc) * 0.105);
  letter-spacing: 0.12em;
  writing-mode: vertical-rl;
  transform: translateY(-58%) rotate(3deg);
}

/* 手机上唱片只露出一小截，只保留大字 */
.hero-cover__cdr-note {
  display: none;
  right: 21%;
  font-size: calc(var(--disc) * 0.05);
  letter-spacing: 0.08em;
  opacity: 0.78;
  writing-mode: vertical-rl;
  transform: translateY(-20%) rotate(-4deg);
}

@container hero-cover (min-width: 640px) {
  .hero-cover__cdr-note {
    display: block;
  }
}

/* 背面的第二处字迹：旋转时总有字露在封套外 */
.hero-cover__cdr-sign {
  left: 9%;
  font-size: calc(var(--disc) * 0.058);
  white-space: nowrap;
  opacity: 0.82;
  transform: translateY(-50%) rotate(-90deg);
}

/* 选曲：压制 CD，按曲目色染一层光泽 */
.hero-cover__disc.is-pressed::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background:
    radial-gradient(
      circle,
      transparent 0 19.6%,
      color-mix(in srgb, var(--disc-tint) 70%, transparent) 20% 21.2%,
      transparent 21.6%
    ),
    conic-gradient(
      from 80deg,
      transparent,
      color-mix(in srgb, var(--disc-tint) 38%, transparent) 18%,
      transparent 36%,
      color-mix(in srgb, var(--disc-tint) 30%, transparent) 64%,
      transparent 82%
    );
  mix-blend-mode: multiply;
}

.hero-cover__disc-etch {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  font-family: var(--font-accent);
  font-size: 5.4px;
  font-weight: 600;
  letter-spacing: 0.08em;
  fill: rgb(26 44 80 / 0.38);
}

.hero-cover__disc-arc {
  fill: none;
  stroke: var(--disc-tint);
  stroke-width: 3;
  stroke-linecap: round;
  opacity: 0.55;
}

@media (hover: hover) {
  .hero-cover__stage:hover .hero-cover__disc,
  .hero-cover:has(.hero-cover__play:hover, .hero-cover__play:focus-visible) .hero-cover__disc {
    --disc-out: 0.44;
    --disc-spin: 30deg;
  }
}

/* ---------- 曲目信息 ---------- */
.hero-cover__credits {
  width: 100%;
  max-width: 34rem;
}

.hero-cover__tracks {
  display: grid;
}

.hero-cover__track {
  grid-area: 1 / 1;
  opacity: 0;
  visibility: hidden;
}

.hero-cover__track.is-active {
  opacity: 1;
  visibility: visible;
}

.hero-cover__kicker,
.hero-cover__track-meta,
.hero-cover__deck-label,
.hero-cover__latest-label {
  margin: 0;
  font-family: var(--font-accent);
  font-weight: 600;
  text-transform: uppercase;
}

.hero-cover__kicker {
  font-size: 0.68rem;
  letter-spacing: 0.24em;
  color: color-mix(in srgb, var(--track) 55%, var(--color-echo-navy));
}

.hero-cover__track-title {
  margin: 0.55rem 0 0;
  font-family: var(--font-display);
  font-size: clamp(2rem, 5.4cqi, 2.8rem);
  font-weight: 500;
  line-height: 1.02;
  font-variant-numeric: lining-nums;
  color: var(--color-echo-navy);
}

.hero-cover__track-meta {
  margin-top: 0.45rem;
  font-size: 0.64rem;
  letter-spacing: 0.22em;
  color: var(--color-echo-muted);
}

.hero-cover__desc {
  display: -webkit-box;
  margin: 0.75rem 0 0;
  overflow: hidden;
  font-family: var(--font-hand);
  font-size: 1rem;
  line-height: 1.85;
  color: #3f4f5a;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
}

.hero-cover__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 1.2rem;
  margin-top: 1.2rem;
}

.hero-cover__play {
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.55rem;
  padding: 0 1.4rem 0 1.15rem;
  border-radius: 999px;
  background: var(--color-echo-navy);
  color: #fff;
  font-size: 0.9rem;
  font-weight: 600;
  box-shadow: 0 18px 34px -24px rgb(26 44 80 / 0.9);
  transition:
    background-color var(--echo-duration-micro) ease,
    transform var(--echo-duration-micro) var(--echo-ease-out);
}

.hero-cover__play span {
  font-size: 0.72rem;
  color: color-mix(in srgb, var(--track) 40%, #fff);
}

.hero-cover__play:hover {
  background: var(--color-echo-teal-deep);
  transform: translateY(-1px);
}

/* ---------- 曲目编号：暂停 + 跳转 ---------- */
.hero-cover__deck {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
  margin-top: 1rem;
}

.hero-cover__pause {
  display: grid;
  width: 1.75rem;
  height: 1.75rem;
  place-items: center;
  margin-right: 0.4rem;
  border: 1px solid color-mix(in srgb, var(--color-echo-navy) 18%, transparent);
  border-radius: 50%;
  background: rgb(255 255 255 / 0.55);
  color: var(--color-echo-navy);
}

.hero-cover__pause svg {
  width: 0.6rem;
  height: 0.6rem;
  fill: currentColor;
}

.hero-cover__deck-label {
  font-size: 0.62rem;
  letter-spacing: 0.22em;
  color: var(--color-echo-muted);
}

.hero-cover__deck-num {
  min-width: 1.9rem;
  padding: 0.25rem 0.2rem;
  border-bottom: 2px solid transparent;
  font-family: var(--font-accent);
  font-size: 0.74rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgb(26 44 80 / 0.38);
}

.hero-cover__deck-num:hover {
  color: rgb(26 44 80 / 0.7);
}

.hero-cover__deck-num.is-on {
  border-bottom-color: currentColor;
  color: var(--color-echo-navy);
}

/* ---------- 时间线最新一条 ---------- */
.hero-cover__latest {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr);
  align-items: baseline;
  gap: 0.75rem;
  margin-top: 1.1rem;
  padding-top: 0.9rem;
  border-top: 1px dashed color-mix(in srgb, var(--color-echo-navy) 20%, transparent);
  color: var(--color-echo-text);
}

.hero-cover__latest-label {
  font-size: 0.62rem;
  letter-spacing: 0.22em;
  color: color-mix(in srgb, var(--color-echo-track-amber) 55%, var(--color-echo-navy));
}

.hero-cover__latest-date {
  font-family: var(--font-accent);
  font-size: 0.78rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--color-echo-navy);
}

.hero-cover__latest-title {
  overflow: hidden;
  font-size: 0.86rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hero-cover__latest:hover .hero-cover__latest-title {
  text-decoration: underline;
  text-underline-offset: 0.3em;
}

/* ---------- 往下读的提示：不属于某一首歌，放在首屏底部中间 ---------- */
.hero-cover__cue {
  position: absolute;
  bottom: 1.1rem;
  left: 50%;
  display: inline-flex;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.85rem;
  font-weight: 600;
  white-space: nowrap;
  color: var(--color-echo-muted);
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, currentColor 30%, transparent);
  text-underline-offset: 0.35em;
  transform: translateX(-50%);
}

.hero-cover__cue:hover {
  color: var(--color-echo-text);
  text-decoration-color: currentColor;
}

.hero-cover__play:focus-visible,
.hero-cover__pause:focus-visible,
.hero-cover__deck-num:focus-visible,
.hero-cover__latest:focus-visible,
.hero-cover__cue:focus-visible {
  outline: 2px solid var(--color-echo-teal);
  outline-offset: 4px;
}

@media (prefers-reduced-motion: reduce) {
  .hero-cover__disc,
  .hero-cover__play {
    transition: none;
  }
}
</style>
