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

/**
 * 默认背景：小城的街道。瓦屋顶的住家、挂着暖帘的小店、电线杆和自动贩卖机，都是哪里都有的
 * 日常景色，不画某个时期特有的东西；颜色以阶段的底色为主，换成任何配色都协调。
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
    const orange = shades('#e3a67c', dark ? 0.5 : 0.7)

    /** 门口的盆栽 */
    const pots = Array.from({ length: 5 }, (_, depth) =>
      [1, 2, 3].map((seed) =>
        sprite(120, 130, (ctx) => {
          const haze = depth / 5
          const shade = (color: Rgb) => css(tone(mix(color, middle, haze)))
          const line = css(tones.line(mix(ink, middle, 0.08 + haze * 0.7)), 0.85)
          const leaf = mix(bottom, rgb('#7fa287'), dark ? 0.35 : 0.7)
          ctx.lineCap = 'round'
          for (let index = 0; index < 26; index += 1) {
            const key = seed * 50 + index
            const angle = random(key) * Math.PI * 2
            const spread = Math.sqrt(random(key + 9)) * 36
            ctx.fillStyle = shade(index % 3 ? leaf : mix(leaf, white, 0.3))
            ctx.beginPath()
            ctx.ellipse(
              60 + Math.cos(angle) * spread,
              54 + Math.sin(angle) * spread * 0.9,
              11,
              7,
              angle,
              0,
              7,
            )
            ctx.fill()
          }
          // 绣球或小花
          const petal = mix(
            rgb(['#b9a5d8', '#f0b8b0', '#f4dc9a'][seed - 1]),
            bottom,
            dark ? 0.5 : 0.1,
          )
          for (let index = 0; index < 7; index += 1) {
            const x = 60 + (random(seed * 70 + index) - 0.5) * 66
            const y = 50 + (random(seed * 80 + index) - 0.5) * 52
            ctx.fillStyle = shade(petal)
            ctx.beginPath()
            ctx.arc(x, y, 8, 0, 7)
            ctx.fill()
            ctx.strokeStyle = line
            ctx.lineWidth = 1.4
            ctx.stroke()
          }
          ctx.fillStyle = shade(mix(rgb('#c08a6c'), bottom, dark ? 0.6 : 0.25))
          ctx.beginPath()
          ctx.moveTo(36, 88)
          ctx.lineTo(84, 88)
          ctx.lineTo(77, 128)
          ctx.lineTo(43, 128)
          ctx.closePath()
          ctx.fill()
          ctx.strokeStyle = line
          ctx.lineWidth = 2.4
          ctx.stroke()
          ctx.lineWidth = 1.7
          ctx.beginPath()
          for (let index = 0; index < 16; index += 1) {
            const angle = (index / 16) * Math.PI * 2
            ctx.moveTo(60 + Math.cos(angle) * 36, 53 + Math.sin(angle) * 33)
            ctx.quadraticCurveTo(
              60 + Math.cos(angle + 0.16) * 50,
              53 + Math.sin(angle + 0.16) * 45,
              60 + Math.cos(angle + 0.36) * 38,
              53 + Math.sin(angle + 0.36) * 35,
            )
          }
          ctx.stroke()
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
          const rows = 14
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
        const house = (depth: number, side: number, key: number) => {
          const kind = [0, 1, 0, 2, 1][Math.floor(random(key + 7) * 5)]
          const length = 2.15 + 0.35 * random(key + 1)
          const inner = side * (kind === 0 ? 1.72 : 1.42)
          const outer = inner + side * 1.7
          const crown = inner + side * 0.85
          const eave = kind === 2 ? 0.82 : 1.22 + 0.24 * random(key + 3)
          const peak = eave + 0.36
          const near = Math.max(0.42, depth)
          const end = depth + length
          if (end <= near + 0.05) return
          const tint = hazeIndex(near, 7, 16)
          const material = Math.floor(random(key + 5) * 3)
          const detailed = near < 9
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
          if (near < 6) {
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
          if (kind !== 0) return
          // 石砖围墙，留一个门口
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
            if (!detailed) continue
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
          if (random(key + 60) > 0.5) catOnWall(depth + length * 0.3, side, key)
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
          const [side, back, tall, long] = [1.17, 1.4, 0.5, 0.34]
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
          const side = -1.21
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
          // 拉到对面人家的一根
          if (index % 2 === 0) {
            const a = at(depth, side, tall * 0.8)
            const b = at(depth + 0.9, 1.5, 1.28)
            ctx.moveTo(a.x, a.y)
            ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 60 * a.scale, b.x, b.y)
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

        // 所有立起来的东西按远近排好再画，弯道上近处的房子会挡住远处的路
        const things: { depth: number; draw: () => void }[] = []
        const add = (depth: number, draw: () => void) => things.push({ depth, draw })
        for (const side of [-1, 1]) {
          // 房子按远端排：贩卖机、花盆和电线杆都在它前面
          view.along(2.62, -2.3, 24, (depth, index) =>
            add(depth + 2.4, () => house(depth, side, index * 2 + (side > 0 ? 1 : 0) + 500)),
          )
        }
        view.along(5.2, 0.1, 18, (depth, index) =>
          add(depth, () => (index % 2 ? vending(depth) : mirror(depth))),
        )
        view.along(span, 0.4, 25, (depth, index) => add(depth, () => pole(depth, index)))
        view.along(0.42, NEAR * 0.8, 7, (depth, index) => {
          for (const side of [-1, 1]) {
            const key = index * 2 + (side > 0 ? 1 : 0)
            if (random(key + 300) < 0.62) continue
            add(depth, () => {
              const foot = at(depth, side * 1.31)
              const h = ground * (0.17 + 0.07 * random(key + 320)) * foot.scale
              const image =
                pots[hazeIndex(depth, 4, pots.length)][Math.floor(random(key + 340) * 3)]
              ctx.drawImage(image, foot.x - h * 0.46, foot.y - h * 0.97, h * 0.92, h)
            })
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
