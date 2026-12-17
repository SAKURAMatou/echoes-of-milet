<template>
  <div class="track-menu">
    <div class="mb-5 lg:hidden">
      <LanguageSelect variant="menu" @beforeNavigate="onLanguageNavigate" />
    </div>

    <!-- 曲目单头部：仿唱片背封 -->
    <header class="track-menu__head select-none">
      <p class="track-menu__catalog">EOM-0001 · ℗ miles-dml</p>
      <p class="track-menu__title">Tracklist</p>
      <p v-if="activeItem" class="track-menu__now">
        NOW PLAYING — <span>{{ activeItem.label }}</span>
      </p>
    </header>

    <nav aria-label="Primary">
      <div v-for="group in groups" :key="group.side" class="track-menu__side">
        <!-- A / B 面标题只是装饰，对读屏隐藏，曲目列表本身保持连续 -->
        <p class="track-menu__side-title select-none" aria-hidden="true">
          <span>SIDE {{ group.side }}</span>
          <i></i>
          <em>{{ group.caption }}</em>
        </p>

        <!-- 只有手机菜单面板在打开时逐条滑入；桌面侧栏是首屏常驻内容，不播入场动画 -->
        <transition-group
          tag="ol"
          class="track-menu__list"
          name="menu-stagger"
          :appear="animateEntrance"
        >
          <li
            v-for="track in group.tracks"
            :key="track.item.key"
            :style="{
              '--d': animateEntrance ? `${entranceDelay(track)}ms` : undefined,
              '--track': `var(--color-echo-track-${track.item.color})`,
            }"
          >
            <router-link
              :to="buildMenuRoute(track.item)"
              class="track-row"
              :class="{ 'is-active': track.active }"
              :aria-current="track.active ? 'page' : undefined"
              @click="onMenuItemClick"
            >
              <span class="track-row__no" aria-hidden="true">
                <span v-if="track.active" class="track-row__eq"><i></i><i></i><i></i></span>
                <template v-else>
                  <span class="track-row__num">{{ track.number }}</span>
                  <span class="track-row__play">▶</span>
                </template>
              </span>
              <span class="track-row__title">
                {{ track.item.label }}
                <span v-if="track.item.tag" class="track-row__tag">{{ track.item.tag }}</span>
              </span>
              <span class="track-row__leader" aria-hidden="true"></span>
              <span class="track-row__sub">{{ track.item.sub }}</span>
            </router-link>

            <template v-if="track.active">
              <SideMenuTrackProgress />
              <SideMenuTrackMovements
                v-if="track.item.children?.length"
                :label="`${track.item.label} sections`"
                :movements="track.item.children"
                @select="onSubmenuClick"
              />
            </template>
          </li>
        </transition-group>
      </div>
    </nav>

    <footer class="track-menu__foot select-none" aria-hidden="true">
      <span>{{ trackCount }} tracks</span>
      <span>Total ∞</span>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import LanguageSelect from '@/components/LanguageSelect.vue'
import SideMenuTrackMovements from './SideMenuTrackMovements.vue'
import SideMenuTrackProgress from './SideMenuTrackProgress.vue'
import type { MenuItem, MenuTrackSide } from '@/composables/SideMenueData'
import { getMenuTracks, isMenuItemActive } from '@/composables/SideMenueData'
import { usePageAnchorScroll } from '@/composables/usePageAnchorScroll'
import { withLangParam } from '@/composables/useLangRoute'

withDefaults(defineProps<{ animateEntrance?: boolean }>(), {
  animateEntrance: false,
})

const route = useRoute()
const { scrollToPageAnchor } = usePageAnchorScroll()

/** 逐条滑入：每首间隔 45ms，翻到 B 面前多停 80ms；每首用 280ms 从左侧 28px 处滑到位，10 首约 0.77 秒全部停稳 */
const STAGGER_STEP_MS = 45
const SIDE_B_PAUSE_MS = 80

function entranceDelay(track: { index: number; item: MenuItem }) {
  return track.index * STAGGER_STEP_MS + (track.item.side === 'B' ? SIDE_B_PAUSE_MS : 0)
}

const sideCaptions: Record<MenuTrackSide, string> = {
  A: 'the milet archive',
  B: 'with miles',
}

const tracks = computed(() => getMenuTracks(String(route.params.lang || 'zh')))

