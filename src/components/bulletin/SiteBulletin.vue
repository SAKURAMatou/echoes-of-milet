<template>
  <!-- 公告栏：位置、收起状态、已读记录和日程都依赖浏览器，所以只在挂载后渲染，SSR 不输出 -->
  <div v-if="mounted && hasContent" class="site-bulletin" data-menu-inert>
    <!-- 入口按钮：手机 / 平板在页眉；桌面右侧放不下胶囊时放在语言切换左边 -->
    <button
      v-if="mode !== 'float'"
      ref="triggerRef"
      type="button"
      class="bulletin-trigger echo-focus"
      :class="mode === 'sheet' ? 'is-header' : 'is-desktop'"
      :aria-label="triggerLabel"
      :aria-expanded="mode === 'sheet' ? sheetOpen : expanded"
      :aria-controls="mode === 'sheet' ? SHEET_ID : CARD_ID"
      @click="onTriggerClick"
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M4 10v4a1 1 0 0 0 1 1h2l6 4V5L7 9H5a1 1 0 0 0-1 1z" />
        <path d="M17 9.5a3.5 3.5 0 0 1 0 5" />
        <path d="M8 15l1 4" />
      </svg>
      <span v-if="hasUnread" class="bulletin-dot bulletin-trigger__dot" aria-hidden="true"></span>
    </button>

    <!-- 桌面浮动：收起时是胶囊，展开时是卡片，两者共用拖动后的位置 -->
    <Transition
      v-if="mode !== 'sheet'"
      name="bulletin-pop"
      mode="out-in"
      @after-enter="onFloatEntered"
      @after-leave="emitRect"
    >
      <aside
        v-if="expanded"
        :id="CARD_ID"
        key="card"
        ref="floatRef"
        tabindex="-1"
        class="bulletin-card"
        :class="{ 'is-dragging': dragging }"
        :style="floatStyle"
        :aria-labelledby="CARD_TITLE_ID"
        @keydown.esc.prevent="collapse(true)"
        @pointerenter="hovering = expanded"
        @pointerleave="hovering = false"
        @pointerdown="engaged = true"
        @focusin="onCardFocusIn"
        @focusout="focusInside = false"
      >
        <div class="bulletin-card__head">
          <div class="bulletin-handle" @pointerdown="onDragStart">
            <button
              type="button"
              class="bulletin-grip echo-focus"
              :aria-label="text.move"
              @keydown="onGripKeydown"
            >
              <svg viewBox="0 0 10 16" width="9" height="14" fill="currentColor" aria-hidden="true">
                <circle cx="2" cy="2" r="1.4" />
                <circle cx="8" cy="2" r="1.4" />
                <circle cx="2" cy="8" r="1.4" />
                <circle cx="8" cy="8" r="1.4" />
                <circle cx="2" cy="14" r="1.4" />
                <circle cx="8" cy="14" r="1.4" />
              </svg>
            </button>
            <span class="bulletin-eyebrow" aria-hidden="true">BULLETIN</span>
          </div>
          <button
            v-if="hasCustomPos"
            type="button"
            class="bulletin-icon-btn echo-focus"
            :aria-label="text.reset"
            :title="text.reset"
            @click="resetPosition"
          >
            <svg
              viewBox="0 0 16 16"
              width="13"
              height="13"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M3.5 8a4.5 4.5 0 1 0 1.4-3.3" />
              <path d="M3.2 2.2v2.9h2.9" />
            </svg>
          </button>
          <button
            type="button"
            class="bulletin-icon-btn echo-focus"
            :aria-label="mode === 'float' ? text.collapse : text.close"
            :title="mode === 'float' ? text.collapse : text.close"
            @click="collapse(true)"
          >
            <svg
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path v-if="mode === 'float'" d="M4 10l4-4 4 4" />
              <path v-else d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
        <h2 :id="CARD_TITLE_ID" class="bulletin-title">{{ text.title }}</h2>
        <SiteBulletinBody
          :lang="lang"
          :today="today"
          :notices="notices"
          :upcoming="upcoming"
          :news="recentNews"
        />
      </aside>

      <div
        v-else-if="mode === 'float'"
        key="pill"
        ref="floatRef"
        class="bulletin-pill"
        :class="{ 'is-dragging': dragging }"
        :style="floatStyle"
      >
        <div class="bulletin-handle" @pointerdown="onDragStart">
          <button
            type="button"
            class="bulletin-grip echo-focus"
            :aria-label="text.move"
            @keydown="onGripKeydown"
          >
            <svg viewBox="0 0 10 16" width="9" height="14" fill="currentColor" aria-hidden="true">
              <circle cx="2" cy="2" r="1.4" />
              <circle cx="8" cy="2" r="1.4" />
              <circle cx="2" cy="8" r="1.4" />
              <circle cx="8" cy="8" r="1.4" />
              <circle cx="2" cy="14" r="1.4" />
              <circle cx="8" cy="14" r="1.4" />
            </svg>
          </button>
        </div>
        <button
          ref="pillOpenRef"
          type="button"
          class="bulletin-pill__open echo-focus"
          :aria-expanded="false"
          :aria-controls="CARD_ID"
          @click="expand(true)"
        >
          <span class="bulletin-pill__title">{{ text.title }}</span>
          <span v-if="hasUnread" class="bulletin-dot" aria-hidden="true"></span>
          <template v-if="next">
            <span class="bulletin-pill__sep" aria-hidden="true"></span>
            <time class="bulletin-pill__next" :datetime="next.date">{{ pillDate }}</time>
          </template>
          <span class="sr-only">{{ hasUnread ? text.unread : '' }}{{ text.expand }}</span>
          <svg
            viewBox="0 0 16 16"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M4 6l4 4 4-4" />
          </svg>
        </button>
      </div>
    </Transition>

    <!-- 手机 / 平板：从底部弹出，不支持拖动位置（会和页面滚动手势冲突） -->
    <template v-if="mode === 'sheet'">
      <Transition name="bulletin-scrim">
        <div
          v-if="sheetOpen"
          class="bulletin-scrim"
          aria-hidden="true"
          @click="closeSheet(true)"
        ></div>
      </Transition>
      <Transition name="bulletin-sheet">
        <section
          v-if="sheetOpen"
          :id="SHEET_ID"
          ref="sheetRef"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="SHEET_TITLE_ID"
          class="bulletin-sheet"
          :style="sheetDragStyle"
          @keydown="onSheetKeydown"
        >
          <div class="bulletin-sheet__grab" @pointerdown="onSheetDragStart">
            <span class="bulletin-sheet__handle" aria-hidden="true"></span>
            <div class="bulletin-sheet__head">
              <div>
                <p class="bulletin-eyebrow" aria-hidden="true">BULLETIN</p>
                <h2 :id="SHEET_TITLE_ID" class="bulletin-title">{{ text.title }}</h2>
              </div>
              <button
                ref="sheetCloseRef"
                type="button"
                class="bulletin-icon-btn is-large echo-focus"
                :aria-label="text.close"
                @click="closeSheet(true)"
              >
                <svg
                  viewBox="0 0 16 16"
                  width="16"
                  height="16"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </div>
          </div>
          <div class="bulletin-sheet__body">
            <SiteBulletinBody
              :lang="lang"
              :today="today"
              :notices="notices"
              :upcoming="upcoming"
              :news="recentNews"
              @navigate="closeSheet(false)"
            />
          </div>
        </section>
      </Transition>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import SiteBulletinBody from './SiteBulletinBody.vue'
