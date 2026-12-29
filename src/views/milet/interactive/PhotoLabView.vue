<template>
  <article
    class="px-4 py-6 text-echo-text sm:px-6 lg:px-8 xl:flex xl:h-[calc(100dvh-5.25rem)] xl:min-h-[36rem] xl:flex-col xl:pb-4 xl:pt-5"
    @dragover.prevent
    @drop.prevent="open($event.dataTransfer?.files)"
  >
    <header class="mb-4 shrink-0">
      <div class="text-[0.76rem] font-bold uppercase tracking-[0.16em] text-echo-teal">
        echo room / photo lab
      </div>
      <h1 class="mt-0.5 font-serif text-[2rem] leading-tight text-echo-text-strong">
        照片修复测试
      </h1>
      <p class="mt-1 text-[0.84rem] text-echo-muted">
        用来比较几个模型的效果和速度。照片只在你的电脑里处理，不会上传。
      </p>
    </header>

    <div class="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section class="flex min-h-0 flex-col gap-3 max-xl:h-[70dvh]">
        <div class="min-h-0 flex-1">
          <PhotoLabCompare
            v-if="lab.photo && left && right"
            ref="compareRef"
            :before="left.bitmap"
            :after="right.bitmap"
            :before-label="left.label"
            :after-label="right.label"
            :adjust="adjust"
          />
          <button
            v-else
            type="button"
            class="flex h-full min-h-[18rem] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-panel border-2 border-dashed border-echo-line bg-echo-paper text-echo-muted hover:border-echo-teal"
            @click="fileRef.click()"
          >
            <b class="text-echo-text">选择一张照片</b>
            <span class="text-[0.84rem]">也可以拖进来，或直接粘贴</span>
          </button>
        </div>
        <div v-if="lab.photo" class="flex flex-wrap items-end gap-x-5 gap-y-2 text-[0.84rem]">
          <label v-for="side in sides" :key="side.key" class="flex min-w-0 items-center gap-2">
            {{ side.label }}
            <select v-model="shown[side.key]" :class="field">
              <option v-for="item in pictures" :key="item.id" :value="item.id">
                {{ item.label }}
              </option>
            </select>
          </label>
          <span class="text-echo-muted">滚轮放大，拖动画面查看细节，双击复原</span>
        </div>
      </section>

      <aside class="grid content-start gap-5 xl:overflow-y-auto xl:pr-2">
        <p class="rounded-control bg-echo-paper px-3 py-2 text-[0.8rem] leading-relaxed">
          <template v-if="!lab.gpu">正在检查显卡…</template>
          <template v-else-if="lab.gpu.available">
            显卡加速可用：{{ lab.gpu.name }}{{ lab.gpu.half ? '，支持半精度（更快）' : '' }}
          </template>
          <template v-else>
            这个浏览器用不了显卡加速，会慢很多。请用新版 Chrome 或
            Edge，并在浏览器设置里打开“图形加速”。
          </template>
        </p>

        <div class="flex flex-wrap items-center gap-3">
          <EchoButton variant="outline" @click="fileRef.click()">
            {{ lab.photo ? '换一张照片' : '选择照片' }}
          </EchoButton>
          <span v-if="lab.photo" class="text-[0.8rem] text-echo-muted">
            {{ lab.photo.bitmap.width }}×{{ lab.photo.bitmap.height }}
          </span>
          <input ref="fileRef" type="file" accept="image/*" class="hidden" @change="onFile" />
        </div>

        <fieldset class="grid gap-2" :disabled="lab.running">
          <legend class="mb-2 font-bold">修复方式</legend>
          <label
            v-for="item in methods"
            :key="item.id"
            class="flex cursor-pointer gap-3 rounded-control border px-3 py-2.5"
            :class="
              lab.settings.method === item.id
                ? 'border-echo-teal bg-echo-teal/5'
                : 'border-echo-line-soft'
            "
          >
            <input
              v-model="lab.settings.method"
              type="radio"
              name="method"
              :value="item.id"
              class="mt-1 accent-echo-teal"
            />
            <span>
              <b class="text-[0.9rem]">{{ item.title }}</b>
              <span class="mt-0.5 block text-[0.78rem] leading-relaxed text-echo-muted">
                {{ item.note }}
              </span>
            </span>
          </label>

          <label
            v-if="lab.settings.method === 'nafnet'"
            class="flex cursor-pointer items-center gap-2 text-[0.86rem]"
          >
            <input v-model="lab.settings.denoiseFirst" type="checkbox" class="accent-echo-teal" />
            先降噪（照片有噪点时要开）
          </label>
          <div v-if="usesDenoise" class="grid gap-1.5 text-[0.86rem]">
            降噪强度
            <WallpaperSegmented
              v-model="lab.settings.denoise"
              :items="denoiseItems"
              label="降噪强度"
            />
          </div>
          <div class="grid grid-cols-2 gap-3 text-[0.86rem]">
            <label class="grid gap-1.5">
              处理尺寸（长边）
              <select v-model.number="lab.settings.limit" :class="field">
                <option v-for="limit in limits" :key="limit" :value="limit">
                  最多 {{ limit }} 像素
                </option>
              </select>
            </label>
            <label class="grid gap-1.5">
              运算方式
              <select v-model="lab.settings.device" :class="field">
                <option value="auto">自动（显卡优先）</option>
                <option value="cpu">只用处理器</option>
              </select>
            </label>
          </div>
          <div v-if="lab.settings.method !== 'nafnet'" class="grid gap-1.5 text-[0.86rem]">
            放大倍数
            <WallpaperSegmented v-model="scale" :items="scaleItems" label="放大倍数" />
          </div>
          <p v-if="lab.inputSize" class="text-[0.78rem] text-echo-muted">
            {{ lab.inputSize.width }}×{{ lab.inputSize.height }} →
            {{ lab.inputSize.width * outputScale }}×{{ lab.inputSize.height * outputScale }}
          </p>
          <p
            v-if="slow"
            class="rounded-control bg-amber-50 px-3 py-2 text-[0.8rem] leading-relaxed text-amber-900"
          >
            没有显卡加速时，Swin2SR 处理一张照片可能要半小时以上。可以先把处理尺寸调小。
          </p>
        </fieldset>

        <div v-if="lab.results.length" class="grid gap-2">
          <div class="flex items-center justify-between gap-3">
            <b>测试结果</b>
            <button
              type="button"
              class="cursor-pointer text-[0.82rem] font-bold text-echo-teal-deep hover:underline"
              @click="copyReport"
            >
              复制测速结果
            </button>
          </div>
          <div
            v-for="item in lab.results"
            :key="item.id"
            class="flex items-start justify-between gap-2 rounded-control bg-echo-paper px-3 py-2 text-[0.8rem] leading-relaxed"
          >
            <button
              type="button"
              class="min-w-0 cursor-pointer text-left"
              @click="shown.right = item.id"
            >
              <b :class="shown.right === item.id ? 'text-echo-teal-deep' : ''">{{ item.label }}</b>
              <span class="block text-echo-muted">
                {{ item.bitmap.width }}×{{ item.bitmap.height }}，用时
                {{ formatTime(item.totalMs) }}
              </span>
              <span v-for="stat in item.stats" :key="stat.model" class="block text-echo-muted">
                {{ MODEL_LABELS[stat.model] }}：{{
                  stat.device === 'gpu' ? '显卡' : '处理器'
                }}，每块 {{ formatTime(stat.tileMs) }} × {{ stat.tiles }}
              </span>
            </button>
            <button
              type="button"
              class="h-8 w-8 shrink-0 cursor-pointer rounded-full hover:bg-echo-mist"
              :aria-label="`删除 ${item.label}`"
              @click="lab.removeResult(item.id)"
            >
              ×
            </button>
          </div>
        </div>

        <div v-if="lab.photo" class="grid gap-3">
          <div class="flex items-center justify-between gap-3">
            <b>快速调整</b>
            <button
              type="button"
              class="cursor-pointer text-[0.82rem] font-bold text-echo-teal-deep hover:underline disabled:invisible"
              :disabled="!isAdjusted(adjust)"
              @click="Object.assign(adjust, createAdjust())"
            >
              还原
            </button>
          </div>
          <p class="text-[0.78rem] text-echo-muted">作用在右边的画面上，立刻生效，不需要模型。</p>
          <div class="grid grid-cols-2 gap-x-4 gap-y-2">
            <WallpaperSlider
              v-for="item in sliders"
              :key="item.key"
              v-model="adjust[item.key]"
              :label="item.label"
              :min="item.min"
            />
          </div>
          <div class="flex flex-wrap gap-2">
            <EchoButton @click="save('image/jpeg')">保存 JPG</EchoButton>
            <EchoButton variant="outline" @click="save('image/png')">保存 PNG</EchoButton>
          </div>
        </div>

        <div
          class="sticky bottom-0 -mx-1 grid gap-2 border-t border-echo-line-soft bg-white px-1 pb-1 pt-3"
        >
          <EchoButton v-if="!lab.running" color="teal" :disabled="!canRun" @click="lab.run()">
            开始修复
          </EchoButton>
          <EchoButton v-else variant="outline" @click="lab.cancel()">取消</EchoButton>
          <div v-if="lab.running" class="h-1.5 overflow-hidden rounded-full bg-echo-mist">
            <div
              class="h-full rounded-full bg-echo-teal"
              :class="lab.percent === null ? 'w-1/3 animate-pulse' : ''"
              :style="lab.percent === null ? undefined : { width: `${lab.percent}%` }"
            />
          </div>
          <p class="text-[0.82rem] tabular-nums text-echo-muted" role="status">
            {{ lab.status || note }}
          </p>
          <p v-if="tooLarge" class="text-[0.82rem] text-echo-muted">
            这个倍数的结果太大，请减小处理尺寸或放大倍数。
          </p>
          <p v-if="lab.notice" class="text-[0.8rem] text-amber-800">{{ lab.notice }}</p>
          <p v-if="lab.error" class="text-[0.82rem] font-bold text-red-700" role="alert">
            {{ lab.error }}
          </p>
        </div>
      </aside>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import PhotoLabCompare from '@/components/milet/photoLab/PhotoLabCompare.vue'
