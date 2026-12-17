<template>
  <!-- 横向舞台的天空：四个时段叠在一起按当前章节交叉淡入，太阳沿着同一条弧线移动。纵向布局不渲染，改由各章自己的渐变接力。 -->
  <div class="anniversary-sky" :data-sky="phase" aria-hidden="true">
    <div class="sky-layer is-dawn">
      <i v-for="ray in dawnRays" :key="ray.id" class="sky-ray" :style="ray.style"></i>
      <i class="sky-moon"></i>
      <div class="sky-water">
        <i class="sky-horizon"></i>
        <i v-for="glint in dawnGlints" :key="glint.id" class="sky-glint" :style="glint.style"></i>
      </div>
    </div>
    <div class="sky-layer is-day">
      <div class="sky-water">
        <i class="sky-horizon"></i>
        <i v-for="glint in dayGlints" :key="glint.id" class="sky-glint" :style="glint.style"></i>
      </div>
    </div>
    <div class="sky-layer is-dusk">
      <i v-for="star in duskStars" :key="star.id" class="sky-first-star" :style="star.style"></i>
      <div class="sky-water">
        <i class="sky-horizon"></i>
        <i v-for="glint in duskGlints" :key="glint.id" class="sky-glint" :style="glint.style"></i>
      </div>
    </div>
    <div class="sky-layer is-night">
      <i v-for="star in nightStars" :key="star.id" class="sky-star" :style="star.style"></i>
      <div class="sky-water">
        <i class="sky-horizon"></i>
        <i v-for="glint in nightGlints" :key="glint.id" class="sky-glint" :style="glint.style"></i>
      </div>
    </div>
    <div class="sky-sun-track">
      <span class="sky-sun">
        <i class="is-dawn"></i>
        <i class="is-day"></i>
        <i class="is-dusk"></i>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { starField, waterGlints, type AnniversaryPhase } from './anniversaryDisplay'

defineProps<{
  phase: AnniversaryPhase
}>()

// 太阳在黄昏时落在右侧 72% 处，水面光路对齐这一列
const duskSunX = 72

const dawnRays = [-12, -24, -36].map((angle, id) => ({
  id,
  style: { transform: `rotate(${angle}deg)`, opacity: String([0.7, 0.45, 0.3][id]) },
}))
const duskStars = [
  { id: 0, style: { left: '22%', top: '12%' } },
  { id: 1, style: { left: '47%', top: '6%' } },
  { id: 2, style: { left: '89%', top: '19%' } },
]
const dawnGlints = waterGlints(11, 26)
const dayGlints = waterGlints(12, 30)
const duskGlints = waterGlints(13, 22, duskSunX)
const nightGlints = waterGlints(14, 34)
const nightStars = starField(7, 70, 74)
</script>

<style scoped>
.anniversary-sky {
  --sky-horizon: 90.6%;
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}

.sky-layer {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity var(--anniversary-track-duration, 650ms) ease;
}

.anniversary-sky[data-sky='dawn'] .is-dawn,
.anniversary-sky[data-sky='day'] .is-day,
.anniversary-sky[data-sky='dusk'] .is-dusk,
.anniversary-sky[data-sky='night'] .is-night { opacity: 1; }

.sky-layer.is-dawn {
  background: linear-gradient(180deg, var(--color-echo-dawn-sky-top) 0%, var(--color-echo-dawn-sky-mid) 52%, var(--color-echo-dawn-horizon) var(--sky-horizon));
}

.sky-layer.is-day {
  background: linear-gradient(180deg, var(--color-echo-day-sky-top) 0%, var(--color-echo-day-sky-mid) 42%, var(--color-echo-day-horizon) var(--sky-horizon));
}

.sky-layer.is-dusk {
  background:
    radial-gradient(64% 40% at 72% 94%, color-mix(in srgb, var(--color-echo-dusk-coral) 70%, transparent), transparent 75%),
    linear-gradient(180deg, var(--color-echo-dusk-sky-top) 0%, var(--color-echo-dusk-sky-mid) 40%, var(--color-echo-dusk-coral) 72%, var(--color-echo-dusk-horizon) var(--sky-horizon));
}

.sky-layer.is-night {
  background:
    radial-gradient(70% 38% at 62% 92%, color-mix(in srgb, var(--color-echo-night-horizon) 42%, transparent), transparent 70%),
    radial-gradient(50% 40% at 18% 100%, color-mix(in srgb, var(--color-echo-spark-lilac) 30%, transparent), transparent 70%),
    linear-gradient(180deg, var(--color-echo-night-sky-top) 0%, var(--color-echo-night-sky-upper) 24%, var(--color-echo-night-sky-mid) 44%, var(--color-echo-night-sky-low) 64%, var(--color-echo-night-glow) 80%, var(--color-echo-night-afterglow) 89%, var(--color-echo-night-horizon) var(--sky-horizon));
}

/* 清晨的光束从左下的太阳斜射上去 */
.sky-ray {
  position: absolute;
  left: 12%;
  top: 72.5%;
  width: 140vmax;
  height: 90px;
  margin-top: -45px;
  transform-origin: 0 50%;
  background: linear-gradient(90deg, color-mix(in srgb, var(--color-echo-cream) 55%, transparent), transparent 60%);
  filter: blur(10px);
}

/* 还没褪去的晨月 */
.sky-moon {
  position: absolute;
  left: 84%;
  top: 14%;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  box-shadow: inset -9px 4px 0 0 rgba(255, 255, 255, 0.92);
  opacity: 0.55;
  transform: rotate(-18deg);
}