import { hasUnreadNotice, recordNoticeIds, shouldPeekNotices } from '@/composables/bulletinContent'
import { useMiletBulletin } from '@/composables/useMiletBulletin'
import { usePetOverlay } from '@/composables/pet'
import type { StageAvoidRect } from '@/components/stage/types'

type BulletinMode = 'float' | 'trigger' | 'sheet'
type FloatPosition = { right: number; top: number }
type BulletinPrefs = {
  collapsed?: boolean
  pos?: FloatPosition
  read?: number[]
  shown?: number[]
}

const emit = defineEmits<{ rect: [rect: StageAvoidRect | null] }>()

const CARD_ID = 'site-bulletin-card'
const CARD_TITLE_ID = 'site-bulletin-title'
const SHEET_ID = 'site-bulletin-sheet'
const SHEET_TITLE_ID = 'site-bulletin-sheet-title'
const STORAGE_KEY = 'eom:bulletin'

/** 低于 lg 时侧栏菜单变成抽屉，公告栏也改为页眉按钮 + 底部弹出 */
const LG_MIN_WIDTH = 1024
const CARD_WIDTH = 344
/** 内容区右侧至少这么宽才放得下收起的胶囊（1440 宽时约 214px） */
const PILL_FIT_GAP = 212
const HEADER_SAFE_TOP = 72
const VIEWPORT_EDGE = 8
const DEFAULT_POSITION: FloatPosition = { right: 20, top: HEADER_SAFE_TOP }
/** 展开的卡片不会遮住内容时默认展开 */
const CARD_FIT_GAP = CARD_WIDTH + DEFAULT_POSITION.right
/** 有新公告时自动展开多久 */
const PEEK_MS = 10_000
/** 鼠标在卡片上停留这么久才算看过，只是经过不算 */
const HOVER_READ_MS = 1_000
const KEYBOARD_STEP = 16
const SHEET_CLOSE_DISTANCE = 90