const trackCount = computed(() => tracks.value.length)

/** 按 A / B 面分组，曲目编号在两面之间连续 */
const groups = computed(() => {
  const result: {
    side: MenuTrackSide
    caption: string
    tracks: { item: MenuItem; number: string; index: number; active: boolean }[]
  }[] = []
  tracks.value.forEach((track) => {
    const side = track.item.side
    let group = result.find((entry) => entry.side === side)
    if (!group) {
      group = { side, caption: sideCaptions[side], tracks: [] }
      result.push(group)
    }
    group.tracks.push({ ...track, active: isActiveRoute(track.item) })
  })
  return result
})

function isActiveRoute(item: MenuItem) {
  return isMenuItemActive(item, route.name)
}

function buildMenuRoute(item: MenuItem) {
  const routerName = item.routerName
  if (!routerName) {
    return '#'
  }

  return withLangParam(
    { name: routerName, params: item.routeParams || {} },
    String(route.params.lang || 'zh'),
  )
}

const activeItem = computed(() => tracks.value.find((track) => isActiveRoute(track.item))?.item)
const emit = defineEmits(['closeMenuItem'])

function onMenuItemClick() {
  emit('closeMenuItem')
}

function onLanguageNavigate() {
  emit('closeMenuItem')
}

function onSubmenuClick(event: MouseEvent, href?: string) {
  if (!href?.startsWith('#') || href.length <= 1) {
    emit('closeMenuItem')
    return
  }

  event.preventDefault()
  emit('closeMenuItem')

  window.setTimeout(() => {
    scrollToPageAnchor(href)
  }, 0)
}
</script>

<style scoped>
/* ---------- 头部 ---------- */
.track-menu__head {
  padding-bottom: 0.8rem;
  border-bottom: 1px solid var(--color-echo-line);
}

.track-menu__catalog {
  font-family: var(--font-accent);
  font-size: 0.56rem;
  font-weight: 500;
  letter-spacing: 0.18em;
  color: var(--color-echo-muted);
}

.track-menu__title {
  margin-top: 0.1rem;
  font-family: var(--font-display);
  font-size: 1.7rem;
  font-weight: 600;
  line-height: 1.1;
  color: var(--color-echo-navy);
}

.track-menu__now {
  margin-top: 0.2rem;
  font-family: var(--font-accent);
  font-size: 0.6rem;
  font-weight: 600;
  letter-spacing: 0.22em;
  color: var(--color-echo-teal);
}

.track-menu__now span {
  color: var(--color-echo-ink);
}

/* ---------- 分面 ---------- */
.track-menu__side + .track-menu__side {
  margin-top: 0.4rem;
}

.track-menu__side-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.85rem 0 0.25rem;
  font-family: var(--font-accent);
  font-size: 0.58rem;
  font-weight: 600;
  letter-spacing: 0.24em;
  color: color-mix(in srgb, var(--color-echo-gold-deep) 78%, var(--color-echo-navy));
}

.track-menu__side-title i {
  flex: 1;
  border-top: 1px solid color-mix(in srgb, var(--color-echo-gold) 45%, transparent);
}

.track-menu__side-title em {
  font-family: var(--font-display);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--color-echo-muted);
}

.track-menu__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

/* ---------- 曲目行 ---------- */
.track-row {
  /* 小字使用的曲目色：与海军蓝调和，保证对比度 ≥ 4.5:1 */
  --track-text: color-mix(in srgb, var(--track) 55%, var(--color-echo-navy));
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 2.75rem;
  padding: 0 0.35rem;
  border-radius: 0.5rem;
  transition:
    background-color 160ms ease,
    color 160ms ease;
}

.track-row:hover {
  background: color-mix(in srgb, var(--track) 7%, white);
}

.track-row:focus-visible {
  outline: 2px solid var(--track);
  outline-offset: 2px;
}

.track-row.is-active {
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--track) 14%, white),
    color-mix(in srgb, var(--track) 3%, white)
  );
}

.track-row__no {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: flex-end;
  width: 1.45rem;
  height: 1rem;
}

.track-row__num {
  font-family: var(--font-display);
  font-size: 0.98rem;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: lining-nums;
  color: color-mix(in srgb, var(--color-echo-muted) 75%, white);
}

