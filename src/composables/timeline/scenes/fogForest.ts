import { css, glow, mix, random, rgb, sprite, verticalGradient, type Rgb } from './kit'
import { dashes, hazeIndex, roadFill, strip } from './road'
import type { SceneDefinition } from './types'

const TINTS = 8

/** 一棵针叶树的剪影，层层下垂的枝条 */
function conifer(seed: number, color: string) {
  const width = 150
  const height = 420
  return sprite(width, height, (ctx) => {
    ctx.fillStyle = color
    ctx.fillRect(width / 2 - 3, height * 0.06, 6, height * 0.94)
    const tiers = 30
    for (let tier = 0; tier < tiers; tier += 1) {
      const t = tier / tiers
      const y = height * (0.03 + t * 0.84)
      for (const side of [-1, 1]) {
        const reach =
          width * 0.48 * Math.pow(t, 0.72) * (0.55 + 0.55 * random(seed * 31 + tier * 2 + side))
        const drop = 12 + reach * 0.42
        ctx.beginPath()
        ctx.moveTo(width / 2, y - 8)
        ctx.quadraticCurveTo(
          width / 2 + side * reach * 0.6,
          y + drop * 0.2,
          width / 2 + side * reach,
          y + drop,
        )
        ctx.quadraticCurveTo(width / 2 + side * reach * 0.45, y + drop * 0.85, width / 2, y + 20)
        ctx.fill()
      }
    }
  })
}

/** 出道：雾中的陌生公路。路不宽，两侧是深色的树林，远处只有一点微弱的光 */
export const fogForest: SceneDefinition = {
  shape: { horizon: 0.47, halfWidth: 0.25, bend: 3.4, wavelength: 25 },
  create(road, tones) {
    const { width, height, horizonY, ground } = road
    const { top, middle, bottom, tone } = tones
    const fog = middle
    const night = tone(mix(bottom, [0, 0, 0], 0.35))
    const light = tone(mix(rgb('#f4efd6'), middle, 0.12))
    const treeColors = Array.from({ length: TINTS }, (_, index) =>
      css(tone(mix(night, fog, 0.04 + (index / (TINTS - 1)) * 0.9))),
    )
    const trees = treeColors.map((color) => [1, 2, 3].map((seed) => conifer(seed, color)))

    /** 远处的一排树，两侧高、中间留出路 */
    const treeline = (
      ctx: CanvasRenderingContext2D,
      base: number,
      size: number,
      tint: number,
      gap: number,
      seed: number,
    ) => {
      const step = size * 0.2
      for (let x = -step; x < width + step; x += step) {
        const u = Math.abs(x / width - 0.5) * 2
        if (u < gap * (0.75 + 0.5 * random(seed + x))) continue
        const h = size * (0.55 + 0.5 * random(seed * 3 + x)) * (0.62 + 0.5 * u)
        const image = trees[tint][Math.floor(random(seed + x * 2) * 3)]
        ctx.drawImage(image, x - h * 0.18, base - h, h * 0.36, h)
      }
    }

    return {
      back(ctx) {
        ctx.fillStyle = verticalGradient(ctx, 0, horizonY, [
          [0, css(top)],
          [0.75, css(mix(top, fog, 0.75))],
          [1, css(fog)],
        ])
        ctx.fillRect(0, 0, width, horizonY + 1)
        treeline(ctx, horizonY + ground * 0.02, height * 0.3, 6, 0.1, 11)
        glow(ctx, width / 2, horizonY - height * 0.03, width * 0.3, fog, 0.9, 0.7)
        treeline(ctx, horizonY + ground * 0.05, height * 0.42, 5, 0.3, 23)
        // 远处那一点光
        glow(ctx, width / 2, horizonY - height * 0.035, width * 0.2, light, 0.75)

        ctx.fillStyle = verticalGradient(ctx, horizonY, height, [
          [0, css(fog)],
          [0.22, css(mix(fog, bottom, 0.6))],
          [1, css(night)],
        ])
        ctx.fillRect(0, horizonY, width, ground)
        glow(ctx, width / 2, horizonY + ground * 0.06, width * 0.62, fog, 0.85, 0.16)
      },
      way(ctx, view) {
        const surface: Rgb = tone(mix(bottom, fog, 0.32))
        strip(ctx, view, -1, 1, roadFill(ctx, road, tones, surface, fog))
        const line = css(tone(mix(fog, [1, 1, 1], 0.12)), 0.5)
        strip(ctx, view, -0.9, -0.86, line)
        strip(ctx, view, 0.86, 0.9, line)
        dashes(ctx, view, 0, { step: 1.1, length: 0.42, width: 0.018, color: line, far: 9 })

        view.along(0.5, 0.5, 15, (depth, index) => {
          for (const side of [-1, 1]) {
            const key = index * 2 + (side > 0 ? 1 : 0)
            const offset = 1.5 + random(key) * 2.6
            const foot = view.project(depth, side * offset)
            const h = ground * (1.75 + random(key + 40)) * foot.scale
            const image = trees[hazeIndex(depth, 4.6, TINTS)][Math.floor(random(key + 90) * 3)]
            ctx.drawImage(image, foot.x - h * 0.18, foot.y - h * 0.985, h * 0.36, h)
          }
        })
      },
      front(ctx) {
        // 贴着地面的雾，盖住树脚
        for (let index = 0; index < 9; index += 1) {
          glow(
            ctx,
            width * random(index + 5),
            horizonY + ground * (0.02 + 0.3 * random(index + 15)),
            width * (0.3 + 0.32 * random(index + 25)),
            fog,
            0.34,
            0.2,
          )
        }
        glow(ctx, width / 2, horizonY, width * 0.75, fog, 0.5, 0.18)
        // 光隔着树和雾透过来；光源本身只有几个像素，可以比文字允许的亮度更亮
        glow(ctx, width / 2, horizonY - height * 0.03, height * 0.11, light, 0.85)
        glow(ctx, width / 2, horizonY - height * 0.03, height * 0.018, rgb('#fff3cf'), 1)
      },
    }
  },
}
