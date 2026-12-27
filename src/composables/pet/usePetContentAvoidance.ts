import { onBeforeUnmount, onMounted, watch } from 'vue'
import type { PetHostApi } from './petTypes'
import {
  resolvePetContentPosition,
  type PetContentRect,
  type PetEdgeInsets,
  type PetPoint,
  type PetViewportBox,
} from './petGeometryCore'

const BLOCK_OBSTACLES =
  'form,[data-pet-avoid],.leaflet-control,[data-release-mobile-toolbar]'
/** 标题尽量不挡，但放不下时不会因此隐藏。标题块通常占满整行，所以只避开文字本身 */
const TEXT_OBSTACLES = 'h1'
/** 页面停止变化后再重新找位置，避免滚动和加载途中来回跳 */
const SETTLE_MS = 160
/** 页面持续变化（如轮播）时最多推迟这么久；滚动不受此限制 */
const MAX_WAIT_MS = 640

function textRects(element: HTMLElement): PetContentRect[] {
  const box = element.getBoundingClientRect()
  const range = document.createRange()
  range.selectNodeContents(element)
  return Array.from(range.getClientRects(), (rect) => ({
    left: Math.max(box.left, rect.left),
    right: Math.min(box.right, rect.right),
    top: Math.max(box.top, rect.top),
    bottom: Math.min(box.bottom, rect.bottom),
  })).filter((rect) => rect.right > rect.left && rect.bottom > rect.top)
}

function visibleElements(selector: string) {
  return Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(
    (element) => element.getClientRects().length > 0,
  )
}

/**
 * Preserve the avatar's touch target while giving titles, forms and map controls
 * priority. Moves are temporary: `home` (the visitor's own position, or the
 * screen edge while collapsed) is restored as soon as nothing covers it.
 */
export function usePetContentAvoidance(
  pet: PetHostApi,
  geometry: () => {
    mobile: boolean
    home: PetPoint
    size: number
    viewport: PetViewportBox
    insets: PetEdgeInsets
  },
) {
  let timer = 0
  let deadline = 0
  let release: (() => void) | null = null
  let observer: MutationObserver | null = null
  let mounted = false

  function resume() {
    release?.()
    release = null
  }

  function editingText() {
    const active = document.activeElement
    return (
      active instanceof HTMLElement &&
      active.matches('input,textarea,select,[contenteditable="true"]')
    )
  }

  function measure() {
    window.clearTimeout(timer)
    timer = 0
    if (!mounted) return
    const { mobile, home, size, viewport, insets } = geometry()
    if (!mobile || pet.state.route.mode === 'hidden') {
      resume()
      return
    }
    if (pet.state.dragging || pet.state.menuOpen) return
    if (editingText()) {
      release ||= pet.suspend('mobile-content-focus')
      return
    }
    const current = pet.state.position
    const next = resolvePetContentPosition({
      home,
      current,
      size,
      viewport,
      insets,
      obstacles: visibleElements(BLOCK_OBSTACLES).map((element) =>
        element.getBoundingClientRect(),
      ),
      softObstacles: visibleElements(TEXT_OBSTACLES).flatMap(textRects),
    })
    if (!next) {
      release ||= pet.suspend('mobile-content-obstructed')
      return
    }
    if (next.x !== current.x || next.y !== current.y) pet.shiftPosition(next)
    resume()
  }

  function schedule() {
    if (!mounted || !geometry().mobile) return
    const now = performance.now()
    if (!timer) deadline = now + MAX_WAIT_MS
    window.clearTimeout(timer)
    timer = window.setTimeout(measure, Math.min(SETTLE_MS, Math.max(0, deadline - now)))
  }

  function scheduleAfterScroll() {
    if (!mounted || !geometry().mobile) return
    deadline = Number.POSITIVE_INFINITY
    window.clearTimeout(timer)
    timer = window.setTimeout(measure, SETTLE_MS)
  }

  function onFocusIn() {
    // 输入框获得焦点时立即让开，不等页面稳定
    if (geometry().mobile && editingText()) measure()
    else schedule()
  }

  watch(() => geometry().mobile, measure, { flush: 'post' })
  watch(
    () => [pet.state.route.fullPath, pet.state.dragging, pet.state.menuOpen],
    schedule,
    { flush: 'post' },
  )
  onMounted(() => {
    mounted = true
    document.addEventListener('scroll', scheduleAfterScroll, { capture: true, passive: true })
    document.addEventListener('click', schedule)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', schedule)
    window.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('scroll', schedule)
    observer = new MutationObserver(schedule)
    const app = document.getElementById('app')
    if (app)
      observer.observe(app, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['open', 'hidden'],
      })
    measure()
  })
  onBeforeUnmount(() => {
    mounted = false
    window.clearTimeout(timer)
    observer?.disconnect()
    document.removeEventListener('scroll', scheduleAfterScroll, { capture: true })
    document.removeEventListener('click', schedule)
    document.removeEventListener('focusin', onFocusIn)
    document.removeEventListener('focusout', schedule)
    window.removeEventListener('resize', schedule)
    window.visualViewport?.removeEventListener('resize', schedule)
    window.visualViewport?.removeEventListener('scroll', schedule)
    resume()
  })
}
