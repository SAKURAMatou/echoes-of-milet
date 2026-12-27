<template>
  <div
    v-if="clientMounted"
    ref="hostRootRef"
    data-pet-host
    class="pet-host-layer fixed inset-0 z-[40] pointer-events-none"
    :aria-hidden="!petVisible && !dockVisible"
  >
    <Transition name="pet-presence" appear @before-leave="deactivate">
      <div v-if="petVisible && currentMeta" class="absolute inset-0">
        <div
          class="pet-host-spot absolute"
          :class="{
            'is-mobile-reading': mobileReading,
            'is-gliding': (isMobileViewport || docking) && motionEnabled && !state.dragging,
          }"
          :style="spotStyle"
          @pointerenter="loadTouchAssets"
        >
          <PetAvatar
            ref="avatarCompRef"
            :action="displayed.action"
            :animation-generation="displayed.generation"
            :playback="displayed.playback"
            :aria-controls="menuId"
            :aria-expanded="state.menuOpen"
            :meta="currentMeta"
            :sheet-ready="state.assets[displayed.action].sheet === 'ready'"
            :static-src="staticSrcForAction"
            :size-px="hostSizePx"
            :dragging="state.dragging"
            :label="petButtonLabel"
            :motion-enabled="motionEnabled"
            :document-visible="documentVisible"
            @complete="onAvatarComplete"
          />
        </div>
        <PetSpeechBubble
          :visible="state.speech.visible"
          :message="speechText"
          :generation="state.speech.generation"
          :lang="urlLang"
          :pet-x="petPosition.x"
          :pet-y="petPosition.y"
          :pet-size="hostSizePx"
          :viewport="viewportBox"
          :safe-insets="safeInsets"
          :is-mobile="isMobileViewport"
        />
        <PetQuickMenu
          :open="state.menuOpen"
          :menu-id="menuId"
          :text="menuText"
          :lang="urlLang"
          :pet-x="petPosition.x"
          :pet-y="petPosition.y"
          :pet-size="hostSizePx"
          :viewport="viewportBox"
          :safe-insets="safeInsets"
          :is-mobile="isMobileViewport"
          @navigate="onMenuNavigate"
          @collapse="collapse"
        />
      </div>
    </Transition>
    <Transition name="pet-presence" appear @before-leave="deactivate">
      <div
        v-if="dockVisible"
        class="pet-host-spot absolute"
        :class="{
          'is-mobile-reading': mobileReading,
          'is-gliding': isMobileViewport && motionEnabled,
        }"
        :style="dockStyle"
      >
        <PetDockButton
          ref="dockCompRef"
          :size-px="PET_DOCK_SIZE_PX"
          :label="petText.expandLabel"
          :face-src="idleFaceSrc"
          @click="expand"
        />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useRoute } from 'vue-router'

import { usePetContentAvoidance } from '@/composables/pet/usePetContentAvoidance'
import PetAvatar from './PetAvatar.vue'
import PetDockButton from './PetDockButton.vue'
import PetQuickMenu from './PetQuickMenu.vue'
import PetSpeechBubble from './PetSpeechBubble.vue'

import { PET_ANIMATION_ASSETS } from '@/assets/pet'
import {
  PET_ASSET_RETRY_MS,
  PET_ATTENTION_RESUME_SUPPRESS_MS,
  PET_DEFAULT_BOTTOM_PX,
  PET_DEFAULT_EDGE_PX,
  PET_DEFAULT_RIGHT_DESKTOP_PX,
  PET_DEFAULT_RIGHT_MOBILE_PX,
  PET_DOCK_SIZE_PX,
  PET_HOST_SIZE_DESKTOP_PX,
  PET_HOST_SIZE_MOBILE_PX,
  PET_MENU_DELAY_MS,
  PET_MOBILE_MAX_WIDTH_PX,
  PET_MOBILE_TOP_RESERVED_PX,
  PET_LOOK_ACTION_BY_DIRECTION,
  PET_TOUCH_ACTIONS,
} from '@/config/pet'
import { PET_TEXT, petSpeechText } from '@/composables/lang/pet'
import {
  petAssetKinds,
  prefersSavingData,
  runWhenPageIsIdle,
  shouldFetchPetAction,
} from '@/composables/pet/petAssetPolicy'
import {
  clampPetPosition,
  defaultPetPosition,
  dockPetPosition,
  emptyPetInsets,
  petPositionFromSpot,
  petSpotFromPosition,
  resolvePetViewportBox,
  type PetEdgeInsets,
  type PetPoint,
  type PetViewportBox,
} from '@/composables/pet/petGeometryCore'
import {
  resolvePetDisplayedAnimation,
  type PetDisplayedAnimation,
} from '@/composables/pet/petFramePlayer'
import { usePetHostControls } from '@/composables/pet/petInjection'
import {
  readPetPreferences,
  writePetPreferences,
  type PetPreferences,
} from '@/composables/pet/petPreferences'
import { createPetPointerController } from '@/composables/pet/usePetPointer'
import { createPetProximityController } from '@/composables/pet/usePetProximity'
import type {
  PetAction,
  PetAssetStatus,
  PetLookDirection,
  PetUrlLang,
} from '@/composables/pet/petTypes'
import { useSiteInteraction } from '@/composables/site-interaction'
import { toSupportedLang } from '@/composables/useLangRoute'
import { useMiletBulletin } from '@/composables/useMiletBulletin'