const route = useRoute()
const lang = computed(() => (String(route.params.lang || 'zh') === 'ja' ? 'ja' : 'zh'))
const { content, today, notices, upcoming, recentNews, load } = useMiletBulletin(lang)
const next = computed(() => upcoming.value[0] ?? null)
const hasContent = computed(() =>
  Boolean(notices.value.length || upcoming.value.length || recentNews.value.length),
)

const text = computed(() =>
  lang.value === 'ja'
    ? {
        title: 'お知らせ',
        open: 'お知らせを開く',
        unread: '新しいお知らせがあります',
        expand: '（開く）',
        collapse: 'お知らせをたたむ',
        close: 'お知らせを閉じる',
        move: 'お知らせを移動（ドラッグまたは矢印キー、Home で元の位置）',
        reset: '元の位置に戻す',
      }
    : {
        title: '公告栏',
        open: '打开公告栏',
        unread: '有新公告',
        expand: '（展开）',
        collapse: '收起公告栏',
        close: '关闭公告栏',
        move: '移动公告栏（拖动或方向键，Home 键回到原位置）',
        reset: '回到原位置',
      },
)

const triggerLabel = computed(() =>
  hasUnread.value ? `${text.value.open}（${text.value.unread}）` : text.value.open,
)

const mounted = ref(false)
const viewport = reactive({ width: 0, height: 0 })
const contentGap = ref(0)

const mode = computed<BulletinMode>(() => {
  if (viewport.width < LG_MIN_WIDTH) return 'sheet'
  return contentGap.value >= PILL_FIT_GAP ? 'float' : 'trigger'
})
const cardFits = computed(() => contentGap.value >= CARD_FIT_GAP)

const triggerRef = ref<HTMLButtonElement | null>(null)
const floatRef = ref<HTMLElement | null>(null)
const pillOpenRef = ref<HTMLButtonElement | null>(null)
const sheetRef = ref<HTMLElement | null>(null)
const sheetCloseRef = ref<HTMLButtonElement | null>(null)

/* ---------- 偏好：收起状态、拖动位置、已读和自动展开过的公告，只存在本机 ---------- */
let prefs: BulletinPrefs = {}

function readPrefs(): BulletinPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    const pos = parsed?.pos
    return {
      collapsed: parsed?.collapsed === true,
      pos:
        pos && Number.isFinite(pos.right) && Number.isFinite(pos.top)
          ? { right: Number(pos.right), top: Number(pos.top) }
          : undefined,
      read: Array.isArray(parsed?.read) ? parsed.read.filter(Number.isInteger) : [],
      shown: Array.isArray(parsed?.shown) ? parsed.shown.filter(Number.isInteger) : [],
    }
  } catch {
    return {}
  }
}

function writePrefs(next = prefs) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return true
  } catch {
    // 隐私模式等无法写入时只在本次访问内生效
    return false
  }
}

/* ---------- 展开 / 收起 ---------- */
const expanded = ref(false)
/** 本次访问中用户手动切换过，就不再按屏宽自动展开或收起 */
let userToggled = false
let pendingFocus: 'card' | 'pill' | null = null

