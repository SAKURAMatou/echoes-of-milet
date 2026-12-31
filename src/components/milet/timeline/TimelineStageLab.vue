<template>
  <!-- 阶段取色工具：只给站内维护者用，默认不进正式构建（见 docs/timeline-stages.md），所以只有中文 -->
  <aside
    class="fixed bottom-4 left-4 z-[60] w-[min(22rem,calc(100vw-2rem))] text-sm text-echo-text"
    aria-label="阶段取色工具"
  >
    <button
      v-if="!open"
      type="button"
      class="min-h-11 cursor-pointer rounded-control bg-echo-navy px-4 font-semibold text-white shadow-lg"
      @click="open = true"
    >
      阶段取色
    </button>

    <div
      v-else
      class="max-h-[min(44rem,calc(100dvh-6rem))] overflow-y-auto overscroll-contain rounded-lg border border-echo-line-soft bg-white p-4 shadow-2xl"
    >
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-semibold text-echo-navy">阶段取色</h2>
        <button
          type="button"
          class="min-h-9 cursor-pointer px-2 text-echo-muted hover:text-echo-navy"
          @click="open = false"
        >
          收起
        </button>
      </div>

      <label class="mt-2 block">
        <span class="text-xs text-echo-muted">给哪个阶段配色</span>
        <select
          :value="stageId"
          class="mt-1 min-h-10 w-full rounded-control border border-echo-line bg-white px-2"
          @change="selectStage(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="item in stages" :key="item.id" :value="item.id">
            {{ item.title.zh }}（{{ item.start }}）
          </option>
        </select>
      </label>

      <label class="mt-3 block">
        <span class="text-xs text-echo-muted">背景场景（同时换成配套的颜色）</span>
        <select
          :value="stage.scene ?? ''"
          class="mt-1 min-h-10 w-full rounded-control border border-echo-line bg-white px-2"
          @change="chooseScene(($event.target as HTMLSelectElement).value)"
        >
          <option value="">不用场景，只显示底色</option>
          <option v-for="id in TIMELINE_SCENE_IDS" :key="id" :value="id">
            {{ TIMELINE_SCENE_LABELS[id] }}
          </option>
        </select>
      </label>

      <label
        class="mt-3 flex min-h-24 cursor-pointer items-center gap-3 rounded-control border border-dashed p-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-echo-teal"
        :class="dragging ? 'border-echo-teal bg-echo-mist' : 'border-echo-line'"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="handleDrop"
      >
        <img v-if="imageUrl" :src="imageUrl" alt="" class="h-20 w-20 shrink-0 object-contain" />
        <span>
          <b class="block font-semibold text-echo-navy">拖入主视觉图，或点击选择</b>
          <span class="text-xs text-echo-muted">图片只在本机读取，不会上传</span>
        </span>
        <input type="file" accept="image/*" class="sr-only" @change="handleFileInput" />
      </label>
      <p v-if="error" class="mt-2 text-xs text-echo-rose" role="alert">{{ error }}</p>

      <fieldset class="mt-4">
        <legend class="text-xs text-echo-muted">点色块设为</legend>
        <div class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          <label
            v-for="target in seedTargets"
            :key="target.key"
            class="flex min-h-9 items-center gap-2"
          >
            <input v-model="seedTarget" type="radio" name="stage-seed" :value="target.key" />
            {{ target.label }}
            <input
              v-model="seeds[target.key]"
              type="color"
              class="h-7 w-9 cursor-pointer"
              :aria-label="`手动指定${target.label}`"
            />
          </label>
        </div>
        <div v-if="swatches.length" class="mt-2 flex h-10 overflow-hidden rounded-control">
          <button
            v-for="swatch in swatches"
            :key="swatch.hex"
            type="button"
            class="min-w-7 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
            :style="{ background: swatch.hex, flex: `${swatch.weight} 1 0` }"
            :aria-label="`${swatch.hex}，占 ${Math.round(swatch.weight * 100)}%`"
            @click="seeds[seedTarget] = swatch.hex"
          ></button>
        </div>
      </fieldset>

      <div class="mt-4 space-y-2" role="group" aria-label="候选配色">
        <button
          v-for="candidate in candidates"
          :key="candidate.id"
          type="button"
          class="relative block w-full cursor-pointer rounded-control border-2 px-3 py-2 text-left"
          :class="chosenId === candidate.id ? 'border-echo-teal' : 'border-transparent'"
          :style="{ background: stageBackground(candidate.theme) }"
          :aria-pressed="chosenId === candidate.id"
          @click="choose(candidate.id)"
        >
          <span class="flex items-center gap-2">
            <i
              class="h-3 w-3 rounded-full"
              :style="{ background: candidate.theme.axis }"
              aria-hidden="true"
            ></i>
            <b class="font-semibold" :style="{ color: candidate.theme.title }">{{
              candidateLabels[candidate.id]
            }}</b>
            <span class="font-accent text-xs font-semibold" :style="{ color: candidate.theme.date }"
              >2026-08-19</span
            >
          </span>
        </button>
      </div>
      <p v-if="similarNeighbor" class="mt-2 text-xs text-echo-rose" role="status">
        和相邻的“{{ similarNeighbor }}”底色太接近，翻到这里时几乎看不出变化。
      </p>

      <div class="mt-4 flex gap-2">
        <button
          type="button"
          class="min-h-10 flex-1 cursor-pointer rounded-control bg-echo-navy px-3 font-semibold text-white"
          @click="copyConfig"
        >
          {{ copied ? '已复制' : '复制配置' }}
        </button>
        <button
          type="button"
          class="min-h-10 cursor-pointer rounded-control border border-echo-line px-3"
          @click="reset"
        >
          还原
        </button>
      </div>
      <textarea
        :value="configText"
        readonly
        rows="4"
        class="mt-2 w-full rounded-control border border-echo-line-soft p-2 font-mono text-[0.68rem] leading-4"
        :aria-label="`${stage.id} 的配置`"
      ></textarea>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'

