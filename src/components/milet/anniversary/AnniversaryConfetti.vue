<template>
  <!-- 终章礼炮：从视口左下和右下两门礼炮喷出纸屑与卷曲彩带。只在烟花放映时由页面在客户端挂载。 -->
  <div class="anniversary-confetti" :class="{ 'is-paused': paused }" aria-hidden="true">
    <svg class="confetti-streamers" :viewBox="`0 0 ${viewport.width} ${viewport.height}`" preserveAspectRatio="none">
      <path
        v-for="streamer in volley.streamers"
        :key="streamer.id"
        :d="streamer.d"
        pathLength="1"
        :style="streamer.style"
      />
    </svg>
    <i v-for="flash in volley.flashes" :key="flash.id" class="confetti-cannon" :style="flash.style"></i>
    <i
      v-for="piece in volley.pieces"
      :key="piece.id"
      class="confetti-piece"
      :class="{ 'is-star': piece.star }"
      :style="piece.style"
    ></i>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { seededRandom } from './anniversaryDisplay'

const props = defineProps<{
  /** 礼炮在放映开始后第几秒发射 */
  delay: number
  compact: boolean
  paused: boolean
}>()

const colors = [
  'var(--color-echo-lavender-soft)',
  'var(--color-echo-track-lavender)',
  'var(--color-echo-gold-soft)',
  'var(--color-echo-spark-gold)',
  'var(--color-echo-spark-sky)',
  'var(--color-echo-spark-rose)',
  '#fff',
]

// 只在客户端挂载，可以直接读视口尺寸
const viewport = {
  width: typeof window === 'undefined' ? 1440 : window.innerWidth,
  height: typeof window === 'undefined' ? 900 : window.innerHeight,
}

const volley = computed(() => {
  const { width, height } = viewport
  const scale = props.compact ? 0.8 : 1
  const count = props.compact ? 34 : 46
  // 右侧炮口放在 80% 处，避开右下角的 Jean
  const origins = props.compact
    ? [
        { x: width * 0.06, y: height - 18, angle: (66 * Math.PI) / 180, power: height * 0.62 },
        { x: width * 0.7, y: height - 18, angle: (112 * Math.PI) / 180, power: height * 0.62 },
      ]
    : [
        { x: width * 0.05, y: height - 18, angle: (62 * Math.PI) / 180, power: height * 0.78 },
        { x: width * 0.8, y: height - 18, angle: (116 * Math.PI) / 180, power: height * 0.78 },
      ]
  const next = seededRandom(2026)
  const time = props.delay
  const pieces: Array<{ id: string; star: boolean; style: Record<string, string> }> = []
  const streamers: Array<{ id: string; d: string; style: Record<string, string> }> = []
  const flashes = origins.map((origin, index) => ({
    id: `f${index}`,
    style: { left: `${origin.x}px`, top: `${origin.y}px`, '--t': `${time}s` },
  }))

  origins.forEach((origin, originIndex) => {
    for (let k = 0; k < count; k += 1) {
      const theta = origin.angle + (next() - 0.5) * 0.9
      const power = (0.55 + next() * 0.6) * origin.power * scale
      const shape = next()
      const star = shape > 0.86
      const round = shape > 0.6 && !star
      pieces.push({
        id: `p${originIndex}-${k}`,
        star,
        style: {
          left: `${origin.x}px`,
          top: `${origin.y}px`,
          '--dx': `${(Math.cos(theta) * power).toFixed(1)}px`,
          '--dy': `${(-Math.sin(theta) * power).toFixed(1)}px`,
          '--fall': `${Math.round((180 + next() * 260) * scale)}px`,
          '--rot': `${Math.round((next() - 0.5) * 900)}deg`,
          '--flip': `${Math.round((next() - 0.5) * 1080)}deg`,
          '--cw': `${(star ? 11 : round ? 7 : 5) * scale}px`,
          '--ch': `${(star ? 11 : round ? 7 : 12) * scale}px`,
          '--cr': round ? '50%' : '1px',
          '--cc': colors[Math.floor(next() * colors.length)],
          '--cd': `${(2.6 + next() * 1.4).toFixed(2)}s`,
          '--t': `${(time + next() * 0.12).toFixed(2)}s`,
        },
      })
    }
    for (let k = 0; k < 4; k += 1) {
      const theta = origin.angle + (k - 1.5) * 0.22
      const length = (150 + next() * 110) * scale
      const ex = origin.x + Math.cos(theta) * length
      const ey = origin.y - Math.sin(theta) * length
      const wave = 34 * scale
      const mx1 = origin.x + (ex - origin.x) * 0.33
      const my1 = origin.y + (ey - origin.y) * 0.33
      const mx2 = origin.x + (ex - origin.x) * 0.66
      const my2 = origin.y + (ey - origin.y) * 0.66
      streamers.push({
        id: `s${originIndex}-${k}`,
        d: `M${origin.x} ${origin.y} C${mx1 + wave} ${my1 - wave} ${mx1 - wave} ${my1 + wave} ${mx2} ${my2} S${ex + wave} ${ey + wave} ${ex} ${ey}`,
        style: { stroke: colors[(k * 2 + 1) % colors.length], '--t': `${(time + 0.04 * k).toFixed(2)}s` },
      })
    }
  })
  return { pieces, streamers, flashes }
})
</script>

