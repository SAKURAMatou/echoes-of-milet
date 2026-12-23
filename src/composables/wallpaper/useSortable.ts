import { onBeforeUnmount, ref, type Ref } from 'vue'

interface Options {
  /** 直接子元素就是可排序的项，需要是定位元素（relative） */
  container: Ref<HTMLElement | null>
  move: (from: number, to: number) => void
  /** 开始和结束拖动；拖动途中的移动不单独记入撤销 */
  onDragging?: (active: boolean, index: number) => void
}

/** 按住移动这么远才算拖动，之内仍然是点击 */
const THRESHOLD = 5
const EDGE = 28

/** 拖动排序：经过另一项时立即换位，松手即完成；鼠标和触屏通用 */
export function useSortable({ container, move, onDragging }: Options) {
  const dragging = ref<number | null>(null)
  let start: { id: number; index: number; x: number; y: number } | null = null

  const items = () =>
    [...(container.value?.children || [])].filter(
      (item): item is HTMLElement => item instanceof HTMLElement && 'sort' in item.dataset,
    )

  function onMove(event: PointerEvent) {
    const box = container.value
    if (!start || event.pointerId !== start.id || !box) return
    if (dragging.value === null) {
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < THRESHOLD) return
      dragging.value = start.index
      onDragging?.(true, start.index)
    }
    const rect = box.getBoundingClientRect()
    // 列表比容器长时，拖到上下边缘会跟着滚动
    if (event.clientY < rect.top + EDGE) box.scrollTop -= 10
    else if (event.clientY > rect.bottom - EDGE) box.scrollTop += 10
    const x = event.clientX - rect.left + box.scrollLeft
    const y = event.clientY - rect.top + box.scrollTop
    // offset 不受换位动画影响，不会来回跳
    const target = items().findIndex(
      (item) =>
        x >= item.offsetLeft &&
        x < item.offsetLeft + item.offsetWidth &&
        y >= item.offsetTop &&
        y < item.offsetTop + item.offsetHeight,
    )
    if (target < 0 || target === dragging.value) return
    move(dragging.value, target)
    dragging.value = target
  }

  function onEnd(event: PointerEvent) {
    if (!start || event.pointerId !== start.id) return
    stop()
  }

  /** 松手后浏览器还会触发一次点击，拖动过就不当成点击 */
  function swallowClick() {
    const swallow = (event: Event) => {
      event.stopPropagation()
      event.preventDefault()
    }
    window.addEventListener('click', swallow, { capture: true, once: true })
    window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
  }

  function stop() {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onEnd)
    window.removeEventListener('pointercancel', onEnd)
    start = null
    if (dragging.value === null) return
    const index = dragging.value
    dragging.value = null
    swallowClick()
    onDragging?.(false, index)
  }

  function onPointerDown(event: PointerEvent, index: number) {
    if (event.button !== 0 || start) return
    start = { id: event.pointerId, index, x: event.clientX, y: event.clientY }
    // 换位时元素会在 DOM 里移动，监听放在 window 上才不会中断
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
  }

  onBeforeUnmount(stop)

  return { dragging, onPointerDown }
}