function applyDefaultExpanded() {
  if (userToggled || (peeking.value && peekAllowed.value)) return
  peeking.value = false
  expanded.value = mode.value === 'float' && !prefs.collapsed && cardFits.value
}

function expand(byUser: boolean) {
  peeking.value = false
  if (byUser) {
    userToggled = true
    engaged.value = true
    if (mode.value === 'float') {
      prefs.collapsed = false
      writePrefs()
    }
    pendingFocus = 'card'
  }
  expanded.value = true
}

function collapse(byUser: boolean) {
  peeking.value = false
  if (byUser) {
    userToggled = true
    if (mode.value === 'float') {
      prefs.collapsed = true
      writePrefs()
      pendingFocus = 'pill'
    } else {
      nextTick(() => triggerRef.value?.focus())
    }
  }
  expanded.value = false
}

function onTriggerClick() {
  if (mode.value === 'sheet') {
    if (sheetOpen.value) closeSheet(true)
    else openSheet()
    return
  }
  if (expanded.value) collapse(true)
  else expand(true)
}

function onFloatEntered() {
  pos.value = clampPosition(pos.value)
  if (pendingFocus === 'card' && floatRef.value) floatRef.value.focus({ preventScroll: true })
  if (pendingFocus === 'pill') pillOpenRef.value?.focus({ preventScroll: true })
  pendingFocus = null
  emitRect()
}

/* ---------- 有新公告时自动展开一次 ----------
 * 只用在平时收成胶囊、展开后只遮住内容一小条边的普通页面；宽页面、更窄的屏幕和手机只显示提示点。 */
const peeking = ref(false)
const peekAllowed = computed(
  () => mode.value === 'float' && !cardFits.value && route.meta.widePage !== true,
)
const pageVisible = ref(true)
const hovering = ref(false)
const focusInside = ref(false)
const peekPaused = computed(
  () => hovering.value || focusInside.value || dragging.value || !pageVisible.value,
)
let peekTimer: ReturnType<typeof setTimeout> | undefined

function startPeek() {
  if (userToggled || expanded.value || !peekAllowed.value || !pageVisible.value) return
  // 其他标签页可能已经展开过，以本机最新记录为准
  const latest = readPrefs()
  if (!shouldPeekNotices(notices.value, latest)) return
  latest.shown = recordNoticeIds(latest.shown ?? [], notices.value, content.value.notices)
  // 记不下来就不展开，否则每次打开页面都会弹出
  if (!writePrefs(latest)) return
  prefs = latest
  readIds.value = latest.read ?? []
  peeking.value = true
  expanded.value = true
}

function onVisibilityChange() {
  pageVisible.value = !document.hidden
}

/* ---------- 未读公告：访客打开或操作过公告栏才算看过，收起时用提示点提醒 ---------- */
const readIds = ref<number[]>([])
const hasUnread = computed(() => hasUnreadNotice(notices.value, readIds.value))
/** 访客手动打开、点击、聚焦过卡片，或鼠标在上面停留过；自动展开本身不算 */
const engaged = ref(false)
let hoverTimer: ReturnType<typeof setTimeout> | undefined

function onCardFocusIn() {
  focusInside.value = true
  engaged.value = true
}

watch(hovering, (over) => {
  clearTimeout(hoverTimer)
  if (over) hoverTimer = setTimeout(() => (engaged.value = true), HOVER_READ_MS)
})

watch(expanded, (open) => {
  if (open) return
  hovering.value = false
  focusInside.value = false
  engaged.value = false
})

/** 在 onMounted 读取本机记录之后才开始，避免用空记录覆盖它 */
function watchNotices() {
  watch(
    () => ((expanded.value && engaged.value) || sheetOpen.value) && notices.value,
    (seen) => {
      if (!seen) return
      const read = recordNoticeIds(readIds.value, seen, content.value.notices)
      if (read === readIds.value) return
      readIds.value = read
      prefs.read = read
      writePrefs()
    },
    { immediate: true },
  )
  // 默认展开时已经展示过的公告，窗口缩小后不再自动展开
  watch(
    () => expanded.value && notices.value,
    (visible) => {
      if (!visible) return
      const shown = recordNoticeIds(prefs.shown ?? [], visible, content.value.notices)
      if (shown === prefs.shown) return
      prefs.shown = shown
      writePrefs()
    },
    { immediate: true },
  )
  watch([notices, peekAllowed, pageVisible], startPeek, { immediate: true })
}

