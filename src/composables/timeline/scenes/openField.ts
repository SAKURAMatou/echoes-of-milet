import {
  cloud,
  css,
  glow,
  mix,
  noise,
  random,
  rgb,
  ridge,
  sprite,
  verticalGradient,
  type Rgb,
} from './kit'
import { dashes, hazeIndex, NEAR, roadFill, scuff, strip, trail, wall } from './road'
import { brush, cloudLine, hatch, pen, rays, type Point } from './sketch'
import type { SceneDefinition } from './types'

/**
 * 默认背景：原野上的路。没有选场景的阶段都用它，所以不画某个时期特有的东西，
 * 颜色也以阶段的底色为主，换成任何配色都协调。
 */
export const openField: SceneDefinition = {
  shape: { horizon: 0.44, halfWidth: 0.31, bend: 4.6, wavelength: 44 },
  create(road, tones) {
    const { width, height, horizonY, ground } = road
    const { dark, top, middle, bottom, tone } = tones
    const white = tone([1, 1, 1])
    // 深色阶段挂的是月亮，光晕用强调色并压暗一些，月面才显得出来
    const sun = tone(mix(dark ? tones.axis : rgb('#ffefc4'), middle, dark ? 0.6 : 0.12))
    const far = tone(mix(middle, bottom, 0.55))
    const near = tone(mix(bottom, rgb('#8fa98f'), dark ? 0.2 : 0.42))
    const meadow = tones.ramp(near, far)
    const straw = tone(mix(bottom, rgb('#d9cf9c'), 0.5))
    const ink = tones.pen
    const pens = tones.pens(middle)
    const petals = [white, tone(rgb('#f3d98f')), tone(mix(rgb('#c9a9d8'), bottom, 0.2))]

    /** 白杨：细高的一棵，枝叶一簇簇往上收 */
    const poplars = Array.from({ length: 7 }, (_, depth) =>
      [1, 2, 3].map((seed) =>
        sprite(195, 450, (ctx) => {
          ctx.scale(1.5, 1.5)
          const haze = depth / 6.6
          const line = css(tones.line(mix(ink, middle, 0.08 + depth * 0.11)), 0.82)
          const shade = (color: Rgb) => css(tone(mix(color, middle, haze)))
          /** 从树梢 0 到树脚 1 的半宽，下面三分之一处最宽 */
          const half = (t: number) => 36 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.5)), 0.62)
          const at = (t: number) => 8 + t * 248
          ctx.strokeStyle = shade(rgb('#a39a8b'))
          ctx.lineWidth = 8
          ctx.beginPath()
          ctx.moveTo(65, 220)
          ctx.lineTo(64, 300)
          ctx.stroke()
          // 一簇簇往上长的叶子，先画暗的，再画受光的左侧
          for (const [color, count, shift, size] of [
            [mix(near, rgb('#7d9c86'), 0.55), 90, 0, 1],
            [mix(near, straw, 0.3), 60, -6, 0.7],
            [mix(near, straw, 0.75), 46, -11, 0.42],
          ] as const) {
            ctx.fillStyle = shade(color)
            for (let leaf = 0; leaf < count; leaf += 1) {
              const key = seed * 200 + leaf + count * 3
              const t = 0.05 + 0.9 * random(key)
              const across = (random(key + 40) - 0.5) * 1.7
              ctx.beginPath()
              ctx.ellipse(
                65 + across * half(t) + shift * Math.min(1, half(t) / 30),
                at(t),
                (5 + 5 * random(key + 80)) * size,
                (13 + 9 * random(key + 90)) * size,
                across * 0.28,
                0,
                7,
              )
              ctx.fill()
            }
          }
          // 轮廓描两遍，边上有几处翘出来的枝叶
          const edge = (side: number) =>
            Array.from({ length: 27 }, (_, step) => {
              const t = step / 26
              const bump = Math.abs(Math.sin(t * 17 + seed * 2 + side))
              return { x: 65 + side * half(t) * (0.94 + 0.24 * bump), y: at(t) }
            })
          pen(ctx, [...edge(-1), ...edge(1).reverse()], {
            color: line,
            width: 2.5,
            seed,
            wobble: 2,
          })
          ctx.strokeStyle = line
          ctx.lineCap = 'round'
          ctx.lineWidth = 1.7
          ctx.beginPath()
          for (let stroke = 0; stroke < 15; stroke += 1) {
            const t = 0.2 + 0.05 * stroke
            const x = 65 + half(t) * (random(seed * 9 + stroke) * 1.3 - 0.5)
            ctx.moveTo(x, at(t))
            ctx.quadraticCurveTo(x + 5, at(t) - 9, x + 3, at(t) - 22)
          }
          ctx.moveTo(61, 252)
          ctx.quadraticCurveTo(63, 274, 59, 299)
          ctx.moveTo(69, 254)
          ctx.quadraticCurveTo(67, 276, 70, 299)
          ctx.stroke()
        }),
      ),
    )
    /** 草丛，有几丛开着小花 */
    const tufts = Array.from({ length: 5 }, (_, depth) =>
      [1, 2, 3, 4].map((seed) =>
        sprite(120, 100, (ctx) => {
          const haze = depth / 5
          ctx.lineCap = 'round'
          for (let blade = 0; blade < 17; blade += 1) {
            const key = seed * 30 + blade
            const x = 60 + (blade - 8) * 3.2
            const lean = (blade - 8) * 3 + (random(key) - 0.5) * 16
            const tall = 34 + 50 * random(key + 5)
            ctx.strokeStyle =
              blade % 3 === 0
                ? css(tones.line(mix(ink, middle, 0.1 + haze * 0.7)), 0.8)
                : css(tone(mix(blade % 3 === 1 ? near : straw, middle, haze)))
            ctx.lineWidth = blade % 3 === 0 ? 1.8 : 3
            ctx.beginPath()
            ctx.moveTo(x, 99)
            ctx.quadraticCurveTo(x + lean * 0.2, 99 - tall * 0.6, x + lean, 99 - tall)
            ctx.stroke()
            if (seed < 3 || blade % 4 !== 1) continue
            ctx.fillStyle = css(tone(mix(petals[(seed + blade) % 3], middle, haze * 0.6)))
            ctx.beginPath()
            ctx.arc(x + lean, 99 - tall, 4.6, 0, 7)
            ctx.fill()
            ctx.strokeStyle = css(tones.line(mix(ink, middle, 0.2 + haze * 0.6)), 0.75)
            ctx.lineWidth = 1.3
            ctx.stroke()
          }
        }),
      ),
    )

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

        // 远处的缓坡，坡顶有几棵小树
        const slopes: [number, number, number, number][] = [
          [0.15, 0.3, 2.6, 41],
          [0.1, 0.6, 3.4, 58],
          [0.055, 0.95, 4.2, 73],
        ]
        slopes.forEach(([size, tint, peaks, seed], index) => {
          const outlines = ridge(ctx, {
            width,
            base: horizonY + 1,
            height: height * size,
            peaks,
            seed,
            fill: css(tone(mix(middle, near, 0.25 + tint * 0.4))),
          })
          for (const outline of outlines) {
            pen(ctx, outline, { color: css(ink, 0.45 + index * 0.12), width: 2.1, seed: index + 5 })
            hatch(ctx, outline, {
              color: css(ink, 0.45),
              length: 13,
              seed: index + 21,
              amount: 0.4,
            })
            if (index === 2) continue
            ctx.fillStyle = css(tone(mix(middle, near, 0.4 + tint * 0.4)))
            outline.forEach((point, at) => {
              if (noise(at / 9, seed) < 0.62 || random(at * 3 + seed) > 0.28) return
              const tall = height * (0.014 + 0.016 * random(at + seed))
              ctx.beginPath()
              ctx.ellipse(point.x, point.y - tall * 0.7, tall * 0.3, tall * 0.8, 0, 0, 7)
              ctx.fill()
              ctx.strokeStyle = css(ink, 0.55)
              ctx.lineWidth = 1.4
              ctx.stroke()
            })
          }
        })

        ctx.fillStyle = verticalGradient(ctx, horizonY, height, [
          [0, css(far)],
          [0.3, css(tone(mix(far, near, 0.35)))],
          [1, css(near)],
        ])
        ctx.fillRect(0, horizonY, width, ground)
        brush(
          ctx,
          { x: 0, y: horizonY + ground * 0.06, width, height: ground * 0.94 },
          [white, straw],
          { count: 46, alpha: 0.16, seed: 5 },
        )
      },
      way(ctx, view) {
        // 路两边的草地微微隆起
        for (const side of [-1, 1]) {
          wall(ctx, road, view, {
            side: side * 1.5,
            rise: (world) => 0.03 + 0.12 * noise(world * 0.7, side + 9),
            lean: () => side * 0.7,
            colors: meadow,
            haze: 7,
          })
        }

        const surface = tone(mix(mix(bottom, middle, 0.35), rgb('#b9b3ab'), 0.3))
        strip(ctx, view, -1.05, 1.05, roadFill(ctx, road, tones, surface, mix(middle, sun, 0.4)))
        scuff(ctx, view, css(ink, 0.26))
        for (const side of [-1, 1]) {
          trail(ctx, road, view, side * 1.05, { color: css(ink, 0.9), ticks: side * 0.05 })
          strip(ctx, view, side * 0.93 - 0.014, side * 0.93 + 0.014, css(white, 0.95))
        }
        dashes(ctx, view, 0, { step: 1, length: 0.46, width: 0.018, color: css(white) })

        // 从远到近：右边稀疏的白杨、左边的木栅栏和两侧的草丛
        const post = 0.62
        const top = (depth: number, lift: number) => {
          const p = view.project(depth, -1.5)
          return { x: p.x, y: p.y - ground * lift * p.scale }
        }
        view.along(post, 0.55, 17, (depth, index) => {
          const foot = view.project(depth, -1.5)
          const h = ground * (0.23 + 0.03 * random(index + 5)) * foot.scale
          const color = pens[hazeIndex(depth, 7, pens.length)]
          const wood = css(
            tone(mix(mix(straw, rgb('#a99a86'), 0.4), middle, Math.min(0.7, depth / 20))),
          )
          // 横木搭到前面一根
          for (const lift of [0.17, 0.09]) {
            const a = top(depth, lift + 0.012 * (random(index * 3 + lift * 100) - 0.5))
            const b = top(depth - post, lift + 0.012 * (random(index * 5 + lift * 100) - 0.5))
            if (depth - post < 0.4) continue
            ctx.lineCap = 'round'
            ctx.strokeStyle = wood
            ctx.lineWidth = Math.max(1, ground * 0.02 * foot.scale)
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
            ctx.strokeStyle = color
            ctx.lineWidth = Math.max(0.7, 2.2 * foot.scale)
            ctx.beginPath()
            ctx.moveTo(a.x - 3 * foot.scale, a.y - ground * 0.012 * foot.scale)
            ctx.lineTo(b.x + 3 * foot.scale, b.y - ground * 0.014 * foot.scale)
            ctx.stroke()
          }
          const thick = Math.max(1.4, ground * 0.03 * foot.scale)
          const tilt = (random(index + 60) - 0.5) * thick
          ctx.fillStyle = wood
          ctx.beginPath()
          ctx.moveTo(foot.x - thick / 2, foot.y)
          ctx.lineTo(foot.x - thick / 2 + tilt, foot.y - h)
          ctx.lineTo(foot.x + thick / 2 + tilt, foot.y - h * 1.04)
          ctx.lineTo(foot.x + thick / 2, foot.y)
          ctx.fill()
          ctx.strokeStyle = color
          ctx.lineWidth = Math.max(0.8, 2.4 * foot.scale)
          ctx.stroke()
        })
        view.along(2.3, 0.6, 22, (depth, index) => {
          const foot = view.project(depth, 1.95 + 0.5 * random(index + 3))
          const h = ground * (1.25 + 0.45 * random(index + 14)) * foot.scale
          const image = poplars[hazeIndex(depth, 6, poplars.length)][Math.abs(index) % 3]
          ctx.drawImage(image, foot.x - h * 0.217, foot.y - h * 0.98, h * 0.433, h)
        })
        view.along(0.24, NEAR * 0.75, 6.5, (depth, index) => {
          for (const side of [-1, 1]) {
            const key = index * 2 + (side > 0 ? 1 : 0)
            if (random(key + 200) < 0.3) continue
            const foot = view.project(depth, side * (1.2 + 2.4 * Math.pow(random(key + 220), 1.6)))
            const h = ground * (0.15 + 0.13 * random(key + 240)) * foot.scale
            const image =
              tufts[hazeIndex(depth, 4, tufts.length)][Math.floor(random(key + 260) * 4)]
            ctx.drawImage(image, foot.x - h * 0.6, foot.y - h * 0.94, h * 1.2, h)
          }
        })
      },
      front(ctx) {
        glow(ctx, width * 0.5, horizonY, width * 0.6, sun, 0.45, 0.14)
      },
    }
  },
}
