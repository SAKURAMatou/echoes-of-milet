import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

import { usePageScroll } from '@/composables/page-scroll'

interface StageBlock {
  id: string
  top: number
}

interface AxisLine {
  fill: HTMLElement
  top: number
  height: number
}

/** 元素相对列表顶部的位置。用 offsetTop 而不是 getBoundingClientRect，记录进入画面时的位移不会影响结果 */
function offsetWithin(element: HTMLElement, root: HTMLElement) {
  let top = 0
  let current: HTMLElement | null = element
  while (current && current !== root) {
    top += current.offsetTop
    current = current.offsetParent as HTMLElement | null
  }
  return top
}

/** 有序数组里离目标最近的一项 */
function nearestIndex(values: readonly number[], target: number) {
  let low = 0
  let high = values.length - 1
  while (low < high) {
    const middle = (low + high) >> 1
    if (values[middle] < target) low = middle + 1
    else high = middle
  }
  return low > 0 && target - values[low - 1] <= values[low] - target ? low - 1 : low
}

/**
 * 时间线随滚动的状态：当前记录、当前阶段、轴线走到哪里。
 *
 * 位置只在列表尺寸变化时测量并缓存，滚动的每一帧只读一次列表的位置。轴线按“走过多少像素”
 * 计算，与总高度无关，加载下一页后不会倒退。
 */
export function useTimelineJourney(list: Ref<HTMLElement | null>, onFrame?: () => void) {
  const pageScroll = usePageScroll()
  const activeIndex = ref(0)
  /** 还没有滚动到任何阶段时为空，由页面取第一个阶段 */
  const activeStageId = ref<string | null>(null)

  let centers: number[] = []
  let stages: StageBlock[] = []
  let lines: AxisLine[] = []
  let resizeObserver: ResizeObserver | null = null
  let unsubscribe: (() => void) | null = null

  function measure() {
    const root = list.value
    if (!root) return
    const all = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector))

    centers = all('[data-timeline-item]').map(
      (element) => offsetWithin(element, root) + element.offsetHeight / 2,
    )
    stages = all('[data-timeline-stage]').map((element) => ({
      id: element.dataset.timelineStage || '',
      top: offsetWithin(element, root),
    }))
    lines = all('[data-timeline-line]').flatMap((element) => {
      const fill = element.firstElementChild as HTMLElement | null
      return fill ? [{ fill, top: offsetWithin(element, root), height: element.offsetHeight }] : []
    })
  }

  function update() {
    const root = list.value
    if (!root) return
    const { viewportTop, viewportHeight } = pageScroll.state
    // 视口中线在列表里的位置，相当于走带机的磁头
    const playhead = viewportTop + viewportHeight / 2 - root.getBoundingClientRect().top

    if (centers.length) activeIndex.value = nearestIndex(centers, playhead)
    let passedStage: string | null = null
    for (const stage of stages) {
      if (stage.top <= playhead) passedStage = stage.id
    }
    activeStageId.value = passedStage
    for (const { fill, top, height } of lines) {
      const progress = height > 0 ? Math.min(1, Math.max(0, (playhead - top) / height)) : 0
      fill.style.transform = `scaleY(${progress.toFixed(4)})`
    }
    onFrame?.()
  }

  /** 列表内容变化并渲染完成后调用；单纯的尺寸变化由 ResizeObserver 处理 */
  function refresh() {
    measure()
    update()
  }

  onMounted(() => {
    unsubscribe = pageScroll.subscribeScrollFrame(update)
    if (typeof ResizeObserver !== 'undefined') resizeObserver = new ResizeObserver(refresh)
  })

  /** 列表元素在读取完成后才出现，由页面在它渲染后调用一次 */
  function observe() {
    resizeObserver?.disconnect()
    if (list.value) resizeObserver?.observe(list.value)
    refresh()
  }

  onBeforeUnmount(() => {
    unsubscribe?.()
    resizeObserver?.disconnect()
  })

  return { activeIndex, activeStageId, observe, refresh }
}