/* ---------- 位置与拖动 ---------- */
const pos = ref<FloatPosition>({ ...DEFAULT_POSITION })
const hasCustomPos = ref(false)
const dragging = ref(false)

const floatStyle = computed(() => ({ right: `${pos.value.right}px`, top: `${pos.value.top}px` }))

function clampPosition(target: FloatPosition, size?: { width: number; height: number }) {
  const width = size?.width ?? floatRef.value?.offsetWidth ?? CARD_WIDTH
  const height = size?.height ?? floatRef.value?.offsetHeight ?? 48
  const maxRight = Math.max(VIEWPORT_EDGE, viewport.width - width - VIEWPORT_EDGE)
  const maxTop = Math.max(HEADER_SAFE_TOP, viewport.height - height - VIEWPORT_EDGE)
  return {
    right: Math.round(Math.min(Math.max(target.right, VIEWPORT_EDGE), maxRight)),
    top: Math.round(Math.min(Math.max(target.top, HEADER_SAFE_TOP), maxTop)),
  }
}

function savePosition() {
  // 自动展开时访客移动了卡片，说明想留着它，不再自动收起
  if (peeking.value) {
    peeking.value = false
    userToggled = true
  }
  hasCustomPos.value = true
  prefs.pos = { ...pos.value }
  writePrefs()
}

function resetPosition() {
  pos.value = clampPosition(DEFAULT_POSITION)
  hasCustomPos.value = false
  delete prefs.pos
  writePrefs()
  floatRef.value?.querySelector<HTMLButtonElement>('.bulletin-grip')?.focus({ preventScroll: true })
}

let drag: {
  pointerId: number
  startX: number
  startY: number
  start: FloatPosition
  width: number
  height: number
  active: boolean
  target: HTMLElement
} | null = null

function onDragStart(event: PointerEvent) {
  if (event.button !== 0 || !floatRef.value) return
  const target = event.currentTarget as HTMLElement
  drag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    start: { ...pos.value },
    width: floatRef.value.offsetWidth,
    height: floatRef.value.offsetHeight,
    active: false,
    target,
  }
  target.setPointerCapture(event.pointerId)
  target.addEventListener('pointermove', onDragMove)
  target.addEventListener('pointerup', onDragEnd)
  target.addEventListener('pointercancel', onDragEnd)
}

function onDragMove(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointerId) return
  const dx = event.clientX - drag.startX
  const dy = event.clientY - drag.startY
  if (!drag.active && Math.abs(dx) + Math.abs(dy) < 4) return
  drag.active = true
  dragging.value = true
  pos.value = clampPosition(
    { right: drag.start.right - dx, top: drag.start.top + dy },
    { width: drag.width, height: drag.height },
  )
}

function onDragEnd(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointerId) return
  const { target, active } = drag
  target.removeEventListener('pointermove', onDragMove)
  target.removeEventListener('pointerup', onDragEnd)
  target.removeEventListener('pointercancel', onDragEnd)
  if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
  drag = null
  dragging.value = false
  if (active) savePosition()
}

function onGripKeydown(event: KeyboardEvent) {
  const step = event.shiftKey ? KEYBOARD_STEP * 4 : KEYBOARD_STEP
  const nextPos = { ...pos.value }
  switch (event.key) {
    case 'ArrowLeft':
      nextPos.right += step
      break
    case 'ArrowRight':
      nextPos.right -= step
      break
    case 'ArrowUp':
      nextPos.top -= step
      break
    case 'ArrowDown':
      nextPos.top += step
      break
    case 'Home':
      event.preventDefault()
      resetPosition()
      return
    default:
      return
  }
  event.preventDefault()
  pos.value = clampPosition(nextPos)
  savePosition()
}

/* ---------- 手机底部弹出 ---------- */
const sheetOpen = ref(false)
usePetOverlay(() => sheetOpen.value, 'site-bulletin')
const sheetOffset = ref(0)
let restoreOverflow: string | null = null

