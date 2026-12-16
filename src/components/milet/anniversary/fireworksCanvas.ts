// 第四章照片烟花的画布渲染。
// 每颗星点按“空气阻力 + 重力”的解析式运动：任意时刻的位置都能直接算出来，
// 所以暂停、切走标签页再回来都能和 CSS 动画（照片显影、终章数字、礼炮）对齐，帧率高低也不影响形状。
// 只在客户端、放映开始的那一刻使用，服务端渲染不会走到这里。
import { seededRandom } from './anniversaryDisplay'

export type Rgb = readonly [number, number, number]

/** 一颗星点（烟花的发光颗粒）。坐标是画布 CSS 像素，时间是从放映开始算的秒数。 */
export interface FireworkStar {
  x: number
  y: number
  t: number
  vx: number
  vy: number
  /** 空气阻力系数（1/s），越大减速越快 */
  k: number
  /** 重力（px/s²） */
  g: number
  /** 风（px/s），让烟和下垂的星点微微偏向一侧 */
  wind: number
  life: number
  color: number
  /** 变色：生命走到 at（0~1）时换成另一种颜色 */
  shift?: { at: number; color: number }
  /** 光晕半径（px） */
  size: number
  /** 拖尾长度（秒），0 表示没有拖尾 */
  tail: number
  width: number
  /** 从生命的哪一段开始闪烁（0~1），1 表示不闪 */
  glitter: number
  seed: number
}

/** 升空的礼花弹：减速上升，到最高点时炸开。 */
export interface FireworkRocket {
  x0: number
  y0: number
  x1: number
  y1: number
  t: number
  dur: number
  color: number
  seed: number
}

/** 光源：炸开瞬间的闪光、照亮天空的余光，以及水面倒影。 */
export interface FireworkLight {
  x: number
  y: number
  t: number
  size: number
  color: number
  strength: number
  /** 衰减时间常数（秒） */
  decay: number
}

export interface FireworkSmoke {
  x: number
  y: number
  t: number
  size: number
  life: number
}

export interface FireworksLayer {
  stars: FireworkStar[]
  rockets: FireworkRocket[]
}

export interface FireworksScene {
  /** 舞台上方的一层：照片烟花与终章，叠在照片之上 */
  front: FireworksLayer
  flashes: FireworkLight[]
  /** 背景天空的一层：远处的小烟花，整体更暗 */
  far: FireworksLayer
  lights: FireworkLight[]
  smokes: FireworkSmoke[]
  water: { top: number; height: number } | null
  /** 最后一颗星点熄灭的时间 */
  end: number
}

export type ShellKind = 'chrysanthemum' | 'peony' | 'pistil' | 'crackle' | 'kamuro'

export interface ShellOptions {
  kind: ShellKind
  x: number
  y: number
  t: number
  radius: number
  color: number
  /** 芯、变色、终章内圈用的第二种颜色 */
  accent: number
  /** 闪烁碎星的颜色 */
  sparkle: number
  count: number
  scale: number
  seed: number
  far?: boolean
}

