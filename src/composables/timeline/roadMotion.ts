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
    /** 过了 ms 毫秒。按时间算，30 帧和 120 帧的设备走得一样快 */
    step(ms: number) {
      const left = ahead * Math.exp(-ms / GLIDE_MS)
      const rest = left < REST ? 0 : left
      travel += ahead - rest
      ahead = rest
    },
  }
}