type PetAvatarExpose = {
  getElement: () => HTMLElement | null
  focus: () => void
}

const pet = usePetHostControls()
const state = pet.state
const route = useRoute()
const interaction = useSiteInteraction()
const menuId = useId()

const clientMounted = ref(false)
const mounted = ref(false)
const disposed = ref(false)
const hostRootRef = ref<HTMLElement | null>(null)
const avatarCompRef = ref<PetAvatarExpose | null>(null)
const isMobileViewport = ref(false)
// 手机端滚动阅读时让 Jean 暂时变淡并让出点击，停止滚动后恢复，避免遮挡正文
const MOBILE_READING_SETTLE_MS = 900
const mobileReading = ref(false)
let mobileReadingTimer: number | null = null
const viewportBox = ref<PetViewportBox>({ left: 0, top: 0, width: 0, height: 0 })
const safeInsets = ref<PetEdgeInsets>(emptyPetInsets())
const placed = ref(false)
/** 访客收起了 Jean，只留一个小头像在屏幕边上 */
const collapsed = ref(false)
/** 正在收起或回来，位置变化要有过渡 */
const docking = ref(false)
const DOCKING_MS = 360
let dockingTimer: number | null = null
let collapseRelease: (() => void) | null = null
const dockCompRef = ref<{ focus: () => void } | null>(null)
let preferences: PetPreferences = { collapsed: false, spot: null }

const urlLang = computed<PetUrlLang>(() =>
  String(route.params.lang || 'zh') === 'ja' ? 'ja' : 'zh',
)
const copyLang = computed(() => (toSupportedLang(urlLang.value) === 'jp' ? 'jp' : 'zh'))
const petText = computed(() => PET_TEXT[copyLang.value])
const petButtonLabel = computed(() => petText.value.petButtonLabel)
const speechText = computed(() => {
  const { message } = state.speech
  return message ? petSpeechText(copyLang.value, message) : ''
})

// 只读公告栏已经加载好的日程，这里不发请求；没有公告栏的页面可能没有数据
const { upcoming } = useMiletBulletin(urlLang)
watch(upcoming, (events) => pet.setUpcomingEvents(events), { immediate: true })

const menuText = computed(() => ({
  menuLabel: petText.value.menuLabel,
  items: petText.value.items,
  home: petText.value.home,
  collapse: petText.value.collapse,
}))

