<template>
  <section
    :id="`anniversary-chapter-${chapter.id}`"
    class="anniversary-slide anniversary-slide-songs"
    :class="compact ? 'is-compact-layout' : 'is-stage-layout'"
    data-time="dusk"
    data-page-scroll-anchor="anniversary-chapter-songs"
    :inert="active ? undefined : true"
    :aria-hidden="active ? undefined : 'true'"
  >
    <div class="mobile-slide-shell songs-shell mx-auto grid w-full gap-8 md:gap-x-12">
      <!-- 横向舞台：文字和曲目单同在左栏，左栏限高，曲目多时曲目单在栏内滚动；纵向布局下这一层不参与排版 -->
      <div class="songs-side">
        <div class="anniversary-copy songs-copy">
          <p class="anniv-eyebrow">{{ chapter.eyebrow }}</p>
          <AnniversaryChapterHeading :title="chapter.title" />
          <p class="anniversary-body anniv-body-text songs-lead">
            {{
              lang === 'ja'
                ? '作品ごとの光を、ひとつずつ spotlight に。'
                : '让每一张封面带着自己的光，被 spotlight 依次点亮。'
            }}
          </p>
        </div>

        <ol
          v-if="releases.length"
          ref="tracksEl"
          class="songs-tracks anniversary-body"
          :aria-label="tracksLabel"
          :data-scroll-region="compact ? undefined : ''"
        >
          <li
            v-for="(release, index) in releases"
            :key="release.id"
            class="songs-track"
            :class="{ 'is-active': index === activeReleaseIndex }"
          >
            <button
              type="button"
              class="songs-track-button"
              :aria-current="index === activeReleaseIndex ? 'true' : undefined"
              @click="$emit('selectRelease', index)"
            >
              <span class="songs-track-no">{{ String(index + 1).padStart(2, '0') }}</span>
              <span class="songs-track-main">
                <b>{{ release.title }}</b>
                <small>{{ release.type.toUpperCase() }} · {{ dotDate(release.date) }}</small>
              </span>
              <span v-if="index === activeReleaseIndex" class="anniv-eq" aria-hidden="true"><i></i><i></i><i></i></span>
            </button>
            <p
              v-if="index === activeReleaseIndex && release.note"
              class="songs-track-note"
              :tabindex="compact ? undefined : 0"
              :data-scroll-region="compact ? undefined : ''"
            >
              {{ release.note }}
            </p>
          </li>
        </ol>
      </div>

      <!-- 唱片盒 + 从盒子后面滑出的碟片，碟片中心是当前作品的封面 -->
      <div class="songs-player anniversary-body">
        <template v-if="activeRelease">
          <p class="songs-now" aria-hidden="true">NOW PLAYING · <b>{{ activeNumber }}</b></p>
          <div :key="`disc-${activeRelease.id}`" class="songs-disc" :class="{ 'is-spinning': motionActive }">
            <img
              class="songs-disc-art"
              :src="anniversaryImageUrl(activeRelease.cover)"
              alt=""
              loading="eager"
              decoding="async"
            />
            <i class="songs-disc-hole"></i>
          </div>
          <div class="songs-case">
            <Transition name="songs-cover">
              <img
                :key="activeRelease.id"
                :src="anniversaryImageUrl(activeRelease.cover)"
                :alt="activeRelease.title"
                loading="eager"
                decoding="async"
              />
            </Transition>
            <i class="songs-case-hinge" aria-hidden="true"></i>
            <i class="songs-case-gloss" aria-hidden="true"></i>
          </div>
        </template>
        <p v-else class="songs-empty" role="status">
          {{ lang === 'ja' ? 'この年の作品記録は準備中です。' : '这一年的发布物记录仍在整理中。' }}
        </p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import type {
  AnniversaryChapter,
  AnniversaryLang,
  AnniversaryRelease,
} from '@/composables/miletAnniversary'
import AnniversaryChapterHeading from './AnniversaryChapterHeading.vue'
import { anniversaryImageUrl, dotDate } from './anniversaryDisplay'

const props = defineProps<{
  chapter: AnniversaryChapter
  releases: AnniversaryRelease[]
  activeRelease: AnniversaryRelease | null
  activeReleaseIndex: number
  lang: AnniversaryLang
  active: boolean
  compact: boolean
  motionActive: boolean
}>()

defineEmits<{
  (event: 'selectRelease', index: number): void
}>()

const activeNumber = computed(() => String(props.activeReleaseIndex + 1).padStart(2, '0'))
const tracksLabel = computed(() => (props.lang === 'ja' ? 'この一年の作品' : '这一年的作品'))
const tracksEl = ref<HTMLOListElement | null>(null)

