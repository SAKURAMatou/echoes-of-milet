<template>
  <div class="pet-quick-menu pointer-events-none absolute inset-0" :aria-hidden="!open">
    <nav v-if="open" :id="menuId" :aria-label="text.menuLabel" class="absolute inset-0">
      <TransitionGroup tag="ul" name="pet-orbit" appear class="absolute inset-0">
        <li
          v-for="(entry, index) in positionedEntries"
          :key="entry.routeName"
          class="pet-quick-menu__item pointer-events-auto absolute"
          :style="entry.style"
        >
          <router-link
            :to="entry.to"
            class="pet-quick-menu__link group flex h-full w-full items-center gap-2 rounded-full border bg-white/90 px-3 text-left shadow-[0_16px_36px_-18px_rgba(15,23,42,0.75)] backdrop-blur-xl transition-[border-color,background-color,box-shadow,transform] hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_20px_40px_-18px_rgba(15,23,42,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            :class="{ 'is-current': isCurrent(entry.routeName) }"
            :style="entry.trackStyle"
            :title="entry.hint"
            :aria-label="entry.hint ? `${entry.label} — ${entry.hint}` : entry.label"
            :aria-current="isCurrent(entry.routeName) ? 'page' : undefined"
            @click="emit('navigate')"
          >
            <span
              class="pet-quick-menu__index grid h-7 w-7 shrink-0 place-items-center rounded-full text-[0.62rem] font-semibold tracking-[0.04em]"
              aria-hidden="true"
            >
              {{ String(index + 1).padStart(2, '0') }}
            </span>
            <span class="min-w-0 flex-1 truncate text-xs font-semibold tracking-[0.04em]">
              {{ entry.label }}
            </span>
          </router-link>
        </li>
      </TransitionGroup>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, type CSSProperties } from 'vue'
import { useRoute } from 'vue-router'

import { PET_QUICK_MENU_ROUTES } from '@/config/pet'
import type { PetQuickMenuText } from '@/composables/lang/pet'
import {
  resolvePetRadialMenuLayout,
  type PetEdgeInsets,
  type PetViewportBox,
} from '@/composables/pet/petGeometryCore'
import type { PetUrlLang } from '@/composables/pet/petTypes'
import { withLangParam } from '@/composables/useLangRoute'

const props = defineProps<{
  open: boolean
  menuId: string
  text: PetQuickMenuText
  lang: PetUrlLang
  petX: number
  petY: number
  petSize: number
  viewport: PetViewportBox
  safeInsets: PetEdgeInsets
  isMobile: boolean
}>()

const emit = defineEmits<{ navigate: [] }>()
const route = useRoute()

const itemWidth = computed(() => (props.isMobile ? 132 : 144))
const itemHeight = computed(() => (props.isMobile ? 42 : 46))

const menuEntries = computed(() =>
  PET_QUICK_MENU_ROUTES.map((meta) => {
    const textItem = props.text.items[meta.key]
    return {
      routeName: meta.routeName,
      label: textItem.label,
      hint: textItem.hint,
      to: withLangParam({ name: meta.routeName }, props.lang),
      // 和侧栏曲目单同一栏目的曲目色；换皮肤时跟着 tokens 变
      trackStyle: { '--track': `var(--color-echo-track-${meta.color})` } as CSSProperties,
    }
  }),
)

const positionedEntries = computed(() => {
  const positions = resolvePetRadialMenuLayout({
    viewport: props.viewport,
    safeInsets: props.safeInsets,
    petX: props.petX,
    petY: props.petY,
    petSize: props.petSize,
    itemWidth: itemWidth.value,
    itemHeight: itemHeight.value,
    itemCount: menuEntries.value.length,
    horizontalGap: props.isMobile ? 6 : 8,
    itemGap: props.isMobile ? 10 : 12,
  })

  return menuEntries.value.map((entry, index) => {
    const position = positions[index]
    const style = {
      left: `${position.left}px`,
      top: `${position.top}px`,
      width: `${itemWidth.value}px`,
      height: `${itemHeight.value}px`,
      '--pet-menu-origin-x': `${position.originX}px`,
      '--pet-menu-origin-y': `${position.originY}px`,
      '--pet-menu-delay': `${index * 34}ms`,
    } as CSSProperties
    return { ...entry, style }
  })
})

function isCurrent(routeName: string) {
  return route.name === routeName
}
</script>

<style scoped>
.pet-quick-menu__item {
  z-index: 1;
}

/* 颜色全部来自曲目色 --track（见 tokens.css 的 --color-echo-track-*）：
   原色用于边框、焦点环和当前项，小字与海军蓝按 55% 调和（同侧栏的 --track-text，对比度 ≥ 4.5:1） */
.pet-quick-menu__link {
  --track-text: color-mix(in srgb, var(--track) 55%, var(--color-echo-navy));
  --tw-ring-color: var(--track);
  border-color: color-mix(in srgb, var(--track) 30%, white);
  color: var(--track-text);
  transform-origin: center;
}

.pet-quick-menu__link.is-current {
  border-color: var(--track);
  background-color: color-mix(in srgb, var(--track) 9%, white);
}

.pet-quick-menu__index {
  background: color-mix(in srgb, var(--track) 14%, white);
  color: var(--track-text);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.85),
    0 0 0 1px color-mix(in srgb, var(--track) 26%, white);
}

.pet-orbit-enter-active,
.pet-orbit-leave-active {
  transition:
    opacity 220ms ease,
    transform 280ms cubic-bezier(0.2, 0.8, 0.2, 1);
  transition-delay: var(--pet-menu-delay);
}

.pet-orbit-enter-from,
.pet-orbit-leave-to {
  opacity: 0;
  transform: translate3d(
      var(--pet-menu-origin-x),
      var(--pet-menu-origin-y),
      0
    )
    scale(0.62);
}

.pet-orbit-enter-to,
.pet-orbit-leave-from {
  opacity: 1;
  transform: translate3d(0, 0, 0) scale(1);
}

@media (prefers-reduced-motion: reduce) {
  .pet-orbit-enter-active,
  .pet-orbit-leave-active {
    transition: opacity 100ms linear;
    transition-delay: 0ms;
  }

  .pet-orbit-enter-from,
  .pet-orbit-leave-to {
    transform: none;
  }
}
</style>
