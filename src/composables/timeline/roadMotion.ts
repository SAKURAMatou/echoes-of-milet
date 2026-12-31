/** 路面走的距离是滚动距离的多少。与正文同速时，卡片向上、路面向下，两边对冲得太厉害 */
const PACE = 0.55
/** 停手后滑行多快停下：每过这么多毫秒，剩下的路程减到约三分之一 */
const GLIDE_MS = 110
/** 最多攒多少还没走的路，以画面高度计。跳到别的阶段或回到顶部时，路面不会飞奔 */
const MAX_AHEAD = 0.6
/** 剩下不到这么多像素就停 */
const REST = 0.4

/**
 * 路面怎么走：不论往上还是往下滚，路都向前。滚动的距离先攒起来，再逐渐走完，
 * 所以走走停停时是平缓的，停手后会滑行一小段。
 */
export function createRoadMotion(top = 0) {
  let last = top
  let ahead = 0
  let travel = 0
  return {
    /** 一共向前走了多少像素，按画面底边的路面算，只增不减 */
    get travel() {
      return travel
    },
    get moving() {
      return ahead > 0
    },
    /** 页面滚到了新的位置 */
    scroll(next: number, height: number) {
      ahead = Math.min(height * MAX_AHEAD, ahead + Math.abs(next - last) * PACE)
      last = next
    },
    /** 路面歇着的时候页面还在滚：只记下位置，不攒路程，恢复时才不会突然往前冲 */
    rest(next: number) {
      last = next
      ahead = 0
    },
    /** 过了 ms 毫秒。按时间算，30 帧和 120 帧的设备走得一样快 */
    step(ms: number) {
      const left = ahead * Math.exp(-ms / GLIDE_MS)
      const rest = left < REST ? 0 : left
      travel += ahead - rest
      ahead = rest
    },
  }
}

/** 一帧超过这个时间算慢。省电模式固定 30 帧（33ms），不能算进来 */
const SLOW_FRAME_MS = 42
/** 慢帧比正常的帧多出这么多，就让路面歇一会儿 */
const MAX_SLOW_FRAMES = 24
/** 第一次歇多久，第二次加倍 */
const REST_PERIOD_MS = 2000
/** 第几次跟不上就不再试了 */
const MAX_STRIKES = 3
/** 顺畅地走了这么多帧，之前的次数就不算了 */
const SMOOTH_FRAMES = 90

/**
 * 看设备跟不跟得上。一时卡顿（比如一下子滚过很多内容）只歇几秒，之后再滚就恢复；
 * 接连几次都跟不上，才认定设备太慢，一直停住。
 */
export function createPaceGuard() {
  let slow = 0
  let smooth = 0
  let strikes = 0
  let resumeAt = 0
  return {
    /** 现在能不能走 */
    ready: (now: number) => now >= resumeAt,
    /** 记一帧：离上一帧隔了 gap 毫秒 */
    frame(gap: number, now: number) {
      if (gap > SLOW_FRAME_MS) {
        slow += 1
        smooth = 0
      } else {
        slow = Math.max(0, slow - 1)
        smooth += 1
        if (smooth >= SMOOTH_FRAMES) strikes = 0
      }
      if (slow < MAX_SLOW_FRAMES) return
      slow = 0
      strikes += 1
      resumeAt = strikes >= MAX_STRIKES ? Infinity : now + REST_PERIOD_MS * strikes
    },
  }
}
