<template>
  <div class="hero-cover__sleeve" data-hero-sleeve>
    <!-- 腰封：日本 CD 包在左侧书脊上的纸带 -->
    <div class="hero-cover__obi">
      <p class="hero-cover__obi-lead">{{ lead }}</p>
      <p class="hero-cover__obi-sub">{{ obiSub }}</p>
    </div>

    <div class="hero-cover__front">
      <p class="hero-cover__front-sides" aria-hidden="true">
        <b>A</b>the milet archive<br /><b>B</b>with miles
      </p>

      <div class="hero-cover__art" :class="{ 'is-live': live }" aria-hidden="true">
        <svg class="hero-cover__ring" viewBox="0 0 400 400" focusable="false">
          <circle cx="200" cy="200" r="34" class="hero-cover__groove" />
          <circle cx="200" cy="200" r="50" class="hero-cover__groove" />
          <g class="hero-cover__ring-bars">
            <g
              v-for="(group, groupIndex) in ring"
              :key="groupIndex"
              :style="{ stroke: `var(--color-echo-track-${group.color})` }"
            >
              <line
                v-for="(bar, barIndex) in group.bars"
                :key="barIndex"
                :x1="bar.x1"
                :y1="bar.y1"
                :x2="bar.x2"
                :y2="bar.y2"
                :stroke-opacity="bar.opacity"
              />
            </g>
          </g>
          <circle cx="200" cy="200" r="6" class="hero-cover__core" />
        </svg>
        <canvas class="hero-cover__ring-canvas" data-hero-canvas></canvas>
      </div>

      <h1 class="hero-cover__album">
        <span class="hero-cover__album-main">echoes</span>{{ ' ' }}
        <span class="hero-cover__album-sub"><i>of</i> milet</span>
      </h1>
      <p class="hero-cover__credit">{{ trackCount }} tracks · compiled by miles</p>
    </div>

    <!-- 收缩膜上的贴纸 -->
    <p class="hero-cover__sticker" aria-hidden="true">
      <span class="hero-cover__sticker-top">FAN</span>
      <span class="hero-cover__sticker-main">ARCHIVE</span>
      <span class="hero-cover__sticker-sub">{{ stickerSub }}</span>
    </p>
  </div>
</template>

<script setup lang="ts">
import type { HeroRingStaticGroup } from '@/composables/miletHeroVisual'

defineProps<{
  lead: string
  obiSub: string
  stickerSub: string
  trackCount: number
  ring: HeroRingStaticGroup[]
  /** canvas 律动已接管时淡出静态柱 */
  live: boolean
}>()
</script>

<style scoped>
.hero-cover__sleeve {
  position: absolute;
  z-index: 1;
  inset: 0 auto 0 0;
  width: var(--sleeve);
  container-type: inline-size;
  display: grid;
  grid-template-columns: 15% 1fr;
  border-radius: 3px;
  background:
    radial-gradient(circle at 62% 38%, rgb(255 255 255 / 0.7), transparent 60%),
    var(--color-echo-cream);
  box-shadow:
    0 34px 48px -32px rgb(26 44 80 / 0.6),
    0 0 0 1px rgb(26 44 80 / 0.06);
}

/* 收缩膜的反光 */
.hero-cover__sleeve::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: linear-gradient(
    118deg,
    transparent 38%,
    rgb(255 255 255 / 0.42) 46%,
    rgb(255 255 255 / 0.08) 52%,
    transparent 58%
  );
}

.hero-cover__obi {
  position: relative;
  display: flex;
  flex-direction: row-reverse;
  justify-content: center;
  align-items: flex-start;
  gap: 1.4cqi;
  padding: 6cqi 0;
  overflow: hidden;
  border-radius: 3px 0 0 3px;
  background:
    linear-gradient(
      90deg,
      rgb(0 0 0 / 0.08),
      transparent 18%,
      transparent 82%,
      rgb(255 255 255 / 0.18)
    ),
    var(--track);
  color: var(--color-echo-cream);
  box-shadow: 2px 0 0 rgb(255 255 255 / 0.35);
  /* 竖排元素里的 cqi 会按纵向计算，所以字号在横排的父级上定好，子元素用 em */
  font-size: 5.4cqi;
}

