<template>
  <div>
    <p class="text-[0.86rem] text-echo-muted">{{ text.jean.title }}</p>
    <div class="mt-2 grid grid-cols-5 gap-2 max-sm:grid-cols-4">
      <button
        v-for="(item, index) in JEAN_ACTIONS"
        :key="item"
        type="button"
        class="grid cursor-pointer justify-items-center rounded-control border bg-white px-1 pb-2 pt-1 text-[0.76rem] font-bold"
        :class="
          action === item
            ? 'border-echo-teal-deep text-echo-teal-deep ring-2 ring-echo-teal'
            : 'border-echo-line-soft text-echo-text hover:border-echo-teal'
        "
        :aria-pressed="action === item"
        @click="$emit('select', item)"
      >
        <span
          class="block aspect-square w-full max-w-16 bg-no-repeat"
          :style="{
            backgroundImage: `url(${thumbsUrl})`,
            backgroundSize: `${JEAN_ACTIONS.length * 100}% 100%`,
            backgroundPosition: `${(index / (JEAN_ACTIONS.length - 1)) * 100}% 0`,
          }"
          aria-hidden="true"
        ></span>
        {{ text.jean.actions[item] }}
      </button>
    </div>
    <p v-if="failed" role="alert" class="mt-2 text-[0.82rem] font-bold text-echo-rose">
      {{ text.jean.failed }}
    </p>
  </div>
</template>

<script setup lang="ts">
import thumbsUrl from '@/assets/sticker/jean-thumbs.webp'
import { useStickerText } from '@/composables/lang/sticker'
import { JEAN_ACTIONS, type JeanAction } from '@/composables/sticker/jeanFrames'

defineProps<{ action: JeanAction; failed: boolean }>()
// 点当前动作也会触发，加载失败后可以再点一次重试
defineEmits<{ select: [action: JeanAction] }>()

const text = useStickerText()
</script>
