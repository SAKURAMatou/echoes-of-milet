<template>
  <section
    :id="`anniversary-chapter-${chapter.id}`"
    class="anniversary-slide anniversary-slide-intro"
    data-time="dawn"
    data-page-scroll-anchor="anniversary-chapter-greeting"
    :inert="active ? undefined : true"
    :aria-hidden="active ? undefined : 'true'"
  >
    <!-- 第一处庆祝：进场时撒下一小把纸屑，落定后留在晨光里 -->
    <div class="intro-sprinkle" :class="{ 'is-playing': playEntrance && motionActive }" aria-hidden="true">
      <i v-for="piece in sprinkle" :key="piece.id" :style="piece.style"></i>
    </div>

    <div class="mobile-slide-shell intro-shell mx-auto grid w-full items-center gap-10 md:grid-cols-2 md:gap-14">
      <div class="anniversary-copy">
        <p class="anniv-eyebrow">{{ chapter.eyebrow }}</p>
        <h1 class="intro-title" data-anniversary-heading tabindex="-1">
          <span v-if="titleParts.latin" class="intro-title-latin">{{ titleParts.latin }}</span>
          <span class="intro-title-rest">{{ titleParts.rest }}</span>
        </h1>
        <p class="anniversary-body anniv-body-text intro-lead">{{ content.lead }}</p>
        <div v-if="content.giftNote" class="anniversary-body intro-note">
          <p>{{ content.giftNote }}</p>
        </div>
        <!-- 章节切换的淡入淡出写在外层的 .anniversary-actions 上，按钮自己的过渡只管悬停 -->
        <div class="anniversary-actions intro-action">
          <EchoButton class="anniv-primary" icon="arrow" @click="$emit('next')">
            {{ lang === 'ja' ? 'この一年をひらく' : '打开这一年的回声' }}
          </EchoButton>
        </div>
      </div>

      <div class="intro-disc-column" aria-hidden="true">
        <div class="intro-disc" :class="{ 'is-entering': playEntrance && motionActive }">
          <svg class="intro-disc-ring" viewBox="0 0 400 400">
            <defs>
              <path id="anniversary-disc-ring" d="M200,200 m-124,0 a124,124 0 1,1 248,0 a124,124 0 1,1 -248,0" />
            </defs>
            <text>
              <textPath href="#anniversary-disc-ring" textLength="772" lengthAdjust="spacing">{{ ringText }}</textPath>
            </text>
          </svg>
          <div class="intro-disc-label">
            <span class="intro-disc-no">{{ anniversaryNo }}</span>
            <span class="intro-disc-ann">ANNIVERSARY</span>
            <span class="intro-disc-years">{{ yearsLabel }}</span>
          </div>
          <i class="intro-disc-hole"></i>
        </div>
        <p class="intro-disc-caption">
          {{ lang === 'ja' ? 'お祝いを、やわらかい光にして。' : '把祝福放进柔和的光里。' }}
          <small>BONUS DISC · EOM-0001</small>
        </p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import type {
  AnniversaryChapter,
  AnniversaryLang,
  AnniversaryRecordContent,
} from '@/composables/miletAnniversary'
import { ordinalSuffix, seededRandom, splitDisplayTitle } from './anniversaryDisplay'
import EchoButton from '@/components/interaction/EchoButton.vue'

const props = defineProps<{
  chapter: AnniversaryChapter
  content: AnniversaryRecordContent
  anniversaryNo: number
  yearsLabel: string
  lang: AnniversaryLang
  active: boolean
  playEntrance: boolean
  motionActive: boolean
}>()

defineEmits<{
  (event: 'next'): void
}>()

const confettiColors = [
  'var(--color-echo-lavender-soft)',
  'var(--color-echo-track-lavender)',
  'var(--color-echo-gold-soft)',
  'var(--color-echo-spark-gold)',
  'var(--color-echo-spark-sky)',
  'var(--color-echo-spark-rose)',
]

const titleParts = computed(() => splitDisplayTitle(props.content.title))
const ringText = computed(
  () =>
    `milet · ${props.anniversaryNo}${ordinalSuffix(props.anniversaryNo)} ANNIVERSARY · ${props.yearsLabel} · BONUS DISC · EOM-0001 ·`,
)