.hero-cover__obi p {
  margin: 0;
  writing-mode: vertical-rl;
  font-family: var(--font-hand);
  line-height: 1;
}

.hero-cover__obi-lead {
  font-size: 1em;
  letter-spacing: 0.1em;
}

.hero-cover__obi-sub {
  align-self: flex-end;
  font-size: 0.6em;
  letter-spacing: 0.08em;
  opacity: 0.86;
}

.hero-cover__front {
  position: relative;
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 6cqi 7cqi 6cqi 6cqi;
}

.hero-cover__front-sides {
  margin: 0;
  font-family: var(--font-display);
  font-size: 3.7cqi;
  font-style: italic;
  line-height: 1.18;
  color: var(--color-echo-muted);
}

.hero-cover__front-sides b {
  margin-right: 0.6em;
  font-family: var(--font-accent);
  font-size: 0.62em;
  font-style: normal;
  font-weight: 600;
  letter-spacing: 0.2em;
  color: color-mix(in srgb, var(--color-echo-track-amber) 55%, var(--color-echo-navy));
}

.hero-cover__art {
  position: relative;
  width: 66%;
  aspect-ratio: 1;
  margin: 0.5cqi auto 0;
}

.hero-cover__ring,
.hero-cover__ring-canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

.hero-cover__groove {
  fill: none;
  stroke: var(--color-echo-navy);
  stroke-opacity: 0.1;
  stroke-width: 1;
}

.hero-cover__ring-bars {
  stroke-width: 2.8;
  stroke-linecap: round;
  transition: opacity 420ms ease;
}

.hero-cover__core {
  fill: var(--color-echo-navy);
}

.hero-cover__ring-canvas {
  opacity: 0;
  pointer-events: none;
  transition: opacity 420ms ease;
}

.hero-cover__art.is-live .hero-cover__ring-bars {
  opacity: 0;
}

.hero-cover__art.is-live .hero-cover__ring-canvas {
  opacity: 1;
}

.hero-cover__album {
  margin: auto 0 0;
  font-family: var(--font-display);
  line-height: 0.82;
  color: var(--color-echo-navy);
}

.hero-cover__album-main {
  display: block;
  font-size: 14.5cqi;
  font-weight: 500;
  letter-spacing: -0.01em;
}

.hero-cover__album-sub {
  display: block;
  margin-top: 1.4cqi;
  font-size: 7cqi;
  font-weight: 500;
}

.hero-cover__album-sub i {
  font-weight: 400;
  color: var(--color-echo-blue);
}

.hero-cover__credit {
  margin: 2.6cqi 0 0;
  font-family: var(--font-accent);
  font-size: 2.35cqi;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--color-echo-track-rose) 55%, var(--color-echo-navy));
}

.hero-cover__sticker {
  position: absolute;
  top: -5cqi;
  right: -5cqi;
  display: flex;
  width: 25cqi;
  height: 25cqi;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin: 0;
  border-radius: 50%;
  background: var(--color-echo-gold-soft);
  box-shadow:
    0 8px 16px -10px rgb(26 44 80 / 0.55),
    inset 0 0 0 2px rgb(255 255 255 / 0.55);
  color: var(--color-echo-navy);
  text-align: center;
  transform: rotate(-10deg);
}

.hero-cover__sticker-top {
  font-family: var(--font-accent);
  font-size: 2.4cqi;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.3em;
}

.hero-cover__sticker-main {
  font-family: var(--font-display);
  font-size: 5.2cqi;
  font-weight: 600;
  line-height: 1.05;
}

.hero-cover__sticker-sub {
  font-family: var(--font-hand);
  font-size: 2.6cqi;
  line-height: 1.2;
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  .hero-cover__ring-bars,
  .hero-cover__ring-canvas {
    transition: none;
  }
}
</style>