export interface RocketOptions {
  x: number
  y: number
  fromY: number
  t: number
  dur: number
  color: number
  scale: number
  seed: number
  far?: boolean
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

export function createFireworksScene(water: FireworksScene['water']): FireworksScene {
  return {
    front: { stars: [], rockets: [] },
    flashes: [],
    far: { stars: [], rockets: [] },
    lights: [],
    smokes: [],
    water,
    end: 0,
  }
}

function pushStar(scene: FireworksScene, layer: FireworksLayer, star: FireworkStar) {
  layer.stars.push(star)
  scene.end = Math.max(scene.end, star.t + star.life)
}

/** 星点在 t 时刻的位置：v' = -k·v + g 的解析解。 */
function starX(star: FireworkStar, dt: number, decay: number) {
  return star.x + (star.vx * (1 - decay)) / star.k + star.wind * dt
}

function starY(star: FireworkStar, dt: number, decay: number) {
  const terminal = star.g / star.k
  return star.y + ((star.vy - terminal) * (1 - decay)) / star.k + terminal * dt
}

/** 礼花弹的位置：越接近最高点越慢，到顶时速度归零，左右带一点摆动。 */
export function rocketPosition(rocket: FireworkRocket, t: number) {
  const u = Math.max(0, Math.min(1, (t - rocket.t) / rocket.dur))
  const eased = 1 - (1 - u) * (1 - u)
  const sway = Math.sin(u * Math.PI * 2.2 + rocket.seed) * 1.6 * (1 - u)
  return {
    x: rocket.x0 + (rocket.x1 - rocket.x0) * eased + sway,
    y: rocket.y0 + (rocket.y1 - rocket.y0) * eased,
  }
}

export function addRocket(scene: FireworksScene, options: RocketOptions) {
  const layer = options.far ? scene.far : scene.front
  const next = seededRandom(options.seed)
  const s = options.scale
  const rocket: FireworkRocket = {
    x0: options.x + (next() - 0.5) * 36 * s,
    y0: Math.max(options.fromY, options.y + 80 * s),
    x1: options.x,
    y1: options.y,
    t: options.t,
    dur: options.dur,
    color: options.color,
    seed: options.seed,
  }
  layer.rockets.push(rocket)
  // 上升途中洒落的火星
  const count = options.far ? 4 : 11
  for (let k = 0; k < count; k += 1) {
    const born = options.t + options.dur * (0.04 + (0.82 * (k + next())) / count)
    const at = rocketPosition(rocket, born)
    pushStar(scene, layer, {
      x: at.x,
      y: at.y,
      t: born,
      vx: (next() - 0.5) * 46 * s,
      vy: (12 + next() * 48) * s,
      k: 2.6,
      g: 190 * s,
      wind: 0,
      life: 0.28 + next() * 0.32,
      color: options.color,
      size: (options.far ? 1.3 : 1.7) * s,
      tail: 0.06,
      width: 0.9,
      glitter: 0,
      seed: options.seed * 31 + k,
    })
  }
}

/**
 * 一层球形星点。真实的礼花弹炸开是一个球，投影到屏幕上边缘密、中间疏；
 * 这里用黄金角螺旋在球面上均匀取点，再带一点抖动，避免整齐得像图标。
 */
function sphere(
  scene: FireworksScene,
  layer: FireworksLayer,
  next: () => number,
  center: { x: number; y: number; t: number },
  count: number,
  radius: number,
  star: Omit<FireworkStar, 'x' | 'y' | 't' | 'vx' | 'vy' | 'seed'>,
  seedBase: number,
) {
  const spin = next() * Math.PI * 2
  for (let i = 0; i < count; i += 1) {
    const z = 1 - (2 * (i + 0.5)) / count
    const ring = Math.sqrt(Math.max(0, 1 - z * z))
    const phi = spin + i * GOLDEN_ANGLE + (next() - 0.5) * 0.18
    const speed = radius * star.k * (0.93 + next() * 0.12)
    pushStar(scene, layer, {
      ...star,
      x: center.x,
      y: center.y,
      t: center.t,
      vx: Math.cos(phi) * ring * speed,
      vy: Math.sin(phi) * ring * speed,
      life: star.life * (0.9 + next() * 0.2),
      seed: seedBase + i,
    })
  }
}

/** 星点熄灭处的碎星：几颗白点在原地噼啪闪几下。 */
function crackles(
  scene: FireworksScene,
  layer: FireworksLayer,
  next: () => number,
  points: Array<{ x: number; y: number; t: number }>,
  color: number,
  scale: number,
  seedBase: number,
) {
  points.forEach((point, index) => {
    pushStar(scene, layer, {
      x: point.x + (next() - 0.5) * 14 * scale,
      y: point.y + (next() - 0.5) * 14 * scale,
      t: point.t,
      vx: (next() - 0.5) * 24 * scale,
      vy: (next() - 0.5) * 24 * scale,
      k: 4,
      g: 30 * scale,
      wind: 0,
      life: 0.12 + next() * 0.12,
      color,
      size: 2.3 * scale,
      tail: 0,
      width: 0,
      glitter: 0,
      seed: seedBase + index,
    })
  })
}

function positionAt(star: FireworkStar, t: number) {
  const dt = t - star.t
  const decay = Math.exp(-star.k * dt)
  return { x: starX(star, dt, decay), y: starY(star, dt, decay) }
}

export function addShell(scene: FireworksScene, options: ShellOptions) {
  const layer = options.far ? scene.far : scene.front
  const next = seededRandom(options.seed)
  const s = options.scale
  const r = options.radius
  const center = { x: options.x, y: options.y, t: options.t }
  const seedBase = options.seed * 1000
  const common = { wind: 5 * s, g: 70 * s, glitter: 1 }

  if (options.kind === 'chrysanthemum') {
    // 菊：带拖尾的星点，后半段闪烁
    sphere(
      scene,
      layer,
      next,
      center,
      options.count,
      r,
      {
        ...common,
        k: 3,
        life: 1.35,
        color: options.color,
        size: 3 * s,
        tail: 0.24,
        width: 1.2,
        glitter: 0.55,
      },
      seedBase,
    )
  } else if (options.kind === 'peony') {
    // 牡丹：几乎没有拖尾的亮点，中途变色
    sphere(
      scene,
      layer,
      next,
      center,
      options.count,
      r,
      {
        ...common,
        k: 3.2,
        life: 1.2,
        color: options.color,
        shift: { at: 0.5, color: options.accent },
        size: 3.4 * s,
        tail: 0.07,
        width: 1.6,
      },
      seedBase,
    )
  } else if (options.kind === 'pistil') {
    // 芯入菊：外圈照片色，内圈一层更小的芯
    sphere(
      scene,
      layer,
      next,
      center,
      Math.round(options.count * 0.78),
      r,
      {
        ...common,
        k: 3,
        life: 1.3,
        color: options.color,
        size: 3 * s,
        tail: 0.22,
        width: 1.2,
        glitter: 0.6,
      },
      seedBase,
    )
    sphere(
      scene,
      layer,
      next,
      center,
      Math.round(options.count * 0.36),
      r * 0.46,
      {
        ...common,
        k: 3.6,
        life: 0.95,
        color: options.accent,
        size: 2.6 * s,
        tail: 0.16,
        width: 1.1,
      },
      seedBase + 500,
    )
  } else if (options.kind === 'crackle') {
    // 千轮：星点很快熄灭，熄灭处噼啪闪出碎星
    const start = layer.stars.length
    sphere(
      scene,
      layer,
      next,
      center,
      options.count,
      r,
      { ...common, k: 3.2, life: 0.9, color: options.color, size: 2.8 * s, tail: 0.14, width: 1.1 },
      seedBase,
    )
    const points: Array<{ x: number; y: number; t: number }> = []
    layer.stars.slice(start).forEach((star, index) => {
      if (index % 2 && options.far) return
      const end = star.t + star.life * 0.92
      const at = positionAt(star, end)
      points.push({ ...at, t: end + next() * 0.3 }, { ...at, t: end + 0.05 + next() * 0.3 })
    })
    crackles(scene, layer, next, points, options.sparkle, s, seedBase + 700)
  } else {
    // 终章冠菊：金色长拖尾慢慢垂下，拖尾上闪着碎金；内圈一层薰衣草色的芯；后半段四处噼啪闪光
    const start = layer.stars.length
    sphere(
      scene,
      layer,
      next,
      center,
      options.count,
      r,
      {
        ...common,
        k: 1.35,
        g: 95 * s,
        life: 3.55,
        color: options.color,
        size: 3 * s,
        tail: 0.85,
        width: 1.5,
        glitter: 0.35,
      },
      seedBase,
    )
    const outer = layer.stars.slice(start)
    if (!outer.length) return
    sphere(
      scene,
      layer,
      next,
      { ...center, t: center.t + 0.06 },
      Math.round(options.count * 0.36),
      r * 0.6,
      {
        ...common,
        k: 2.6,
        life: 1.55,
        color: options.accent,
        size: 2.8 * s,
        tail: 0.2,
        width: 1.2,
        glitter: 0.7,
      },
      seedBase + 500,
    )
    const points = Array.from({ length: Math.round(options.count * 0.3) }, () => {
      const star = outer[Math.floor(next() * outer.length)]
      const t = center.t + 1.5 + next() * 1.7
      return { ...positionAt(star, t), t }
    })
    crackles(scene, layer, next, points, options.sparkle, s, seedBase + 700)
  }

  const isFinale = options.kind === 'kamuro'
  if (!options.far) {
    scene.flashes.push({
      x: center.x,
      y: center.y,
      t: center.t,
      size: r * (isFinale ? 1.1 : 1.3),
      color: options.color,
      strength: 1,
      decay: isFinale ? 0.12 : 0.08,
    })
    const smoke = {
      x: center.x,
      y: center.y + r * 0.1,
      t: center.t + 0.15,
      size: r * 1.7,
      life: isFinale ? 4.1 : 3.4,
    }
    scene.smokes.push(smoke)
    scene.end = Math.max(scene.end, smoke.t + smoke.life)
  }
  scene.lights.push({
    x: center.x,
    y: center.y,
    t: center.t,
    size: r * (isFinale ? 4.6 : 4.2),
    color: options.color,
    strength: options.far ? 0.08 : isFinale ? 0.5 : 0.2,
    decay: isFinale ? 0.65 : 0.32,
  })
}

// ---------- 绘制 ----------

export interface FireworksRenderer {
  draw(t: number): void
}

function hash(a: number, b: number) {
  const value = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return value - Math.floor(value)
}

function rgba([r, g, b]: Rgb, alpha: number) {
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return [0, 1, 2].map((i) => Math.round(from[i] + (to[i] - from[i]) * amount)) as unknown as Rgb
}

function sprite(stops: Array<[number, string]>) {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  return canvas
}

/** 把 CSS 颜色（色板变量的值）解析成 RGB；借画布规范化，任何合法写法都能读。 */
export function parseCssColor(value: string, fallback: Rgb): Rgb {
  if (typeof document === 'undefined') return fallback
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx || !value) return fallback
  ctx.fillStyle = '#000'
  ctx.fillStyle = value
  const normalized = String(ctx.fillStyle)
  const hex = normalized.match(/^#([0-9a-f]{6})$/i)
  if (hex) {
    const n = Number.parseInt(hex[1], 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  const channels = normalized.match(/rgba?\(([^)]+)\)/)
  if (channels) {
    const [r, g, b] = channels[1].split(',').map((part) => Number.parseFloat(part))
    if ([r, g, b].every(Number.isFinite)) return [r, g, b]
  }
  return fallback
}

function prepareCanvas(canvas: HTMLCanvasElement, width: number, height: number, dpr: number) {
  canvas.width = Math.max(1, Math.round(width * dpr))
  canvas.height = Math.max(1, Math.round(height * dpr))
  const ctx = canvas.getContext('2d')
  if (ctx) ctx.lineCap = 'round'
  return ctx
}

export function createFireworksRenderer(options: {
  front: HTMLCanvasElement
  sky: HTMLCanvasElement
  scene: FireworksScene
  colors: Rgb[]
  /** 星点刚炸开时的白热色、烟的颜色 */
  hot: Rgb
  smoke: Rgb
  width: number
  height: number
  frontDpr: number
  skyDpr: number
}): FireworksRenderer | null {
  const { scene, colors, width, height, frontDpr, skyDpr } = options
  const front = prepareCanvas(options.front, width, height, frontDpr)
  const sky = prepareCanvas(options.sky, width, height, skyDpr)
  if (!front || !sky) return null

  const strokes = colors.map((color) => rgba(color, 1))
  const starSprites = colors.map((color) =>
    sprite([
      [0, rgba(options.hot, 1)],
      [0.1, rgba(mix(color, options.hot, 0.55), 1)],
      [0.24, rgba(color, 0.72)],
      [0.5, rgba(color, 0.16)],
      [1, rgba(color, 0)],
    ]),
  )
  const hotSprite = sprite([
    [0, rgba(options.hot, 1)],
    [0.3, rgba(options.hot, 0.55)],
    [1, rgba(options.hot, 0)],
  ])
  const glowSprites = colors.map((color) =>
    sprite([
      [0, rgba(color, 0.9)],
      [0.25, rgba(color, 0.42)],
      [0.6, rgba(color, 0.1)],
      [1, rgba(color, 0)],
    ]),
  )
  const smokeSprite = sprite([
    [0, rgba(options.smoke, 0.9)],
    [0.4, rgba(options.smoke, 0.45)],
    [0.75, rgba(options.smoke, 0.12)],
    [1, rgba(options.smoke, 0)],
  ])

  let cleared = false

  function clear(ctx: CanvasRenderingContext2D, dpr: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  function lightLevel(light: FireworkLight, t: number) {
    const dt = t - light.t
    if (dt < 0 || dt > light.decay * 7) return 0
    return dt < 0.03 ? dt / 0.03 : Math.exp(-(dt - 0.03) / light.decay)
  }

  /** 画一层星点：拖尾按颜色、透明度和粗细分桶后一次描边，星点本身用预先画好的光晕贴图。 */
  function drawLayer(
    ctx: CanvasRenderingContext2D,
    layer: FireworksLayer,
    t: number,
    alphaScale: number,
  ) {
    const paths = new Map<number, Path2D>()
    const segment = (
      color: number,
      alpha: number,
      lineWidth: number,
      x1: number,
      y1: number,
      x2: number,
      y2: number,
    ) => {
      const level = Math.min(11, Math.floor(alpha * 12))
      if (level <= 0) return
      const key = (color * 16 + level) * 16 + Math.max(1, Math.min(15, Math.round(lineWidth * 4)))
      let path = paths.get(key)
      if (!path) {
        path = new Path2D()
        paths.set(key, path)
      }
      path.moveTo(x1, y1)
      path.lineTo(x2, y2)
    }

    for (const rocket of layer.rockets) {
      const dt = t - rocket.t
      if (dt < 0 || dt > rocket.dur) continue
      const head = rocketPosition(rocket, t)
      let prev = head
      for (let j = 1; j <= 4; j += 1) {
        const at = rocketPosition(rocket, Math.max(rocket.t, t - (0.13 * j) / 4))
        const fade = 1 - (j - 0.5) / 4
        segment(
          rocket.color,
          0.9 * fade * fade,
          1.6 * (0.5 + 0.5 * fade),
          prev.x,
          prev.y,
          at.x,
          at.y,
        )
        prev = at
      }
      const flicker = 0.7 + 0.3 * hash(rocket.seed, Math.floor(t * 30))
      ctx.globalAlpha = flicker * alphaScale
      ctx.drawImage(starSprites[rocket.color], head.x - 7, head.y - 7, 14, 14)
      ctx.globalAlpha = 0.6 * flicker * alphaScale
      ctx.drawImage(hotSprite, head.x - 3, head.y - 3, 6, 6)
    }

    for (const star of layer.stars) {
      const dt = t - star.t
      if (dt < 0 || dt > star.life) continue
      const u = dt / star.life
      let alpha = Math.min(1, dt / 0.05) * (u < 0.55 ? 1 : Math.pow(1 - (u - 0.55) / 0.45, 1.5))
      if (u >= star.glitter) alpha *= hash(star.seed, Math.floor(t * 24)) > 0.42 ? 1 : 0.14
      if (alpha <= 0.01) continue
      const color = star.shift && u >= star.shift.at ? star.shift.color : star.color
      const decay = Math.exp(-star.k * dt)
      const hx = starX(star, dt, decay)
      const hy = starY(star, dt, decay)

      if (star.tail > 0) {
        const steps = star.tail > 0.3 ? 7 : star.tail > 0.1 ? 4 : 2
        let px = hx
        let py = hy
        for (let j = 1; j <= steps; j += 1) {
          const tj = Math.max(star.t, t - (star.tail * j) / steps)
          const dj = tj - star.t
          const dk = Math.exp(-star.k * dj)
          const qx = starX(star, dj, dk)
          const qy = starY(star, dj, dk)
          const fade = 1 - (j - 0.5) / steps
          let segmentAlpha = alpha * fade * fade * 0.85
          // 长拖尾（冠菊）上的碎金一闪一闪
          if (star.tail > 0.3)
            segmentAlpha *= 0.45 + 0.55 * hash(star.seed + j * 7, Math.floor(t * 18))
          segment(color, segmentAlpha, star.width * (0.45 + 0.55 * fade), px, py, qx, qy)
          px = qx
          py = qy
          if (tj <= star.t) break
        }
      }

      const radius = star.size * (1 - 0.35 * u) * 2
      ctx.globalAlpha = alpha * alphaScale
      ctx.drawImage(starSprites[color], hx - radius, hy - radius, radius * 2, radius * 2)
      // 刚炸开的一瞬间是白热的
      if (u < 0.12) {
        ctx.globalAlpha = alpha * alphaScale * (1 - u / 0.12) * 0.8
        ctx.drawImage(hotSprite, hx - radius * 0.8, hy - radius * 0.8, radius * 1.6, radius * 1.6)
      }
    }

    paths.forEach((path, key) => {
      const lineWidth = (key & 15) / 4
      const level = (key >> 4) & 15
      const color = key >> 8
      ctx.globalAlpha = ((level + 0.5) / 12) * alphaScale
      ctx.strokeStyle = strokes[color]
      ctx.lineWidth = lineWidth
      ctx.stroke(path)
    })
    ctx.globalAlpha = 1
  }

  function drawFlashes(ctx: CanvasRenderingContext2D, t: number) {
    for (const flash of scene.flashes) {
      const dt = t - flash.t
      if (dt < 0 || dt > 0.6) continue
      const level = dt < 0.025 ? dt / 0.025 : Math.exp(-(dt - 0.025) / flash.decay)
      const size = flash.size * (0.55 + 0.45 * Math.min(1, dt / 0.06))
      ctx.globalAlpha = level * 0.85
      ctx.drawImage(glowSprites[flash.color], flash.x - size / 2, flash.y - size / 2, size, size)
      ctx.globalAlpha = level
      const core = size * 0.32
      ctx.drawImage(hotSprite, flash.x - core / 2, flash.y - core / 2, core, core)
    }
    ctx.globalAlpha = 1
  }

  function drawSky(t: number) {
    // 烟：炸开后留下的淡淡烟团，被之后的闪光照亮
    sky.globalCompositeOperation = 'source-over'
    for (const smoke of scene.smokes) {
      const dt = t - smoke.t
      if (dt < 0 || dt > smoke.life) continue
      const u = dt / smoke.life
      const size = smoke.size * (0.6 + 0.7 * u)
      sky.globalAlpha = 0.06 * Math.min(1, dt / 0.4) * Math.pow(1 - u, 1.5)
      sky.drawImage(
        smokeSprite,
        smoke.x + 6 * dt - size / 2,
        smoke.y - 3 * dt - size / 2,
        size,
        size,
      )
    }

    sky.globalCompositeOperation = 'lighter'
    for (const light of scene.lights) {
      const level = lightLevel(light, t)
      if (level <= 0.005) continue
      sky.globalAlpha = level * light.strength
      sky.drawImage(
        glowSprites[light.color],
        light.x - light.size / 2,
        light.y - light.size / 2,
        light.size,
        light.size,
      )
    }

    drawLayer(sky, scene.far, t, 0.55)

    // 水面倒影：每个光源在正下方的水面上碎成一串横向光纹，越靠近岸边越宽
    const water = scene.water
    if (water && water.height > 4) {
      sky.save()
      sky.beginPath()
      sky.rect(0, water.top, width, water.height)
      sky.clip()
      scene.lights.forEach((light, index) => {
        const level = lightLevel(light, t)
        if (level <= 0.01) return
        const spread = Math.max(0.5, Math.min(1.6, light.size / 520))
        const columnWidth = Math.max(40, light.size * 0.16)
        sky.globalAlpha = Math.min(1, level * light.strength * 1.6)
        sky.drawImage(
          glowSprites[light.color],
          light.x - columnWidth / 2,
          water.top - water.height * 0.15,
          columnWidth,
          water.height * 1.3,
        )
        const next = seededRandom(9000 + index)
        for (let j = 0; j < 9; j += 1) {
          const depth = (j + next()) / 9
          const y = water.top + water.height * (0.06 + depth * 0.88)
          const streak = (18 + next() * 46) * (0.7 + depth * 0.9) * spread
          const dx = (next() - 0.5) * (10 + depth * 34) * spread
          const shimmer = 0.55 + 0.45 * Math.sin(t * 7 + next() * Math.PI * 2)
          sky.globalAlpha = Math.min(1, level * light.strength * 3.2 * (1 - depth * 0.45) * shimmer)
          sky.drawImage(glowSprites[light.color], light.x + dx - streak / 2, y - 1.6, streak, 3.2)
        }
      })
      sky.restore()
    }
    sky.globalAlpha = 1
  }

  return {
    draw(t: number) {
      if (t > scene.end + 0.2) {
        if (!cleared) {
          clear(front, frontDpr)
          clear(sky, skyDpr)
          cleared = true
        }
        return
      }
      cleared = false
      clear(front, frontDpr)
      front.globalCompositeOperation = 'lighter'
      drawLayer(front, scene.front, t, 1)
      drawFlashes(front, t)
      clear(sky, skyDpr)
      drawSky(t)
    },
  }
}