// 纸屑位置用固定种子生成，服务端和客户端一致
const sprinkle = (() => {
  const next = seededRandom(5)
  return Array.from({ length: 34 }, (_, id) => {
    const shape = next()
    const round = shape > 0.6
    return {
      id,
      style: {
        left: `${(20 + next() * 78).toFixed(2)}%`,
        top: `${(8 + next() * 46).toFixed(2)}%`,
        '--piece-w': `${round ? 6 : 4}px`,
        '--piece-h': `${round ? 6 : 11}px`,
        '--piece-radius': round ? '50%' : '1px',
        '--piece-color': confettiColors[Math.floor(next() * confettiColors.length)],
        '--piece-rotate': `${Math.round(next() * 360)}deg`,
        '--piece-opacity': (0.45 + next() * 0.45).toFixed(2),
        '--piece-delay': `${Math.round(next() * 900)}ms`,
        '--piece-fall': `${Math.round(90 + next() * 160)}px`,
      },
    }
  })
})()
</script>

<style scoped>
.intro-sprinkle {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.intro-sprinkle i {
  position: absolute;
  width: var(--piece-w);
  height: var(--piece-h);
  border-radius: var(--piece-radius);
  background: var(--piece-color);
  opacity: var(--piece-opacity);
  transform: rotate(var(--piece-rotate));
}

.intro-sprinkle.is-playing i {
  animation: intro-sprinkle-fall 1.8s cubic-bezier(0.2, 0.7, 0.3, 1) var(--piece-delay) 1 both;
}

.intro-shell { position: relative; z-index: 1; }

.intro-title {
  margin-top: 1rem;
  color: var(--anniv-ink);
  text-wrap: balance;
}

.intro-title-latin {
  display: block;
  font-family: var(--font-display);
  font-size: clamp(4.25rem, 11.5dvh, 6.75rem);
  font-style: italic;
  font-weight: 600;
  line-height: 0.9;
  letter-spacing: -0.01em;
}

.intro-title-rest {
  display: block;
  margin-top: 0.7rem;
  font-family: var(--font-display);
  font-size: clamp(2.25rem, 6dvh, 3.625rem);
  font-weight: 600;
  font-variant-numeric: lining-nums;
  line-height: 1.15;
  letter-spacing: 0.04em;
  text-wrap: balance;
  word-break: auto-phrase;
}

.intro-lead { margin-top: 1.4rem; max-width: 30rem; }

/* 手写便签：横线信纸 + 藤紫纸胶带 */
.intro-note {
  position: relative;
  max-width: 30rem;
  margin-top: 1.6rem;
  padding: 1.1rem 1.4rem 1rem;
  border-radius: 4px;
  background-color: var(--color-echo-cream);
  background-image: repeating-linear-gradient(180deg, transparent 0 27px, color-mix(in srgb, var(--color-echo-track-lavender) 13%, transparent) 27px 28px);
  background-position: 0 14px;
  box-shadow: 0 16px 30px -18px color-mix(in srgb, var(--color-echo-navy) 55%, transparent);
  rotate: -1.2deg;
}

.intro-note::before {
  content: '';
  position: absolute;
  left: 50%;
  top: -11px;
  width: 92px;
  height: 22px;
  background: color-mix(in srgb, var(--color-echo-lavender-soft) 60%, transparent);
  transform: translateX(-50%) rotate(2deg);
}

.intro-note p {
  margin: 0;
  color: color-mix(in srgb, var(--color-echo-lavender-deep) 70%, var(--color-echo-navy));
  font-family: var(--font-hand);
  font-size: 1rem;
  line-height: 28px;
}

.intro-action { margin-top: 1.8rem; }

/* 纪念碟：彩虹光盘面 + 音轨细纹 + 藤紫中心标签 */
.intro-disc-column {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.1rem;
}

.intro-disc {
  position: relative;
  width: min(27.5rem, 56dvh, 40vw);
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--anniv-disc-sheen);
  box-shadow:
    0 46px 80px -40px color-mix(in srgb, var(--color-echo-navy) 60%, transparent),
    inset 0 0 0 1px rgba(255, 255, 255, 0.95),
    inset 0 0 0 9px rgba(255, 255, 255, 0.35);
}

.intro-disc::before,
.intro-disc::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
}