/** 画面上最近播完的一次动作；可能比协调器里的当前动作旧 */
const finishedGeneration = ref(-1)
// 动图还在下载时，先把手上的动作播完、再接待机，加载完才切换，避免定格或来回跳
const displayed = computed<PetDisplayedAnimation>((previous) => {
  const { action, generation, playback } = state.animation
  return resolvePetDisplayedAnimation(
    { action, generation, playback },
    previous,
    state.assets[action].sheet,
    motionEnabled.value,
    finishedGeneration.value,
  )
})
const currentMeta = computed(() => PET_ANIMATION_ASSETS[displayed.value.action])
const hostSizePx = computed(() =>
  isMobileViewport.value ? PET_HOST_SIZE_MOBILE_PX : PET_HOST_SIZE_DESKTOP_PX,
)
const hostSize = computed(() => ({ width: hostSizePx.value, height: hostSizePx.value }))
const petPosition = computed(() => state.position)
/** 没有遮挡时该在的地方：访客放的位置，或收起后的屏幕边缘 */
const homePosition = computed<PetPoint>(() =>
  collapsed.value
    ? dockPetPosition(
        state.anchor,
        hostSizePx.value,
        PET_DOCK_SIZE_PX,
        viewportBox.value,
        clampInsets(),
      )
    : state.anchor,
)
usePetContentAvoidance(pet, () => ({
  mobile: isMobileViewport.value,
  home: homePosition.value,
  size: collapsed.value ? PET_DOCK_SIZE_PX : hostSizePx.value,
  viewport: viewportBox.value,
  insets: clampInsets(),
}))
const spotStyle = computed(() => ({
  transform: `translate3d(${petPosition.value.x}px, ${petPosition.value.y}px, 0)`,
  width: `${hostSizePx.value}px`,
  height: `${hostSizePx.value}px`,
}))
const dockStyle = computed(() => ({
  transform: `translate3d(${petPosition.value.x}px, ${petPosition.value.y}px, 0)`,
}))
const motionEnabled = computed(() => interaction.state.motionEnabled)
const documentVisible = computed(() => interaction.state.documentVisible)
const petVisible = computed(
  () =>
    mounted.value &&
    clientMounted.value &&
    state.staticReady &&
    !state.paused &&
    state.route.mode !== 'hidden' &&
    documentVisible.value,
)

/** 收起本身也是一次暂停；还有别的暂停（弹窗、全屏、被表单挡住）时小头像一起让开 */
const dockVisible = computed(
  () =>
    collapsed.value &&
    mounted.value &&
    state.staticReady &&
    state.suspensionCount <= 1 &&
    state.route.mode !== 'hidden' &&
    documentVisible.value,
)
const idleFaceSrc = computed(() =>
  state.assets.idle.static === 'ready' ? PET_ANIMATION_ASSETS.idle.staticSrc : '',
)

const staticSrcForAction = computed(() => {
  const { action } = displayed.value
  const actionStaticReady = state.assets[action].static === 'ready'
  if (actionStaticReady) return PET_ANIMATION_ASSETS[action].staticSrc
  const idleStaticReady = state.assets.idle.static === 'ready'
  return idleStaticReady ? PET_ANIMATION_ASSETS.idle.staticSrc : ''
})

let pointerController: ReturnType<typeof createPetPointerController> | null = null
let proximityController: ReturnType<typeof createPetProximityController> | null = null
let pointerElement: HTMLElement | null = null
let pointerGrabOffset: PetPoint | null = null
let menuTimer: number | null = null
let opensMenuWhenSettled = false
let fullscreenRelease: (() => void) | null = null
let cleanupListeners: Array<() => void> = []
const assetJobs = new Map<string, Promise<boolean>>()
const assetRetryAt = new Map<string, number>()
let initialAssetLoadStarted = false

function clearMenuTimer() {
  if (menuTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(menuTimer)
  }
  menuTimer = null
}

function petButtonElement(): HTMLElement | null {
  return avatarCompRef.value?.getElement() ?? null
}

/** 淡出期间不再响应点击和焦点 */
function deactivate(element: Element) {
  ;(element as HTMLElement).inert = true
}

function focusPet() {
  const exposed = avatarCompRef.value
  if (exposed?.focus) {
    exposed.focus()
    return
  }
  petButtonElement()?.focus({ preventScroll: true })
}

function readSafeInsets(): PetEdgeInsets {
  if (typeof document === 'undefined' || typeof CSS === 'undefined') {
    return emptyPetInsets()
  }
  const probe = document.createElement('div')
  probe.style.position = 'fixed'
  probe.style.visibility = 'hidden'
  probe.style.pointerEvents = 'none'
  probe.style.width = '0'
  probe.style.height = '0'
  probe.style.paddingTop = 'env(safe-area-inset-top, 0px)'
  probe.style.paddingRight = 'env(safe-area-inset-right, 0px)'
  probe.style.paddingBottom = 'env(safe-area-inset-bottom, 0px)'
  probe.style.paddingLeft = 'env(safe-area-inset-left, 0px)'
  document.body.appendChild(probe)
  const styles = window.getComputedStyle(probe)
  const parse = (value: string) => Math.max(0, Number.parseFloat(value) || 0)
  const insets = {
    top: parse(styles.paddingTop),
    right: parse(styles.paddingRight),
    bottom: parse(styles.paddingBottom),
    left: parse(styles.paddingLeft),
  }
  probe.remove()
  return insets
}

