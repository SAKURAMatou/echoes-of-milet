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
import { hazeIndex, roadFill, strip, wall } from './road'
import type { SceneDefinition } from './types'

/** 湖边每隔这么远有一盏灯和一张长椅，任何时候都看得到一两处 */
const REST_STEP = 5.5

/** 休止：湖畔的夜路。不赶路，也没有车道线；湖面映着月牙和远山，长椅空着，灯一直亮着 */
export const lakesideNight: SceneDefinition = {
  shape: { horizon: 0.46, halfWidth: 0.25, bend: 2.6, wavelength: 36 },
  create(road, tones) {
    const { width, height, horizonY, ground } = road
    const { dark, top, middle, bottom, tone } = tones
    const white: Rgb = [1, 1, 1]
    const lampColor = rgb('#ffbf78')
    const warm = tone(lampColor)
    const moonlight = tone(mix(middle, rgb('#cfe2ff'), 0.4))
    const shore = tone(mix(bottom, rgb('#3d5a55'), 0.28))
    const far = tone(mix(middle, top, 0.35))
    const land = tones.ramp(mix(shore, dark ? [0, 0, 0] : bottom, 0.3), far)
    const grass = tones.ramp(mix(shore, rgb('#7d9a86'), 0.16), far)
    const trunk = mix(shore, dark ? [0, 0, 0] : rgb('#4b5a63'), 0.55)
    const wood = tones.ramp(trunk, far, 8)
    const moonlit = tones.ramp(mix(trunk, middle, 0.2), mix(far, middle, 0.25), 8)
    /** 灯芯、萤火虫、月牙只有几个像素宽，可以比文字允许的亮度更亮 */
    const spark = dark ? rgb('#ffe2ae') : warm

    /** 阔叶树的剪影，朝着月亮的一侧微微发亮；越远越淡 */
    const trees = wood.map((color, depth) =>
      [1, 2, 3].map((seed) =>
        sprite(260, 260, (ctx) => {
          ctx.fillStyle = color
          ctx.beginPath()
          ctx.moveTo(122, 260)
          ctx.quadraticCurveTo(127, 210, 126, 150)
          ctx.lineTo(134, 150)
          ctx.quadraticCurveTo(133, 210, 140, 260)
          ctx.fill()
          const crown = (count: number, shift: number, size: number, salt: number) => {
            for (let leaf = 0; leaf < count; leaf += 1) {
              const key = seed * 300 + salt + leaf
              const angle = random(key) * Math.PI * 2
              const spread = Math.sqrt(random(key + 31)) * size
              const y = Math.sin(angle) * spread * 0.78
              ctx.beginPath()
              ctx.arc(
                130 + shift + Math.cos(angle) * spread * (1.12 + 0.2 * (y / size)),
                112 + shift * 0.9 + y,
                5 + 11 * random(key + 63),
                0,
                7,
              )
              ctx.fill()
            }
          }
          crown(150, 0, 92, 0)
          ctx.fillStyle = moonlit[depth]
          crown(60, -17, 60, 150)
        }),
      ),
    )
    /** 一丛芦苇 */
    const reeds = grass
      .filter((_, index) => index % 2 === 0)
      .map((color) =>
        sprite(120, 120, (ctx) => {
          ctx.strokeStyle = color
          ctx.lineCap = 'round'
          for (let blade = 0; blade < 34; blade += 1) {
            const x = 22 + 76 * random(blade + 3)
            const lean = (random(blade + 40) - 0.4) * 52
            const tall = 34 + 78 * random(blade + 80)
            ctx.lineWidth = 1.6 + 1.4 * random(blade + 120)
            ctx.beginPath()
            ctx.moveTo(x, 120)
            ctx.quadraticCurveTo(x + lean * 0.2, 120 - tall * 0.6, x + lean, 120 - tall)
            ctx.stroke()
          }
        }),
      )
    const halo = sprite(128, 128, (ctx) => glow(ctx, 64, 64, 64, warm, 0.9))
    const firefly = sprite(32, 32, (ctx) => {
      glow(ctx, 16, 16, 16, tone(rgb('#d8ec8e')), 0.8)
      ctx.fillStyle = css(dark ? rgb('#f1ffc0') : tone(rgb('#d8ec8e')))
      ctx.beginPath()
      ctx.arc(16, 16, 2.2, 0, 7)
      ctx.fill()
    })

    const mountains = (ctx: CanvasRenderingContext2D) => {
      const layers: [size: number, tint: number, peaks: number][] = [
        [0.2, 0.32, 3],
        [0.13, 0.6, 4],
        [0.06, 0.85, 7],
      ]
      layers.forEach(([size, tint, peaks], index) => {
        ridge(ctx, {
          width,
          base: horizonY + 1,
          height: height * size,
          peaks,
          seed: 210 + index * 9,
          shape: (u) => 0.7 + 0.5 * Math.abs(u - 0.34),
          fill: verticalGradient(ctx, horizonY - height * size, horizonY, [
            [0, css(tone(mix(middle, bottom, tint)))],
            [1, css(tone(mix(middle, bottom, tint * 0.55)))],
          ]),
        })
      })
    }

    // 手机上标题靠左、顶部总览占得更多，月亮放到右边低一些的位置
    const narrow = width < 600
    const moon = {
      x: width * (narrow ? 0.8 : 0.24),
      y: horizonY * (narrow ? 0.5 : 0.38),
      radius: Math.min(width, height) * 0.032,
    }

    return {
      back(ctx) {
        ctx.fillStyle = verticalGradient(ctx, 0, horizonY, [
          [0, css(top)],
          [0.7, css(mix(top, middle, 0.7))],
          [1, css(middle)],
        ])
        ctx.fillRect(0, 0, width, horizonY + 1)
        if (dark) {
          for (let index = 0; index < 70; index += 1) {
            const y = horizonY * 0.8 * random(index + 300)
            const size = 0.5 + 0.9 * random(index + 500)
            ctx.fillStyle = css(white, (0.15 + 0.45 * random(index + 9)) * (1 - y / horizonY))
            ctx.fillRect(width * random(index + 100), y, size * 1.4, size * 1.4)
          }
        }
        glow(ctx, moon.x, moon.y, width * 0.34, moonlight, 0.6)
        // 月牙：两段弧线围成的细细一弯
        ctx.fillStyle = css(dark ? rgb('#fff6de') : tone(white))
        ctx.save()
        ctx.translate(moon.x, moon.y)
        ctx.rotate(-0.5)
        ctx.beginPath()
        ctx.arc(0, 0, moon.radius, -Math.PI / 2, Math.PI / 2)
        ctx.ellipse(0, 0, moon.radius * 0.66, moon.radius, 0, Math.PI / 2, -Math.PI / 2, true)
        ctx.fill()
        ctx.restore()
        mountains(ctx)

        // 湖面：没有风浪，山和天都倒映在里面
        ctx.fillStyle = verticalGradient(ctx, horizonY, height, [
          [0, css(middle)],
          [0.35, css(mix(top, middle, 0.45))],
          [1, css(mix(top, bottom, 0.5))],
        ])
        ctx.fillRect(0, horizonY, width, ground)
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, horizonY, width, ground)
        ctx.clip()
        ctx.globalAlpha = 0.6
        ctx.translate(0, horizonY * 2)
        ctx.scale(1, -1)
        mountains(ctx)
        ctx.restore()
        glow(ctx, width * 0.4, horizonY, width * 0.6, moonlight, 0.5, 0.07)
        // 月光落在水面上，断成一段一段
        for (let index = 0; index < 34; index += 1) {
          const t = index / 33
          const spread = width * (0.012 + 0.05 * t)
          const length = spread * (0.5 + 1.1 * random(index + 20))
          ctx.fillStyle = css(moonlight, 0.85 - 0.5 * t)
          ctx.fillRect(
            moon.x + (random(index + 60) - 0.5) * spread - length / 2,
            horizonY + ground * (0.05 + 0.62 * Math.pow(t, 1.4)),
            length,
            1 + 1.6 * t,
          )
        }
        // 很淡的水纹
        for (let index = 0; index < 60; index += 1) {
          const t = Math.pow(random(index + 700), 1.6)
          const length = width * (0.03 + 0.14 * t) * (0.5 + random(index + 760))
          ctx.fillStyle = css(moonlight, 0.1 + 0.12 * random(index + 820))
          ctx.fillRect(
            width * random(index + 880) - length / 2,
            horizonY + ground * (0.03 + 0.9 * t),
            length,
            1,
          )
        }
        // 水面上的薄雾
        for (let index = 0; index < 5; index += 1) {
          glow(
            ctx,
            width * (0.05 + 0.22 * index),
            horizonY + ground * (0.02 + 0.07 * random(index + 5)),
            width * (0.24 + 0.16 * random(index + 15)),
            middle,
            0.4,
            0.12,
          )
        }
        // 对岸有几户人家还亮着灯，光落进水里
        for (const [index, u] of [0.07, 0.115, 0.37, 0.405, 0.46].entries()) {
          const x = width * u
          const y = horizonY - height * 0.006 * (1 + random(index + 2))
          ctx.fillStyle = verticalGradient(ctx, horizonY, horizonY + ground * 0.09, [
            [0, css(warm, 0.55)],
            [1, css(warm, 0)],
          ])
          ctx.fillRect(x - 1, horizonY + 2, 2, ground * 0.09)
          glow(ctx, x, y, width * 0.014, warm, 0.8)
          ctx.fillStyle = css(spark)
          ctx.fillRect(x - 1, y - 1, 2, 2)
        }
      },
      way(ctx, view) {
        // 靠岸一侧是缓坡和树
        wall(ctx, road, view, {
          side: 1.25,
          rise: (world) => 0.05 + 0.24 * noise(world * 0.55, 8),
          lean: () => 1.1,
          colors: land,
          haze: 7,
        })
        view.along(1.5, 0.7, 17, (depth, index) => {
          if (random(index + 70) < 0.25) return
          const foot = view.project(depth, 2.2 + 1.9 * random(index))
          const h = ground * (0.95 + 0.65 * random(index + 40)) * foot.scale
          const image = trees[hazeIndex(depth, 6, trees.length)][Math.floor(random(index + 9) * 3)]
          ctx.drawImage(
            image,
            foot.x - h * 0.5,
            foot.y - h * 0.97 - ground * 0.12 * foot.scale,
            h,
            h,
          )
        })

        // 湖岸的草地、路面和两条很淡的边线
        strip(ctx, view, -2, -0.98, roadFill(ctx, road, tones, mix(shore, bottom, 0.3), far))
        strip(ctx, view, 0.98, 1.4, roadFill(ctx, road, tones, mix(shore, bottom, 0.4), far))
        strip(ctx, view, -1, 1, roadFill(ctx, road, tones, mix(bottom, middle, 0.42), middle))
        const line = css(moonlight, 0.5)
        strip(ctx, view, -0.93, -0.905, line)
        strip(ctx, view, 0.905, 0.93, line)

        view.along(0.26, 0.6, 12, (depth, index) => {
          const foot = view.project(depth, -1.8 - 0.4 * random(index + 11))
          const h = ground * (0.16 + 0.16 * random(index + 21)) * foot.scale
          ctx.drawImage(
            reeds[hazeIndex(depth, 6, reeds.length)],
            foot.x - h * 0.5,
            foot.y - h * 0.95,
            h,
            h,
          )
        })

        view.along(REST_STEP, 0.7, 24, (depth) => {
          const color = wood[hazeIndex(depth, 9, wood.length)]
          const lamp = view.project(depth, -1.22)
          const unit = ground * lamp.scale
          const headX = lamp.x - unit * 0.1
          const headY = lamp.y - unit * 0.92
          // 灯光落在草地和路面上
          ctx.globalAlpha = 0.6
          ctx.drawImage(halo, headX - unit * 0.62, lamp.y - unit * 0.13, unit * 1.24, unit * 0.26)
          ctx.globalAlpha = 1
          bench(ctx, view.project(depth * 1.02, -1.62), unit, color)
          ctx.strokeStyle = color
          ctx.lineWidth = Math.max(1, unit * 0.017)
          ctx.beginPath()
          ctx.moveTo(lamp.x, lamp.y)
          ctx.lineTo(lamp.x, headY + unit * 0.02)
          ctx.quadraticCurveTo(lamp.x, headY - unit * 0.05, headX, headY - unit * 0.03)
          ctx.stroke()
          ctx.globalAlpha = 0.8
          ctx.drawImage(halo, headX - unit * 0.36, headY - unit * 0.36, unit * 0.72, unit * 0.72)
          ctx.globalAlpha = 1
          ctx.fillStyle = css(spark)
          ctx.beginPath()
          ctx.arc(headX, headY, Math.max(1, unit * 0.017), 0, 7)
          ctx.fill()
        })

        // 草丛里的萤火虫
        view.along(0.36, 0.8, 9, (depth, index) => {
          const side = random(index + 31) < 0.55 ? -1 : 1
          const p = view.project(depth, side * (1.25 + 1.3 * random(index + 51)))
          const y = p.y - ground * (0.08 + 0.42 * random(index + 71)) * p.scale
          const size = Math.max(5, Math.min(26, ground * 0.07 * p.scale))
          ctx.globalAlpha = 0.35 + 0.65 * random(index + 91)
          ctx.drawImage(firefly, p.x - size / 2, y - size / 2, size, size)
        })
        ctx.globalAlpha = 1
      },
    }
  },
}

/** 面向湖的空长椅，从背后看过去 */
function bench(
  ctx: CanvasRenderingContext2D,
  foot: { x: number; y: number },
  unit: number,
  color: string,
) {
  const w = unit * 0.36
  const h = unit * 0.17
  ctx.fillStyle = color
  const left = foot.x - w / 2
  for (const y of [0, 0.24]) ctx.fillRect(left, foot.y - h * (1 - y), w, h * 0.17)
  ctx.fillRect(left - w * 0.03, foot.y - h * 0.47, w * 1.06, h * 0.12)
  for (const u of [0.08, 0.86]) ctx.fillRect(left + w * u, foot.y - h, w * 0.06, h)
}