.track-row__play {
  position: absolute;
  right: 0.1rem;
  font-size: 0.62rem;
  color: var(--track);
  opacity: 0;
}

.track-row:hover .track-row__num,
.track-row:focus-visible .track-row__num {
  opacity: 0;
}

.track-row:hover .track-row__play,
.track-row:focus-visible .track-row__play {
  opacity: 1;
}

.track-row__eq {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 0.8rem;
}

.track-row__eq i {
  width: 3px;
  height: 100%;
  border-radius: 1px;
  background: var(--track);
  transform-origin: bottom;
  animation: track-eq 1.1s ease-in-out infinite alternate;
}

.track-row__eq i:nth-child(1) {
  transform: scaleY(0.55);
  animation-delay: -0.35s;
}

.track-row__eq i:nth-child(2) {
  animation-delay: -0.8s;
}

.track-row__eq i:nth-child(3) {
  transform: scaleY(0.4);
  animation-delay: -0.15s;
}

@keyframes track-eq {
  0% {
    transform: scaleY(0.3);
  }
  50% {
    transform: scaleY(1);
  }
  100% {
    transform: scaleY(0.55);
  }
}

.track-row__title {
  position: relative;
  flex: none;
  font-family: var(--font-accent);
  font-size: 0.74rem;
  font-weight: 500;
  letter-spacing: 0.05em;
  white-space: nowrap;
  color: #546e7a;
}

.track-row:hover .track-row__title,
.track-row.is-active .track-row__title {
  color: var(--color-echo-ink);
}

.track-row.is-active .track-row__title {
  font-weight: 600;
}

/* 小标签像上标一样标在曲名右上角，不占横向空间 */
.track-row__tag {
  position: absolute;
  bottom: 100%;
  left: calc(100% - 0.4rem);
  padding: 0.02rem 0.18rem;
  border: 1px solid color-mix(in srgb, var(--color-echo-gold) 60%, transparent);
  border-radius: 0.2rem;
  font-size: 0.46rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  line-height: 1.3;
  white-space: nowrap;
  background: color-mix(in srgb, var(--color-echo-cream) 85%, transparent);
  color: color-mix(in srgb, var(--color-echo-gold-deep) 78%, var(--color-echo-navy));
}

.track-row__leader {
  flex: 1 1 0.75rem;
  min-width: 0.75rem;
  border-bottom: 1px dotted var(--color-echo-line);
  transform: translateY(0.2rem);
}

.track-row__sub {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 0.68rem;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--color-echo-muted);
}

.track-row.is-active .track-row__sub {
  color: var(--track-text);
}

/* ---------- 底部 ---------- */
.track-menu__foot {
  display: flex;
  justify-content: space-between;
  margin-top: 0.9rem;
  padding-top: 0.6rem;
  border-top: 1px solid var(--color-echo-line);
  font-family: var(--font-accent);
  font-size: 0.56rem;
  font-weight: 500;
  letter-spacing: 0.16em;
  color: var(--color-echo-muted);
}

/* ---------- 进场（仅手机菜单面板，见 animateEntrance） ---------- */
/* 位移要大于曲目号那一列（约 28px），滑动才看得出是一首一首进来的 */
.menu-stagger-enter-active,
.menu-stagger-appear-active {
  transition:
    transform var(--echo-duration-route) var(--echo-ease-out),
    opacity var(--echo-duration-route) var(--echo-ease-out);
  transition-delay: var(--d, 0ms);
}

.menu-stagger-enter-from,
.menu-stagger-appear-from {
  opacity: 0;
  transform: translateX(-28px);
}

.menu-stagger-enter-to,
.menu-stagger-appear-to {
  opacity: 1;
  transform: translateX(0);
}

.menu-stagger-leave-active {
  transition:
    transform 220ms ease,
    opacity 220ms ease;
}

.menu-stagger-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}

.menu-stagger-move {
  transition: transform 260ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .track-row__eq i {
    animation: none;
  }

  .menu-stagger-enter-active,
  .menu-stagger-appear-active,
  .menu-stagger-leave-active,
  .menu-stagger-move {
    transition: none;
    transition-delay: 0ms !important;
  }

  .menu-stagger-enter-from,
  .menu-stagger-appear-from,
  .menu-stagger-leave-to {
    opacity: 1;
    transform: none;
  }
}
</style>