function clampInsets(): PetEdgeInsets {
  return {
    left: PET_DEFAULT_EDGE_PX + safeInsets.value.left,
    top:
      (isMobileViewport.value ? PET_MOBILE_TOP_RESERVED_PX : PET_DEFAULT_EDGE_PX) +
      safeInsets.value.top,
    right: PET_DEFAULT_EDGE_PX + safeInsets.value.right,
    bottom: PET_DEFAULT_EDGE_PX + safeInsets.value.bottom,
  }
}

function measureViewport() {
  if (typeof window === 'undefined' || disposed.value) return
  isMobileViewport.value = window.matchMedia(`(max-width: ${PET_MOBILE_MAX_WIDTH_PX}px)`).matches
  viewportBox.value = resolvePetViewportBox({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    visualViewport: window.visualViewport
      ? {
          offsetLeft: window.visualViewport.offsetLeft || 0,
          offsetTop: window.visualViewport.offsetTop || 0,
          width: window.visualViewport.width,
          height: window.visualViewport.height,
          scale: window.visualViewport.scale || 1,
        }
      : null,
  })
  safeInsets.value = readSafeInsets()
  const rightReserved =
    (isMobileViewport.value ? PET_DEFAULT_RIGHT_MOBILE_PX : PET_DEFAULT_RIGHT_DESKTOP_PX) +
    safeInsets.value.right
  const bottomReserved = PET_DEFAULT_BOTTOM_PX + safeInsets.value.bottom
  const insets = clampInsets()

  if (!placed.value) {
    const { spot } = preferences
    pet.setPosition(
      spot
        ? petPositionFromSpot(spot, hostSize.value, viewportBox.value, insets)
        : defaultPetPosition(
            viewportBox.value,
            hostSize.value,
            insets,
            rightReserved,
            bottomReserved,
          ),
    )
    if (collapsed.value) pet.shiftPosition(homePosition.value)
    placed.value = true
  } else {
    // 只调整显示位置，视口恢复后仍能回到用户放置的地方。手机端正在避让时先留在
    // 原处，由 usePetContentAvoidance 决定何时归位。
    const target = isMobileViewport.value ? petPosition.value : homePosition.value
    const size = collapsed.value
      ? { width: PET_DOCK_SIZE_PX, height: PET_DOCK_SIZE_PX }
      : hostSize.value
    pet.shiftPosition(clampPetPosition(target, size, viewportBox.value, insets))
  }
}

function currentClampedPoint(point: PetPoint): PetPoint {
  return clampPetPosition(point, hostSize.value, viewportBox.value, clampInsets())
}

function scheduleMenuOpenAfterActivation() {
  clearMenuTimer()
  if (pet.state.menuOpen || !petVisible.value || disposed.value) return
  menuTimer = window.setTimeout(() => {
    menuTimer = null
    if (!disposed.value && mounted.value && petVisible.value && !pet.state.paused) {
      pet.openMenu()
    }
  }, PET_MENU_DELAY_MS)
}

function onAvatarComplete(generation: number) {
  finishedGeneration.value = generation
  pet.completeAnimation(generation)
}

function onMenuNavigate() {
  clearMenuTimer()
  pet.closeMenu()
}

function savePreferences(changes: Partial<PetPreferences>) {
  preferences = { ...preferences, ...changes }
  writePetPreferences(preferences)
}

function glideWhileDocking() {
  if (dockingTimer !== null) window.clearTimeout(dockingTimer)
  docking.value = true
  dockingTimer = window.setTimeout(() => {
    dockingTimer = null
    docking.value = false
  }, DOCKING_MS)
}

/** Jean 走到最近的屏幕边上，变成小头像 */
function collapse() {
  if (collapsed.value || disposed.value) return
  clearMenuTimer()
  glideWhileDocking()
  collapsed.value = true
  collapseRelease ||= pet.suspend('collapsed')
  pet.shiftPosition(homePosition.value)
  savePreferences({ collapsed: true })
  void nextTick(() => dockCompRef.value?.focus())
}