import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { createAdjust, isAdjusted, type Adjust } from '@/composables/photoLab/adjust'
import type { Denoise, Method, Scale } from '@/composables/photoLab/models'
import { formatTime, MODEL_LABELS, usePhotoLab } from '@/composables/photoLab/usePhotoLab'

// 内部测试页，只有中文；正式功能再接入中日双语文案
const methods: { id: Method; title: string; note: string }[] = [
  {
    id: 'general',
    title: 'Real-ESRGAN 轻量版',
    note: '低清、压缩、噪点都能处理，最快（2.4 MB）',
  },
  {
    id: 'swin2sr',
    title: 'Swin2SR',
    note: '低清、压缩的照片最自然，慢很多（26 MB）',
  },
  {
    id: 'nafnet',
    title: 'NAFNet 去拖影',
    note: '减轻手抖和晃动的拖影，不放大（34 MB）',
  },
]
const denoiseItems: { id: Denoise; label: string }[] = [
  { id: 'soft', label: '弱' },
  { id: 'normal', label: '中' },
  { id: 'strong', label: '强' },
]
const scaleItems = [
  { id: '1', label: '不放大' },
  { id: '2', label: '2 倍' },
  { id: '4', label: '4 倍' },
]
const limits = [512, 1024, 1600, 2560, 4096]
const sliders: { key: keyof Adjust; label: string; min: number }[] = [
  { key: 'denoise', label: '降噪', min: 0 },
  { key: 'sharpen', label: '锐化', min: 0 },
  { key: 'brightness', label: '亮度', min: -100 },
  { key: 'contrast', label: '对比度', min: -100 },
  { key: 'shadows', label: '暗部', min: -100 },
  { key: 'saturation', label: '饱和度', min: -100 },
]
const sides = [
  { key: 'left', label: '左边' },
  { key: 'right', label: '右边' },
] as const
const field =
  'h-10 min-w-0 cursor-pointer rounded-control border border-echo-line bg-white px-2 text-[0.84rem]'

