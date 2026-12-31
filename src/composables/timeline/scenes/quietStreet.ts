import {
  cloud,
  css,
  glow,
  mix,
  random,
  rgb,
  ridge,
  sprite,
  verticalGradient,
  type Rgb,
} from './kit'
import { hazeIndex, NEAR, roadFill, scuff, strip, trail } from './road'
import { brush, cloudLine, hatch, pen, rays, type Point } from './sketch'
import type { SceneDefinition } from './types'

type Ctx = CanvasRenderingContext2D
type Spot = Point & { scale: number }

/** 轨道和电车的横向位置，以半个路宽计 */
const TRACK = 2.2
const TRAIN = { inner: 1.72, outer: 2.7, car: 3.7, cars: 2, roof: 0.96 }
/** 电车每隔多远一班 */
const HEADWAY = 27
/** 电车和我们同向，我们走 1 的时候它比我们多走这么多：从身边超过去，开向远处 */
const TRAM_LEAD = 1.5
/** 平交道每隔多远一处，路口有多宽 */
const CROSSING = { step: 13, length: 1.05 }

/**
 * 默认背景：电车经过的小城街道。左边是隔着空地的住家和小店，右边沿路是电车轨道，
 * 房子只占一边，天空是敞开的。都是哪里都有的日常景色，不画某个时期特有的东西；
 * 颜色以阶段的底色为主，换成任何配色都协调。
 */