function expand() {
  if (!collapsed.value || disposed.value) return
  collapsed.value = false
  savePreferences({ collapsed: false })
  collapseRelease?.()
  collapseRelease = null
  void nextTick(() => {
    if (disposed.value || collapsed.value) return
    // 先在屏幕边上画出来，再走回原位
    petButtonElement()?.getBoundingClientRect()
    glideWhileDocking()
    pet.shiftPosition(
      clampPetPosition(homePosition.value, hostSize.value, viewportBox.value, clampInsets()),
    )
    pet.playUserHappy()
    focusPet()
  })
  void loadIdleAndPreloads()
}

function detachPointer() {
  clearMenuTimer()
  if (pointerController) {
    pointerController.detach()
  }
  pointerController = null
  pointerElement = null
  pointerGrabOffset = null
}

const adjacentLookDirections: Record<PetLookDirection, readonly PetLookDirection[]> = {
  left: ['leftUp'],
  leftUp: ['left', 'up'],
  up: ['leftUp', 'rightUp'],
  rightUp: ['up', 'right'],
  right: ['rightUp'],
}

async function ensureAttentionAssets(direction: PetLookDirection) {
  if (prefersSavingData()) return
  const directions = [direction, ...adjacentLookDirections[direction]]
  await Promise.allSettled(
    directions.map((item) => ensureAsset(PET_LOOK_ACTION_BY_DIRECTION[item])),
  )
  proximityController?.reevaluate()
}

function suppressAttention() {
  proximityController?.suppress(PET_ATTENTION_RESUME_SUPPRESS_MS)
  pet.endAttention()
}

function syncPointerAttachment() {
  const button = petButtonElement()
  if (!mounted.value || !petVisible.value || !button || disposed.value) {
    detachPointer()
    return
  }
  if (pointerController && pointerElement === button) return
  detachPointer()
  pointerElement = button
  pointerController = createPetPointerController(
    {
      onPointerDown(point) {
        suppressAttention()
        // 归位动画进行中也按眼前的位置抓取，避免一拖就跳
        const current = button.getBoundingClientRect()
        pointerGrabOffset = {
          x: point.x - current.left,
          y: point.y - current.top,
        }
      },
      onSingleActivate() {
        // 动作立刻回应；菜单要等确认不是双击，否则双击时会闪开再关上
        opensMenuWhenSettled = !pet.state.menuOpen
        clearMenuTimer()
        pet.playDirectReaction('single')
      },
      onSingleSettled() {
        if (opensMenuWhenSettled) scheduleMenuOpenAfterActivation()
      },
      onDoubleActivate() {
        clearMenuTimer()
        suppressAttention()
        pet.playDirectReaction('double')
      },
      onLongPress() {
        clearMenuTimer()
        suppressAttention()
        pet.playDirectReaction('longPress')
      },
      onDragStart(point) {
        clearMenuTimer()
        suppressAttention()
        if (!pointerGrabOffset) {
          pointerGrabOffset = {
            x: hostSizePx.value / 2,
            y: hostSizePx.value / 2,
          }
        }
        pet.beginDrag(
          currentClampedPoint({
            x: point.x - pointerGrabOffset.x,
            y: point.y - pointerGrabOffset.y,
          }),
        )
      },
      onDragMove(point) {
        clearMenuTimer()
        if (!pointerGrabOffset) return
        pet.updateDragPosition(
          currentClampedPoint({
            x: point.x - pointerGrabOffset.x,
            y: point.y - pointerGrabOffset.y,
          }),
        )
      },
      onDragEnd(commit) {
        clearMenuTimer()
        proximityController?.suppress(PET_ATTENTION_RESUME_SUPPRESS_MS)
        pointerGrabOffset = null
        pet.endDrag(commit)
        if (commit) {
          savePreferences({
            spot: petSpotFromPosition(
              state.anchor,
              hostSize.value,
              viewportBox.value,
              clampInsets(),
            ),
          })
        }
      },
    },
    {
      doubleClickEnabled: () => window.matchMedia('(hover: hover) and (pointer: fine)').matches,
    },
  )
  pointerController.attach(button)
}

