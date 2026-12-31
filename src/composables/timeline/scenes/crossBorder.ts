import { cloud, css, glow, mix, noise, random, rgb, ridge, verticalGradient } from './kit'
import { dashes, DEPTHS, hazeIndex, roadFill, scuff, strip, trail, wall } from './road'
import { brush, cloudLine, hatch, loops, pen, rays, type Point } from './sketch'
import type { SceneDefinition } from './types'

/** 漫长的旅途：跨越国境的国际公路。沿途经过城市、群山和海，不断有路汇进来 */
export const crossBorder: SceneDefinition = {
  shape: { horizon: 0.42, halfWidth: 0.42, bend: 5, wavelength: 62 },
  span: 1.9,
  create(road, tones) {
    const { width, height, horizonY, ground } = road
    const { top, middle, bottom, tone } = tones
    const white = tone([1, 1, 1])
    const sun = tone(rgb('#fff3cf'))
    const dusk = tone(mix(top, rgb('#c9794a'), 0.5))
    const far = tone(mix(middle, rgb('#b58f86'), 0.42))
    const mid = tone(mix(middle, rgb('#a87c62'), 0.62))
    const steel = tones.ramp(rgb('#8a6f58'), mix(middle, top, 0.4))
    const field = tones.ramp(rgb('#b7a06a'), mix(middle, bottom, 0.4))
    const sign = tone(rgb('#3f8a78'))
    const ink = tones.pen
    const pens = tones.pens(mix(middle, top, 0.3))

    return {
      back(ctx, span) {
        ctx.fillStyle = verticalGradient(ctx, 0, horizonY, [
          [0, css(dusk)],
          [0.34, css(top)],
          [0.8, css(middle)],
          [1, css(sun)],
        ])
        ctx.fillRect(0, 0, span, horizonY + 1)
        brush(ctx, { x: 0, y: 0, width: span, height: horizonY }, [white, dusk, sun], {
          count: 60,
          alpha: 0.15,
        })
        glow(ctx, span * 0.5, horizonY - height * 0.07, width * 0.62, sun, 1)
        ctx.fillStyle = css(white)
        ctx.beginPath()
        ctx.arc(span * 0.5, horizonY - height * 0.085, height * 0.034, 0, 7)
        ctx.fill()
        const sunAt = { x: span * 0.5, y: horizonY - height * 0.085 }
        loops(
          ctx,
          sunAt,
          { x: height * 0.042, y: height * 0.042 },
          { color: css(tones.line(rgb('#d08a3c')), 0.9), width: 2.4, turns: 2.3, seed: 3 },
        )
        rays(ctx, sunAt, height * 0.052, height * 0.082, {
          color: css(tones.line(rgb('#d08a3c')), 0.9),
          width: 2.2,
          count: 17,
        })
        for (let index = 0; index < 9; index += 1) {
          cloud(
            ctx,
            span * random(index + 4),
            horizonY * (0.16 + 0.5 * random(index + 14)),
            width * (0.16 + 0.14 * random(index)),
            index % 3 ? white : tone(rgb('#f3b98a')),
            0.42,
            index * 13,
          )
          if (index % 2) continue
          cloudLine(
            ctx,
            span * random(index + 4),
            horizonY * (0.2 + 0.5 * random(index + 14)),
            width * (0.2 + 0.12 * random(index)),
            { color: css(index % 4 ? ink : white, index % 4 ? 0.6 : 0.95), seed: index + 3 },
          )
        }

        // 中段：群山
        const hump = (from: number, to: number) => (u: number) => {
          const t = (u - from) / (to - from)
          return t <= 0 || t >= 1 ? 0 : Math.pow(Math.sin(t * Math.PI), 0.7)
        }
        const highlands = ridge(ctx, {
          width: span,
          base: horizonY + 1,
          height: height * 0.27,
          peaks: 15,
          seed: 7,
          sharp: 1.35,
          shape: hump(0.22, 0.84),
          fill: css(far),
        })
        for (const outline of highlands) {
          pen(ctx, outline, { color: css(ink, 0.68), width: 2.2, seed: 3 })
          hatch(ctx, outline, { color: css(ink, 0.6), length: 20, seed: 8 })
        }
        const foothills = ridge(ctx, {
          width: span,
          base: horizonY + 1,
          height: height * 0.16,
          peaks: 19,
          seed: 17,
          shape: hump(0.28, 0.78),
          fill: css(mid),
        })
        for (const outline of foothills) {
          pen(ctx, outline, { color: css(ink, 0.83), width: 2.4, seed: 5 })
          hatch(ctx, outline, { color: css(ink, 0.68), length: 15, seed: 12 })
        }

        // 右段：城市
        ctx.fillStyle = css(mid)
        const roofs: Point[] = []
        const unit = width * 0.04
        for (let index = 0; index * unit < span * 0.34; index += 1) {
          const t = (index * unit) / (span * 0.34)
          const h = height * (0.03 + 0.15 * random(index + 71)) * (0.45 + Math.sin(t * Math.PI))
          const w = unit * (0.6 + 0.35 * random(index + 31))
          ctx.fillRect(span * 0.68 + index * unit, horizonY - h, w, h + 2)
          if (random(index) > 0.8) {
            ctx.fillRect(span * 0.68 + index * unit + w / 2, horizonY - h * 1.3, 1.6, h * 0.4)
          }
          const x = span * 0.68 + index * unit
          roofs.push(
            { x, y: horizonY },
            { x, y: horizonY - h },
            { x: x + w, y: horizonY - h },
            { x: x + w, y: horizonY },
          )
        }
        pen(ctx, roofs, { color: css(ink, 0.75), width: 2, seed: 6 })

        // 左段：海和跨海大桥
        const seaEnd = span * 0.4
        ctx.fillStyle = verticalGradient(ctx, horizonY, horizonY + ground * 0.16, [
          [0, css(tone(mix(rgb('#8fb8bd'), middle, 0.25)))],
          [1, css(tone(mix(bottom, rgb('#a9c6c0'), 0.4)))],
        ])
        ctx.fillRect(0, horizonY, span, ground * 0.16)
        ctx.strokeStyle = css(mid)
        const deckY = horizonY - height * 0.016
        ctx.lineWidth = 2.4
        ctx.beginPath()
        ctx.moveTo(0, deckY)
        ctx.lineTo(seaEnd, deckY)
        ctx.stroke()
        const towers = [0.07, 0.17, 0.27].map((u) => u * span)
        const towerTop = horizonY - height * 0.135
        towers.forEach((x) => {
          ctx.lineWidth = 3
          ctx.beginPath()
          ctx.moveTo(x - 4, horizonY + 3)
          ctx.lineTo(x - 2.5, towerTop)
          ctx.moveTo(x + 4, horizonY + 3)
          ctx.lineTo(x + 2.5, towerTop)
          // 塔柱之间交叉的几笔
          for (let level = 0; level < 5; level += 1) {
            const y = towerTop + (horizonY - towerTop) * (0.06 + level * 0.19)
            ctx.moveTo(x - 4, y)
            ctx.lineTo(x + 4, y + (level % 2 ? 6 : -5))
          }
          ctx.stroke()
          pen(
            ctx,
            [
              { x: x + 6, y: horizonY + 4 },
              { x: x + 4.5, y: towerTop - 5 },
              { x: x - 5, y: towerTop - 4 },
            ],
            { color: css(ink, 0.8), width: 2, wobble: 1.6, seed: Math.round(x) % 50 },
          )
        })
        pen(
          ctx,
          [
            { x: 0, y: deckY - 3 },
            { x: seaEnd, y: deckY - 3 },
          ],
          { color: css(ink, 0.8), width: 2.2, wobble: 1.8, seed: 14 },
        )
        ctx.lineWidth = 1.3
        const spans = [-0.03 * span, ...towers, 0.37 * span]
        for (let index = 0; index < spans.length - 1; index += 1) {
          const [a, b] = [spans[index], spans[index + 1]]
          const outer = index === 0 || index === spans.length - 2
          ctx.beginPath()
          for (let step = 0; step <= 20; step += 1) {
            const t = step / 20
            const x = a + (b - a) * t
            const sag = outer ? (index === 0 ? 1 - t : t) : 1 - Math.pow(2 * t - 1, 2)
            const y = towerTop + (deckY - towerTop) * 0.94 * sag
            if (step) ctx.lineTo(x, y)
            else ctx.moveTo(x, y)
          }
          ctx.stroke()
          ctx.globalAlpha = 0.45
          ctx.beginPath()
          for (let step = 1; step < 14; step += 1) {
            const t = step / 14
            const x = a + (b - a) * t
            const sag = outer ? (index === 0 ? 1 - t : t) : 1 - Math.pow(2 * t - 1, 2)
            ctx.moveTo(x, towerTop + (deckY - towerTop) * 0.94 * sag)
            ctx.lineTo(x, deckY)
          }
          ctx.stroke()
          ctx.globalAlpha = 1
        }

        // 一群往远处飞的鸟
        ctx.strokeStyle = css(tone(rgb('#7a5238')))
        ctx.lineCap = 'round'
        ctx.lineWidth = 2.1
        for (let index = 0; index < 9; index += 1) {
          const row = Math.ceil(index / 2)
          const x = span * 0.42 + (index % 2 ? 1 : -1) * row * 17
          const y = horizonY * 0.36 + row * 9
          ctx.beginPath()
          ctx.moveTo(x - 7, y - 3)
          ctx.quadraticCurveTo(x - 3, y - 4, x, y)
          ctx.quadraticCurveTo(x + 3, y - 4, x + 7, y - 3)
          ctx.stroke()
        }

        ctx.fillStyle = verticalGradient(ctx, horizonY + ground * 0.05, height, [
          [0, css(tone(mix(middle, bottom, 0.4)), 0)],
          [0.1, css(tone(mix(middle, bottom, 0.6)))],
          [1, css(bottom)],
        ])
        ctx.fillRect(0, horizonY + ground * 0.05, span, ground)
        brush(
          ctx,
          { x: 0, y: horizonY + ground * 0.12, width: span, height: ground * 0.88 },
          [white, tone(rgb('#c9b27c'))],
          { count: 34, alpha: 0.11, seed: 6 },
        )
      },
      way(ctx, view) {
        for (const side of [-1, 1]) {
          wall(ctx, road, view, {
            side: side * 1.75,
            rise: (world) => 0.03 + 0.17 * noise(world * 0.9, side + 6),
            lean: () => side * 0.5,
            colors: field,
            haze: 7,
          })
        }
        // 田垄顺着路的方向延伸
        for (let row = 0; row < 7; row += 1) {
          for (const side of [-1, 1]) {
            const lateral = side * (2.2 + row * 1.5)
            strip(
              ctx,
              view,
              lateral,
              lateral + 0.34,
              css(tone(mix(rgb('#c9b27c'), middle, 0.3)), 0.4),
            )
          }
        }
        const surface = tone(mix(rgb('#b09a86'), bottom, 0.2))
        // 汇进来又分开的另一条路
        for (const side of [-1, 1]) {
          const lateral = (world: number) =>
            side * (0.86 + 3.6 * Math.pow(Math.max(0, Math.sin(world * 0.21 + side * 1.4)), 2))
          ctx.beginPath()
          DEPTHS.forEach((depth) => {
            const p = view.project(depth, lateral(depth - view.offset) - 0.2)
            ctx.lineTo(p.x, p.y)
          })
          ;[...DEPTHS].reverse().forEach((depth) => {
            const p = view.project(depth, lateral(depth - view.offset) + 0.2)
            ctx.lineTo(p.x, p.y)
          })
          ctx.fillStyle = roadFill(ctx, road, tones, mix(surface, white, 0.16), middle)
          ctx.fill()
        }

        strip(ctx, view, -1.06, 1.06, roadFill(ctx, road, tones, surface, mix(middle, sun, 0.5)))
        scuff(ctx, view, css(ink, 0.28))
        for (const side of [-1, 1]) {
          trail(ctx, road, view, side * 1.06, { color: css(ink, 0.92), ticks: side * 0.045 })
        }
        const line = css(white, 0.95)
        strip(ctx, view, -0.975, -0.955, line)
        strip(ctx, view, 0.955, 0.975, line)
        strip(ctx, view, -0.05, -0.034, line)
        strip(ctx, view, 0.034, 0.05, line)
        strip(ctx, view, -0.02, 0.02, css(tone(rgb('#c9ab7d'))))
        for (const side of [-0.66, -0.36, 0.36, 0.66]) {
          dashes(ctx, view, side, { step: 1.2, length: 0.55, width: 0.011, color: line })
        }

        // 路标杆
        view.along(0.9, 0.7, 15, (depth) => {
          for (const s of [-1.14, 1.14]) {
            const p = view.project(depth, s)
            const h = ground * 0.13 * p.scale
            ctx.fillStyle = steel[hazeIndex(depth, 7, 16)]
            ctx.fillRect(p.x - 2 * p.scale, p.y - h, Math.max(1, 5 * p.scale), h)
            ctx.fillStyle = css(white)
            ctx.fillRect(p.x - 2 * p.scale, p.y - h * 0.9, Math.max(1, 5 * p.scale), h * 0.28)
          }
        })
        // 一路跟着的电线杆
        const wires: { x: number; y: number }[] = []
        view.along(1.9, 0.6, 24, (depth) => {
          const p = view.project(depth, -2.05)
          const h = ground * 1.15 * p.scale
          ctx.fillStyle = steel[hazeIndex(depth, 6, 16)]
          ctx.fillRect(p.x - 2.5 * p.scale, p.y - h, Math.max(1, 6 * p.scale), h)
          ctx.fillRect(p.x - h * 0.09, p.y - h * 0.93, h * 0.18, Math.max(1, 4 * p.scale))
          if (depth < 9) {
            // 杆子旁边错开一点再描一遍
            ctx.strokeStyle = pens[hazeIndex(depth, 6, pens.length)]
            ctx.lineWidth = Math.max(0.8, 2.6 * p.scale)
            ctx.beginPath()
            ctx.moveTo(p.x + 7 * p.scale, p.y)
            ctx.quadraticCurveTo(
              p.x + 2 * p.scale,
              p.y - h * 0.5,
              p.x + 7 * p.scale,
              p.y - h * 1.03,
            )
            ctx.moveTo(p.x - h * 0.1, p.y - h * 0.945)
            ctx.lineTo(p.x + h * 0.1, p.y - h * 0.935)
            ctx.stroke()
          }
          wires.push({ x: p.x, y: p.y - h * 0.93 })
        })
        ctx.strokeStyle = steel[5]
        ctx.lineWidth = 0.9
        ctx.beginPath()
        wires.forEach((point, index) => {
          const previous = wires[index - 1]
          if (!previous) return ctx.moveTo(point.x, point.y)
          const sag = Math.hypot(point.x - previous.x, point.y - previous.y) * 0.1
          ctx.quadraticCurveTo(
            (point.x + previous.x) / 2,
            (point.y + previous.y) / 2 + sag,
            point.x,
            point.y,
          )
        })
        ctx.stroke()
        // 横跨路面的指路牌
        view.along(9.5, 1.25, 26, (depth, index) => {
          const a = view.project(depth, -1.24)
          const b = view.project(depth, 1.24)
          const unit = ground * a.scale
          const color = steel[hazeIndex(depth, 8, 16)]
          const beam = a.y - unit * 1.42
          ctx.fillStyle = color
          const post = Math.max(1, unit * 0.03)
          ctx.fillRect(a.x - post / 2, beam, post, a.y - beam)
          ctx.fillRect(b.x - post / 2, beam, post, b.y - beam)
          ctx.fillRect(a.x, beam, b.x - a.x, post * 0.8)
          ctx.fillRect(a.x, beam + unit * 0.09, b.x - a.x, post * 0.5)
          if (depth < 9) {
            // 架子错开一点再描一遍，线头出一点格
            const slip = unit * 0.022
            const stroke = Math.max(1, unit * 0.013)
            const penColor = pens[hazeIndex(depth, 9, pens.length)]
            for (const [index, line] of [
              [
                { x: a.x - slip, y: a.y + slip },
                { x: a.x - slip * 0.4, y: beam - slip * 1.6 },
              ],
              [
                { x: b.x + slip, y: b.y + slip },
                { x: b.x + slip * 0.6, y: beam - slip * 1.6 },
              ],
              [
                { x: a.x - slip * 3, y: beam - slip * 0.5 },
                { x: b.x + slip * 3, y: beam - slip * 0.8 },
              ],
            ].entries()) {
              pen(ctx, line, {
                color: penColor,
                width: stroke,
                wobble: unit * 0.008,
                zoom: (unit / ground) * 1.4,
                seed: index + 30,
              })
            }
          }
          const total = b.x - a.x
          const boards = 2 + (Math.abs(index) % 2)
          const reach = 0.56
          for (let board = 0; board < boards; board += 1) {
            const w = (total * reach) / boards
            const x = a.x + (total * (1 - reach)) / 2 + w * board + w * 0.05
            const h = Math.min(unit * 0.2, w * 0.56)
            const y = beam - h * 0.22
            const haze = 0.2 + Math.min(0.6, depth / 26)
            ctx.fillStyle = css(tone(mix(sign, middle, haze)))
            ctx.beginPath()
            ctx.roundRect(x, y, w * 0.9, h, h * 0.08)
            ctx.fill()
            if (depth > 13) continue
            ctx.strokeStyle = pens[hazeIndex(depth, 9, pens.length)]
            ctx.lineWidth = Math.max(0.9, h * 0.045)
            ctx.stroke()
            ctx.strokeStyle = css(white, 0.95)
            ctx.lineWidth = Math.max(0.6, h * 0.035)
            ctx.strokeRect(x + h * 0.07, y + h * 0.07, w * 0.9 - h * 0.14, h * 0.86)
            // 箭头与代替地名的横线
            ctx.lineWidth = Math.max(0.8, h * 0.07)
            const cx = x + w * 0.2
            const cy = y + h * 0.5
            const turn = board === 0 ? -0.5 : board === boards - 1 ? 0.5 : 0
            ctx.save()
            ctx.translate(cx, cy)
            ctx.rotate(turn)
            ctx.beginPath()
            ctx.moveTo(0, h * 0.26)
            ctx.lineTo(0, -h * 0.24)
            ctx.moveTo(-h * 0.14, -h * 0.08)
            ctx.lineTo(0, -h * 0.25)
            ctx.lineTo(h * 0.14, -h * 0.08)
            ctx.stroke()
            ctx.restore()
            ctx.beginPath()
            ctx.moveTo(x + w * 0.38, y + h * 0.38)
            ctx.lineTo(x + w * (0.62 + 0.16 * random(index * 3 + board)), y + h * 0.38)
            ctx.moveTo(x + w * 0.38, y + h * 0.64)
            ctx.lineTo(x + w * (0.52 + 0.16 * random(index * 5 + board)), y + h * 0.64)
            ctx.stroke()
          }
        })
      },
      front(ctx) {
        glow(ctx, width * 0.5, horizonY, width * 0.7, sun, 0.4, 0.2)
      },
    }
  },
}