import { hexToRgb, rgbToOklab } from '@/composables/timeline/stageColor'
import {
  buildStageCandidates,
  extractSwatches,
  isThemeTooSimilar,
  pickAccentSwatch,
  pickBaseSwatch,
  type StageCandidateId,
  type StageSwatch,
} from '@/composables/timeline/stagePalette'
import { stageBackground, type TimelineStage } from '@/composables/timeline/timelineStages'
import { context2d, scaledCopy } from '@/composables/wallpaper/photoSource'
import {
  isTimelineSceneId,
  TIMELINE_SCENE_IDS,
  TIMELINE_SCENE_LABELS,
  TIMELINE_SCENE_THEMES,
} from '@/config/timelineScenes'

const props = defineProps<{
  /** 从旧到新，已经包含正在试的配色 */
  stages: TimelineStage[]
  activeId: string
}>()

const emit = defineEmits<{
  /** look 为空表示还原 */
  preview: [id: string, look: Pick<TimelineStage, 'scene' | 'theme'> | null]
  /** 选择阶段后让页面滚动过去 */
  locate: [id: string]
}>()

type SeedKey = 'base' | 'accent'

const SAMPLE_EDGE = 96
const seedTargets: Array<{ key: SeedKey; label: string }> = [
  { key: 'base', label: '底色' },
  { key: 'accent', label: '强调色' },
]
const candidateLabels: Record<StageCandidateId, string> = {
  airy: '清透',
  rich: '浓郁',
  deep: '深色',
}

const open = ref(false)
const stageId = ref(props.activeId)
const dragging = ref(false)
const imageUrl = ref('')
const error = ref('')
const swatches = ref<StageSwatch[]>([])
const seedTarget = ref<SeedKey>('base')
const chosenId = ref<StageCandidateId | null>(null)
const copied = ref(false)

const stage = computed(
  () => props.stages.find((item) => item.id === stageId.value) ?? props.stages[0],
)
const seeds = reactive<Record<SeedKey, string>>({
  base: stage.value.theme.bg[1],
  accent: stage.value.theme.axis,
})

function seedColor(hex: string) {
  const { a, b } = rgbToOklab(hexToRgb(hex))
  return { C: Math.hypot(a, b), hue: Math.atan2(b, a) }
}

const candidates = computed(() =>
  buildStageCandidates(seedColor(seeds.base), seedColor(seeds.accent)),
)
const similarNeighbor = computed(() => {
  const position = props.stages.indexOf(stage.value)
  const neighbor = [props.stages[position - 1], props.stages[position + 1]].find(
    (item) => item && isThemeTooSimilar(item.theme, stage.value.theme),
  )
  return neighbor?.title.zh ?? ''
})
/** 与接口下发的阶段格式一致 */
const configText = computed(() => {
  const { start, title, scene, theme } = stage.value
  return JSON.stringify({ start, title, scene, theme })
})

function selectStage(id: string) {
  stageId.value = id
  chosenId.value = null
  seeds.base = stage.value.theme.bg[1]
  seeds.accent = stage.value.theme.axis
  emit('locate', id)
}

function choose(id: StageCandidateId) {
  const candidate = candidates.value.find((item) => item.id === id)
  if (!candidate) return
  chosenId.value = id
  emit('preview', stage.value.id, { scene: stage.value.scene, theme: candidate.theme })
}

function chooseScene(value: string) {
  const scene = isTimelineSceneId(value) ? value : null
  chosenId.value = null
  emit('preview', stage.value.id, {
    scene,
    theme: scene ? TIMELINE_SCENE_THEMES[scene] : stage.value.theme,
  })
}

// 换了底色或强调色，正在预览的那一组跟着更新
watch(candidates, () => {
  if (chosenId.value) choose(chosenId.value)
})
watch(configText, () => {
  copied.value = false
})

async function readImage(file: File | undefined) {
  if (!file) return
  error.value = ''
  try {
    const bitmap = await createImageBitmap(file)
    const sample = scaledCopy(bitmap, bitmap.width, bitmap.height, SAMPLE_EDGE)
    bitmap.close()
    const { data } = context2d(sample).getImageData(0, 0, sample.width, sample.height)
    const found = extractSwatches(data)
    if (!found.length) throw new Error('EMPTY_IMAGE')

    swatches.value = found
    const base = pickBaseSwatch(found)
    seeds.base = base.hex
    seeds.accent = pickAccentSwatch(found, base).hex
    if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
    imageUrl.value = URL.createObjectURL(file)
    choose(chosenId.value ?? 'airy')
  } catch {
    error.value = '这张图片读不出来，换成 JPG、PNG 或 WebP 再试。'
  }
}

function handleDrop(event: DragEvent) {
  dragging.value = false
  void readImage(event.dataTransfer?.files[0])
}

function handleFileInput(event: Event) {
  const input = event.target as HTMLInputElement
  void readImage(input.files?.[0])
  // 清空后，再次选择同一张图也会触发 change
  input.value = ''
}

function reset() {
  chosenId.value = null
  emit('preview', stage.value.id, null)
}

async function copyConfig() {
  try {
    await navigator.clipboard.writeText(configText.value)
    copied.value = true
  } catch {
    error.value = '浏览器不允许自动复制，请在下面的文本框里手动复制。'
  }
}

onBeforeUnmount(() => {
  if (imageUrl.value) URL.revokeObjectURL(imageUrl.value)
})
</script>