function setupProximity() {
  if (typeof window === 'undefined' || proximityController) return
  proximityController = createPetProximityController({
    getPetPosition: () => ({ ...petPosition.value }),
    getPetSize: () => hostSizePx.value,
    enabled: () =>
      mounted.value &&
      petVisible.value &&
      motionEnabled.value &&
      !state.paused &&
      !state.menuOpen &&
      !state.dragging,
    canBeginAttention: () =>
      state.animation.action === 'idle' && state.attention.phase === 'inactive',
    isAttentionActive: () => state.attention.phase !== 'inactive',
    onBegin: (direction) => pet.beginAttention(direction),
    onUpdate: (direction) => pet.updateAttention(direction),
    onEnd: () => pet.endAttention(),
    onPreload: (direction) => void ensureAttentionAssets(direction),
  })
  proximityController.attach()
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!pet.state.menuOpen || disposed.value) return
  const target = event.target
  if (!(target instanceof Node)) return
  if (hostRootRef.value?.contains(target)) return
  clearMenuTimer()
  pet.closeMenu()
}

function onDocumentFocusIn(event: FocusEvent) {
  if (!pet.state.menuOpen) return
  const target = event.target
  if (!(target instanceof Node)) return
  if (hostRootRef.value?.contains(target)) return
  clearMenuTimer()
  pet.closeMenu()
}

function onDocumentKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !pet.state.menuOpen || disposed.value) return
  event.preventDefault()
  clearMenuTimer()
  pet.closeMenu()
  void nextTick(() => {
    if (!disposed.value && petVisible.value) focusPet()
  })
}

function updateFullscreenState() {
  if (disposed.value) return
  const fullscreenElement = typeof document !== 'undefined' ? document.fullscreenElement : null
  if (fullscreenElement && !fullscreenRelease) {
    fullscreenRelease = pet.suspend('native-fullscreen')
  } else if (!fullscreenElement && fullscreenRelease) {
    fullscreenRelease()
    fullscreenRelease = null
  }
}

function loadAssetUrl(
  url: string,
  action: PetAction,
  kind: keyof PetAssetStatus,
): Promise<boolean> {
  if (!mounted.value || disposed.value) return Promise.resolve(false)
  pet.setAssetStatus(action, { [kind]: 'loading' } as Partial<PetAssetStatus>)
  return new Promise<boolean>((resolve) => {
    const image = new Image()
    let settled = false
    image.decoding = 'async'
    image.onload = () => {
      if (settled) return
      settled = true
      const success = mounted.value && !disposed.value
      if (success) {
        pet.setAssetStatus(action, { [kind]: 'ready' } as Partial<PetAssetStatus>)
      }
      resolve(success)
    }
    image.onerror = () => {
      if (settled) return
      settled = true
      const success = mounted.value && !disposed.value
      if (success) {
        // 图集失败时才需要静态图来顶替
        if (kind === 'sheet') void ensureAsset(action, ['static'])
        assetRetryAt.set(`${action}:${kind}`, Date.now() + PET_ASSET_RETRY_MS)
        pet.setAssetStatus(action, { [kind]: 'error' } as Partial<PetAssetStatus>)
      }
      resolve(false)
    }
    image.src = url
  })
}

function needsAsset(action: PetAction, kind: keyof PetAssetStatus) {
  const status = state.assets[action][kind]
  if (status === 'error') return Date.now() >= (assetRetryAt.get(`${action}:${kind}`) ?? 0)
  return status === 'none'
}

function ensureAsset(action: PetAction, kinds = petAssetKinds(action, motionEnabled.value)) {
  const requested = kinds.filter((kind) => needsAsset(action, kind))
  if (requested.length === 0 || disposed.value) return Promise.resolve()
  const jobs = requested.map((kind) => {
    const jobKey = `${action}:${kind}`
    const existing = assetJobs.get(jobKey)
    if (existing) return existing
    const job = loadAssetUrl(
      PET_ANIMATION_ASSETS[action][kind === 'sheet' ? 'src' : 'staticSrc'],
      action,
      kind,
    ).finally(() => {
      assetJobs.delete(jobKey)
    })
    assetJobs.set(jobKey, job)
    return job
  })
  return Promise.allSettled(jobs).then(() => undefined)
}