const sheetDragStyle = computed(() =>
  sheetOffset.value > 0
    ? { transform: `translateY(${sheetOffset.value}px)`, transition: 'none' }
    : undefined,
)

function lockPageScroll() {
  if (restoreOverflow !== null) return
  restoreOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
}

function unlockPageScroll() {
  if (restoreOverflow === null) return
  document.documentElement.style.overflow = restoreOverflow
  restoreOverflow = null
}

function openSheet() {
  sheetOffset.value = 0
  sheetOpen.value = true
  lockPageScroll()
  nextTick(() => sheetCloseRef.value?.focus({ preventScroll: true }))
}

function closeSheet(returnFocus: boolean) {
  if (!sheetOpen.value) return
  sheetOpen.value = false
  sheetOffset.value = 0
  unlockPageScroll()
  if (returnFocus) nextTick(() => triggerRef.value?.focus({ preventScroll: true }))
}

function onSheetKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeSheet(true)
    return
  }
  if (event.key !== 'Tab' || !sheetRef.value) return
  const focusables = Array.from(
    sheetRef.value.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
  )
  if (!focusables.length) return
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

let sheetDrag: { pointerId: number; startY: number; target: HTMLElement } | null = null

function onSheetDragStart(event: PointerEvent) {
  if ((event.target as HTMLElement).closest('button')) return
  const target = event.currentTarget as HTMLElement
  sheetDrag = { pointerId: event.pointerId, startY: event.clientY, target }
  target.setPointerCapture(event.pointerId)
  target.addEventListener('pointermove', onSheetDragMove)
  target.addEventListener('pointerup', onSheetDragEnd)
  target.addEventListener('pointercancel', onSheetDragEnd)
}

function onSheetDragMove(event: PointerEvent) {
  if (!sheetDrag || event.pointerId !== sheetDrag.pointerId) return
  sheetOffset.value = Math.max(0, event.clientY - sheetDrag.startY)
}

function onSheetDragEnd(event: PointerEvent) {
  if (!sheetDrag || event.pointerId !== sheetDrag.pointerId) return
  const { target } = sheetDrag
  target.removeEventListener('pointermove', onSheetDragMove)
  target.removeEventListener('pointerup', onSheetDragEnd)
  target.removeEventListener('pointercancel', onSheetDragEnd)
  if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
  sheetDrag = null
  if (sheetOffset.value > SHEET_CLOSE_DISTANCE) closeSheet(true)
  else sheetOffset.value = 0
}

/* ---------- 测量与同步 ---------- */
function measure() {
  viewport.width = window.innerWidth
  viewport.height = window.innerHeight
  const main = document.getElementById('main-content')
  contentGap.value = main ? viewport.width - main.getBoundingClientRect().right : viewport.width
}

function emitRect() {
  const el = mode.value === 'sheet' ? null : floatRef.value
  if (!el || !el.isConnected) {
    emit('rect', null)
    return
  }
  const rect = el.getBoundingClientRect()
  emit('rect', { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom })
}

let measureFrame = 0
function scheduleMeasure() {
  cancelAnimationFrame(measureFrame)
  measureFrame = requestAnimationFrame(() => {
    measure()
    pos.value = clampPosition(pos.value)
  })
}

watch([mode, cardFits, peekAllowed], applyDefaultExpanded)

watch([peeking, peekPaused], ([active, paused]) => {
  clearTimeout(peekTimer)
  if (active && !paused) peekTimer = setTimeout(() => collapse(false), PEEK_MS)
})

watch(mode, (value) => {
  if (value !== 'sheet') closeSheet(false)
})

watch(
  () => route.fullPath,
  () => {
    closeSheet(false)
    // 从自动展开的卡片里点了链接：已经达到目的，不跟到新页面
    if (peeking.value && focusInside.value) collapse(false)
    nextTick(scheduleMeasure)
  },
)

watch(
  () => [pos.value.right, pos.value.top, expanded.value, mode.value, hasContent.value],
  () => nextTick(emitRect),
)

let resizeObserver: ResizeObserver | null = null
let idleHandle: number | null = null
let idleTimer: ReturnType<typeof setTimeout> | null = null

