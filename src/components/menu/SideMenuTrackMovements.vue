<template>
  <!-- 当前页的子锚点，以“乐章”i. ii. iii. 的形式列出；滚动到的区块会高亮 -->
  <ol class="track-movements" :aria-label="label">
    <li v-for="(movement, index) in movements" :key="movement.key">
      <a
        :href="movement.href || '#'"
        class="track-movements__link"
        :class="{ 'is-current': currentHref === movement.href }"
        :aria-current="currentHref === movement.href ? 'location' : undefined"
        @click="emit('select', $event, movement.href)"
      >
        <span class="track-movements__roman" aria-hidden="true">{{ toRoman(index + 1) }}.</span>
        {{ movement.label }}
      </a>
    </li>
  </ol>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

import { usePageScroll } from '@/composables/page-scroll'

const props = defineProps<{
  label: string
  movements: { key: string; label: string; href?: string }[]
}>()

const emit = defineEmits<{ select: [event: MouseEvent, href?: string] }>()

const pageScroll = usePageScroll()
// SSR 输出时不高亮任何乐章，挂载后按滚动位置计算
const currentHref = ref('')
let unsubscribe: (() => void) | null = null

const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x']

function toRoman(value: number) {
  return ROMAN[value - 1] ?? String(value)
}

/** 视口上方 35% 处为“播放头”：取顶部已越过播放头的最后一个区块。 */
function updateCurrent() {
  const playhead =
    pageScroll.state.viewportTop + pageScroll.state.viewportHeight * 0.35 ||
    window.innerHeight * 0.35
  let current = ''
  for (const movement of props.movements) {
    const id = movement.href?.startsWith('#') ? movement.href.slice(1) : ''
    const element = id ? document.getElementById(id) : null
    if (!element) continue
    if (element.getBoundingClientRect().top <= playhead) current = movement.href ?? ''
  }
  // 还没滚到第一个区块时，默认第一个乐章
  currentHref.value = current || props.movements[0]?.href || ''
}

onMounted(() => {
  updateCurrent()
  unsubscribe = pageScroll.subscribeScrollFrame(updateCurrent)
})

onBeforeUnmount(() => {
  unsubscribe?.()
  unsubscribe = null
})
</script>

<style scoped>
.track-movements {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 0.75rem;
  margin: 0.55rem 0 0.35rem 2.35rem;
  padding: 0;
  list-style: none;
}

.track-movements__link {
  display: flex;
  align-items: baseline;
  min-height: 2rem;
  min-width: 0;
  padding: 0.3rem 0;
  font-family: var(--font-accent);
  font-size: 0.72rem;
  color: var(--color-echo-muted);
  overflow-wrap: anywhere;
  text-decoration: underline transparent;
  text-underline-offset: 0.3rem;
  transition:
    color 160ms ease,
    text-decoration-color 160ms ease;
}

.track-movements__link:hover,
.track-movements__link.is-current {
  color: var(--color-echo-ink);
}

.track-movements__link.is-current {
  text-decoration-color: var(--color-echo-gold);
}

.track-movements__link:focus-visible {
  outline: 2px solid var(--color-echo-teal);
  outline-offset: 2px;
  border-radius: 0.25rem;
}

.track-movements__roman {
  flex: none;
  width: 1.6rem;
  font-family: var(--font-display);
  font-size: 0.85rem;
  font-style: italic;
  font-weight: 600;
  color: color-mix(in srgb, var(--color-echo-gold-deep) 78%, var(--color-echo-navy));
}
</style>
