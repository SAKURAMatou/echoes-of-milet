<template>
  <div class="pet-quick-menu pointer-events-none absolute inset-0" :aria-hidden="!open">
    <nav v-if="open" :id="menuId" :aria-label="text.menuLabel" class="absolute inset-0">
      <TransitionGroup tag="ul" name="pet-orbit" appear class="absolute inset-0">
        <li
          v-for="(entry, index) in positionedEntries"
          :key="entry.key"
          class="pet-quick-menu__item pointer-events-auto absolute"
          :style="entry.style"
        >
          <component
            :is="entry.to ? RouterLink : 'button'"
            v-bind="entry.to ? { to: entry.to } : { type: 'button' }"
            class="pet-quick-menu__link group flex h-full w-full items-center gap-2 rounded-full border bg-white/90 px-3 text-left shadow-[0_16px_36px_-18px_rgba(15,23,42,0.75)] backdrop-blur-xl transition-[border-color,background-color,box-shadow,transform] hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_20px_40px_-18px_rgba(15,23,42,0.8)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            :style="entry.trackStyle"
            :title="entry.hint"
            :aria-label="`${entry.label} — ${entry.hint}`"
            @click="entry.to ? emit('navigate') : emit('collapse')"
          >
            <span
              class="pet-quick-menu__index grid h-7 w-7 shrink-0 place-items-center rounded-full text-[0.62rem] font-semibold tracking-[0.04em]"
              aria-hidden="true"
            >
              <svg
                v-if="entry.icon"
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path :d="entry.icon" />
              </svg>
              <template v-else>{{ String(index + 1).padStart(2, '0') }}</template>
            </span>
            <span class="min-w-0 flex-1 truncate text-xs font-semibold tracking-[0.04em]">
              {{ entry.label }}
            </span>
          </component>
        </li>
      </TransitionGroup>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, type CSSProperties } from 'vue'
import { RouterLink, useRoute, type RouteLocationRaw } from 'vue-router'

import { PET_HOME_MENU_ROUTE, PET_QUICK_MENU_ROUTES } from '@/config/pet'
import type { PetQuickMenuItemText, PetQuickMenuText } from '@/composables/lang/pet'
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

const emit = defineEmits<{ navigate: []; collapse: [] }>()
const route = useRoute()

// 手机上要放得下“タイムライン”六个全角字
const itemWidth = computed(() => (props.isMobile ? 140 : 144))
const itemHeight = computed(() => (props.isMobile ? 42 : 46))

const HOME_ICON = 'M4 11.5 12 5l8 6.5M6.5 10v9h11v-9'
const COLLAPSE_ICON = 'M6 12h12'

interface PetMenuEntry extends PetQuickMenuItemText {
  key: string
  /** 没有链接的一项是收起按钮 */
  to: RouteLocationRaw | null
  icon: string | null
  /** 和侧栏曲目单同一栏目的曲目色；换皮肤时跟着 tokens 变 */
  trackStyle: CSSProperties
}

const menuEntries = computed<PetMenuEntry[]>(() => {
  const links = PET_QUICK_MENU_ROUTES.map((meta) => {
    // 已经在这一页了：原位换成返回主页，其他项的位置不变
    const here = route.name === meta.routeName
    const target = here ? PET_HOME_MENU_ROUTE : meta
    return {
      key: meta.key,
      ...(here ? props.text.home : props.text.items[meta.key]),
      to: withLangParam({ name: target.routeName }, props.lang),
      icon: here ? HOME_ICON : null,
      trackStyle: { '--track': `var(--color-echo-track-${target.color})` } as CSSProperties,
    }
  })
  return [
    ...links,
    {
      key: 'collapse',
      ...props.text.collapse,
      to: null,
      icon: COLLAPSE_ICON,
      trackStyle: { '--track': 'var(--color-echo-muted)' } as CSSProperties,
    },
  ]
})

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
</script>

<style scoped>
.pet-quick-menu__item {
  z-index: 1;
}

/* 颜色全部来自曲目色 --track（见 tokens.css 的 --color-echo-track-*）：
   原色用于边框和焦点环，小字与海军蓝按 55% 调和（同侧栏的 --track-text，对比度 ≥ 4.5:1） */
.pet-quick-menu__link {
  --track-text: color-mix(in srgb, var(--track) 55%, var(--color-echo-navy));
  --tw-ring-color: var(--track);
  border-color: color-mix(in srgb, var(--track) 30%, white);
  color: var(--track-text);
  transform-origin: center;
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
