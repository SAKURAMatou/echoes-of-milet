<template>
  <!-- 装饰图：壁纸是叠起来的画面，表情包是聊天气泡，立体卡是画框和立牌，听歌挑战是声波 -->
  <svg viewBox="0 0 240 120" fill="none" aria-hidden="true">
    <template v-if="kind === 'wallpaper'">
      <rect x="22" y="18" width="128" height="78" rx="6" class="fill-echo-sky/45" />
      <path
        d="M22 78 58 46l28 24 18-14 46 34v0a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6Z"
        class="fill-echo-teal/35"
      />
      <circle cx="122" cy="40" r="9" class="fill-white/80" />
      <g class="stroke-white" stroke-width="3">
        <rect x="128" y="30" width="48" height="82" rx="8" class="fill-echo-rose/35" />
        <path
          d="M130 88q0-20 22-20t22 20v16a6 6 0 0 1-6 6h-32a6 6 0 0 1-6-6Z"
          class="fill-echo-teal-deep/75"
          stroke="none"
        />
        <circle cx="152" cy="54" r="11" class="fill-echo-teal-deep/75" stroke="none" />
      </g>
      <path
        d="M196 34v14M189 41h14M210 62v8M206 66h8"
        class="stroke-echo-teal"
        stroke-width="2.5"
        stroke-linecap="round"
      />
    </template>
    <template v-else-if="kind === 'sticker'">
      <path
        d="M40 20h88a14 14 0 0 1 14 14v36a14 14 0 0 1-14 14H64L44 100V84h-4a14 14 0 0 1-14-14V34a14 14 0 0 1 14-14Z"
        class="fill-echo-sky/45"
      />
      <g class="stroke-echo-teal-deep" stroke-width="4" stroke-linecap="round">
        <path d="M66 44v5M102 44v5" />
        <path d="M68 60q16 15 32 0" />
      </g>
      <path
        d="M166 48h36a12 12 0 0 1 12 12v24a12 12 0 0 1-12 12v12l-15-12h-21a12 12 0 0 1-12-12V60a12 12 0 0 1 12-12Z"
        class="fill-echo-rose/35 stroke-white"
        stroke-width="3"
      />
      <path
        d="M184 84c-9-6-13-10-13-15a7 7 0 0 1 13-4 7 7 0 0 1 13 4c0 5-4 9-13 15Z"
        class="fill-white/90"
      />
      <path
        d="M160 18v14M153 25h14M184 24v8M180 28h8"
        class="stroke-echo-teal"
        stroke-width="2.5"
        stroke-linecap="round"
      />
    </template>
    <template v-else-if="kind === 'pop-card'">
      <path d="M44 20 104 12v92l-60-8Z" class="fill-echo-teal-deep/75" />
      <path d="M51 28 97 22v56l-46-2Z" class="fill-echo-sky/60" />
      <g class="stroke-white/70" stroke-width="1.6">
        <path d="M51 44q24-14 46-8M51 56q24-16 46-9M51 68q24-16 46-9" />
        <path d="M54 88h20" stroke-width="3" stroke-linecap="round" />
      </g>
      <path d="M58 79V62q0-13 17-13t17 13v17Z" class="fill-echo-rose/70" />
      <circle cx="75" cy="34" r="12" class="fill-echo-rose/70" />
      <ellipse cx="170" cy="98" rx="38" ry="9" class="fill-echo-sky/45" />
      <path
        d="M148 95V66q0-14 10-18-5-6-5-13a17 17 0 0 1 34 0q0 7-5 13 10 4 10 18v29Z"
        class="fill-white/80 stroke-echo-teal/45"
        stroke-width="2"
      />
      <path d="M156 95V68q0-13 14-13t14 13v27Z" class="fill-echo-teal/60" />
      <circle cx="170" cy="36" r="10" class="fill-echo-teal/60" />
      <path
        d="M122 24v12M116 30h12M214 34v10M209 39h10"
        class="stroke-echo-teal"
        stroke-width="2.5"
        stroke-linecap="round"
      />
    </template>
    <g v-else class="stroke-echo-teal/55" stroke-width="5" stroke-linecap="round">
      <path
        v-for="(half, index) in WAVE"
        :key="index"
        :d="`M${22 + index * 11} ${60 - half}v${half * 2}`"
      />
    </g>
  </svg>
</template>

<script setup lang="ts">
defineProps<{ kind: 'wallpaper' | 'sticker' | 'pop-card' | 'song-guess' }>()
const WAVE = [8, 18, 12, 28, 16, 38, 22, 30, 12, 34, 20, 42, 18, 26, 12, 32, 22, 14, 8]
</script>