async function loadIdleAndPreloads() {
  if (disposed.value || !mounted.value || state.route.mode === 'hidden') return
  const idle = PET_ANIMATION_ASSETS.idle
  let idleVisualReady = state.assets.idle.static === 'ready' || state.assets.idle.sheet === 'ready'

  if (state.assets.idle.static === 'none') {
    const staticReady = await loadAssetUrl(idle.staticSrc, 'idle', 'static')
    idleVisualReady = staticReady || state.assets.idle.sheet === 'ready'
  }
  if (disposed.value || !mounted.value) return

  if (!idleVisualReady && state.assets.idle.sheet === 'none') {
    const sheetReady = await loadAssetUrl(idle.src, 'idle', 'sheet')
    idleVisualReady = idleVisualReady || sheetReady
  }
  if (disposed.value || !mounted.value) return

  // The coordinator only needs the static flag to expose the host; even a
  // fully failed idle pair must leave the accessible navigation button behind.
  pet.setStaticReady(true)
  if (disposed.value || !mounted.value) return

  // 收起时只需要小头像；其余的等叫回来再下载
  if (collapsed.value) return
  if (motionEnabled.value) {
    await ensureAsset('idle', ['sheet'])
  }
  if (disposed.value || !mounted.value) return

  cleanupListeners.push(runWhenPageIsIdle(loadTouchAssets))
}

/** 页面空闲时，或手指、鼠标碰到 Jean 时下载；省流量模式下等真正用到再说 */
function loadTouchAssets() {
  if (disposed.value || !mounted.value || collapsed.value || prefersSavingData()) return
  for (const action of PET_TOUCH_ACTIONS) void ensureAsset(action)
}

function maybeLoadInitialAssets() {
  if (
    disposed.value ||
    !mounted.value ||
    initialAssetLoadStarted ||
    state.route.mode === 'hidden' ||
    !documentVisible.value
  ) {
    return
  }
  initialAssetLoadStarted = true
  void loadIdleAndPreloads()
}

function setupViewportListeners() {
  if (typeof window === 'undefined') return
  const onMeasure = () => {
    if (!disposed.value) measureViewport()
  }
  window.addEventListener('resize', onMeasure, { passive: true })
  window.visualViewport?.addEventListener('resize', onMeasure, { passive: true })
  window.visualViewport?.addEventListener('scroll', onMeasure, { passive: true })
  cleanupListeners.push(() => {
    window.removeEventListener('resize', onMeasure)
    window.visualViewport?.removeEventListener('resize', onMeasure)
    window.visualViewport?.removeEventListener('scroll', onMeasure)
  })
}

function clearMobileReadingTimer() {
  if (mobileReadingTimer !== null) window.clearTimeout(mobileReadingTimer)
  mobileReadingTimer = null
}

function setupMobileReadingListener() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  const onScroll = () => {
    if (!isMobileViewport.value || state.dragging || state.menuOpen) return
    mobileReading.value = true
    clearMobileReadingTimer()
    mobileReadingTimer = window.setTimeout(() => {
      mobileReading.value = false
      mobileReadingTimer = null
    }, MOBILE_READING_SETTLE_MS)
  }
  // 页面滚动发生在内部容器上，需要在捕获阶段监听
  document.addEventListener('scroll', onScroll, { capture: true, passive: true })
  cleanupListeners.push(() => {
    document.removeEventListener('scroll', onScroll, { capture: true })
    clearMobileReadingTimer()
    mobileReading.value = false
  })
}

/** 访客还在不在：久无操作时 Jean 会休息，动一下就起身 */
function setupActivityListeners() {
  if (typeof window === 'undefined') return
  let lastX = -1
  let lastY = -1
  const onActivity = (event: Event) => {
    if (event instanceof PointerEvent && event.type === 'pointermove') {
      // 页面内容在静止的鼠标下变动时，浏览器也可能派发一次坐标不变的移动
      if (event.clientX === lastX && event.clientY === lastY) return
      lastX = event.clientX
      lastY = event.clientY
    }
    pet.noteActivity()
  }
  // 不监听 scroll：页面自己的轮播和跳转也会触发
  const events = ['pointermove', 'pointerdown', 'wheel', 'touchmove', 'keydown'] as const
  const options = { capture: true, passive: true }
  for (const type of events) window.addEventListener(type, onActivity, options)
  cleanupListeners.push(() => {
    for (const type of events) window.removeEventListener(type, onActivity, options)
  })
}