.sky-first-star {
  position: absolute;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 6px 1px rgba(255, 255, 255, 0.8);
  opacity: 0.85;
}

.sky-star {
  position: absolute;
  width: var(--star-size);
  height: var(--star-size);
  border-radius: 50%;
  background: #fff;
  opacity: var(--star-opacity);
  box-shadow: 0 0 4px rgba(255, 255, 255, 0.7);
  animation: sky-twinkle var(--star-duration) ease-in-out var(--star-delay) infinite alternate;
}

.sky-water {
  position: absolute;
  inset: var(--sky-horizon) 0 0;
  overflow: hidden;
}

.is-dawn .sky-water { background: linear-gradient(180deg, var(--color-echo-dawn-water), color-mix(in srgb, var(--color-echo-dawn-water) 82%, var(--color-echo-navy))); }
.is-day .sky-water { background: linear-gradient(180deg, var(--color-echo-day-water), color-mix(in srgb, var(--color-echo-day-water) 84%, var(--color-echo-navy))); }
.is-dusk .sky-water { background: linear-gradient(180deg, var(--color-echo-dusk-water), color-mix(in srgb, var(--color-echo-dusk-water) 78%, var(--color-echo-navy))); }
.is-night .sky-water { background: linear-gradient(180deg, var(--color-echo-night-water), var(--color-echo-night-water-deep)); }

.sky-horizon {
  position: absolute;
  inset: 0 0 auto;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.9) 30%, var(--color-echo-cream) 62%, transparent);
}

.is-night .sky-horizon {
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-echo-night-horizon) 75%, transparent) 30%, color-mix(in srgb, var(--color-echo-dusk-horizon) 90%, transparent) 62%, transparent);
}

.sky-glint {
  position: absolute;
  height: 1.5px;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.85), transparent);
  opacity: 0.45;
}

.is-dusk .sky-glint:nth-child(n + 24) {
  background: linear-gradient(90deg, transparent, var(--color-echo-dusk-horizon), transparent);
  opacity: 0.85;
}

.is-night .sky-glint {
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-echo-spark-white) 75%, transparent), transparent);
  opacity: 0.25;
  animation: sky-glint var(--glint-duration) ease-in-out var(--glint-delay) infinite alternate;
}

/* 太阳只在地平线以上可见：黄昏时一半沉进水里，夜里完全落下 */
.sky-sun-track {
  position: absolute;
  inset: 0 0 calc(100% - var(--sky-horizon));
  overflow: hidden;
}

.sky-sun {
  --sun-x: 12%;
  --sun-y: 80%;
  --sun-size: 6rem;
  position: absolute;
  left: var(--sun-x);
  top: var(--sun-y);
  width: var(--sun-size);
  height: var(--sun-size);
  translate: -50% -50%;
  transition:
    left var(--anniversary-track-duration, 650ms) var(--anniversary-ease-out, ease-out),
    top var(--anniversary-track-duration, 650ms) var(--anniversary-ease-out, ease-out),
    width var(--anniversary-track-duration, 650ms) ease,
    height var(--anniversary-track-duration, 650ms) ease;
}

.anniversary-sky[data-sky='day'] .sky-sun { --sun-x: 76%; --sun-y: 13%; --sun-size: 7rem; }
.anniversary-sky[data-sky='dusk'] .sky-sun { --sun-x: 72%; --sun-y: 100%; --sun-size: 9.5rem; }
.anniversary-sky[data-sky='night'] .sky-sun { --sun-x: 88%; --sun-y: 124%; --sun-size: 9.5rem; }

.sky-sun::before {
  content: '';
  position: absolute;
  inset: -160%;
  border-radius: 50%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--color-echo-cream) 70%, transparent), transparent);
  opacity: 0.8;
}

.anniversary-sky[data-sky='dusk'] .sky-sun::before {
  background: radial-gradient(closest-side, color-mix(in srgb, var(--color-echo-dusk-horizon) 80%, transparent), transparent);
}

.sky-sun i {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  opacity: 0;
  transition: opacity var(--anniversary-track-duration, 650ms) ease;
}

.sky-sun .is-dawn { background: radial-gradient(circle, var(--color-echo-cream) 0 40%, color-mix(in srgb, var(--color-echo-gold-soft) 55%, transparent) 60%, transparent 72%); }
.sky-sun .is-day { background: radial-gradient(circle, #fff 0 38%, color-mix(in srgb, var(--color-echo-cream) 75%, transparent) 58%, transparent 72%); }
.sky-sun .is-dusk { background: radial-gradient(circle, var(--color-echo-cream) 0 30%, var(--color-echo-dusk-horizon) 52%, var(--color-echo-film-stamp) 64%, transparent 70%); }

.anniversary-sky[data-sky='dawn'] .sky-sun .is-dawn,
.anniversary-sky[data-sky='day'] .sky-sun .is-day,
.anniversary-sky[data-sky='dusk'] .sky-sun .is-dusk,
.anniversary-sky[data-sky='night'] .sky-sun .is-dusk { opacity: 1; }

@keyframes sky-twinkle {
  from { opacity: var(--star-opacity); }
  to { opacity: calc(var(--star-opacity) * 0.25); }
}

@keyframes sky-glint {
  from { opacity: 0.12; transform: translateX(-6px); }
  to { opacity: 0.55; transform: translateX(6px); }
}

@media (prefers-reduced-motion: reduce) {
  .sky-layer,
  .sky-sun,
  .sky-sun i { transition: none; }

  .sky-star,
  .is-night .sky-glint { animation: none; }
}
</style>