.intro-disc::before {
  background: repeating-radial-gradient(circle at 50% 50%, transparent 0 3px, color-mix(in srgb, var(--color-echo-track-lavender) 9%, transparent) 3px 4px);
  -webkit-mask: radial-gradient(circle, transparent 0 37%, #000 37.5% 96%, transparent 96.5%);
  mask: radial-gradient(circle, transparent 0 37%, #000 37.5% 96%, transparent 96.5%);
}

.intro-disc::after {
  background: conic-gradient(from 18deg, transparent 0 7%, rgba(255, 255, 255, 0.8) 11%, transparent 17% 50%, rgba(255, 255, 255, 0.6) 61%, transparent 67%);
  opacity: 0.75;
}

.intro-disc.is-entering {
  animation: intro-disc-in 1.4s var(--anniversary-ease-out, ease-out) 1 both;
}

.intro-disc-ring {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
}

.intro-disc-ring text {
  fill: color-mix(in srgb, var(--color-echo-navy) 55%, transparent);
  font-family: var(--font-accent);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 2px;
}

.intro-disc-label {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 2;
  width: 42%;
  height: 42%;
  border-radius: 50%;
  background: radial-gradient(circle at 34% 28%, color-mix(in srgb, var(--color-echo-lavender-light) 80%, white), var(--color-echo-lavender-button) 72%);
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.35), 0 4px 18px -6px color-mix(in srgb, var(--color-echo-lavender-deep) 80%, transparent);
  color: #fff;
  transform: translate(-50%, -50%);
}

.intro-disc-no {
  position: absolute;
  left: 50%;
  top: 9%;
  color: color-mix(in srgb, var(--color-echo-gold-soft) 45%, white);
  font-family: var(--font-display);
  font-size: clamp(2.6rem, 6.8dvh, 4.1rem);
  font-weight: 600;
  font-variant-numeric: lining-nums;
  line-height: 1;
  text-shadow: 0 2px 12px color-mix(in srgb, var(--color-echo-lavender-deep) 60%, transparent);
  transform: translateX(-50%);
}

.intro-disc-ann,
.intro-disc-years {
  position: absolute;
  inset-inline: 0;
  font-family: var(--font-accent);
  font-weight: 600;
  line-height: 1;
  text-align: center;
}

.intro-disc-ann { top: 64%; font-size: clamp(0.4rem, 1.05dvh, 0.53rem); letter-spacing: 0.3em; color: rgba(255, 255, 255, 0.9); }
.intro-disc-years { top: 76%; font-size: clamp(0.375rem, 1dvh, 0.5rem); letter-spacing: 0.22em; color: color-mix(in srgb, var(--color-echo-gold-soft) 85%, transparent); }

.intro-disc-hole {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 3;
  width: 24px;
  height: 24px;
  margin: -12px;
  border-radius: 50%;
  background: var(--color-echo-dawn-sky-top);
  box-shadow: inset 0 1px 3px color-mix(in srgb, var(--color-echo-navy) 35%, transparent), 0 0 0 4px rgba(255, 255, 255, 0.35);
}

.intro-disc-caption {
  margin: 0;
  color: var(--color-echo-lavender-deep);
  font-family: var(--font-hand);
  font-size: 1.06rem;
  text-align: center;
}

.intro-disc-caption small {
  display: block;
  margin-top: 0.3rem;
  color: color-mix(in srgb, var(--color-echo-navy) 55%, transparent);
  font: 600 0.625rem/1 var(--font-accent);
  letter-spacing: 0.24em;
}

@keyframes intro-sprinkle-fall {
  from { opacity: 0; transform: translateY(calc(var(--piece-fall) * -1)) rotate(calc(var(--piece-rotate) - 160deg)); }
  to { opacity: var(--piece-opacity); transform: translateY(0) rotate(var(--piece-rotate)); }
}

@keyframes intro-disc-in {
  from { opacity: 0; transform: rotate(-40deg) scale(0.94); }
  to { opacity: 1; transform: rotate(0) scale(1); }
}

@media (max-width: 767px), (max-height: 640px) {
  .intro-title-latin { font-size: clamp(3.5rem, 19vw, 4.75rem); }
  .intro-title-rest { font-size: clamp(1.9rem, 10vw, 2.5rem); }
  .intro-disc { width: min(17.5rem, 76vw); }
  .intro-disc-no { font-size: 2.75rem; }
  .intro-disc-ann { font-size: 0.42rem; }
  .intro-disc-years { font-size: 0.39rem; }
}

@media (prefers-reduced-motion: reduce) {
  .intro-sprinkle.is-playing i,
  .intro-disc.is-entering { animation: none; }
}
</style>
