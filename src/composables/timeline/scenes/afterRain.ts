import {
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
import { cliff, dashes, hazeIndex, NEAR, rail, roadFill, scuff, strip, trail, wall } from './road'
import { brush, hatch, loops, pen } from './sketch'
import type { SceneDefinition } from './types'

/** Made of Glass：雨后透明的山间道路。路面映着天光，叶尖挂着雨滴，远山从雾里露出来 */
export const afterRain: SceneDefinition = {
  shape: { horizon: 0.45, halfWidth: 0.32, bend: 5.4, wavelength: 27 },
  create(road, tones) {
    const { width, height, horizonY, ground } = road
    const { top, middle, bottom, tone } = tones
    const white = tone([1, 1, 1])
    const forest = tone(rgb('#7fa398'))
    const leaf = tone(rgb('#86b39a'))
    const slope = tones.ramp(rgb('#7c988d'), middle)
    const slopes = ['#86a795', '#93b29e', '#a2bda8'].map((hex) => tones.ramp(rgb(hex), middle))
    const ink = tones.pen
    // 树和树叶的线很密，颜色要比别处浅，免得压住文字
    const pens = tones
      .pens(middle, 7)
      .map((_, index) => css(tones.line(mix(ink, middle, 0.06 + index * 0.12)), 0.8))
    /** 阔叶树：一团团受光的树冠，远处的更淡 */
    const trees = Array.from({ length: 7 }, (_, depth) =>
      [1, 2, 3].map((seed) =>
        sprite(230, 250, (ctx) => {
          const haze = depth / 6.6
          const shade = (hex: string) => css(tone(mix(rgb(hex), middle, haze)))
          ctx.fillStyle = shade('#6f8a80')
          ctx.fillRect(111, 150, 8, 100)
          const tiers: [string, number, number][] = [
            ['#79a08c', 0, 1],
            ['#8fb79d', -9, 0.82],
            ['#abcfb4', -20, 0.56],
          ]
          tiers.forEach(([hex, rise, size], tier) => {
            ctx.fillStyle = shade(hex)
            for (let leafy = 0; leafy < 16; leafy += 1) {
              const key = seed * 100 + leafy
              const angle = random(key) * Math.PI * 2
              const spread = Math.sqrt(random(key + 31)) * 74 * size
              ctx.beginPath()
              ctx.arc(
                115 + Math.cos(angle) * spread - tier * 7,
                104 + Math.sin(angle) * spread * 0.86 + rise,
                (15 + 17 * random(key + 63)) * (0.62 + 0.38 * size),
                0,
                7,
              )
              ctx.fill()
            }
          })
          // 树冠绕着画两圈，树干描一笔
          loops(
            ctx,
            { x: 112, y: 100 },
            { x: 84, y: 76 },
            { color: pens[depth], width: 2.9, seed: seed + 2, turns: 1.8, lobes: 9 },
          )
          loops(
            ctx,
            { x: 98, y: 84 },
            { x: 36, y: 30 },
            { color: pens[depth], width: 2, seed: seed + 6, turns: 1.3, lobes: 5 },
          )
          ctx.strokeStyle = pens[depth]
          ctx.lineCap = 'round'
          ctx.lineWidth = 2.2
          ctx.beginPath()
          ctx.moveTo(110, 168)
          ctx.quadraticCurveTo(113, 210, 109, 249)
          ctx.moveTo(120, 172)
          ctx.quadraticCurveTo(118, 214, 122, 249)
          ctx.stroke()
        }),
      ),
    )
    const bush = tones.ramp(rgb('#9cbda4'), mix(middle, bottom, 0.2))
    const wet = tone(mix(bottom, rgb('#8aa3a6'), 0.55))

    /** 一片叶子，叶尖可以挂一滴水 */
    const drawLeaf = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      length: number,
      angle: number,
      color: Rgb,
      alpha: number,
      drop: boolean,
    ) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      const gradient = ctx.createLinearGradient(0, 0, length, 0)
      gradient.addColorStop(0, css(color, alpha))
      gradient.addColorStop(1, css(tone(mix(color, white, 0.45)), alpha))
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(length * 0.42, -length * 0.3, length, 0)
      ctx.quadraticCurveTo(length * 0.42, length * 0.24, 0, 0)
      ctx.fill()
      ctx.strokeStyle = css(white, alpha * 0.7)
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(length * 0.06, 0)
      ctx.lineTo(length * 0.9, 0)
      ctx.stroke()
      // 叶缘描两遍，内侧几笔短线
      ctx.strokeStyle = css(ink, alpha * 0.85)
      ctx.lineCap = 'round'
      for (const slip of [0, 1]) {
        ctx.lineWidth = slip ? 0.9 : 1.8
        ctx.beginPath()
        ctx.moveTo(-slip * 3, slip * 2)
        ctx.quadraticCurveTo(length * 0.42, -length * (0.3 + slip * 0.09), length * 1.04, slip * 2)
        ctx.quadraticCurveTo(length * 0.42, length * (0.24 + slip * 0.08), 0, slip * 3)
        ctx.stroke()
      }
      ctx.lineWidth = 0.9
      ctx.beginPath()
      for (let stroke = 0; stroke < 6; stroke += 1) {
        const u = 0.26 + stroke * 0.09
        ctx.moveTo(length * u, -length * 0.27 * Math.sin(u * Math.PI) * 0.5)
        ctx.lineTo(length * (u + 0.02), -length * 0.05)
      }
      ctx.stroke()
      ctx.restore()
      if (drop) {
        const tipX = x + Math.cos(angle) * length
        const tipY = y + Math.sin(angle) * length
        droplet(ctx, tipX, tipY + length * 0.07, length * 0.075)
      }
    }
    /** 透明的水滴：下缘透光，左上角有高光 */
    const droplet = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) => {
      const gradient = ctx.createLinearGradient(x, y - radius, x, y + radius)
      gradient.addColorStop(0, css(tone(mix(forest, bottom, 0.4)), 0.75))
      gradient.addColorStop(1, css(white, 0.95))
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.moveTo(x, y - radius * 1.7)
      ctx.quadraticCurveTo(x + radius * 1.1, y - radius * 0.3, x + radius, y + radius * 0.2)
      ctx.arc(x, y + radius * 0.2, radius, 0, Math.PI)
      ctx.quadraticCurveTo(x - radius * 1.1, y - radius * 0.3, x, y - radius * 1.7)
      ctx.fill()
      ctx.fillStyle = css(white)
      ctx.beginPath()
      ctx.arc(x - radius * 0.35, y - radius * 0.05, radius * 0.24, 0, 7)
      ctx.fill()
    }

    const mountains = (ctx: CanvasRenderingContext2D) => {
      const layers: [number, number, number, number][] = [
        [0.3, 0.34, 5, 0.8],
        [0.23, 0.56, 6, 0.7],
        [0.16, 0.78, 7, 0.65],
        [0.09, 1, 9, 0.5],
      ]
      layers.forEach(([size, tint, peaks, mistAlpha], index) => {
        const outlines = ridge(ctx, {
          width,
          base: horizonY + 1,
          height: height * size,
          peaks,
          seed: 120 + index * 6,
          sharp: 1.25,
          shape: (u) => 0.6 + 0.62 * Math.abs(u - (index % 2 ? 0.62 : 0.4)) * 1.6,
          fill: verticalGradient(ctx, horizonY - height * size * 0.85, horizonY, [
            [0, css(tone(mix(middle, forest, tint)))],
            [1, css(tone(mix(middle, forest, tint * 0.35)))],
          ]),
        })
        for (const outline of outlines) {
          pen(ctx, outline, { color: css(ink, 0.45 + index * 0.1), width: 2, seed: index + 3 })
          hatch(ctx, outline, { color: css(ink, 0.54), length: 15, seed: index + 9 })
        }
        // 山脚的雾
        for (let puff = 0; puff < 4; puff += 1) {
          glow(
            ctx,
            width * random(index * 11 + puff),
            horizonY - height * size * (0.18 + 0.2 * random(index * 5 + puff)),
            width * (0.22 + 0.2 * random(index * 7 + puff)),
            white,
            mistAlpha * 0.6,
            0.2,
          )
        }
      })
    }

    return {
      back(ctx) {
        ctx.fillStyle = verticalGradient(ctx, 0, horizonY, [
          [0, css(top)],
          [0.7, css(middle)],
          [1, css(white)],
        ])
        ctx.fillRect(0, 0, width, horizonY + 1)
        glow(ctx, width * 0.56, horizonY * 0.55, width * 0.5, white, 1)
        brush(ctx, { x: 0, y: 0, width, height: horizonY }, [white, top], {
          count: 36,
          alpha: 0.23,
        })
        // 一道很淡的虹
        const colors = ['#f4b9b4', '#f6d9a8', '#eef0b0', '#b7e0c0', '#aed0ec', '#cdbfe6']
        colors.forEach((color, index) => {
          // 像彩铅来回涂出来的：每种颜色几笔，长短不齐
          ctx.strokeStyle = css(tone(rgb(color)), 0.16)
          ctx.lineWidth = Math.max(1.6, width * 0.0032)
          for (let stroke = 0; stroke < 4; stroke += 1) {
            const key = index * 7 + stroke
            ctx.beginPath()
            ctx.arc(
              width * (0.3 + 0.004 * (random(key) - 0.5)),
              horizonY * (1.2 + 0.012 * (random(key + 50) - 0.5)),
              width * (0.5 - index * 0.007 - stroke * 0.0019),
              Math.PI * (1 + 0.1 * random(key + 90)),
              Math.PI * (2 - 0.12 * random(key + 70)),
            )
            ctx.stroke()
          }
        })
        mountains(ctx)
        ctx.fillStyle = verticalGradient(ctx, horizonY, height, [
          [0, css(tone(mix(white, middle, 0.5)))],
          [0.25, css(tone(mix(middle, bottom, 0.6)))],
          [1, css(bottom)],
        ])
        ctx.fillRect(0, horizonY, width, ground)
        brush(
          ctx,
          { x: 0, y: horizonY + ground * 0.16, width, height: ground * 0.84 },
          [leaf, white],
          { count: 26, alpha: 0.2, seed: 5 },
        )
      },
      way(ctx, view) {
        // 临谷一侧是低矮的灌木，靠山一侧是长满树的山坡
        wall(ctx, road, view, {
          side: -1.4,
          rise: (world) => 0.04 + 0.16 * noise(world * 2.4, 12),
          lean: () => -0.35,
          colors: bush,
          haze: 6,
        })
        strip(ctx, view, 1, 1.5, roadFill(ctx, road, tones, mix(leaf, bottom, 0.4), middle))
        cliff(ctx, road, view, {
          side: 1.42,
          rise: (world) => 0.7 + 1.1 * noise(world * 0.3, 4),
          lean: 0.7,
          faces: slopes,
          pens,
          haze: 6,
        })
        view.along(0.62, 0.55, 15, (depth, index) => {
          for (const side of [-1, 1]) {
            const key = index * 2 + (side > 0 ? 1 : 0)
            if (side < 0 && random(key + 70) < 0.45) continue
            const lateral = side > 0 ? 1.72 + 0.75 * random(key) : -2 - 1.9 * random(key)
            const foot = view.project(depth, lateral)
            const lift = side > 0 ? ground * (0.35 + 0.5 * random(key + 5)) * foot.scale : 0
            const h = ground * (0.75 + 0.6 * random(key + 40)) * foot.scale
            const image =
              trees[hazeIndex(depth, 4.5, trees.length)][Math.floor(random(key + 9) * 3)]
            ctx.drawImage(image, foot.x - h * 0.46, foot.y - lift - h * 0.98, h * 0.92, h)
          }
        })

        strip(ctx, view, -1.12, 1.12, roadFill(ctx, road, tones, wet, white))
        // 湿路面：倒映天光，越靠近地平线越亮
        strip(
          ctx,
          view,
          -1,
          1,
          verticalGradient(ctx, horizonY, height, [
            [0, css(white, 0.95)],
            [0.28, css(white, 0.5)],
            [0.62, css(tone(mix(top, white, 0.4)), 0.28)],
            [1, css(white, 0.06)],
          ]),
        )
        const sheen = ctx.createLinearGradient(width * 0.36, 0, width * 0.76, 0)
        sheen.addColorStop(0, css(white, 0))
        sheen.addColorStop(0.5, css(white, 0.55))
        sheen.addColorStop(1, css(white, 0))
        strip(ctx, view, -1, 1, sheen)

        // 积水：映着天光的浅色水面，边缘不规则
        view.along(0.7, 0.8, 11, (depth, index) => {
          if (random(index + 3) < 0.35) return
          const lateral = (random(index + 21) - 0.5) * 1.3
          const reach = 0.16 + 0.24 * random(index + 8)
          const rim = Array.from({ length: 9 }, (_, corner) => {
            const angle = (corner / 9) * Math.PI * 2
            const wobble = 0.7 + 0.45 * random(index * 17 + corner)
            return view.project(
              Math.max(0.6, depth + Math.sin(angle) * reach * 0.55 * wobble),
              lateral + Math.cos(angle) * reach * wobble,
            )
          })
          ctx.beginPath()
          rim.forEach((point, corner) => {
            const next = rim[(corner + 1) % rim.length]
            const middleX = (point.x + next.x) / 2
            const middleY = (point.y + next.y) / 2
            if (corner) ctx.quadraticCurveTo(point.x, point.y, middleX, middleY)
            else ctx.moveTo(middleX, middleY)
          })
          ctx.quadraticCurveTo(
            rim[0].x,
            rim[0].y,
            (rim[0].x + rim[1].x) / 2,
            (rim[0].y + rim[1].y) / 2,
          )
          ctx.fillStyle = css(white, 0.5)
          ctx.fill()
          ctx.strokeStyle = css(ink, 0.6)
          ctx.lineWidth = Math.max(0.7, 2.4 / depth)
          ctx.stroke()
          // 水面上映着的一两笔
          const across = rim[0].x - rim[4].x
          const centerY = (rim[2].y + rim[6].y) / 2
          ctx.lineWidth = Math.max(0.6, 1.5 / depth)
          ctx.beginPath()
          for (const [u, v, reachX] of [
            [0.3, -0.12, 0.3],
            [0.42, 0.1, 0.22],
          ]) {
            const x = rim[4].x + across * u
            const y = centerY + (rim[2].y - rim[6].y) * v
            ctx.moveTo(x, y)
            ctx.quadraticCurveTo(x + across * reachX * 0.5, y - 3 / depth, x + across * reachX, y)
          }
          ctx.stroke()
        })
        scuff(ctx, view, css(ink, 0.23))
        trail(ctx, road, view, 1.12, { color: css(ink, 0.92), ticks: 0.05 })
        strip(ctx, view, -0.94, -0.905, css(white, 0.95))
        strip(ctx, view, 0.905, 0.94, css(white, 0.95))
        dashes(ctx, view, 0, { step: 0.9, length: 0.4, width: 0.02, color: css(white) })

        // 临谷一侧的护栏
        view.along(0.7, NEAR * 0.8, 14, (depth) => {
          const p = view.project(depth, -1.12)
          const h = ground * 0.15 * p.scale
          ctx.fillStyle = slope[hazeIndex(depth, 9, 16)]
          ctx.fillRect(p.x - 2 * p.scale, p.y - h, Math.max(1, 5 * p.scale), h)
        })
        rail(ctx, road, view, -1.12, 0.09, 0.15, css(white, 0.92))
        trail(ctx, road, view, -1.12, { color: css(ink, 0.9), rise: () => 0.155, width: 2.7 })
        trail(ctx, road, view, -1.12, { color: css(ink, 0.68), rise: () => 0.086, width: 2 })
      },
      front(ctx) {
        glow(ctx, width * 0.5, horizonY, width * 0.65, white, 0.6, 0.16)
        // 从两个上角垂下来的枝叶
        const unit = Math.min(width, height) * 0.1
        for (const side of [-1, 1]) {
          const originX = side < 0 ? -unit * 0.3 : width + unit * 0.3
          for (let branch = 0; branch < 3; branch += 1) {
            const length = unit * (3.4 - branch * 0.7)
            const startY = height * (0.05 + 0.07 * branch)
            const sag = unit * (1.3 + branch * 0.5)
            const point = (t: number) => ({
              x: originX - side * length * t,
              y: startY + sag * t * t,
            })
            ctx.strokeStyle = css(forest, 0.8)
            ctx.lineWidth = 2
            ctx.beginPath()
            for (let step = 0; step <= 12; step += 1) {
              const p = point(step / 12)
              ctx.lineTo(p.x, p.y)
            }
            ctx.stroke()
            for (let index = 1; index <= 11; index += 1) {
              const key = branch * 20 + index + (side > 0 ? 100 : 0)
              const p = point(index / 11)
              const away = index % 2 ? 1 : -1
              const angle =
                (side < 0 ? 0.25 : Math.PI - 0.25) +
                away * (0.5 + 0.35 * random(key)) * (side < 0 ? 1 : -1)
              drawLeaf(
                ctx,
                p.x,
                p.y,
                unit * (0.42 + 0.26 * random(key + 7)),
                angle,
                random(key + 2) > 0.5 ? leaf : forest,
                0.78,
                random(key + 9) > 0.45,
              )
            }
          }
        }
      },
    }
  },
}