// 横向舞台里曲目单可能在栏内滚动：切换作品后，把当前曲目滚到可见处（只在客户端、切换时执行）
watch(
  () => props.activeReleaseIndex,
  async () => {
    if (props.compact) return
    await nextTick()
    const list = tracksEl.value
    const row = list?.children[props.activeReleaseIndex] as HTMLElement | undefined
    if (!list || !row || list.scrollHeight <= list.clientHeight) return
    const top = row.offsetTop
    const bottom = top + row.offsetHeight
    if (top >= list.scrollTop && bottom <= list.scrollTop + list.clientHeight) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    list.scrollTo({ top: Math.max(0, top - 4), behavior: reduce ? 'auto' : 'smooth' })
  },
)
</script>

<style scoped>
/* 横向舞台：左栏文字 + 曲目单，右边唱片盒；纵向布局：文字 → 唱片盒 → 曲目单 */
.songs-shell {
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: 'copy' 'player' 'tracks';
}

.songs-side { display: contents; }
.songs-copy { grid-area: copy; }
.songs-player { grid-area: player; }
.songs-tracks { grid-area: tracks; }

/* 左栏最高等于一屏的可用高度；作品条数不定，放不下时只让曲目单在栏内滚动，整章仍留在一屏里 */
.is-stage-layout .songs-shell {
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  grid-template-rows: minmax(0, 1fr);
  grid-template-areas: 'side player';
  align-items: center;
  max-height: 100%;
}

.is-stage-layout .songs-side {
  display: flex;
  grid-area: side;
  flex-direction: column;
  gap: 1.5rem;
  min-height: 0;
  max-height: 100%;
}

.is-stage-layout .songs-copy { flex: none; }

.is-stage-layout .songs-tracks {
  position: relative;
  flex: 0 1 auto;
  min-height: 0;
  margin-inline: -4px;
  padding: 0 4px 1.25rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--color-echo-lavender-deep) 32%, transparent) transparent;
  /* 底部渐隐提示下面还有曲目；滚到底时最后一行落在留白之上 */
  mask-image: linear-gradient(to bottom, black calc(100% - 1.25rem), transparent);
}

.songs-lead { margin-top: 1.25rem; max-width: 27rem; }

.songs-tracks {
  max-width: 31rem;
  margin: 0;
  padding: 0;
  border-top: 1px solid color-mix(in srgb, var(--color-echo-navy) 16%, transparent);
  list-style: none;
}

.songs-track { border-bottom: 1px solid color-mix(in srgb, var(--color-echo-navy) 12%, transparent); }

.songs-track.is-active {
  border-bottom-color: transparent;
  border-radius: 12px;
  background: linear-gradient(90deg, color-mix(in srgb, var(--color-echo-cream) 72%, transparent), color-mix(in srgb, var(--color-echo-cream) 18%, transparent));
  box-shadow: 0 12px 30px -24px color-mix(in srgb, var(--color-echo-navy) 60%, transparent);
}

.songs-track-button {
  display: grid;
  width: 100%;
  min-height: 2.75rem;
  grid-template-columns: 1.9rem minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 0.75rem;
  border: 0;
  border-radius: 12px;
  background: transparent;
  padding: 0.7rem 0.65rem;
  color: inherit;
  text-align: left;
}

.songs-track-button:focus-visible {
  outline: 3px solid color-mix(in srgb, var(--color-echo-lavender-deep) 60%, transparent);
  outline-offset: 2px;
}

.songs-track-no {
  color: var(--anniv-soft);
  font: 600 0.69rem/1 var(--font-accent);
  letter-spacing: 0.14em;
}

.songs-track.is-active .songs-track-no { color: var(--color-echo-gold-deep); }

.songs-track-main { min-width: 0; }

.songs-track-main b {
  display: block;
  color: var(--anniv-ink);
  font-family: var(--font-display);
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.songs-track.is-active .songs-track-main b { font-size: 1.5rem; }

.songs-track-main small {
  display: block;
  margin-top: 0.32rem;
  color: var(--anniv-soft);
  font: 600 0.625rem/1 var(--font-accent);
  letter-spacing: 0.2em;
}

.songs-track.is-active .songs-track-main small { color: var(--anniv-accent); }
.songs-track .anniv-eq { align-self: center; }

.songs-track-note {
  margin: 0;
  padding: 0 0.65rem 0.85rem 3.3rem;
  color: var(--anniv-body);
  font-size: 0.9rem;
  line-height: 1.85;
  overflow-wrap: anywhere;
}

/* 横向舞台：说明限高、内部滚动，长短不一的说明不会把整章撑出一屏 */
.is-stage-layout .songs-track-note {
  max-height: clamp(7.5rem, 100dvh - 33rem, 15rem);
  padding-bottom: 1.6rem;
  overflow-y: auto;
  /* 底部渐隐提示还能往下读；滚到底时最后一行落在留白之上，不会被淡掉 */
  mask-image: linear-gradient(to bottom, black calc(100% - 1.6rem), transparent);
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--color-echo-lavender-deep) 32%, transparent) transparent;
}