function setupInteractionListeners() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  document.addEventListener('pointerdown', onDocumentPointerDown, true)
  document.addEventListener('focusin', onDocumentFocusIn)
  document.addEventListener('keydown', onDocumentKeyDown)
  document.addEventListener('fullscreenchange', updateFullscreenState)
  window.addEventListener('fullscreenerror', updateFullscreenState)
  cleanupListeners.push(() => {
    document.removeEventListener('pointerdown', onDocumentPointerDown, true)
    document.removeEventListener('focusin', onDocumentFocusIn)
    document.removeEventListener('keydown', onDocumentKeyDown)
    document.removeEventListener('fullscreenchange', updateFullscreenState)
    window.removeEventListener('fullscreenerror', updateFullscreenState)
  })
}

function disconnectPetHost() {
  if (disposed.value && cleanupListeners.length === 0 && !pointerController) {
    return
  }
  clearMenuTimer()
  detachPointer()
  proximityController?.detach()
  proximityController = null
  fullscreenRelease?.()
  fullscreenRelease = null
  collapseRelease?.()
  collapseRelease = null
  if (dockingTimer !== null) window.clearTimeout(dockingTimer)
  cleanupListeners.splice(0).forEach((cleanup) => cleanup())
  placed.value = false
}

watch(petVisible, () => syncPointerAttachment(), { flush: 'post' })

watch(
  () => [state.animation.action, state.attention.phase] as const,
  ([action]) => {
    if (!mounted.value || disposed.value) return
    if (shouldFetchPetAction(action, state.animation.priority, prefersSavingData())) {
      void ensureAsset(action)
    }
    proximityController?.reevaluate()
  },
)

watch(
  () => state.upcomingAction,
  (action) => {
    if (action && mounted.value && !disposed.value && !prefersSavingData()) {
      void ensureAsset(action)
    }
  },
)

watch(
  () => [state.paused, state.route.mode] as const,
  () => {
    if (!mounted.value || disposed.value) return
    if (state.paused || state.route.mode === 'hidden') {
      detachPointer()
    }
    proximityController?.reevaluate()
    maybeLoadInitialAssets()
  },
)

watch(
  () => state.menuOpen,
  (open) => {
    if (!open) clearMenuTimer()
  },
)

// 只看路径：同一页里改筛选条件或锚点时，不关菜单也不打断
watch(
  () => route.path,
  () => {
    if (!mounted.value || disposed.value) return
    clearMenuTimer()
    pet.closeMenu()
    detachPointer()
    void nextTick(syncPointerAttachment)
  },
)

watch(
  () => [interaction.state.motionEnabled, interaction.state.documentVisible] as const,
  ([motion, visible]) => {
    if (!mounted.value || disposed.value) return
    pet.syncEnvironment(motion, visible)
    if (visible && !state.paused && state.route.mode !== 'hidden') {
      maybeLoadInitialAssets()
    }
    proximityController?.reevaluate()
  },
)

onMounted(() => {
  clientMounted.value = true
  mounted.value = true
  preferences = readPetPreferences()
  collapsed.value = preferences.collapsed
  if (collapsed.value) collapseRelease = pet.suspend('collapsed')
  measureViewport()
  setupViewportListeners()
  setupInteractionListeners()
  setupActivityListeners()
  setupMobileReadingListener()
  setupProximity()
  pet.syncEnvironment(interaction.state.motionEnabled, interaction.state.documentVisible)
  const disconnect = pet.connect()
  cleanupListeners.push(disconnect)
  updateFullscreenState()
  maybeLoadInitialAssets()
  void nextTick(syncPointerAttachment)
})

onBeforeUnmount(() => {
  disposed.value = true
  disconnectPetHost()
})
</script>

<style scoped>
/* 出现和消失都带过渡，不再突然冒出来 */
.pet-presence-enter-active,
.pet-presence-leave-active {
  transition: opacity var(--echo-duration-micro) var(--echo-ease-standard);
}

.pet-presence-enter-from,
.pet-presence-leave-to {
  opacity: 0;
}

.pet-host-spot {
  will-change: transform;
  transition: opacity var(--echo-duration-route) var(--echo-ease-standard);
}

/* 手机端避让和归位时平滑移动；拖拽中必须紧跟手指 */
.pet-host-spot.is-gliding {
  transition:
    opacity var(--echo-duration-route) var(--echo-ease-standard),
    transform 320ms var(--echo-ease-out);
}

.pet-host-spot.is-mobile-reading {
  opacity: 0.18;
}

.pet-host-spot.is-mobile-reading :deep(.pet-avatar) {
  pointer-events: none;
}

.pet-host-hit {
  position: absolute;
  top: 0;
  left: 0;
}
</style>
