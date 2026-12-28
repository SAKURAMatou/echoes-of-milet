/** 立体卡平时最多转到这个角度附近（弧度，约 40 度） */
const LIMIT = 0.62
/** 拖过这个距离就翻到另一面 */
const FLIP_AT = 1.75
const FLIP_SECONDS = 0.62
const PITCH_LIMIT = 0.32
const RADIANS_PER_PIXEL = 0.0075
/** 小于这个值就算停下来了 */
const STILL = 0.0008

const ease = (value: number) => {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - 2 * t)
}
const clampPitch = (value: number) => Math.min(PITCH_LIMIT, Math.max(-PITCH_LIMIT, value))

/** 越往侧面越拖不动 */
export const softLimit = (value: number) => LIMIT * Math.tanh(value / LIMIT) + 0.06 * value

/** 各层之间拉开多少：20 度以内完全拉开，到 60 度收成一张薄卡，侧面看不出分层 */
export function openness(yaw: number) {
  const fromFace = Math.acos(Math.min(1, Math.abs(Math.cos(yaw))))
  return 1 - ease((fromFace - 0.35) / 0.7)
}

export interface PopMotion {
  yaw: number
  pitch: number
  /** 没人动过时自己慢慢摆动 */
  idle: boolean
  grab(): void
  /** 拖动的像素 */
  drag(dx: number, dy: number): void
  release(): void
  /** 键盘左右键 */
  turn(direction: 1 | -1): void
  /** 手机倾斜的角度（弧度） */
  lean(yaw: number, pitch: number): void
  /** 前进一段时间；返回还要不要继续画 */
  tick(seconds: number): boolean
}

/** 立体卡：小角度转动，松手回正，拖得够远就快速翻面 */
export class CardMotion implements PopMotion {
  yaw = -0.36
  pitch = 0.05
  idle: boolean
  /** 每翻一次加减一，偶数是正面 */
  face = 0
  private offset = -0.36
  private held = false
  private rest = { yaw: 0, pitch: 0 }
  private flip: { from: number; time: number } | null = null
  private time = 0

  constructor(idle: boolean) {
    this.idle = idle
  }

  grab() {
    if (this.flip) return
    if (this.idle) this.offset = this.yaw
    this.idle = false
    this.held = true
  }

  drag(dx: number, dy: number) {
    if (!this.held) return
    this.offset += dx * RADIANS_PER_PIXEL
    this.pitch = clampPitch(this.pitch + dy * RADIANS_PER_PIXEL * 0.6)
    if (Math.abs(this.offset) > FLIP_AT) this.turn(this.offset > 0 ? 1 : -1)
  }

  release() {
    this.held = false
  }

  turn(direction: 1 | -1) {
    if (this.flip) return
    this.flip = { from: this.yaw, time: 0 }
    this.face += direction
    this.offset = 0
    this.held = false
    this.idle = false
  }

  lean(yaw: number, pitch: number) {
    this.idle = false
    this.rest = { yaw, pitch: clampPitch(pitch) }
  }

  tick(seconds: number) {
    const home = this.face * Math.PI
    if (this.flip) {
      this.flip.time += seconds / FLIP_SECONDS
      this.yaw = this.flip.from + (home - this.flip.from) * ease(this.flip.time)
      this.pitch *= Math.exp(-seconds * 6)
      if (this.flip.time >= 1) this.flip = null
      return true
    }
    if (this.idle) {
      this.time += seconds
      this.yaw = home - 0.42 * Math.cos(this.time * 0.9)
      this.pitch = 0.07 * Math.sin(this.time * 0.7)
      return true
    }
    if (!this.held) {
      const pull = 1 - Math.exp(-seconds * 7)
      this.offset += (this.rest.yaw - this.offset) * pull
      this.pitch += (this.rest.pitch - this.pitch) * pull
    }
    this.yaw = home + softLimit(this.offset)
    return (
      this.held ||
      Math.abs(this.offset - this.rest.yaw) > STILL ||
      Math.abs(this.pitch - this.rest.pitch) > STILL
    )
  }
}

/** 立牌：可以一直转，松手后带一点惯性 */
export class StandMotion implements PopMotion {
  yaw = -0.45
  pitch = 0
  idle: boolean
  private speed = 0
  private held = false
  private leaned = 0
  private target: number | null = null

  constructor(idle: boolean) {
    this.idle = idle
  }

  grab() {
    this.idle = false
    this.held = true
    this.speed = 0
    this.target = null
  }

  drag(dx: number) {
    if (!this.held) return
    const step = dx * RADIANS_PER_PIXEL
    this.yaw += step
    this.speed = step * 60
  }

  release() {
    this.held = false
  }

  turn(direction: 1 | -1) {
    this.idle = false
    this.speed = 0
    this.target = (this.target ?? this.yaw) + direction * (Math.PI / 6)
  }

  lean(yaw: number) {
    this.idle = false
    this.yaw += yaw - this.leaned
    this.leaned = yaw
  }

  tick(seconds: number) {
    if (this.idle) {
      this.yaw += seconds * 0.45
      return true
    }
    if (this.held) {
      // 按住不动一会儿再松手，不应该继续转
      this.speed *= Math.exp(-seconds * 12)
      return true
    }
    if (this.target !== null) {
      this.yaw += (this.target - this.yaw) * (1 - Math.exp(-seconds * 9))
      if (Math.abs(this.target - this.yaw) > STILL) return true
      this.target = null
      return false
    }
    this.yaw += this.speed * seconds
    this.speed *= Math.exp(-seconds * 3)
    if (Math.abs(this.speed) > 0.02) return true
    this.speed = 0
    return false
  }
}