export const quietStreet: SceneDefinition = {
  shape: { horizon: 0.44, halfWidth: 0.31, bend: 2.1, wavelength: 46 },
  create(road, tones) {
    const { width, height, horizonY, ground } = road
    const { dark, top, middle, bottom, tone } = tones
    const white = tone([1, 1, 1])
    // 深色阶段挂的是月亮，光晕用强调色并压暗一些，月面才显得出来
    const sun = tone(mix(dark ? tones.axis : rgb('#ffefc4'), middle, dark ? 0.6 : 0.12))
    const ink = tones.pen
    const pens = tones.pens(middle)
    /** 同一种颜色从近到远；amount 是材质本身的颜色占多少，其余来自阶段的底色 */
    const shades = (hex: string, amount: number, base = bottom) =>
      tones.ramp(mix(base, rgb(hex), amount), middle)
    const tiles = ['#6f8896', '#8a8f98', '#7b8c86'].map((hex) => shades(hex, dark ? 0.35 : 0.62))
    const plaster = ['#efe6d6', '#e3e6e4', '#ecdccb'].map((hex) => shades(hex, dark ? 0.12 : 0.6))
    const gable = ['#dcd2c2', '#cfd6d6', '#dccbb9'].map((hex) => shades(hex, dark ? 0.06 : 0.6))
    const timber = shades('#bfa68e', dark ? 0.2 : 0.5)
    const block = shades('#bfc3bf', dark ? 0.2 : 0.65)
    const glass = shades('#a9c3cf', dark ? 0.2 : 0.55, middle)
    const lamp = tones.ramp(mix(rgb('#ffdf9e'), middle, dark ? 0.1 : 0.42), middle)
    const cloths = [
      shades('#3f6f8f', 0.7),
      shades('#b5655a', 0.6),
      tones.ramp(mix(tones.axis, bottom, 0.3), middle),
    ]
    const steel = shades('#8d979b', 0.6)
    // 深色阶段车身压暗，亮着的车窗才跳得出来
    const body = tones.ramp(
      mix(mix(tones.axis, bottom, dark ? 0.68 : 0.25), white, dark ? 0 : 0.2),
      middle,
    )
    const cream = shades('#f6eeda', dark ? 0.22 : 0.8)
    const under = shades('#7d8588', dark ? 0.12 : 0.5)
    const signal = tones.ramp(mix(rgb('#d9604f'), bottom, 0.1), middle)
    const orange = shades('#e3a67c', dark ? 0.5 : 0.7)

    /** 一团枝叶：先铺叶子，再点花，最后绕着勾一圈 */
    const foliage = (
      ctx: Ctx,
      haze: number,
      seed: number,
      shape: { x: number; y: number; rx: number; ry: number; leaves: number; size: number },
      petals: { color: string; count: number; size: number } | null,
    ) => {
      const { x, y, rx, ry, leaves, size } = shape
      const shade = (color: Rgb) => css(tone(mix(color, middle, haze)))
      const line = css(tones.line(mix(ink, middle, 0.08 + haze * 0.7)), 0.85)
      const leaf = mix(bottom, rgb('#7fa287'), dark ? 0.35 : 0.7)
      ctx.lineCap = 'round'
      for (let index = 0; index < leaves; index += 1) {
        const key = seed * 50 + index
        const angle = random(key) * Math.PI * 2
        const spread = Math.sqrt(random(key + 9))
        ctx.fillStyle = shade(index % 3 ? leaf : mix(leaf, white, 0.3))
        ctx.beginPath()
        ctx.ellipse(
          x + Math.cos(angle) * spread * rx,
          y + Math.sin(angle) * spread * ry,
          size,
          size * 0.64,
          angle,
          0,
          7,
        )
        ctx.fill()
      }
      if (petals) {
        const petal = shade(mix(rgb(petals.color), bottom, dark ? 0.5 : 0.1))
        for (let index = 0; index < petals.count; index += 1) {
          ctx.fillStyle = petal
          ctx.beginPath()
          ctx.arc(
            x + (random(seed * 70 + index) - 0.5) * rx * 1.8,
            y + (random(seed * 80 + index) - 0.5) * ry * 1.6,
            petals.size,
            0,
            7,
          )
          ctx.fill()
          ctx.strokeStyle = line
          ctx.lineWidth = 1.4
          ctx.stroke()
        }
      }
      ctx.strokeStyle = line
      ctx.lineWidth = 1.8
      ctx.beginPath()
      const lobes = 16
      for (let index = 0; index < lobes; index += 1) {
        const angle = (index / lobes) * Math.PI * 2
        const edge = (turn: number, reach: number): [number, number] => [
          x + Math.cos(angle + turn) * (rx + size * reach),
          y + Math.sin(angle + turn) * (ry + size * reach * 0.8),
        ]
        ctx.moveTo(...edge(0, 0))
        ctx.quadraticCurveTo(...edge(0.16, 1.25), ...edge(0.36, 0.2))
      }
      ctx.stroke()
    }
    const HAZES = [0, 0.2, 0.4, 0.6, 0.8]
    /** 门口的盆栽 */
    const pots = HAZES.map((haze) =>
      ['#b9a5d8', '#f0b8b0', '#f4dc9a'].map((color, seed) =>
        sprite(120, 130, (ctx) => {
          foliage(
            ctx,
            haze,
            seed + 1,
            { x: 60, y: 54, rx: 36, ry: 33, leaves: 26, size: 11 },
            { color, count: 7, size: 8 },
          )
          ctx.fillStyle = css(
            tone(mix(mix(rgb('#c08a6c'), bottom, dark ? 0.6 : 0.25), middle, haze)),
          )
          ctx.beginPath()
          ctx.moveTo(36, 88)
          ctx.lineTo(84, 88)
          ctx.lineTo(77, 128)
          ctx.lineTo(43, 128)
          ctx.closePath()
          ctx.fill()
          ctx.lineWidth = 2.4
          ctx.stroke()
        }),
      ),
    )
    /** 轨道边的绣球花丛 */
    const bushes = HAZES.map((haze) =>
      ['#a9b4e0', '#c3a9da', '#e8b9c8'].map((color, seed) =>
        sprite(190, 120, (ctx) =>
          foliage(
            ctx,
            haze,
            seed + 5,
            { x: 95, y: 64, rx: 74, ry: 42, leaves: 60, size: 13 },
            { color, count: 11, size: 12 },
          ),
        ),
      ),
    )
    /** 空地上的树 */
    const trees = HAZES.map((haze) =>
      [1, 2].map((seed) =>
        sprite(230, 300, (ctx) => {
          ctx.lineCap = 'round'
          for (const [color, weight] of [
            [css(tones.line(mix(ink, middle, 0.08 + haze * 0.7)), 0.85), 17],
            [css(tone(mix(mix(rgb('#a98c74'), bottom, dark ? 0.6 : 0.3), middle, haze))), 12],
          ] as const) {
            ctx.strokeStyle = color
            ctx.lineWidth = weight
            ctx.beginPath()
            ctx.moveTo(113, 296)
            ctx.quadraticCurveTo(120, 240, 114, 170)
            ctx.moveTo(116, 236)
            ctx.quadraticCurveTo(128, 214, 150, 196)
            ctx.stroke()
          }
          const crown = { rx: 84, ry: 74, leaves: 110, size: 17 }
          foliage(ctx, haze, seed + 11, { x: 114, y: 112, ...crown }, null)
          foliage(
            ctx,
            haze,
            seed + 17,
            { x: 92 + seed * 14, y: 104, rx: 42, ry: 32, leaves: 16, size: 13 },
            null,
          )
        }),
      ),
    )
    /** 坐着的猫，侧面，头朝右 */
    const cats = Array.from({ length: 5 }, (_, depth) =>
      ['#fbf6ec', '#f0c89c'].map((hex) =>
        sprite(110, 110, (ctx) => {
          const haze = depth / 5
          ctx.fillStyle = css(
            tone(mix(mix(rgb(hex), bottom, dark ? 0.4 : 0.05), middle, haze * 0.7)),
          )
          ctx.strokeStyle = css(tones.line(mix(ink, middle, haze * 0.7)), 0.9)
          ctx.lineWidth = 3
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.beginPath()
          ctx.moveTo(30, 104)
          ctx.quadraticCurveTo(20, 66, 50, 48)
          ctx.quadraticCurveTo(52, 40, 52, 34)
          ctx.lineTo(54, 14)
          ctx.lineTo(66, 24)
          ctx.lineTo(76, 23)
          ctx.lineTo(88, 12)
          ctx.lineTo(90, 34)
          ctx.quadraticCurveTo(92, 52, 76, 56)
          ctx.quadraticCurveTo(82, 80, 80, 104)
          ctx.closePath()
          ctx.fill()
          ctx.stroke()
          // 尾巴垂在墙外，眯着眼
          ctx.beginPath()
          ctx.moveTo(32, 100)
          ctx.quadraticCurveTo(8, 104, 8, 84)
          ctx.quadraticCurveTo(8, 74, 15, 76)
          ctx.moveTo(64, 38)
          ctx.quadraticCurveTo(67, 41, 70, 38)
          ctx.moveTo(79, 38)
          ctx.quadraticCurveTo(82, 41, 85, 38)
          ctx.moveTo(66, 104)
          ctx.lineTo(66, 82)
          ctx.stroke()
        }),
      ),
    )
    /** 路面上的“止まれ”，画的时候按透视一条条贴上去 */
    const stop = sprite(120, 390, (ctx) => {
      ctx.fillStyle = css(white, 0.86)
      ctx.font = '900 118px "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ;['止', 'ま', 'れ'].forEach((letter, index) => ctx.fillText(letter, 60, 66 + index * 129))
    })

    const fill = (ctx: Ctx, points: readonly Point[], color: string) => {
      ctx.fillStyle = color
      ctx.beginPath()
      points.forEach((point) => ctx.lineTo(point.x, point.y))
      ctx.fill()
    }
    /** 手画的直线：略微弯，线头出一点格。只加进路径，由调用的地方统一描 */
    const rule = (ctx: Ctx, a: Spot, b: Spot, key: number, slip = 7) => {
      const drift = (random(key) - 0.5) * slip * (a.scale + b.scale)
      // 出格的长度按远近算，长线不会伸出去一大截
      const reach = Math.hypot(b.x - a.x, b.y - a.y) || 1
      const over = Math.min(0.03, ((3 + 9 * random(key + 3)) * a.scale) / reach)
      ctx.moveTo(a.x - (b.x - a.x) * over, a.y - (b.y - a.y) * over)
      ctx.quadraticCurveTo(
        (a.x + b.x) / 2 + drift * 0.4,
        (a.y + b.y) / 2 + drift,
        b.x + (b.x - a.x) * over,
        b.y + (b.y - a.y) * over,
      )
    }

    return {
      back(ctx) {
        ctx.fillStyle = verticalGradient(ctx, 0, horizonY, [
          [0, css(top)],
          [0.7, css(middle)],
          [1, css(tone(mix(middle, sun, 0.7)))],
        ])
        ctx.fillRect(0, 0, width, horizonY + 1)
        brush(ctx, { x: 0, y: 0, width, height: horizonY }, [white, tone(mix(top, bottom, 0.8))], {
          count: 40,
          alpha: 0.2,
        })

        // 刚升起来的太阳，光一圈圈传开，像回声
        const center = { x: width * 0.72, y: horizonY - height * 0.075 }
        const radius = height * 0.034
        glow(ctx, center.x, center.y, width * 0.42, sun, dark ? 0.55 : 0.95)
        ctx.fillStyle = css(white)
        ctx.beginPath()
        ctx.arc(center.x, center.y, radius, 0, 7)
        ctx.fill()
        const ring = (size: number, from: number, to: number) =>
          Array.from({ length: 41 }, (_, step) => {
            const angle = Math.PI * (from + ((to - from) * step) / 40)
            return { x: center.x + Math.cos(angle) * size, y: center.y + Math.sin(angle) * size }
          })
        pen(ctx, ring(radius, 0, 2.05), { color: css(ink, 0.75), width: 2.4, seed: 3 })
        rays(ctx, center, radius * 1.4, radius * 2, { color: css(ink, 0.6), width: 1.8, count: 15 })
        for (let echo = 0; echo < 5; echo += 1) {
          pen(ctx, ring(radius * (3 + echo * 1.75 + echo * echo * 0.2), 0.94, 2.06), {
            color: css(ink, 0.42 - echo * 0.06),
            width: 2.2 - echo * 0.2,
            wobble: 3.4,
            seed: echo * 7 + 2,
          })
        }

        for (const [x, y, size, key] of [
          [0.2, 0.3, 0.3, 4],
          [0.5, 0.16, 0.2, 9],
          [0.02, 0.62, 0.24, 15],
        ]) {
          cloud(ctx, width * x, horizonY * y, width * size * 0.62, white, 0.5, key)
          cloudLine(ctx, width * x, horizonY * y + height * 0.02, width * size, {
            color: css(ink, 0.55),
            seed: key,
          })
        }

        // 远山
        for (const [index, [size, tint, peaks, seed]] of [
          [0.15, 0.3, 2.6, 41],
          [0.095, 0.6, 3.4, 58],
        ].entries()) {
          const outlines = ridge(ctx, {
            width,
            base: horizonY + 1,
            height: height * size,
            peaks,
            seed,
            fill: css(tone(mix(middle, mix(bottom, rgb('#8fa9a4'), dark ? 0.2 : 0.5), tint))),
          })
          for (const outline of outlines) {
            pen(ctx, outline, { color: css(ink, 0.45 + index * 0.1), width: 2.1, seed: index + 5 })
            hatch(ctx, outline, {
              color: css(ink, 0.42),
              length: 13,
              seed: index + 21,
              amount: 0.4,
            })
          }
        }

        // 澡堂的烟囱，冒着一点烟
        const stack = {
          x: width * 0.3,
          y: horizonY - height * 0.15,
          w: Math.max(5, height * 0.011),
        }
        ctx.fillStyle = css(tone(mix(middle, mix(bottom, rgb('#b08d80'), 0.5), 0.75)))
        ctx.beginPath()
        ctx.moveTo(stack.x - stack.w, horizonY)
        ctx.lineTo(stack.x - stack.w * 0.62, stack.y)
        ctx.lineTo(stack.x + stack.w * 0.62, stack.y)
        ctx.lineTo(stack.x + stack.w, horizonY)
        ctx.fill()
        for (const side of [-1, 1]) {
          pen(
            ctx,
            [
              { x: stack.x + side * stack.w, y: horizonY },
              { x: stack.x + side * stack.w * 0.62, y: stack.y - 2 },
            ],
            { color: css(ink, 0.7), width: 1.9, wobble: 1.4, seed: 12 + side },
          )
        }
        pen(
          ctx,
          Array.from({ length: 26 }, (_, step) => ({
            x: stack.x + step * 2.6 + Math.sin(step * 0.55) * 7,
            y: stack.y - 6 - step * 1.7 - Math.cos(step * 0.55) * 5,
          })),
          { color: css(ink, 0.42), width: 1.9, seed: 8 },
        )

        // 地平线上一片低矮的屋顶
        for (const [layer, tint] of [0.42, 0.7].entries()) {
          const unit = Math.max(26, width * 0.052) * (1 + layer * 0.35)
          const color = css(tone(mix(middle, mix(bottom, rgb('#7c919b'), 0.5), tint)))
          const wallColor = css(tone(mix(middle, mix(bottom, rgb('#e6dccd'), 0.5), tint)))
          for (let index = -1; index * unit < width + unit; index += 1) {
            const key = index + layer * 70
            const x = index * unit + unit * 0.2 * random(key + 5)
            const w = unit * (0.72 + 0.3 * random(key + 8))
            const h = height * (0.016 + 0.014 * random(key + 2)) * (1 + layer * 0.2)
            const roof = height * (0.013 + 0.008 * random(key + 11))
            ctx.fillStyle = wallColor
            ctx.fillRect(x, horizonY - h, w, h + 2)
            const eaves: Point[] = [
              { x: x - w * 0.08, y: horizonY - h },
              { x: x + w * 0.2, y: horizonY - h - roof },
              { x: x + w * 0.8, y: horizonY - h - roof },
              { x: x + w * 1.08, y: horizonY - h },
            ]
            fill(ctx, eaves, color)
            pen(ctx, [...eaves, eaves[0]], {
              color: css(ink, 0.5 + layer * 0.18),
              width: 1.7,
              wobble: 1.3,
              seed: (key + 90) % 40,
            })
          }
        }

        ctx.fillStyle = verticalGradient(ctx, horizonY, height, [
          [0, css(tone(mix(middle, bottom, 0.45)))],
          [0.3, css(tone(mix(middle, bottom, 0.8)))],
          [1, css(bottom)],
        ])
        ctx.fillRect(0, horizonY, width, ground)
        brush(
          ctx,
          { x: 0, y: horizonY + ground * 0.06, width, height: ground * 0.94 },
          [white, tone(mix(bottom, middle, 0.5))],
          { count: 36, alpha: 0.16, seed: 5 },
        )
      },
      way(ctx, view) {
        /** 路上的一个位置，lift 是离地高度，以视线的高度为 1 */
        const at = (depth: number, side: number, lift = 0): Spot => {
          const p = view.project(depth, side)
          return { x: p.x, y: p.y - ground * lift * p.scale, scale: p.scale }
        }
        /** fade 是把线调淡几级：瓦片、砖缝这些里面的细线比轮廓浅，文字滚过时不受干扰 */
        const penFor = (depth: number, weight = 2.6, fade = 0) => {
          const shade = Math.min(pens.length - 1, hazeIndex(depth, 7, pens.length) + fade)
          ctx.strokeStyle = pens[shade]
          ctx.lineWidth = Math.max(0.7, weight * Math.min(1.15, 1 / Math.max(0.8, depth) + 0.12))
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
        }

        // 路两边的草地、轨道的碎石和枕木
        const grass = tone(mix(bottom, rgb('#93b48e'), dark ? 0.22 : 0.56))
        const lawn = roadFill(ctx, road, tones, grass, mix(middle, bottom, dark ? 0.12 : 0.3))
        strip(ctx, view, -34, -1.3, lawn)
        strip(ctx, view, 1.3, 34, lawn)
        // 草地上一丛丛的草，近处的夹着小花
        const blades = new Path2D()
        const buds = new Path2D()
        view.along(0.24, 0.9, 7, (depth, index) => {
          const left = random(index + 70) < 0.3
          const reach = random(index + 80)
          const foot = at(depth, left ? -1.7 - 2.6 * reach : 3.05 + 5.5 * reach * reach)
          const h = ground * (0.045 + 0.04 * random(index + 90)) * foot.scale
          for (let blade = -2; blade <= 2; blade += 1) {
            const x = foot.x + blade * h * 0.2
            blades.moveTo(x, foot.y)
            blades.quadraticCurveTo(
              x,
              foot.y - h * 0.6,
              x + blade * h * 0.22,
              foot.y - h * (1 - 0.13 * Math.abs(blade)),
            )
          }
          if (index % 3 || depth > 5) return
          const size = Math.max(1, h * 0.12)
          buds.moveTo(foot.x + h * 0.5, foot.y - h * 0.95)
          buds.arc(foot.x + h * 0.5 - size, foot.y - h * 0.95, size, 0, 7)
          buds.moveTo(foot.x - h * 0.3, foot.y - h * 1.1)
          buds.arc(foot.x - h * 0.3 - size, foot.y - h * 1.1, size, 0, 7)
        })
        ctx.lineCap = 'round'
        ctx.lineWidth = 1.5
        ctx.strokeStyle = css(ink, 0.4)
        ctx.stroke(blades)
        ctx.fillStyle = css(tone(mix(rgb('#f4dc9a'), bottom, dark ? 0.5 : 0.1)))
        ctx.fill(buds)
        const gravel = tone(mix(bottom, rgb('#c9bba8'), dark ? 0.16 : 0.55))
        strip(ctx, view, TRACK - 0.62, TRACK + 0.62, roadFill(ctx, road, tones, gravel, middle))
        ctx.fillStyle = css(tone(mix(bottom, rgb('#a08a78'), dark ? 0.2 : 0.55)))
        ctx.beginPath()
        view.along(0.21, 0.9, 7, (depth, index) => {
          const slip = 0.03 * random(index + 7)
          const [a, b, c, d] = [
            at(depth, TRACK - 0.42 - slip),
            at(depth, TRACK + 0.42 + slip),
            at(depth + 0.085, TRACK + 0.42),
            at(depth + 0.085, TRACK - 0.42),
          ]
          ctx.moveTo(a.x, a.y)
          for (const p of [b, c, d]) ctx.lineTo(p.x, p.y)
        })
        ctx.fill()
        // 平交道：一条小路横穿过去
        view.along(CROSSING.step, -CROSSING.length, 20, (depth) => {
          const near = Math.max(0.6, depth)
          const end = depth + CROSSING.length
          if (end <= near) return
          const color = css(tone(mix(mix(bottom, rgb('#b5b6b4'), dark ? 0.1 : 0.45), middle, 0.2)))
          fill(ctx, [at(near, 1.2), at(near, 14), at(end, 14), at(end, 1.2)], color)
          penFor(near, 2.2, 1)
          ctx.beginPath()
          rule(ctx, at(near, 1.34), at(near, 5), 3)
          rule(ctx, at(end, 1.34), at(end, 5), 4)
          ctx.stroke()
        })
        for (const side of [TRACK - 0.25, TRACK + 0.25]) {
          strip(ctx, view, side - 0.036, side + 0.024, css(ink, 0.75))
          strip(ctx, view, side - 0.02, side + 0.024, steel[2])
        }

        // 路面：两侧是带盖板的水沟，白线外面走人
        strip(ctx, view, -1.32, 1.32, roadFill(ctx, road, tones, mix(bottom, white, 0.4), middle))
        const asphalt = tone(mix(mix(bottom, middle, 0.25), rgb('#aeb2b6'), dark ? 0.12 : 0.4))
        strip(ctx, view, -1.1, 1.1, roadFill(ctx, road, tones, asphalt, mix(middle, sun, 0.3)))
        scuff(ctx, view, css(ink, 0.26))
        for (const side of [-1, 1]) {
          trail(ctx, road, view, side * 1.1, { color: css(ink, 0.85), ticks: side * 0.04 })
          strip(ctx, view, side * 0.8 - 0.02, side * 0.8 + 0.02, css(white, 0.95))
        }
        penFor(1, 1.8, 2)
        ctx.beginPath()
        view.along(0.34, NEAR * 0.75, 5, (depth, index) => {
          for (const side of [-1, 1])
            rule(ctx, at(depth, side * 1.12), at(depth, side * 1.3), index, 2)
        })
        ctx.stroke()

        // 停止线和“止まれ”
        view.along(17, -2, 16, (depth) => {
          const row = (from: number, to: number, left: number, right: number) => {
            const near = Math.max(0.62, from)
            if (to <= near) return
            fill(
              ctx,
              [at(near, left), at(near, right), at(to, right), at(to, left)],
              css(white, 0.92),
            )
          }
          row(depth + 2.5, depth + 2.72, -0.76, -0.02)
          // 一条条贴上去，每条按两端的位置倾斜，弯道上也不会断开
          const rows = 30
          const slice = stop.height / rows
          for (let index = 0; index < rows; index += 1) {
            const from = depth + (2.1 * index) / rows
            if (from < 0.62) continue
            const a = at(from, -0.66)
            const b = at(from + 2.1 / rows, -0.66)
            const across = (at(from, -0.12).x - a.x + at(from + 2.1 / rows, -0.12).x - b.x) / 2
            ctx.save()
            ctx.transform(
              across / stop.width,
              0,
              (a.x - b.x) / slice,
              (a.y - b.y + 0.5) / slice,
              b.x,
              b.y,
            )
            const y = stop.height - slice * (index + 1)
            ctx.drawImage(stop, 0, y, stop.width, slice, 0, 0, stop.width, slice)
            ctx.restore()
          }
        })
        // 井盖，一圈圈的花纹
        view.along(7.3, 0.7, 9, (depth, index) => {
          const side = 0.3 + 0.2 * random(index + 40)
          penFor(depth, 2.2)
          for (const [ring, size] of [0.15, 0.105, 0.055].entries()) {
            ctx.beginPath()
            for (let step = 0; step <= 20; step += 1) {
              const angle = (step / 20) * Math.PI * 2
              const p = at(
                Math.max(0.6, depth + Math.sin(angle) * size * 0.6),
                side + Math.cos(angle) * size,
              )
              ctx.lineTo(p.x, p.y)
            }
            if (!ring) {
              ctx.fillStyle = css(tone(mix(asphalt, white, 0.35)), 0.7)
              ctx.fill()
            }
            ctx.stroke()
          }
        })

        /** 一栋房子：0 是带围墙的住家，1 是小店，2 是平房 */
        const house = (depth: number, side: number, key: number, kind: number, setback = 0) => {
          const length = 2.15 + 0.35 * random(key + 1)
          const inner = side * (setback || (kind === 0 ? 1.74 : 1.46))
          const outer = inner + side * 1.7
          const crown = inner + side * 0.85
          const eave = kind === 2 ? 0.76 : 1.14 + 0.1 * random(key + 3)
          const peak = eave + 0.3
          const near = Math.max(0.42, depth)
          const end = depth + length
          if (end <= near + 0.05) return
          const tint = hazeIndex(near, 7, 16)
          const material = Math.floor(random(key + 5) * 3)
          const detailed = near < 8
          /** 沿街立面上的位置，u 是 0（近）到 1（远），按整栋房子算，走近时窗户不会滑动 */
          const face = (u: number, lift: number) =>
            at(Math.max(near, depth + length * u), inner, lift)
          const panel = (u0: number, u1: number, low: number, high: number) => [
            face(u0, low),
            face(u1, low),
            face(u1, high),
            face(u0, high),
          ]
          const hidden = (u: number) => depth + length * u <= near

          // 朝向镜头的山墙
          const front = [
            at(near, inner),
            at(near, inner, eave),
            at(near, crown, peak),
            at(near, outer, eave),
            at(near, outer),
          ]
          fill(ctx, front, gable[material][tint])
          if (detailed) {
            penFor(near, 2.6)
            ctx.beginPath()
            rule(ctx, front[0], front[1], key + 11)
            rule(ctx, front[1], front[3], key + 12)
            rule(ctx, front[2], front[3], key + 13)
            // 墙角的暗面：几笔斜着的排线
            const corner = front[0]
            for (let stroke = 0; stroke < 10; stroke += 1) {
              const y = corner.y - ground * (0.06 + eave * 0.085 * stroke) * corner.scale
              const reach = ground * (0.05 + 0.07 * random(key * 5 + stroke)) * corner.scale
              ctx.moveTo(corner.x + side * 5 * corner.scale, y)
              ctx.lineTo(corner.x + side * reach, y + reach * 0.4)
            }
            ctx.stroke()
          }

          // 沿街的一面
          fill(ctx, panel(0, 1, 0, eave), plaster[material][tint])
          const skirt = kind === 1 ? 0.62 : 0.4
          fill(ctx, panel(0, 1, 0, skirt), timber[tint])
          if (near < 4) {
            // 一条条竖着的木板
            penFor(near, 1.2, 2)
            ctx.beginPath()
            for (let plank = 1; plank < 20; plank += 1) {
              const u = plank / 20
              if (hidden(u) || random(key * 7 + plank) < 0.25) continue
              rule(ctx, face(u, 0), face(u, skirt * (0.7 + 0.3 * random(key + plank))), plank, 2)
            }
            ctx.stroke()
          }
          const windows: [number, number, number, number][] =
            kind === 2
              ? [
                  [0.1, 0.42, 0.24, 0.62],
                  [0.56, 0.86, 0.02, 0.6],
                ]
              : [
                  [0.1, 0.4, eave - 0.42, eave - 0.12],
                  [0.58, 0.88, eave - 0.42, eave - 0.12],
                  kind === 1 ? [0.08, 0.92, 0.04, 0.54] : [0.3, 0.7, 0.42, 0.6],
                ]
          windows.forEach(([u0, u1, low, high], index) => {
            if (hidden(u1)) return
            const lit =
              kind === 1 && index === 2 ? true : random(key * 3 + index) > (dark ? 0.45 : 0.86)
            fill(ctx, panel(u0, u1, low, high), (lit ? lamp : glass)[tint])
          })
          if (detailed) {
            penFor(near, 2.1, 1)
            ctx.beginPath()
            windows.forEach(([u0, u1, low, high], index) => {
              if (hidden(u1)) return
              const [a, b, c, d] = panel(u0, u1, low, high)
              rule(ctx, a, b, key + index, 3)
              rule(ctx, b, c, key + index + 4, 3)
              rule(ctx, c, d, key + index + 8, 3)
              if (!hidden(u0)) rule(ctx, d, a, key + index + 12, 3)
              const bars = kind === 1 && index === 2 ? 5 : kind === 2 ? 5 : 2
              for (let bar = 1; bar < bars; bar += 1) {
                const u = u0 + ((u1 - u0) * bar) / bars
                if (!hidden(u)) rule(ctx, face(u, low), face(u, high), key + bar, 2)
              }
            })
            ctx.stroke()
          }

          // 一楼上面的小屋檐和二楼的大屋顶：瓦片是一道道从屋脊到檐口的线
          const slope = (
            eaveSide: number,
            low: number,
            ridgeSide: number,
            high: number,
            rows: number,
          ) => {
            const from = Math.max(0.42, depth - 0.07)
            const to = end + 0.07
            const roof = [
              at(from, eaveSide, low),
              at(to, eaveSide, low),
              at(to, ridgeSide, high),
              at(from, ridgeSide, high),
            ]
            fill(ctx, roof, tiles[material][tint])
            if (!detailed) return
            penFor(near, 1.7, 1)
            ctx.beginPath()
            for (let row = 1; row < rows; row += 1) {
              const d = depth - 0.07 + ((length + 0.14) * row) / rows
              if (d <= from) continue
              rule(ctx, at(d, ridgeSide, high), at(d, eaveSide, low), key + row, 3)
            }
            ctx.stroke()
            penFor(near, 3)
            ctx.beginPath()
            for (const [index, a] of roof.entries())
              rule(ctx, a, roof[(index + 1) % 4], key + index)
            // 檐口再描一遍，稍微错开
            rule(ctx, at(from, eaveSide, low - 0.025), at(to, eaveSide, low - 0.02), key + 9)
            ctx.stroke()
          }
          if (kind !== 2) slope(inner - side * 0.17, 0.6, inner, 0.72, 15)
          slope(inner - side * 0.14, eave - 0.04, crown, peak, 15)

          if (kind === 1 && detailed) {
            // 暖帘：几幅布，下摆略微飘起
            const cloth = cloths[Math.floor(random(key + 21) * 3)]
            const strips = 5
            const hang = inner - side * 0.1
            const fold = (u: number, lift: number) =>
              at(Math.max(near, depth + length * u), hang, lift)
            for (let index = 0; index < strips; index += 1) {
              const u0 = 0.16 + index * 0.136
              const u1 = u0 + 0.122
              if (hidden(u0)) continue
              const hem = 0.3 + 0.03 * random(key + index + 30)
              const flag = [
                fold(u0, 0.57),
                fold(u1, 0.57),
                fold(u1 + 0.006, hem),
                fold(u0 + 0.006, hem),
              ]
              fill(ctx, flag, cloth[tint])
              penFor(near, 1.9, 1)
              ctx.beginPath()
              flag.forEach((a, corner) => rule(ctx, a, flag[(corner + 1) % 4], key + corner, 2))
              ctx.stroke()
            }
            // 伸出来的竖招牌，画着一个音符
            const board = depth + length * 0.9
            if (board > 0.6) {
              const a = at(board, inner - side * 0.07, 1.08)
              const b = at(board, inner - side * 0.31, 0.78)
              const x = Math.min(a.x, b.x)
              const w = Math.abs(b.x - a.x)
              const h = b.y - a.y
              ctx.fillStyle = css(
                tone(mix(mix(white, bottom, 0.3), middle, Math.min(0.8, board / 12))),
              )
              ctx.fillRect(x, a.y, w, h)
              ctx.fillStyle = cloth[tint]
              ctx.fillRect(x, a.y, w, h * 0.13)
              penFor(board, 2.4)
              ctx.beginPath()
              ctx.rect(x, a.y, w, h)
              for (const lift of [0.03, h * 0.9]) {
                ctx.moveTo(a.x, a.y + lift)
                ctx.lineTo(at(board, inner).x, a.y + lift)
              }
              const r = w * 0.13
              const note = { x: x + w * 0.42, y: a.y + h * 0.7 }
              ctx.moveTo(note.x + r * 1.2, note.y)
              ctx.ellipse(note.x, note.y, r * 1.25, r, -0.4, 0.4, 6.6)
              ctx.moveTo(note.x + r * 1.15, note.y - r * 0.3)
              ctx.lineTo(note.x + r * 1.15, a.y + h * 0.32)
              ctx.quadraticCurveTo(
                note.x + r * 1.7,
                a.y + h * 0.42,
                note.x + r * 2.5,
                a.y + h * 0.46,
              )
              ctx.stroke()
            }
          }
          if (kind === 0) blockWall(depth, length, side, key, tint)
        }

        /** 石砖围墙，留一个门口 */
        const blockWall = (
          depth: number,
          length: number,
          side: number,
          key: number,
          tint: number,
        ) => {
          const fence = side * 1.4
          for (const [u0, u1] of [
            [0, 0.52],
            [0.72, 1],
          ]) {
            const from = Math.max(0.42, depth + length * u0)
            const to = depth + length * u1
            if (to <= from) continue
            const face4 = [
              at(from, fence),
              at(to, fence),
              at(to, fence, 0.36),
              at(from, fence, 0.36),
            ]
            fill(
              ctx,
              [
                at(from, fence),
                at(from, fence, 0.36),
                at(from, fence + side * 0.09, 0.36),
                at(from, fence + side * 0.09),
              ],
              timber[tint],
            )
            fill(ctx, face4, block[tint])
            if (from > 9) continue
            penFor(from, 2.6)
            ctx.beginPath()
            face4.forEach((a, index) => rule(ctx, a, face4[(index + 1) % 4], key + index))
            ctx.stroke()
            if (from > 6) continue
            penFor(from, 1.4, 1)
            ctx.beginPath()
            for (let row = 1; row < 4; row += 1) {
              rule(ctx, at(from, fence, row * 0.09), at(to, fence, row * 0.09), key + row, 3)
            }
            for (let brick = 1; brick < 24; brick += 1) {
              const d = depth + length * u0 + brick * 0.13
              if (d >= to) break
              if (d <= from) continue
              const row = brick % 2 ? 0 : 1
              rule(ctx, at(d, fence, row * 0.09), at(d, fence, (row + 1) * 0.09), brick, 1)
              rule(ctx, at(d, fence, (row + 2) * 0.09), at(d, fence, (row + 3) * 0.09), brick, 1)
            }
            ctx.stroke()
          }
          if (random(key + 60) > 0.35) catOnWall(depth + length * 0.3, side, key)
        }

        /** 围墙上坐着的猫 */
        const catOnWall = (depth: number, side: number, key: number) => {
          if (depth < 0.55 || depth > 9) return
          const foot = at(depth, side * 1.45, 0.36)
          const h = ground * 0.17 * foot.scale
          ctx.save()
          ctx.translate(foot.x, foot.y)
          // 朝着路这一边
          ctx.scale((-side * h) / 100, h / 100)
          ctx.drawImage(cats[hazeIndex(depth, 4, cats.length)][key % 2], -50, -104, 110, 110)
          ctx.restore()
        }

        /** 自动贩卖机 */
        const vending = (depth: number) => {
          const near = Math.max(0.45, depth)
          const [side, back, tall, long] = [-1.38, -1.64, 0.5, 0.36]
          if (depth + long <= near) return
          const tint = hazeIndex(near, 7, 16)
          fill(
            ctx,
            [at(near, side), at(near, side, tall), at(near, back, tall), at(near, back)],
            block[tint],
          )
          const body = [
            at(near, side),
            at(depth + long, side),
            at(depth + long, side, tall),
            at(near, side, tall),
          ]
          fill(ctx, body, cloths[1][tint])
          const spot = (u: number, lift: number) => at(Math.max(near, depth + long * u), side, lift)
          fill(
            ctx,
            [spot(0.1, 0.23), spot(0.9, 0.23), spot(0.9, 0.46), spot(0.1, 0.46)],
            lamp[tint],
          )
          if (near > 8) return
          penFor(near, 2.4)
          ctx.beginPath()
          body.forEach((a, index) => rule(ctx, a, body[(index + 1) % 4], index + 3, 4))
          rule(ctx, at(near, side, tall), at(near, back, tall), 8, 4)
          rule(ctx, at(near, back, tall), at(near, back), 9, 4)
          // 两排饮料和取物口
          for (const lift of [0.25, 0.36]) {
            for (let can = 0; can < 5; can += 1) {
              const u = 0.18 + can * 0.16
              rule(ctx, spot(u, lift), spot(u, lift + 0.07), can, 1)
            }
            rule(ctx, spot(0.1, lift - 0.01), spot(0.9, lift - 0.01), 5, 2)
          }
          rule(ctx, spot(0.25, 0.09), spot(0.8, 0.09), 6, 2)
          ctx.stroke()
        }

        /** 转角的凸面镜 */
        const mirror = (depth: number) => {
          if (depth < 0.5) return
          const foot = at(depth, 1.2)
          const face = at(depth, 1.13, 0.98)
          const r = ground * 0.085 * foot.scale
          const tint = hazeIndex(depth, 8, 16)
          ctx.strokeStyle = orange[tint]
          ctx.lineCap = 'round'
          ctx.lineWidth = Math.max(1.2, ground * 0.018 * foot.scale)
          ctx.beginPath()
          ctx.moveTo(foot.x, foot.y)
          ctx.lineTo(foot.x, at(depth, 1.2, 1.12).y)
          ctx.stroke()
          ctx.fillStyle = orange[tint]
          ctx.beginPath()
          ctx.arc(face.x, face.y, r * 1.16, 0, 7)
          ctx.fill()
          ctx.fillStyle = css(tone(mix(white, top, 0.3)))
          ctx.beginPath()
          ctx.arc(face.x, face.y, r, 0, 7)
          ctx.fill()
          if (depth > 9) return
          penFor(depth, 2.4)
          ctx.beginPath()
          ctx.arc(face.x, face.y, r * 1.18, 0.3, 6.5)
          ctx.moveTo(face.x + r, face.y)
          ctx.arc(face.x, face.y, r, 0, 6.1)
          // 镜子里映着的路
          ctx.moveTo(face.x - r * 0.62, face.y + r * 0.7)
          ctx.quadraticCurveTo(face.x - r * 0.1, face.y, face.x + r * 0.1, face.y - r * 0.05)
          ctx.quadraticCurveTo(
            face.x + r * 0.2,
            face.y + r * 0.2,
            face.x + r * 0.6,
            face.y + r * 0.7,
          )
          ctx.moveTo(face.x - r * 0.9, face.y - r * 0.08)
          ctx.quadraticCurveTo(face.x, face.y - r * 0.2, face.x + r * 0.9, face.y - r * 0.08)
          ctx.stroke()
        }

        const span = 3.4
        /** 电线杆：横担、变压器，电线垂到前面一根 */
        const pole = (depth: number, index: number) => {
          const side = -1.24
          const tall = 2.3
          const tint = hazeIndex(depth, 8, 16)
          const wires: [number, number][] = [
            [-0.16, 0.95],
            [0.16, 0.95],
            [-0.13, 0.85],
            [0.05, 0.74],
          ]
          penFor(depth, 1.9, 1)
          ctx.beginPath()
          for (const [shift, lift] of wires) {
            const a = at(depth, side + shift, tall * lift)
            const near = Math.max(0.36, depth - span)
            const b = at(near, side + shift, tall * lift)
            ctx.moveTo(a.x, a.y)
            // 电线中间垂下来一点；近处的一端可能已经在镜头后面
            for (let step = 1; step <= 7; step += 1) {
              const d = 1 / (a.scale + ((b.scale - a.scale) * step) / 7)
              const t = (depth - d) / span
              const p = at(d, side + shift, tall * lift - 0.5 * t * (1 - t))
              ctx.lineTo(p.x, p.y)
            }
          }
          ctx.stroke()
          if (depth < 0.5) return
          const foot = at(depth, side)
          const h = ground * tall * foot.scale
          const thick = Math.max(1.4, ground * 0.045 * foot.scale)
          ctx.fillStyle = steel[tint]
          ctx.beginPath()
          ctx.moveTo(foot.x - thick / 2, foot.y)
          ctx.lineTo(foot.x - thick * 0.36, foot.y - h)
          ctx.lineTo(foot.x + thick * 0.36, foot.y - h)
          ctx.lineTo(foot.x + thick / 2, foot.y)
          ctx.fill()
          const arm = ground * 0.13 * foot.scale
          for (const lift of [0.94, 0.84]) {
            ctx.fillRect(foot.x - arm, foot.y - h * lift, arm * 2, Math.max(1, thick * 0.35))
          }
          if (index % 2) {
            ctx.beginPath()
            ctx.roundRect(
              foot.x + thick * 0.4,
              foot.y - h * 0.79,
              thick * 1.7,
              h * 0.11,
              thick * 0.3,
            )
            ctx.fill()
          }
          // 杆子下面的黄色护套
          ctx.fillStyle = orange[tint]
          ctx.fillRect(foot.x - thick * 0.56, foot.y - h * 0.19, thick * 1.12, h * 0.11)
          if (depth > 11) return
          penFor(depth, 2.4)
          ctx.beginPath()
          const slip = 5 * foot.scale
          ctx.moveTo(foot.x + thick * 0.5 + slip * 0.4, foot.y)
          ctx.quadraticCurveTo(
            foot.x + thick * 0.3,
            foot.y - h * 0.5,
            foot.x + thick * 0.4 + slip * 0.4,
            foot.y - h * 1.01,
          )
          ctx.moveTo(foot.x - thick * 0.5, foot.y)
          ctx.quadraticCurveTo(
            foot.x - thick * 0.6,
            foot.y - h * 0.5,
            foot.x - thick * 0.36,
            foot.y - h * 1.01,
          )
          for (const lift of [0.94, 0.84]) {
            ctx.moveTo(foot.x - arm * 1.08, foot.y - h * lift - slip * 0.3)
            ctx.lineTo(foot.x + arm * 1.08, foot.y - h * lift + slip * 0.2)
            for (const x of [-0.95, -0.4, 0.4, 0.95]) {
              ctx.moveTo(foot.x + arm * x, foot.y - h * lift)
              ctx.lineTo(foot.x + arm * x, foot.y - h * lift - arm * 0.28)
            }
          }
          if (index % 2) {
            ctx.roundRect(
              foot.x + thick * 0.4,
              foot.y - h * 0.79,
              thick * 1.7,
              h * 0.11,
              thick * 0.3,
            )
          }
          for (let stripe = 0; stripe < 4; stripe += 1) {
            const y = foot.y - h * (0.09 + 0.027 * stripe)
            ctx.moveTo(foot.x - thick * 0.55, y)
            ctx.lineTo(foot.x + thick * 0.55, y - h * 0.018)
          }
          ctx.stroke()
        }

        /** 电车离镜头最近的一端；前后两班同时在路上，远的那班已经融进空气里 */
        const run = ((1.7 - TRAM_LEAD * view.offset + 9) % HEADWAY) - 9
        const trains = [run, run + HEADWAY]
        const trainLength = TRAIN.car * TRAIN.cars

        /** 一节车厢，下半截用阶段的强调色 */
        const car = (depth: number, first: boolean, last: boolean) => {
          const { inner, outer, roof } = TRAIN
          const near = Math.max(0.42, depth)
          const end = depth + TRAIN.car - (last ? 0 : 0.1)
          if (end <= near + 0.02) return
          const tint = hazeIndex(near, 9, 16)
          const spot = (u: number, lift: number) =>
            at(Math.max(near, depth + TRAIN.car * u), inner, lift)
          const hidden = (u: number) => depth + TRAIN.car * u <= near
          const panel = (u0: number, u1: number, low: number, high: number) => [
            spot(u0, low),
            spot(u1, low),
            spot(u1, high),
            spot(u0, high),
          ]
          const tail = (end - depth) / TRAIN.car
          fill(ctx, panel(0.03, tail - 0.03, 0.02, 0.14), under[tint])
          fill(ctx, panel(0, tail, 0.12, 0.44), body[tint])
          fill(ctx, panel(0, tail, 0.44, roof - 0.06), cream[tint])
          fill(ctx, panel(0, tail, roof - 0.06, roof), steel[tint])
          const doors = [0.1, 0.46, 0.82]
          const windows: [number, number][] = [
            [0.21, 0.32],
            [0.33, 0.44],
            [0.57, 0.68],
            [0.69, 0.8],
          ]
          const pane = (dark ? lamp : glass)[tint]
          for (const [u0, u1] of windows) {
            if (!hidden(u1)) fill(ctx, panel(u0, u1, 0.5, 0.79), pane)
          }
          for (const u of doors) {
            if (hidden(u + 0.08)) continue
            fill(ctx, panel(u, u + 0.08, 0.14, 0.82), cream[Math.min(15, tint + 2)])
            fill(ctx, panel(u + 0.01, u + 0.07, 0.48, 0.76), pane)
          }

          // 朝向镜头的车头
          const face = depth > 0.42
          const x0 = at(near, inner).x
          const x1 = at(near, outer).x
          const y = (lift: number) => at(near, inner, lift).y
          const w = x1 - x0
          if (face) {
            ctx.fillStyle = under[tint]
            ctx.fillRect(x0 + w * 0.08, y(0.14), w * 0.84, y(0.02) - y(0.14))
            ctx.fillStyle = cream[tint]
            ctx.beginPath()
            ctx.roundRect(x0, y(roof + 0.03), w, y(0.12) - y(roof + 0.03), [
              w * 0.16,
              w * 0.16,
              0,
              0,
            ])
            ctx.fill()
            ctx.fillStyle = body[tint]
            ctx.fillRect(x0, y(0.44), w, y(0.12) - y(0.44))
            if (first) {
              ctx.fillStyle = pane
              ctx.fillRect(x0 + w * 0.08, y(0.8), w * 0.84, y(0.5) - y(0.8))
              ctx.fillStyle = lamp[tint]
              ctx.beginPath()
              for (const side of [0.18, 0.82]) {
                ctx.moveTo(x0 + w * side, y(0.31))
                ctx.arc(x0 + w * side, y(0.31), w * 0.075, 0, 7)
              }
              ctx.fill()
              ctx.fillRect(x0 + w * 0.32, y(0.92), w * 0.36, y(0.84) - y(0.92))
            }
          }
          if (near > 11) return
          penFor(near, 2.7)
          ctx.beginPath()
          rule(ctx, spot(0, roof), spot(tail, roof), 1, 4)
          rule(ctx, spot(0, 0.12), spot(tail, 0.12), 2, 4)
          rule(ctx, spot(tail, 0.12), spot(tail, roof), 3, 3)
          if (!hidden(0)) rule(ctx, spot(0, 0.12), spot(0, roof), 4, 3)
          if (face) {
            ctx.roundRect(x0, y(roof + 0.03), w, y(0.12) - y(roof + 0.03), [
              w * 0.16,
              w * 0.16,
              0,
              0,
            ])
          }
          ctx.stroke()
          penFor(near, 1.9, 1)
          ctx.beginPath()
          rule(ctx, spot(0, 0.44), spot(tail, 0.44), 5, 3)
          rule(ctx, spot(0, roof - 0.06), spot(tail, roof - 0.06), 6, 3)
          for (const [u0, u1] of windows) {
            if (hidden(u1)) continue
            const [a, b, c, d] = panel(u0, u1, 0.5, 0.79)
            rule(ctx, a, b, 7, 2)
            rule(ctx, b, c, 8, 2)
            rule(ctx, c, d, 9, 2)
            if (!hidden(u0)) rule(ctx, d, a, 10, 2)
          }
          for (const u of doors) {
            for (const edge of [u, u + 0.04, u + 0.08]) {
              if (!hidden(edge)) rule(ctx, spot(edge, 0.14), spot(edge, 0.82), 11, 2)
            }
          }
          // 车轮
          for (const u of [0.14, 0.24, 0.74, 0.84]) {
            if (hidden(u)) continue
            const hub = spot(u, 0.05)
            ctx.moveTo(hub.x + 24 * hub.scale, hub.y)
            ctx.ellipse(hub.x, hub.y, 11 * hub.scale, 24 * hub.scale, 0, 0, 7)
          }
          if (face) {
            rule(ctx, at(near, inner, 0.44), at(near, outer, 0.44), 12, 3)
            if (first) {
              ctx.rect(x0 + w * 0.08, y(0.8), w * 0.84, y(0.5) - y(0.8))
              ctx.rect(x0 + w * 0.32, y(0.92), w * 0.36, y(0.84) - y(0.92))
              for (const side of [0.36, 0.64]) {
                ctx.moveTo(x0 + w * side, y(0.8))
                ctx.lineTo(x0 + w * (side + 0.01), y(0.5))
              }
              for (const side of [0.18, 0.82]) {
                ctx.moveTo(x0 + w * (side + 0.085), y(0.31))
                ctx.arc(x0 + w * side, y(0.31), w * 0.085, 0, 6.1)
              }
              rule(ctx, at(near, inner + 0.12, 0.2), at(near, outer - 0.12, 0.2), 13, 2)
            }
          }
          ctx.stroke()
          // 车顶的受电弓，顶着上面的电线
          if (first || depth + 1.4 < 0.5) return
          const arm = Math.max(0.5, depth + 1.4)
          penFor(arm, 2.4)
          ctx.beginPath()
          rule(ctx, at(arm, TRACK, roof), at(arm + 0.3, TRACK, 1.12), 14, 2)
          rule(ctx, at(arm + 0.3, TRACK, 1.12), at(arm, TRACK, 1.26), 15, 2)
          rule(ctx, at(arm, TRACK - 0.26, 1.26), at(arm, TRACK + 0.26, 1.26), 16, 2)
          ctx.stroke()
        }

        const catenary = 4.6
        /** 轨道外侧的架线柱，一根横臂伸到轨道上方 */
        const mast = (depth: number) => {
          const side = TRACK + 0.86
          const from = at(depth, TRACK, 1.27)
          penFor(depth, 1.8, 1)
          ctx.beginPath()
          for (const lift of [1.27, 1.42]) {
            const a = at(depth, TRACK, lift)
            const near = Math.max(0.4, depth - catenary)
            const b = at(near, TRACK, lift)
            ctx.moveTo(a.x, a.y)
            const sag = lift > 1.3 ? 0.4 : 0
            for (let step = 1; step <= 6; step += 1) {
              const d = 1 / (a.scale + ((b.scale - a.scale) * step) / 6)
              const t = (depth - d) / catenary
              const p = at(d, TRACK, lift - sag * t * (1 - t))
              ctx.lineTo(p.x, p.y)
            }
          }
          ctx.stroke()
          if (depth < 0.6) return
          const foot = at(depth, side)
          const head = at(depth, side, 1.52)
          const thick = Math.max(1.2, ground * 0.03 * foot.scale)
          ctx.fillStyle = steel[hazeIndex(depth, 8, 16)]
          ctx.fillRect(foot.x - thick / 2, head.y, thick, foot.y - head.y)
          if (depth > 12) return
          penFor(depth, 2.2)
          ctx.beginPath()
          rule(ctx, { ...foot, x: foot.x - thick / 2 }, { ...head, x: head.x - thick / 2 }, 3, 2)
          rule(ctx, { ...foot, x: foot.x + thick / 2 }, { ...head, x: head.x + thick / 2 }, 5, 2)
          rule(ctx, at(depth, side, 1.44), at(depth, TRACK - 0.06, 1.42), 6, 2)
          rule(ctx, at(depth, side, 1.24), { ...from, y: at(depth, TRACK, 1.41).y }, 7, 2)
          ctx.stroke()
        }

        /** 路口在不在这个位置：栅栏和花丛要让开 */
        const open = (depth: number) => {
          const world = depth - view.offset
          const past = world - Math.floor(world / CROSSING.step) * CROSSING.step
          return past < CROSSING.length + 0.12 || past > CROSSING.step - 0.3
        }
        /** 平交道的警示灯和栏杆：电车靠近时灯亮，栏杆放下来 */
        const crossing = (depth: number) => {
          const middleAt = depth + CROSSING.length / 2
          const gap = Math.min(
            ...trains.map((from) => Math.max(from - middleAt, middleAt - from - trainLength, 0)),
          )
          const lowered = Math.min(1, Math.max(0, (4.2 - gap) / 2.2))
          const tint = hazeIndex(depth, 8, 16)
          const side = 1.45
          if (depth > 0.55) {
            const angle = (1 - lowered) * 1.36
            const pivot = at(depth, side, 0.3)
            const tip = at(
              depth + CROSSING.length * 0.94 * Math.cos(angle),
              side,
              0.3 + 0.8 * Math.sin(angle),
            )
            for (const [color, weight, dash] of [
              [cream[tint], 0.022, 0],
              [signal[tint], 0.022, 1],
            ] as const) {
              ctx.strokeStyle = color
              ctx.lineWidth = Math.max(1.2, ground * weight * pivot.scale)
              ctx.lineCap = 'butt'
              ctx.beginPath()
              for (let part = dash; part < 8; part += dash ? 2 : 8) {
                const until = dash ? part + 1 : 8
                ctx.moveTo(
                  pivot.x + ((tip.x - pivot.x) * part) / 8,
                  pivot.y + ((tip.y - pivot.y) * part) / 8,
                )
                ctx.lineTo(
                  pivot.x + ((tip.x - pivot.x) * until) / 8,
                  pivot.y + ((tip.y - pivot.y) * until) / 8,
                )
              }
              ctx.stroke()
            }
          }
          if (depth < 0.55) return
          const foot = at(depth, side)
          const unit = ground * foot.scale
          const thick = Math.max(1.4, unit * 0.034)
          const y = (lift: number) => foot.y - unit * lift
          ctx.fillStyle = cream[tint]
          ctx.fillRect(foot.x - thick / 2, y(0.92), thick, unit * 0.92)
          ctx.fillStyle = orange[tint]
          for (let band = 0; band < 5; band += 1) {
            ctx.fillRect(foot.x - thick / 2, y(0.12 + band * 0.17), thick, unit * 0.08)
          }
          const reach = unit * 0.12
          ctx.lineCap = 'butt'
          ctx.strokeStyle = orange[tint]
          ctx.lineWidth = Math.max(1.6, unit * 0.034)
          ctx.beginPath()
          for (const lean of [-1, 1]) {
            ctx.moveTo(foot.x - reach, y(0.86) - reach * 0.62 * lean)
            ctx.lineTo(foot.x + reach, y(0.86) + reach * 0.62 * lean)
          }
          ctx.stroke()
          for (const lamps of [-1, 1]) {
            const x = foot.x + lamps * unit * 0.075
            ctx.fillStyle = under[tint]
            ctx.beginPath()
            ctx.arc(x, y(0.66), unit * 0.05, 0, 7)
            ctx.fill()
            ctx.fillStyle = lowered > 0.3 ? signal[tint] : steel[tint]
            ctx.beginPath()
            ctx.arc(x, y(0.66), unit * 0.032, 0, 7)
            ctx.fill()
          }
          if (depth > 9) return
          penFor(depth, 2)
          ctx.beginPath()
          for (const edge of [-1, 1]) {
            ctx.moveTo(foot.x + (edge * thick) / 2, foot.y)
            ctx.lineTo(foot.x + (edge * thick) / 2 + edge, y(0.93))
            ctx.moveTo(foot.x + edge * unit * 0.075 + unit * 0.05, y(0.66))
            ctx.arc(foot.x + edge * unit * 0.075, y(0.66), unit * 0.05, 0, 6.1)
          }
          ctx.stroke()
        }

        /** 轨道边的矮栅栏，一小段一小段画，花丛才能长在前面 */
        const picket = (depth: number, index: number) => {
          const near = Math.max(0.5, depth)
          if (depth + 0.6 <= near || open(depth) || open(depth + 0.6)) return
          // 先刷一道白漆，再勾线
          const unit = ground / near
          ctx.strokeStyle = cream[hazeIndex(near, 8, 16)]
          ctx.lineCap = 'round'
          ctx.lineWidth = Math.max(1.2, unit * 0.02)
          const foot = at(near, 1.46)
          const bars = [0.13, 0.25].map(
            (lift) => [at(near, 1.46, lift), at(depth + 0.6, 1.46, lift)] as const,
          )
          ctx.beginPath()
          for (const [a, b] of bars) {
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
          }
          if (depth === near) {
            ctx.moveTo(foot.x, foot.y)
            ctx.lineTo(foot.x, foot.y - unit * 0.29)
          }
          ctx.stroke()
          if (near > 6) return
          penFor(near, 1.7)
          const edge = unit * 0.011
          ctx.beginPath()
          for (const [a, b] of bars) {
            rule(ctx, { ...a, y: a.y + edge }, { ...b, y: b.y + edge * near * b.scale }, index, 2)
          }
          if (depth === near) {
            rule(
              ctx,
              { ...foot, x: foot.x + edge },
              { ...foot, x: foot.x + edge, y: foot.y - unit * 0.3 },
              index + 9,
              2,
            )
          }
          ctx.stroke()
        }
        /** 按离地的位置放一张贴图，size 是高度 */
        const plant = (
          image: HTMLCanvasElement,
          depth: number,
          side: number,
          size: number,
          sink = 0,
        ) => {
          const foot = at(depth, side)
          const h = ground * size * foot.scale
          const w = (h * image.width) / image.height
          ctx.drawImage(image, foot.x - w / 2, foot.y - h * (1 - sink), w, h)
        }

        // 所有立起来的东西按远近排好再画，弯道上近处的房子会挡住远处的路
        const things: { depth: number; draw: () => void }[] = []
        const add = (depth: number, draw: () => void) => things.push({ depth, draw })
        const lot = 2.62
        view.along(lot, -2.4, 24, (depth, index) => {
          const key = index * 2 + 500
          const haze = hazeIndex(depth, 5, HAZES.length)
          // 五块地一轮：住家、小店、空地、平房、院子。挨着的房子最多两栋，中间能看见天
          const use = ((index % 5) + 5) % 5
          const kind = [0, 1, -1, 2, -1][use]
          // 房子按远端排：贩卖机、花盆和电线杆都在它前面
          if (kind >= 0) return add(depth + 2.4, () => house(depth, -1, key, kind))
          if (use === 4) {
            add(depth + 2.41, () => {
              if (depth + 1.3 > 0.6) plant(trees[haze][index & 1], depth + 1.3, -2.15, 1.12)
            })
            return add(depth + 2.4, () =>
              blockWall(depth, 2.3, -1, key, hazeIndex(Math.max(0.42, depth), 7, 16)),
            )
          }
          add(depth + 1.9, () => vending(depth + 1.5))
          for (const [ahead, side, size] of [
            [2.2, -2.3, 0.3],
            [1.2, -2.7, 0.26],
            [0.5, -2.2, 0.22],
          ]) {
            if (depth + ahead < 0.6) continue
            add(depth + ahead, () =>
              plant(bushes[haze][(index + (side < -2.5 ? 1 : 0)) & 1], depth + ahead, side, size),
            )
          }
        })
        // 轨道对面，隔得远远的几栋平房和树
        view.along(4.7, 0.6, 24, (depth, index) => {
          const key = index * 2 + 901
          if (random(key + 4) > 0.42) {
            add(depth + 9, () => house(depth, 1, key, 2, 4.6 + 1.6 * random(key + 6)))
          }
          const haze = hazeIndex(depth, 5, HAZES.length)
          add(depth + 8, () => plant(trees[haze][index & 1], depth + 1, 3.9, 0.8))
        })
        for (const from of trains) {
          for (let part = 0; part < TRAIN.cars; part += 1) {
            const depth = from + part * TRAIN.car
            if (depth > 30) continue
            add(depth + TRAIN.car, () => car(depth, part === 0, part === TRAIN.cars - 1))
          }
        }
        view.along(catenary, 0.4, 24, (depth) => add(depth + TRAIN.car + 1, () => mast(depth)))
        view.along(CROSSING.step, 0.3, 20, (depth) => add(depth, () => crossing(depth)))
        view.along(CROSSING.step, 0.3 - 6, 14, (depth) => add(depth + 6, () => mirror(depth + 6)))
        view.along(0.6, 0, 7, (depth, index) => add(depth + 0.6, () => picket(depth, index)))
        view.along(span, 0.4, 25, (depth, index) => add(depth, () => pole(depth, index)))
        view.along(0.5, NEAR * 0.8, 8, (depth, index) => {
          const haze = hazeIndex(depth, 5, HAZES.length)
          const pick = Math.floor(random(index + 340) * 3)
          if (random(index + 300) > 0.66) {
            add(depth, () => plant(pots[haze][pick], depth, -1.33, 0.17 + 0.06 * random(index)))
          }
          if (random(index + 420) > 0.45 && !open(depth - 0.25) && !open(depth + 0.25)) {
            add(depth, () =>
              plant(bushes[haze][pick], depth, 1.44, 0.2 + 0.08 * random(index), 0.1),
            )
          }
        })
        things.sort((a, b) => b.depth - a.depth).forEach(({ draw }) => draw())
      },
      front(ctx) {
        glow(ctx, width * 0.5, horizonY, width * 0.6, sun, 0.4, 0.14)
      },
    }
  },
}