const lab = usePhotoLab()
const adjust = reactive(createAdjust())
const fileRef = ref<HTMLInputElement>()
const compareRef = ref<InstanceType<typeof PhotoLabCompare>>()
const note = ref('')
/** 0 是原图，其余是结果编号 */
const shown = reactive({ left: 0, right: 0 })

const pictures = computed(() =>
  lab.photo ? [{ id: 0, label: '原图', bitmap: lab.photo.bitmap }, ...lab.results] : [],
)
const pick = (id: number) => pictures.value.find((item) => item.id === id) || pictures.value[0]
const left = computed(() => pick(shown.left))
const right = computed(() => pick(shown.right))
const scale = computed({
  get: () => String(lab.settings.scale),
  set: (value) => (lab.settings.scale = Number(value) as Scale),
})
const outputScale = computed(() => (lab.settings.method === 'nafnet' ? 1 : lab.settings.scale))
const tooLarge = computed(() => !lab.scaleAllowed(outputScale.value))
const canRun = computed(() => !!lab.photo && !tooLarge.value)
const usesDenoise = computed(
  () =>
    lab.settings.method === 'general' ||
    (lab.settings.method === 'nafnet' && lab.settings.denoiseFirst),
)
const slow = computed(
  () =>
    lab.settings.method === 'swin2sr' &&
    !!lab.gpu &&
    (!lab.gpu.available || lab.settings.device === 'cpu'),
)

// 新结果放到右边；删掉正在看的结果时回到原图
watch(
  () => lab.results,
  (next, previous) => {
    const latest = next[next.length - 1]
    if (latest && !previous.includes(latest)) shown.right = latest.id
    for (const { key } of sides) {
      if (shown[key] && !next.some((item) => item.id === shown[key])) shown[key] = 0
    }
  },
)

function open(files?: FileList | null) {
  const file = files && [...files].find((item) => item.type.startsWith('image/'))
  if (!file) return
  note.value = ''
  void lab.openPhoto(file)
}
function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  open(input.files)
  input.value = ''
}
const onPaste = (event: ClipboardEvent) => open(event.clipboardData?.files)

async function save(type: 'image/jpeg' | 'image/png') {
  const blob = await compareRef.value?.toBlob(type, 0.95)
  if (!blob) {
    note.value = '保存失败，请减小放大倍数后重试。'
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `photo-lab-${Date.now()}.${type === 'image/png' ? 'png' : 'jpg'}`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

async function copyReport() {
  try {
    await navigator.clipboard.writeText(lab.report())
    note.value = '测速结果已复制。'
  } catch {
    note.value = '浏览器不允许复制，请直接截图。'
  }
}

onMounted(() => window.addEventListener('paste', onPaste))
onBeforeUnmount(() => window.removeEventListener('paste', onPaste))
</script>