<style scoped>
.anniversary-confetti {
  position: fixed;
  inset: 0;
  z-index: 35;
  overflow: hidden;
  pointer-events: none;
  perspective: 600px;
}

.confetti-streamers {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.confetti-streamers path {
  fill: none;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  stroke-linecap: round;
  stroke-width: 3;
  animation: confetti-stream 2.4s cubic-bezier(0.2, 0.7, 0.4, 1) var(--t) both;
}

.confetti-cannon {
  position: absolute;
  width: 30px;
  height: 30px;
  margin: -15px;
  border-radius: 50%;
  background: radial-gradient(circle, #fff, color-mix(in srgb, var(--color-echo-spark-finale) 60%, transparent) 40%, transparent 70%);
  opacity: 0;
  animation: confetti-flash 0.5s ease-out var(--t) both;
}

.confetti-piece {
  position: absolute;
  width: var(--cw);
  height: var(--ch);
  border-radius: var(--cr);
  background: var(--cc);
  opacity: 0;
  animation: confetti-burst var(--cd) linear var(--t) both;
}

.confetti-piece.is-star {
  clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%);
}

.is-paused,
.is-paused * { animation-play-state: paused !important; }

@keyframes confetti-burst {
  0% {
    opacity: 0;
    transform: translate(0, 0) rotate(0deg) rotate3d(1, 0.4, 0, 0deg) scale(0.5);
    animation-timing-function: cubic-bezier(0.12, 0.75, 0.3, 1);
  }
  4% { opacity: 1; }
  32% {
    transform: translate(calc(var(--dx) * 0.82), var(--dy)) rotate(calc(var(--rot) * 0.35)) rotate3d(1, 0.4, 0, calc(var(--flip) * 0.4)) scale(1);
    animation-timing-function: cubic-bezier(0.45, 0, 0.75, 0.6);
  }
  86% { opacity: 1; }
  100% {
    opacity: 0;
    transform: translate(var(--dx), calc(var(--dy) + var(--fall))) rotate(var(--rot)) rotate3d(1, 0.4, 0, var(--flip)) scale(1);
  }
}

@keyframes confetti-stream {
  0% { stroke-dashoffset: 1; opacity: 1; transform: translateY(0); }
  30% { stroke-dashoffset: 0; transform: translateY(0); }
  60% { opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 0; transform: translateY(140px); }
}

@keyframes confetti-flash {
  0% { opacity: 0; transform: scale(0.2); }
  15% { opacity: 1; }
  100% { opacity: 0; transform: scale(1.7); }
}

@media (prefers-reduced-motion: reduce) {
  .anniversary-confetti { display: none; }
}
</style>
