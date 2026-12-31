import { css, glow, mix, random, rgb, verticalGradient } from './kit'
import { dashes, hazeIndex, roadFill, scuff, strip, trail } from './road'
import { brush, loops, pen, type Point } from './sketch'
import type { SceneDefinition } from './types'

/** 5 am：凌晨五点的城市道路。路灯还没熄，天空已经泛白，偶尔有一辆车开远 */
export const cityDawn: SceneDefinition = {
  shape: { horizon: 0.45, halfWidth: 0.4, bend: 1.5, wavelength: 58 },
  create(road, tones) {
    const { width, height, horizonY, ground, half } = road
    const { top, middle, bottom, tone } = tones
    const white = tone([1, 1, 1])
    const warm = tone(rgb('#ffd892'))
    const night = tone(mix(top, rgb('#4d5b7c'), 0.6))
    const front = tones.ramp(mix(night, bottom, 0.15), mix(middle, top, 0.35))
    const flank = tones.ramp(mix(night, white, 0.24), mix(middle, white, 0.2))
    const poles = tones.ramp(rgb('#5b6781'), mix(middle, top, 0.5))
    const ink = tones.pen
    const pens = tones.pens(mix(middle, top, 0.4))

    return {
      back(ctx) {
        ctx.fillStyle = verticalGradient(ctx, 0, horizonY, [
          [0, css(night)],
          [0.3, css(top)],
          [0.72, css(mix(top, middle, 0.72))],
          [1, css(middle)],
        ])
        ctx.fillRect(0, 0, width, horizonY + 1)
        glow(ctx, width * 0.5, horizonY, width * 0.55, tone(rgb('#ffd9bf')), 0.9, 0.42)
        brush(ctx, { x: 0, y: 0, width, height: horizonY }, [white, night, middle], {
          count: 44,
          alpha: 0.08,
        })
        // 最后几颗星和一弯残月
        for (let index = 0; index < 22; index += 1) {
          ctx.fillStyle = css(white, 0.25 + 0.5 * random(index))
          ctx.beginPath()
          ctx.arc(
            width * random(index + 60),
            horizonY * 0.55 * random(index + 20),
            0.6 + 0.6 * random(index + 5),
            0,
            7,
          )
          ctx.fill()
        }
        const moon = { x: width * 0.2, y: height * 0.17, r: Math.min(width, height) * 0.022 }
        ctx.fillStyle = css(white)
        ctx.beginPath()
        ctx.arc(moon.x, moon.y, moon.r, -Math.PI * 0.62, Math.PI * 0.38)
        ctx.arc(
          moon.x - moon.r * 0.42,
          moon.y + moon.r * 0.12,
          moon.r * 0.94,
          Math.PI * 0.27,
          -Math.PI * 0.5,
          true,
        )
        ctx.fill()

        loops(
          ctx,
          { x: moon.x - moon.r * 0.1, y: moon.y },
          { x: moon.r * 1.5, y: moon.r * 1.5 },
          { color: css(white, 0.75), width: 1, turns: 1.6, seed: 5 },
        )

        // 远处的天际线
        for (const [layer, tint] of [0.28, 0.52].entries()) {
          const roofs: Point[] = []
          const unit = width * (0.05 + layer * 0.018)
          ctx.fillStyle = css(tone(mix(middle, night, tint)))
          for (let index = -1; index * unit < width + unit; index += 1) {
            const key = index + layer * 60
            const u = Math.abs((index * unit) / width - 0.5) * 2
            const h = height * (0.05 + 0.12 * random(key + 7)) * (0.65 + 0.75 * u)
            const w = unit * (0.62 + 0.42 * random(key + 13))
            ctx.fillRect(index * unit, horizonY - h, w, h + 2)
            if (random(key + 3) > 0.76)
              ctx.fillRect(index * unit + w * 0.45, horizonY - h * 1.22, 1.5, h * 0.3)
            roofs.push(
              { x: index * unit, y: horizonY },
              { x: index * unit, y: horizonY - h },
              { x: index * unit + w, y: horizonY - h },
              { x: index * unit + w, y: horizonY },
            )
          }
          pen(ctx, roofs, { color: css(ink, 0.32 + layer * 0.16), width: 1.1, seed: layer + 4 })
        }
        // 一座电波塔
        const tower = { x: width * 0.63, h: height * 0.25 }
        ctx.strokeStyle = css(tone(mix(middle, rgb('#a55a52'), 0.5)))
        ctx.lineWidth = 1.4
        ctx.beginPath()
        for (const s of [-1, 1]) {
          ctx.moveTo(tower.x + s * tower.h * 0.16, horizonY)
          ctx.quadraticCurveTo(
            tower.x + s * tower.h * 0.035,
            horizonY - tower.h * 0.42,
            tower.x,
            horizonY - tower.h,
          )
        }
        for (let index = 1; index < 11; index += 1) {
          const t = index / 11
          const w = tower.h * 0.16 * Math.pow(1 - t, 2)
          ctx.moveTo(tower.x - w, horizonY - tower.h * t)
          ctx.lineTo(tower.x + w, horizonY - tower.h * t)
        }
        ctx.stroke()
        glow(ctx, width * 0.5, horizonY - height * 0.02, width * 0.7, middle, 0.75, 0.14)

        ctx.fillStyle = verticalGradient(ctx, horizonY, height, [
          [0, css(middle)],
          [0.3, css(tone(mix(middle, bottom, 0.7)))],
          [1, css(bottom)],
        ])
        ctx.fillRect(0, horizonY, width, ground)
      },
      way(ctx, view) {
        // 人行道
        strip(ctx, view, -2.1, 2.1, roadFill(ctx, road, tones, mix(bottom, white, 0.34), middle))

        // 两侧的楼：正面朝向镜头，侧面沿着街道
        view.along(2.1, 0.35, 22, (depth, index) => {
          for (const s of [-1, 1]) {
            const key = index * 2 + (s > 0 ? 1 : 0)
            const length = 1.55 + 0.4 * random(key + 1)
            const inner = s * (1.72 + 0.3 * random(key + 2))
            const h = ground * (0.95 + 2 * random(key + 3))
            const near = Math.max(0.4, depth)
            const a = view.project(near, inner)
            const b = view.project(depth + length, inner)
            const edge = s < 0 ? -20 : width + 20
            const tint = hazeIndex(depth, 6.5, 16)
            ctx.fillStyle = flank[tint]
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.lineTo(b.x, b.y - h * b.scale)
            ctx.lineTo(a.x, a.y - h * a.scale)
            ctx.fill()
            // 沿街一侧零星亮着的窗
            if (depth > 0.4 && depth < 11) {
              for (let row = 1; row < 7; row += 1) {
                for (let column = 0; column < 4; column += 1) {
                  const lit = random(key * 13 + row * 5 + column)
                  if (lit < 0.42 || row * 0.3 * ground > h * 0.86) continue
                  const p = view.project(
                    near + ((depth + length - near) * (column + 0.24)) / 4,
                    inner,
                  )
                  const q = view.project(
                    near + ((depth + length - near) * (column + 0.72)) / 4,
                    inner,
                  )
                  const y = row * 0.3 * ground
                  ctx.fillStyle = lit > 0.9 ? css(warm) : css(tone(mix(night, white, 0.44)), 0.5)
                  ctx.beginPath()
                  ctx.moveTo(p.x, p.y - y * p.scale)
                  ctx.lineTo(q.x, q.y - y * q.scale)
                  ctx.lineTo(q.x, q.y - (y + 0.13 * ground) * q.scale)
                  ctx.lineTo(p.x, p.y - (y + 0.13 * ground) * p.scale)
                  ctx.fill()
                  if (lit < 0.62 || depth > 7) continue
                  // 窗框只画两边，不闭合
                  ctx.strokeStyle = pens[hazeIndex(depth, 4, pens.length)]
                  ctx.lineWidth = Math.max(0.6, 1.3 * Math.min(1, p.scale + 0.2))
                  ctx.beginPath()
                  ctx.moveTo(p.x, p.y - (y - 0.012 * ground) * p.scale)
                  ctx.lineTo(p.x, p.y - (y + 0.136 * ground) * p.scale)
                  ctx.lineTo(q.x, q.y - (y + 0.126 * ground) * q.scale)
                  ctx.stroke()
                }
              }
            }
            ctx.fillStyle = front[tint]
            ctx.fillRect(Math.min(a.x, edge), a.y - h * a.scale, Math.abs(edge - a.x), h * a.scale)
            if (depth > 12) continue
            // 屋顶和墙角：描两遍，线头略微出头
            const roof = a.y - h * a.scale
            const over = 5 * a.scale + 1
            ctx.strokeStyle = pens[hazeIndex(depth, 5, pens.length)]
            ctx.lineCap = 'round'
            for (const pass of [0, 1]) {
              const slip = (random(key + 50 + pass * 9) - 0.5) * (pass ? 11 : 5) * a.scale
              const wall = b.y - h * b.scale
              ctx.lineWidth = Math.max(0.6, (pass ? 1.2 : 2) * Math.min(1.2, a.scale + 0.25))
              ctx.beginPath()
              ctx.moveTo(edge, roof + slip)
              ctx.quadraticCurveTo((edge + a.x) / 2, roof - slip, a.x - s * over, roof - slip * 0.4)
              ctx.moveTo(a.x + s * over * 0.4, roof - slip)
              ctx.quadraticCurveTo(
                (a.x + b.x) / 2,
                (roof + wall) / 2 + slip,
                b.x - s * 2,
                wall + slip * 0.4,
              )
              ctx.moveTo(a.x + slip * 0.5, roof - over)
              ctx.quadraticCurveTo(a.x - slip * 0.7, (roof + a.y) / 2, a.x + slip * 0.3, a.y)
              ctx.stroke()
            }
            // 屋檐下的几笔排线
            ctx.beginPath()
            for (let stroke = 0; stroke < 7; stroke += 1) {
              const x = a.x + s * (10 + stroke * 9) * a.scale
              ctx.moveTo(x, roof + 5 * a.scale)
              ctx.lineTo(x - 3 * a.scale, roof + (14 + 16 * random(key * 3 + stroke)) * a.scale)
            }
            ctx.stroke()
          }
        })

        strip(ctx, view, -1.03, 1.03, css(tone(mix(night, white, 0.5))))
        strip(ctx, view, -1, 1, roadFill(ctx, road, tones, mix(night, bottom, 0.45), middle))
        // 斑马线
        view.along(13, 0.6, 18, (depth) => {
          ctx.fillStyle = css(white, 0.85)
          for (let side = -0.92; side < 0.9; side += 0.17) {
            const a = view.project(Math.max(0.7, depth), side)
            const b = view.project(Math.max(0.7, depth), side + 0.085)
            const c = view.project(depth + 0.5, side + 0.085)
            const d = view.project(depth + 0.5, side)
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.lineTo(c.x, c.y)
            ctx.lineTo(d.x, d.y)
            ctx.fill()
          }
        })
        for (const s of [-1, 1]) {
          trail(ctx, road, view, s * 1.03, { color: css(ink, 0.6), ticks: s * 0.05 })
        }
        scuff(ctx, view, css(ink, 0.18))
        const line = css(white, 0.9)
        strip(ctx, view, -0.026, -0.01, line)
        strip(ctx, view, 0.01, 0.026, line)
        for (const side of [-0.5, 0.5]) {
          dashes(ctx, view, side, { step: 1, length: 0.45, width: 0.012, color: line })
        }

        // 开远的一辆车，和镜头保持距离
        const car = view.project(8.5, 0.25)
        const w = half * 0.3 * car.scale
        ctx.fillStyle = css(tone(rgb('#5f6a80')))
        ctx.beginPath()
        ctx.roundRect(car.x - w / 2, car.y - w * 0.72, w, w * 0.66, w * 0.14)
        ctx.fill()
        ctx.strokeStyle = pens[2]
        ctx.lineWidth = 1.1
        ctx.stroke()
        for (const s of [-1, 1]) {
          glow(ctx, car.x + s * w * 0.36, car.y - w * 0.34, w * 0.5, rgb('#ff6a55'), 0.9)
        }

        view.along(1.9, 0.62, 20, (depth, index) => {
          const s = index % 2 ? 1 : -1
          const p = view.project(depth, s * 1.14)
          const h = ground * 1.3 * p.scale
          const reach = -s * ground * 0.26 * p.scale
          ctx.strokeStyle = poles[hazeIndex(depth, 7, 16)]
          ctx.lineWidth = Math.max(0.8, 7 * p.scale)
          ctx.beginPath()
          ctx.moveTo(p.x, p.y)
          ctx.lineTo(p.x, p.y - h * 0.9)
          ctx.quadraticCurveTo(p.x, p.y - h, p.x + reach, p.y - h)
          ctx.stroke()
          glow(ctx, p.x + reach, p.y - h, ground * 0.42 * p.scale + 4, warm, 0.95)
          glow(ctx, p.x + reach, p.y - h, ground * 0.07 * p.scale + 2, white, 1)
          if (depth < 7) {
            const size = ground * 0.05 * p.scale
            loops(
              ctx,
              { x: p.x + reach, y: p.y - h },
              { x: size, y: size },
              { color: css(white, 0.9), width: 1.3, turns: 1.9, seed: 7 },
            )
          }
          // 落在路面上的光
          glow(ctx, p.x + reach * 1.2, p.y, ground * 0.6 * p.scale, warm, 0.5, 0.18)
        })
      },
      front(ctx) {
        glow(ctx, width * 0.5, horizonY, width * 0.6, tone(rgb('#ffe9d8')), 0.35, 0.22)
      },
    }
  },
}
