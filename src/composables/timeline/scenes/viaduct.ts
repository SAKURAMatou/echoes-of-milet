import { css, glow, mix, random, rgb, ridge, verticalGradient } from './kit'
import { dashes, DEPTHS, roadFill, scuff, strip, trail } from './road'
import { brush, hatch, loops, pen, rays, stars } from './sketch'
import type { SceneDefinition } from './types'

/** visions：穿越山谷的高架公路。桥下是山谷和云海，远处群山层层展开 */
export const viaduct: SceneDefinition = {
  shape: { horizon: 0.4, halfWidth: 0.36, bend: 11, wavelength: 46 },
  create(road, tones) {
    const { width, height, horizonY, ground } = road
    const { top, middle, bottom, tone, axis } = tones
    const rose = tone(mix(middle, axis, 0.42))
    const mist = tone(mix(middle, rgb('#8fa0d8'), 0.4))
    const deck = tone(mix(bottom, middle, 0.32))
    const side = tone(mix(bottom, middle, 0.12))
    const shine = tone(mix(axis, [1, 1, 1], 0.15))
    const ink = tones.line(mix(tones.pen, axis, 0.25))

    return {
      back(ctx) {
        ctx.fillStyle = verticalGradient(ctx, 0, horizonY, [
          [0, css(top)],
          [0.5, css(tone(mix(top, middle, 0.45)))],
          [0.86, css(middle)],
          [1, css(rose)],
        ])
        ctx.fillRect(0, 0, width, horizonY + ground * 0.1)
        for (let index = 0; index < 90; index += 1) {
          const y = horizonY * Math.pow(random(index + 70), 1.4) * 0.8
          ctx.fillStyle = css([1, 1, 1], (0.12 + 0.4 * random(index + 9)) * (1 - y / horizonY))
          ctx.beginPath()
          ctx.arc(width * random(index + 33), y, 0.5 + 0.8 * random(index), 0, 7)
          ctx.fill()
        }
        brush(ctx, { x: 0, y: 0, width, height: horizonY }, [middle, top, rose], {
          count: 40,
          alpha: 0.15,
        })
        glow(ctx, width * 0.58, horizonY, width * 0.62, rose, 0.95, 0.42)
        stars(ctx, { width, height: horizonY * 0.6 }, { color: css(ink, 0.75), count: 16, seed: 3 })

        // 远山：两侧高，中间打开视野
        const open = (u: number) => 0.42 + 0.78 * Math.pow(Math.abs(u - 0.56) * 1.9, 0.9)
        const layers: [number, number, number, number][] = [
          [0.0, 0.3, 0.72, 5],
          [0.05, 0.3, 0.48, 6],
          [0.14, 0.32, 0.27, 7],
        ]
        layers.forEach(([drop, size, tint, peaks], index) => {
          const base = horizonY + ground * drop
          const outlines = ridge(ctx, {
            width,
            base,
            height: height * size,
            peaks,
            seed: 60 + index * 4,
            sharp: 1.5,
            shape: open,
            bottom: base + ground * 0.3,
            fill: verticalGradient(ctx, base - height * size * 0.8, base + ground * 0.12, [
              [0, css(tone(mix(bottom, middle, tint)))],
              [1, css(tone(mix(bottom, mist, tint + 0.25)))],
            ]),
          })
          for (const outline of outlines) {
            pen(ctx, outline, {
              color: css(ink, 0.45 + index * 0.12),
              width: 2,
              seed: index + 2,
            })
            hatch(ctx, outline, { color: css(ink, 0.54), length: 14 + index * 3, seed: index + 5 })
          }
          glow(
            ctx,
            width * (0.3 + 0.25 * index),
            base + ground * 0.05,
            width * 0.6,
            mist,
            0.5,
            0.14,
          )
        })

        // 山谷：越往下越深，谷底有云海和一条河
        ctx.fillStyle = verticalGradient(ctx, horizonY + ground * 0.16, height, [
          [0, css(mist, 0)],
          [0.16, css(tone(mix(bottom, mist, 0.75)))],
          [0.55, css(tone(mix(bottom, middle, 0.3)))],
          [1, css(bottom)],
        ])
        ctx.fillRect(0, horizonY + ground * 0.16, width, ground)
        ctx.strokeStyle = css(rose, 0.7)
        ctx.lineCap = 'round'
        for (let index = 0; index < 26; index += 1) {
          const t = index / 26
          const x = width * (0.6 + 0.1 * Math.sin(t * 7) + 0.3 * t)
          ctx.lineWidth = 1 + 9 * t * t
          ctx.globalAlpha = 0.7 * (1 - t)
          ctx.beginPath()
          ctx.moveTo(x, horizonY + ground * (0.2 + 0.5 * t))
          ctx.lineTo(
            width * (0.6 + 0.1 * Math.sin((t + 0.04) * 7) + 0.3 * (t + 0.04)),
            horizonY + ground * (0.2 + 0.5 * (t + 0.04)),
          )
          ctx.stroke()
        }
        ctx.globalAlpha = 1
        // 两侧近处的山坡
        for (const [index, drop] of [0.42, 0.72].entries()) {
          const outlines = ridge(ctx, {
            width,
            base: horizonY + ground * drop,
            height: ground * 0.62,
            peaks: 4 + index,
            seed: 90 + index * 5,
            shape: (u) => Math.max(0, Math.abs(u - 0.5) * 2.6 - 0.42 - index * 0.16),
            bottom: height,
            fill: verticalGradient(ctx, horizonY, height, [
              [0, css(tone(mix(bottom, middle, 0.42 - index * 0.2)))],
              [1, css(tone(mix(bottom, [0, 0, 0], 0.1 + index * 0.2)))],
            ]),
          })
          for (const outline of outlines) {
            pen(ctx, outline, { color: css(ink, 0.75), width: 2.7, seed: index + 20 })
            hatch(ctx, outline, { color: css(ink, 0.68), length: 24, gap: 7, seed: index + 24 })
          }
        }
        for (let index = 0; index < 7; index += 1) {
          glow(
            ctx,
            width * random(index + 12),
            horizonY + ground * (0.25 + 0.4 * random(index + 2)),
            width * (0.24 + 0.2 * random(index + 6)),
            mist,
            0.3,
            0.18,
          )
        }
      },
      way(ctx, view) {
        // 桥墩一直伸进谷底的雾里
        view.along(2.6, 1.6, 34, (depth) => {
          const a = view.project(depth, -0.5)
          const b = view.project(depth, 0.5)
          const drop = ground * 3.4 * a.scale
          const w = (b.x - a.x) * 0.34
          const x = (a.x + b.x) / 2
          ctx.fillStyle = verticalGradient(ctx, a.y, a.y + drop, [
            [0, css(tone(mix(side, mist, Math.min(0.75, depth / 26))))],
            [1, css(mist, 0)],
          ])
          ctx.fillRect(x - w / 2, a.y, w, drop)
          ctx.fillRect(a.x, a.y, b.x - a.x, drop * 0.05)
          if (depth > 14) return
          // 桥墩两侧的线，越往下越短促
          ctx.strokeStyle = css(ink, 0.6)
          ctx.lineCap = 'round'
          ctx.lineWidth = Math.max(0.8, 4 * a.scale)
          ctx.beginPath()
          for (const s of [-0.5, 0.5]) {
            ctx.moveTo(x + w * s, a.y + drop * 0.05)
            ctx.quadraticCurveTo(x + w * s * 1.1, a.y + drop * 0.2, x + w * s, a.y + drop * 0.36)
            ctx.moveTo(x + w * s * 0.98, a.y + drop * 0.41)
            ctx.lineTo(x + w * s, a.y + drop * 0.5)
          }
          ctx.stroke()
        })
        // 桥身的厚度
        ctx.beginPath()
        const left = DEPTHS.map((depth) => view.project(depth, -1.12))
        const right = DEPTHS.map((depth) => view.project(depth, 1.12))
        left.forEach((p) => ctx.lineTo(p.x, p.y + ground * 0.17 * p.scale))
        right
          .slice()
          .reverse()
          .forEach((p) => ctx.lineTo(p.x, p.y + ground * 0.17 * p.scale))
        ctx.fillStyle = css(side)
        ctx.fill()
        strip(ctx, view, -1.12, 1.12, roadFill(ctx, road, tones, deck, mix(middle, rose, 0.5)))

        scuff(ctx, view, css(ink, 0.27))
        const line = css(tone(mix(middle, [1, 1, 1], 0.4)), 0.9)
        dashes(ctx, view, -0.33, { step: 1.5, length: 0.85, width: 0.014, color: line })
        dashes(ctx, view, 0.33, { step: 1.5, length: 0.85, width: 0.014, color: line })
        strip(ctx, view, -0.96, -0.935, line)
        strip(ctx, view, 0.935, 0.96, line)

        // 护栏顶部的灯带，速度感主要来自这里
        for (const points of [left, right]) {
          ctx.beginPath()
          points.forEach((p) => ctx.lineTo(p.x, p.y - ground * 0.15 * p.scale))
          points
            .slice()
            .reverse()
            .forEach((p) => ctx.lineTo(p.x, p.y))
          ctx.fillStyle = css(tone(mix(side, middle, 0.35)), 0.92)
          ctx.fill()
          ctx.beginPath()
          points.forEach((p) => ctx.lineTo(p.x, p.y - ground * 0.158 * p.scale))
          points
            .slice()
            .reverse()
            .forEach((p) => ctx.lineTo(p.x, p.y - ground * 0.138 * p.scale))
          ctx.fillStyle = css(shine)
          ctx.fill()
        }
        for (const s of [-1.12, 1.12]) {
          trail(ctx, road, view, s, { color: css(ink, 0.92), rise: () => 0.168, width: 2.6 })
          trail(ctx, road, view, s * 0.99, { color: css(ink, 0.68), ticks: -Math.sign(s) * 0.045 })
        }
        view.along(2.3, 0.7, 20, (depth) => {
          for (const s of [-1.12, 1.12]) {
            const p = view.project(depth, s)
            const h = ground * 1.02 * p.scale
            const reach = -Math.sign(s) * ground * 0.2 * p.scale
            ctx.strokeStyle = css(tone(mix(side, mist, Math.min(0.8, 0.25 + depth / 20))))
            ctx.lineWidth = Math.max(0.8, 6 * p.scale)
            ctx.beginPath()
            ctx.moveTo(p.x, p.y - ground * 0.12 * p.scale)
            ctx.lineTo(p.x, p.y - h * 0.9)
            ctx.quadraticCurveTo(p.x, p.y - h, p.x + reach, p.y - h)
            ctx.stroke()
            glow(ctx, p.x + reach, p.y - h, ground * 0.12 * p.scale + 2, shine, 0.9)
            glow(ctx, p.x + reach, p.y - h, 2.4 + 5 * p.scale, [1, 0.94, 0.98], 0.9)
            if (depth > 6) continue
            const size = ground * 0.034 * p.scale
            loops(
              ctx,
              { x: p.x + reach, y: p.y - h },
              { x: size, y: size },
              { color: css(ink, 0.92), width: 1.7, turns: 1.8, seed: s > 0 ? 3 : 6 },
            )
            rays(ctx, { x: p.x + reach, y: p.y - h }, size * 1.35, size * 2.3, {
              color: css(ink, 0.92),
              width: Math.max(0.9, 2.2 * p.scale),
              count: 11,
            })
            // 灯杆错开一点再描一笔
            ctx.lineWidth = Math.max(0.8, 2.2 * p.scale)
            ctx.beginPath()
            ctx.moveTo(p.x + 6 * p.scale, p.y - ground * 0.1 * p.scale)
            ctx.quadraticCurveTo(p.x + 2 * p.scale, p.y - h * 0.5, p.x + 6 * p.scale, p.y - h * 0.9)
            ctx.quadraticCurveTo(p.x + 5 * p.scale, p.y - h * 1.03, p.x + reach, p.y - h * 1.03)
            ctx.stroke()
          }
        })
      },
    }
  },
}