onMounted(() => {
  prefs = readPrefs()
  if (prefs.pos) {
    pos.value = prefs.pos
    hasCustomPos.value = true
  }
  measure()
  pos.value = clampPosition(pos.value)
  applyDefaultExpanded()
  readIds.value = prefs.read ?? []
  onVisibilityChange()
  watchNotices()
  mounted.value = true
  document.addEventListener('visibilitychange', onVisibilityChange)

  window.addEventListener('resize', scheduleMeasure, { passive: true })
  const main = document.getElementById('main-content')
  if (main && 'ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(scheduleMeasure)
    resizeObserver.observe(main)
  }

  // 公告栏是次要内容：等浏览器空闲再请求，不和首屏争抢网络
  const run = () => void load()
  if ('requestIdleCallback' in window) {
    idleHandle = window.requestIdleCallback(run, { timeout: 2500 })
  } else {
    idleTimer = setTimeout(run, 800)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', scheduleMeasure)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  clearTimeout(peekTimer)
  clearTimeout(hoverTimer)
  resizeObserver?.disconnect()
  cancelAnimationFrame(measureFrame)
  if (idleHandle !== null && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleHandle)
  if (idleTimer !== null) clearTimeout(idleTimer)
  unlockPageScroll()
  emit('rect', null)
})

const pillDate = computed(() => (next.value ? next.value.date.slice(5).replace('-', '.') : ''))
</script>

<style scoped>
/* ---------- 共用 ---------- */
.bulletin-eyebrow {
  margin: 0;
  font-family: var(--font-accent);
  font-size: 0.6rem;
  font-weight: 500;
  letter-spacing: 0.32em;
  color: var(--color-echo-gold-deep);
}

.bulletin-title {
  margin: 0.35rem 0 0.9rem;
  font-family: var(--font-display);
  font-size: 1.3rem;
  font-weight: 400;
  line-height: 1.2;
  letter-spacing: 0.06em;
  color: var(--color-echo-navy);
}

.bulletin-dot {
  display: inline-block;
  width: 0.45rem;
  height: 0.45rem;
  flex: none;
  border-radius: 999px;
  background: var(--color-echo-teal);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-echo-teal) 20%, transparent);
}

