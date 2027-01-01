<template>
  <dialog
    ref="dialogRef"
    class="m-auto max-h-[92dvh] w-[min(420px,94vw)] overflow-y-auto rounded-lg bg-white p-0 text-echo-text"
    :aria-label="text.title"
    @cancel.prevent="$emit('close')"
  >
    <header class="flex items-center justify-between gap-4 px-5 pt-3">
      <h2 class="font-serif text-xl text-echo-text-strong">{{ text.title }}</h2>
      <button
        type="button"
        class="-mr-2 grid h-11 w-11 cursor-pointer place-items-center rounded-full text-2xl text-echo-muted hover:bg-echo-mist"
        :aria-label="text.close"
        @click="$emit('close')"
      >
        ×
      </button>
    </header>
    <!-- 一半浅色一半深色，方便检查透明边缘 -->
    <div
      class="mx-5 mt-2 grid place-items-center rounded-lg bg-[linear-gradient(105deg,var(--color-echo-line-soft)_50%,var(--color-echo-night-sky-top)_50%)] py-6"
    >
      <img
        :src="result.image ?? result.url"
        :alt="text.title"
        :width="size"
        :height="height ?? size"
        class="h-auto max-h-[56dvh] w-auto max-w-[86%] object-contain [-webkit-touch-callout:default]"
      />
    </div>
    <div class="grid gap-3 px-5 pb-5 pt-4">
      <div class="flex flex-wrap items-center gap-3">
        <EchoButton v-if="canShare" track="sky" @click="share">{{ text.share }}</EchoButton>
        <a
          :href="result.url"
          :download="result.file.name"
          class="echo-btn echo-btn--md"
          :class="canShare ? 'echo-btn--outline' : 'echo-btn--primary'"
        >
          {{ text.download }}
        </a>
        <span class="font-accent text-[0.76rem] text-echo-muted">{{ sizeLabel }}</span>
      </div>
      <p v-if="result.oversize" class="text-[0.82rem] font-bold text-echo-rose">
        {{ fillText(text.oversize, { size: kilobytes }) }}
      </p>
      <p v-else-if="result.reduced" class="text-[0.82rem] text-echo-muted">
        {{ text.reduced }}
      </p>
      <p class="text-[0.82rem] leading-relaxed text-echo-muted">
        {{ text.hint }}<br />{{ text.app }}
      </p>
    </div>
  </dialog>
</template>

<script lang="ts">
export interface StickerOutput {
  /** data: 地址；微信等应用内的浏览器长按 blob: 地址的图片无法保存 */
  url: string
  /** 文件本身不是图片时（例如压缩包），用来展示的图 */
  image?: string
  file: File
  oversize: boolean
  reduced: boolean
}

export interface ResultText {
  title: string
  close: string
  share: string
  download: string
  hint: string
  app: string
  oversize: string
  reduced: string
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import { fillText } from '@/composables/lang/wallpaper'

/** size 是预览的边长；不是正方形时为宽，另给 height */
const props = defineProps<{
  result: StickerOutput
  text: ResultText
  size: number
  height?: number
}>()
defineEmits<{ close: [] }>()

const dialogRef = ref<HTMLDialogElement | null>(null)
const kilobytes = computed(() => Math.ceil(props.result.file.size / 1024))
const sizeLabel = computed(() =>
  kilobytes.value < 1024 ? `${kilobytes.value} KB` : `${(kilobytes.value / 1024).toFixed(1)} MB`,
)
const canShare =
  window.matchMedia('(pointer: coarse)').matches &&
  Boolean(navigator.canShare?.({ files: [props.result.file] }))

async function share() {
  try {
    await navigator.share({ files: [props.result.file] })
  } catch {
    // 用户取消分享，不需要提示
  }
}

onMounted(() => dialogRef.value?.showModal())
onBeforeUnmount(() => dialogRef.value?.close())
</script>
