import { context2d } from '@/composables/wallpaper/photoSource'

/** 低于 LOW 的算背景，高于 HIGH 的算人物，中间平滑过渡 */
const LOW = 0.38
const HIGH = 0.72

export const tightAlpha = Uint8ClampedArray.from({ length: 256 }, (_, value) => {
  const t = Math.min(1, Math.max(0, (value / 255 - LOW) / (HIGH - LOW)))
  return t * t * (3 - 2 * t) * 255
})

/** 收紧遮罩边缘：半透明的淡影会被白边放大成粗细不匀的一圈，GIF 也存不了半透明 */
export function tightenMask(mask: HTMLCanvasElement) {
  const context = context2d(mask, { willReadFrequently: true })
  const image = context.getImageData(0, 0, mask.width, mask.height)
  for (let i = 3; i < image.data.length; i += 4) image.data[i] = tightAlpha[image.data[i]]
  context.putImageData(image, 0, 0)
}
