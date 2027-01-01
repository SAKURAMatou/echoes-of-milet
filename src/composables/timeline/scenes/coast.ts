import { cloud, css, fractal, glow, mix, noise, random, rgb, ridge, verticalGradient } from './kit'
import { cliff, dashes, hazeIndex, NEAR, rail, roadFill, scuff, strip, trail } from './road'
import { brush, cloudLine, curl, hatch, pen } from './sketch'
import type { SceneDefinition } from './types'

/** eyes：沿着海岸延伸的公路。左边是海，右边是山崖；有阳光，也有阴雨 */
export const coast: SceneDefinition = {
  shape: { horizon: 0.42, halfWidth: 0.34, bend: 5.2, wavelength: 38 },
  create(road, tones) {
    const { width, height, horizonY, ground } = road
    const { top, middle, bottom, tone } = tones
    const white = tone([1, 1, 1])
    const sunlight = tone(rgb('#fffdf2'))
    const storm = tone(mix(top, rgb('#6d8497'), 0.55))
    const deep = tone(mix(bottom, rgb('#2f7296'), 0.62))
    const shallow = tone(mix(bottom, rgb('#a8dcd8'), 0.55))
    const rock = tone(mix(rgb('#8c8f86'), bottom, 0.18))
    // 同一面岩壁的几种受光
    const faces = [0, 0.1, 0.2, 0.3].map((light) =>
      tones.ramp(mix(rock, rgb('#f3e9d6'), light), mix(middle, bottom, 0.38)),
    )
    const grass = tones.ramp(rgb('#8fa78c'), mix(middle, bottom, 0.45))

    const ink = tones.pen
    const pens = tones.pens(middle)

    return {
      back(ctx) {
        ctx.fillStyle = verticalGradient(ctx, 0, horizonY, [
          [0, css(top)],
          [0.62, css(mix(top, middle, 0.75))],
          [1, css(middle)],
        ])
        ctx.fillRect(0, 0, width, horizonY + 1)
        // 右上方放晴，左边压着一片雨云
        glow(ctx, width * 0.66, horizonY * 0.3, width * 0.5, sunlight, 0.95)
        for (let index = 0; index < 4; index += 1) {
          cloud(
            ctx,
            width * (0.5 + 0.17 * index),
            horizonY * (0.62 - 0.1 * random(index)),
            width * 0.2,
            white,
            0.55,
            index * 17,
          )
        }
        for (let index = 0; index < 5; index += 1) {
          cloud(
            ctx,
            width * (-0.02 + 0.13 * index),
            horizonY * (0.2 + 0.13 * random(index + 3)),
            width * 0.3,
            storm,
            0.42,
            index * 29 + 5,
          )
        }
        brush(ctx, { x: 0, y: 0, width, height: horizonY }, [white, storm], {
          count: 36,
          alpha: 0.15,
        })
        // 云的轮廓
        for (let index = 0; index < 5; index += 1) {
          cloudLine(
            ctx,
            width * (0.02 + 0.24 * index),
            horizonY * (0.3 + 0.2 * random(index + 3)),
            width * (0.17 + 0.09 * random(index)),
            { color: css(index % 2 ? ink : white, index % 2 ? 0.4 : 0.9), seed: index + 2 },
          )
        }
        // 远处海面上的雨脚
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 0, width, horizonY)
        ctx.clip()
        for (let index = 0; index < 60; index += 1) {
          const t = index / 59
          const x = width * (-0.02 + 0.36 * t)
          const strength = Math.sin(t * Math.PI) * (0.1 + 0.16 * random(index))
          ctx.fillStyle = verticalGradient(
            ctx,
            horizonY * (0.36 + 0.14 * random(index + 5)),
            horizonY,
            [
              [0, css(storm, 0)],
              [0.45, css(storm, strength)],
              [1, css(storm, strength * 0.7)],
            ],
          )
          ctx.beginPath()
          ctx.moveTo(x, horizonY * 0.3)
          ctx.lineTo(x + width * 0.022, horizonY * 0.3)
          ctx.lineTo(x - width * 0.03, horizonY)
          ctx.lineTo(x - width * 0.052, horizonY)
          ctx.fill()
        }
        // 从云缝里落到海面的光
        for (let index = 0; index < 4; index += 1) {
          const x = width * (0.36 + 0.07 * index)
          ctx.fillStyle = verticalGradient(ctx, horizonY * 0.3, horizonY, [
            [0, css(sunlight, 0)],
            [0.4, css(sunlight, 0.42)],
            [1, css(sunlight, 0.2)],
          ])
          ctx.beginPath()
          ctx.moveTo(x + width * 0.09, horizonY * 0.3)
          ctx.lineTo(x + width * 0.11, horizonY * 0.3)
          ctx.lineTo(x + width * 0.035, horizonY)
          ctx.lineTo(x - width * 0.03, horizonY)
          ctx.fill()
        }
        ctx.restore()

        // 海
        ctx.fillStyle = verticalGradient(ctx, horizonY, height, [
          [0, css(deep)],
          [0.16, css(mix(deep, shallow, 0.35))],
          [0.6, css(shallow)],
          [1, css(mix(shallow, white, 0.2))],
        ])
        ctx.fillRect(0, horizonY, width, ground)
        brush(
          ctx,
          { x: 0, y: horizonY + ground * 0.05, width, height: ground * 0.95 },
          [white, deep],
          { count: 40, alpha: 0.2, seed: 4 },
        )
        glow(ctx, width * 0.4, horizonY + ground * 0.05, width * 0.26, white, 0.8, 0.16)
        // 海平线
        pen(
          ctx,
          [
            { x: 0, y: horizonY + 1 },
            { x: width, y: horizonY + 1 },
          ],
          { color: css(ink, 0.75), width: 2, wobble: 2, seed: 9 },
        )
        for (let index = 0; index < 260; index += 1) {
          const t = Math.pow(random(index + 1), 1.7)
          const y = horizonY + ground * (0.008 + t * 0.95)
          const x = width * (random(index + 400) * 1.1 - 0.05)
          const length = width * (0.014 + 0.12 * t) * (0.4 + random(index + 800))
          ctx.strokeStyle = css(
            random(index + 90) > 0.35 ? white : deep,
            0.3 + 0.35 * random(index),
          )
          ctx.lineWidth = 0.7 + 2.2 * t
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.quadraticCurveTo(x + length * 0.5, y - 1 - 6 * t, x + length, y + 0.5)
          ctx.stroke()
        }
        // 一层层伸进海里的岬角
        for (const [index, reach] of [0.62, 0.78, 0.93].entries()) {
          const outlines = ridge(ctx, {
            width,
            base: horizonY + ground * (0.012 + index * 0.02),
            height: height * (0.1 + index * 0.05),
            peaks: 5 + index,
            seed: 40 + index,
            fill: css(tone(mix(middle, rock, 0.32 + index * 0.24))),
            shape: (u) => Math.pow(Math.max(0, (u - (1.36 - reach)) / reach), 0.55) * 1.25,
          })
          for (const outline of outlines) {
            pen(ctx, outline, {
              color: css(ink, 0.52 + index * 0.15),
              width: 2,
              seed: index + 3,
            })
            hatch(ctx, outline, { color: css(ink, 0.6), length: 12 + index * 3, seed: index + 8 })
          }
        }
      },
      way(ctx, view) {
        // 浪花沿着岸线
        for (const [index, side] of [-2.75, -2.25, -1.92].entries()) {
          ctx.beginPath()
          view.depths.forEach((depth) => {
            if (depth > 22) return
            const world = depth - view.offset
            const point = view.project(depth, side + waveShift(world, index))
            ctx.lineTo(point.x, point.y)
          })
          ctx.strokeStyle = css(white, 0.45 + index * 0.2)
          ctx.lineWidth = 2 + index * 1.4
          ctx.stroke()
        }
        // 浪尖一个个卷起来的小圈
        ctx.strokeStyle = css(white, 0.95)
        ctx.lineCap = 'round'
        for (const [near, far, thickness] of [
          [0.7, 2, 3],
          [2, 4.5, 1.9],
          [4.5, 11, 1.1],
        ]) {
          ctx.lineWidth = thickness
          ctx.beginPath()
          view.along(0.42, near, far, (depth, index) => {
            const row = Math.floor(random(index + 520) * 3)
            const side = [-3.3, -2.75, -2.25][row]
            const p = view.project(depth, side + waveShift(depth - view.offset, row % 2))
            curl(ctx, p.x, p.y, ground * (0.03 + 0.03 * random(index + 540)) * p.scale)
          })
          ctx.stroke()
        }
        // 护坡
        strip(
          ctx,
          view,
          -1.78,
          -1,
          roadFill(ctx, road, tones, rgb('#a9b3a4'), mix(middle, bottom, 0.5)),
        )
        // 岸边的礁石
        view.along(0.3, 0.7, 9, (depth, index) => {
          if (random(index + 60) < 0.35) return
          const point = view.project(depth, -1.9 + 0.3 * random(index))
          const size = ground * (0.03 + 0.06 * random(index + 7)) * point.scale
          ctx.fillStyle = faces[index & 1][hazeIndex(depth, 8, 16)]
          ctx.beginPath()
          for (let corner = 0; corner <= 6; corner += 1) {
            const angle = Math.PI * (1 + corner / 6)
            const radius = size * (0.7 + 0.6 * random(index * 9 + corner))
            ctx.lineTo(point.x + Math.cos(angle) * radius * 1.7, point.y + Math.sin(angle) * radius)
          }
          ctx.fill()
          ctx.strokeStyle = pens[hazeIndex(depth, 6, pens.length)]
          ctx.lineWidth = Math.max(0.8, 2.6 * point.scale)
          ctx.stroke()
        })

        // 山崖紧贴着路的另一侧
        strip(
          ctx,
          view,
          1,
          1.5,
          roadFill(ctx, road, tones, rgb('#a3b295'), mix(middle, bottom, 0.4)),
        )
        cliff(ctx, road, view, {
          side: 1.42,
          rise: (world) => 1.15 + 1.35 * fractal(world * 0.24, 5),
          lean: 0.55,
          faces,
          cap: grass,
          pens,
          haze: 8,
        })

        strip(ctx, view, -1.08, 1.12, roadFill(ctx, road, tones, rgb('#b3bfc4'), middle))
        trail(ctx, road, view, 1.12, { color: css(ink, 0.92), ticks: 0.05 })
        scuff(ctx, view, css(ink, 0.3))
        strip(ctx, view, -0.95, -0.92, css(white, 0.95))
        strip(ctx, view, 0.92, 0.95, css(white, 0.95))
        dashes(ctx, view, 0, { step: 0.9, length: 0.42, width: 0.018, color: css(white) })

        // 临海的护栏
        const shade = css(tone(mix(rock, deep, 0.3)))
        view.along(0.62, NEAR * 0.8, 16, (depth) => {
          const point = view.project(depth, -1.05)
          const post = ground * 0.17 * point.scale
          ctx.fillStyle = shade
          ctx.fillRect(
            point.x - 2 * point.scale,
            point.y - post,
            Math.max(1, 5 * point.scale),
            post,
          )
        })
        for (const [low, high] of [
          [0.1, 0.17],
          [0.05, 0.075],
        ]) {
          rail(ctx, road, view, -1.05, low, high, css(white))
        }
        trail(ctx, road, view, -1.05, { color: css(ink, 0.92), rise: () => 0.182, width: 2.7 })
        trail(ctx, road, view, -1.05, { color: css(ink, 0.75), rise: () => 0.044, width: 2 })
      },
      front(ctx) {
        glow(ctx, width * 0.62, horizonY, width * 0.5, sunlight, 0.3, 0.3)
      },
    }
  },
}

/** 岸线的起伏 */
const waveShift = (world: number, row: number) => 0.5 * (noise(world * 0.8, row) - 0.5)