.bulletin-icon-btn {
  display: inline-grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  flex: none;
  border: 1px solid transparent;
  border-radius: 999px;
  color: color-mix(in srgb, var(--color-echo-navy) 70%, transparent);
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.bulletin-icon-btn:hover {
  border-color: color-mix(in srgb, var(--color-echo-sky) 45%, white);
  background: #fff;
}

.bulletin-icon-btn.is-large {
  width: 2.75rem;
  height: 2.75rem;
}

.bulletin-handle {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.is-dragging .bulletin-handle {
  cursor: grabbing;
}

.bulletin-grip {
  display: inline-grid;
  place-items: center;
  width: 1.25rem;
  height: 1.75rem;
  border-radius: 0.35rem;
  color: color-mix(in srgb, var(--color-echo-navy) 38%, transparent);
  cursor: inherit;
}

.bulletin-grip:hover {
  color: color-mix(in srgb, var(--color-echo-navy) 65%, transparent);
}

/* ---------- 桌面浮动：卡片与胶囊 ---------- */
.bulletin-card,
.bulletin-pill {
  position: fixed;
  z-index: 35;
  border: 1px solid rgb(255 255 255 / 0.75);
  background: rgb(255 255 255 / 0.76);
  box-shadow: 18px 24px 70px -52px rgb(31 41 55 / 0.55);
  backdrop-filter: blur(10px) saturate(1.1);
  color: var(--color-echo-navy);
  transform-origin: top right;
}

.bulletin-card {
  width: 344px;
  max-height: calc(100vh - 80px);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0.85rem 1.2rem 1rem;
  border-radius: 0.5rem;
  outline: none;
}

.bulletin-card__head {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.bulletin-card__head .bulletin-handle {
  flex: 1;
  min-width: 0;
}

.bulletin-pill {
  display: flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.3rem 0.35rem 0.3rem 0.45rem;
  border-radius: 999px;
}

.bulletin-pill__open {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 1.9rem;
  padding: 0 0.2rem 0 0.15rem;
  border-radius: 999px;
  color: var(--color-echo-navy);
}

.bulletin-pill__open:hover .bulletin-pill__title {
  color: var(--color-echo-teal-deep);
}

.bulletin-pill__title {
  font-family: var(--font-display);
  font-size: 0.85rem;
  letter-spacing: 0.04em;
}

.bulletin-pill__sep {
  width: 1px;
  height: 0.9rem;
  background: color-mix(in srgb, var(--color-echo-navy) 18%, transparent);
}

.bulletin-pill__next {
  font-family: var(--font-display);
  font-size: 0.95rem;
  font-weight: 500;
  font-variant-numeric: lining-nums;
}

.is-dragging {
  box-shadow:
    0 30px 60px -28px rgb(31 41 55 / 0.55),
    0 0 0 2px color-mix(in srgb, var(--color-echo-sky) 55%, white);
}

/* ---------- 入口按钮 ---------- */
/* 与页眉（汉堡按钮）同一层级：弹窗盖住汉堡按钮时也一起盖住公告按钮 */
.bulletin-trigger {
  position: fixed;
  z-index: 50;
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border: 1px solid #fff;
  border-radius: 999px;
  color: #546e7a;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.bulletin-trigger:hover {
  border-color: var(--color-echo-line-soft);
  background: rgb(255 255 255 / 0.8);
}

/* 手机：页眉左侧，与右侧菜单按钮对称；平板：菜单按钮左边 */
.bulletin-trigger.is-header {
  top: 0.625rem;
  left: 1rem;
}

@media (min-width: 768px) {
  .bulletin-trigger.is-header {
    left: auto;
    right: calc(4vw + 3.25rem);
  }
}

/* 桌面：语言切换（右 16px、宽 132px）的左边 */
.bulletin-trigger.is-desktop {
  top: 1rem;
  right: calc(1rem + 132px + 0.5rem);
  border-color: rgb(255 255 255 / 0.7);
  background: rgb(255 255 255 / 0.85);
  box-shadow:
    0 12px 32px -20px rgb(15 23 42 / 0.9),
    inset 0 1px 0 rgb(255 255 255 / 0.9);
  backdrop-filter: blur(24px);
}

.bulletin-trigger__dot {
  position: absolute;
  top: 0.45rem;
  right: 0.45rem;
  width: 0.5rem;
  height: 0.5rem;
  box-shadow: 0 0 0 2px #fff;
}

/* ---------- 手机底部弹出 ---------- */
.bulletin-scrim {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgb(15 23 42 / 0.3);
}

.bulletin-sheet {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 61;
  display: flex;
  flex-direction: column;
  max-height: 72vh;
  padding: 0.5rem 1.25rem calc(1.4rem + env(safe-area-inset-bottom, 0px));
  border-radius: 1.1rem 1.1rem 0 0;
  background: rgb(255 255 255 / 0.97);
  box-shadow: 0 -20px 50px -30px rgb(15 23 42 / 0.6);
  color: var(--color-echo-navy);
  transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.bulletin-sheet__grab {
  flex: none;
  touch-action: none;
}

.bulletin-sheet__handle {
  display: block;
  width: 2.6rem;
  height: 0.3rem;
  margin: 0.2rem auto 0.8rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-echo-navy) 18%, transparent);
}

.bulletin-sheet__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.bulletin-sheet__body {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}

/* ---------- 过渡 ---------- */
.bulletin-pop-enter-active,
.bulletin-pop-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.bulletin-pop-enter-from,
.bulletin-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
}

.bulletin-scrim-enter-active,
.bulletin-scrim-leave-active {
  transition: opacity 0.25s ease;
}

.bulletin-scrim-enter-from,
.bulletin-scrim-leave-to {
  opacity: 0;
}

.bulletin-sheet-enter-from,
.bulletin-sheet-leave-to {
  transform: translateY(100%);
}

@media (prefers-reduced-motion: reduce) {
  .bulletin-pop-enter-active,
  .bulletin-pop-leave-active,
  .bulletin-scrim-enter-active,
  .bulletin-scrim-leave-active,
  .bulletin-sheet {
    transition-duration: 0.01ms;
  }

  .bulletin-pop-enter-from,
  .bulletin-pop-leave-to {
    transform: none;
  }
}
</style>