.is-stage-layout .songs-track-note:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--color-echo-lavender-deep) 50%, transparent);
  outline-offset: -2px;
  border-radius: 10px;
}

.songs-track-button:hover .songs-track-main b { color: var(--color-echo-lavender-deep); }

/* 唱片盒尺寸全部按容器百分比排，窄屏同比例缩小 */
.songs-player {
  position: relative;
  width: min(100%, 35rem, calc((100dvh - 12rem) * 1.3));
  aspect-ratio: 560 / 430;
  justify-self: end;
  align-self: center;
}

.is-compact-layout .songs-player { width: min(100%, 26rem); justify-self: start; }

.songs-now {
  position: absolute;
  left: 0;
  top: 0;
  margin: 0;
  color: var(--anniv-soft);
  font: 600 0.625rem/1 var(--font-accent);
  letter-spacing: 0.26em;
}

.songs-now b { color: var(--anniv-accent); }

.songs-case {
  position: absolute;
  left: 0;
  top: 7.9%;
  z-index: 2;
  width: 64.3%;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 6px;
  background: var(--color-echo-navy);
  box-shadow: 0 44px 70px -32px color-mix(in srgb, var(--color-echo-lavender-deep) 70%, black), 0 0 0 1px rgba(255, 255, 255, 0.7);
}

.songs-case img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.songs-case-hinge {
  position: absolute;
  inset: 0 auto 0 0;
  width: 6%;
  border-right: 1px solid rgba(255, 255, 255, 0.5);
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.14) 40%, rgba(0, 0, 0, 0.2) 62%, rgba(255, 255, 255, 0.28));
}

.songs-case-gloss {
  position: absolute;
  inset: 0;
  background: linear-gradient(125deg, rgba(255, 255, 255, 0.4) 0, rgba(255, 255, 255, 0) 30%, rgba(255, 255, 255, 0) 72%, rgba(255, 255, 255, 0.14) 100%);
}

.songs-disc {
  position: absolute;
  left: 37.5%;
  top: 10.2%;
  z-index: 1;
  width: 60.7%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--anniv-disc-sheen);
  box-shadow: 0 30px 60px -30px color-mix(in srgb, var(--color-echo-lavender-deep) 70%, black), inset 0 0 0 1px rgba(255, 255, 255, 0.9);
  animation: songs-disc-out 720ms var(--anniversary-ease-out, ease-out) 1 both;
}

.songs-disc::before,
.songs-disc::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
}

.songs-disc::before {
  background: repeating-radial-gradient(circle at 50% 50%, transparent 0 3px, color-mix(in srgb, var(--color-echo-track-lavender) 9%, transparent) 3px 4px);
  -webkit-mask: radial-gradient(circle, transparent 0 37%, #000 37.5% 96%, transparent 96.5%);
  mask: radial-gradient(circle, transparent 0 37%, #000 37.5% 96%, transparent 96.5%);
}

.songs-disc::after {
  background: conic-gradient(from 18deg, transparent 0 7%, rgba(255, 255, 255, 0.8) 11%, transparent 17% 50%, rgba(255, 255, 255, 0.6) 61%, transparent 67%);
  opacity: 0.75;
}

.songs-disc-art {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 2;
  width: 44%;
  height: 44%;
  border-radius: 50%;
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.75);
  object-fit: cover;
  transform: translate(-50%, -50%);
}

.songs-disc.is-spinning .songs-disc-art { animation: songs-label-spin 14s linear infinite; }

.songs-disc-hole {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 3;
  width: 20px;
  height: 20px;
  margin: -10px;
  border-radius: 50%;
  background: var(--color-echo-dusk-coral);
  box-shadow: inset 0 1px 3px color-mix(in srgb, var(--color-echo-navy) 35%, transparent);
}

.songs-empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  color: var(--anniv-body);
  text-align: center;
}

.songs-cover-enter-active,
.songs-cover-leave-active { transition: opacity 260ms ease; }
.songs-cover-enter-from,
.songs-cover-leave-to { opacity: 0; }

@keyframes songs-disc-out {
  from { transform: translateX(-38%) rotate(-120deg); }
  to { transform: translateX(0) rotate(-18deg); }
}

@keyframes songs-label-spin {
  from { transform: translate(-50%, -50%) rotate(0deg); }
  to { transform: translate(-50%, -50%) rotate(360deg); }
}

.songs-disc { transform: rotate(-18deg); }

@media (max-width: 767px), (max-height: 640px) {
  .songs-track-main b { font-size: 1.125rem; }
  .songs-track.is-active .songs-track-main b { font-size: 1.25rem; }
  .songs-now { font-size: 0.56rem; }
}

@media (prefers-reduced-motion: reduce) {
  .songs-disc,
  .songs-disc.is-spinning .songs-disc-art { animation: none; }

  .songs-cover-enter-active,
  .songs-cover-leave-active { transition: none; }
}
</style>
