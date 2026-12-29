import { zipSync } from 'fflate'

import { context2d, createCanvas } from '@/composables/wallpaper/photoSource'
import type { FaceSpec } from './face'
import { cleanMask } from './cleanMask'
import { insetSolid } from './outline'
import { withDpi } from './pngDpi'
import { type PdfImage, writePdf } from './printPdf'
import { paintBaseArt, type Stand, tracePath } from './standArt'
import { basePath, type Box, type PathStep, type StandPlan, standPath } from './standPlan'
import type { PopPicture } from './types'

export const PRINT_DPI = 350
const PX_PER_MM = PRINT_DPI / 25.4
/** 白墨往里缩多少毫米 */
export const WHITE_INSET = 0.3
/** 图纸四周留白，毫米 */
const SHEET_EDGE = 5
/** 比这还小的碎片不印，平方毫米 */
const SPECK = 2

export interface PrintNames {
  pdf: string
  standArt: string
  standWhite: string
  baseArt: string
  baseWhite: string
  proof: string
  readme: string
}

/** 一块要切割的板：画面、白墨和切割线，用同一套毫米坐标 */
interface Board {
  art: HTMLCanvasElement
  /** 画面在板上的位置 */
  place: Box
  /** 整块板的范围 */
  box: Box
  cut: PathStep[]
}

const nextFrame = () => new Promise((resolve) => window.setTimeout(resolve, 0))

/** 从原图按印刷分辨率重新画一遍人物 */
async function paintArtwork(picture: PopPicture, { crop, plan }: Stand) {
  const canvas = createCanvas(plan.art.width * PX_PER_MM, plan.art.height * PX_PER_MM)
  const context = context2d(canvas, { willReadFrequently: true })
  context.imageSmoothingQuality = 'high'
  const draw = (source: CanvasImageSource, scale: number) =>
    context.drawImage(
      source,
      crop.x * scale,
      crop.y * scale,
      crop.width * scale,
      crop.height * scale,
      0,
      0,
      canvas.width,
      canvas.height,
    )
  const { mask, ownAlpha, original } = picture
  const cut = mask && !ownAlpha
  if (cut) {
    const scale = mask.width / picture.image.width
    draw(mask, scale)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height)
    const alpha = new Uint8ClampedArray(pixels.data.length / 4)
    for (let i = 0; i < alpha.length; i += 1) alpha[i] = pixels.data[i * 4 + 3]
    const zoom = canvas.width / (crop.width * scale)
    const clean = cleanMask(alpha, canvas.width, canvas.height, zoom, SPECK * PX_PER_MM ** 2)
    for (let i = 0; i < alpha.length; i += 1) pixels.data[i * 4 + 3] = clean[i]
    context.putImageData(pixels, 0, 0)
    context.globalCompositeOperation = 'source-in'
  }
  const source = await original.open()
  try {
    draw(source.image, original.scale)
  } finally {
    source.close()
  }
  return canvas
}

function readPixels(canvas: HTMLCanvasElement) {
  const { width, height } = canvas
  const { data } = context2d(canvas).getImageData(0, 0, width, height)
  const rgb = new Uint8Array(width * height * 3)
  const alpha = new Uint8ClampedArray(width * height)
  for (let i = 0; i < alpha.length; i += 1) {
    alpha[i] = data[i * 4 + 3]
    // 透明的地方颜色归零，压缩后小得多
    if (!alpha[i]) continue
    rgb[i * 3] = data[i * 4]
    rgb[i * 3 + 1] = data[i * 4 + 1]
    rgb[i * 3 + 2] = data[i * 4 + 2]
  }
  return { width, height, rgb, alpha }
}

/** 黑色代表印白墨，其余透明 */
function paintSolid(solid: Uint8Array, width: number, height: number) {
  const canvas = createCanvas(width, height)
  const context = context2d(canvas)
  const image = context.createImageData(width, height)
  for (let i = 0; i < solid.length; i += 1) image.data[i * 4 + 3] = solid[i] * 255
  context.putImageData(image, 0, 0)
  return canvas
}

async function toPng(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('PNG_FAILED')
  return new Uint8Array(await blob.arrayBuffer())
}

/** 画面和白墨各一张 PNG、各一页 PDF，大小和位置完全对得上 */
async function printBoard({ art, place, box, cut }: Board) {
  const sheet = { width: box.width + SHEET_EDGE * 2, height: box.height + SHEET_EDGE * 2 }
  const [dx, dy] = [SHEET_EDGE - box.x, SHEET_EDGE - box.y]
  const spot = { ...place, x: place.x + dx, y: place.y + dy }
  const moved = cut.map(([type, ...values]) => [
    type,
    ...values.map((value, index) => value + (index % 2 ? dy : dx)),
  ]) as PathStep[]

  const { width, height, rgb, alpha } = readPixels(art)
  const solid = insetSolid(alpha, width, height, WHITE_INSET * PX_PER_MM)
  const onSheet = async (layer: HTMLCanvasElement) => {
    const canvas = createCanvas(sheet.width * PX_PER_MM, sheet.height * PX_PER_MM)
    // 对齐到整像素，画面不会被重新采样
    context2d(canvas).drawImage(
      layer,
      Math.round(spot.x * PX_PER_MM),
      Math.round(spot.y * PX_PER_MM),
    )
    const png = withDpi(await toPng(canvas), PRINT_DPI)
    canvas.width = canvas.height = 0
    return png
  }
  const size = { place: spot, width, height }
  const images: PdfImage[] = [
    { kind: 'color', ...size, rgb, alpha: new Uint8Array(alpha.buffer) },
    { kind: 'white', ...size, solid },
  ]
  return {
    color: await onSheet(art),
    white: await onSheet(paintSolid(solid, width, height)),
    pages: images.map((image) => ({ ...sheet, image, cut: moved })),
  }
}

/** 示意图：两块板放在一起，标出尺寸，方便和厂家沟通 */
function paintProof(boards: Board[]) {
  const [edge, gap, label] = [10, 14, 8]
  const width = Math.max(...boards.map(({ box }) => box.width)) + edge * 2 + label
  const height =
    boards.reduce((sum, { box }) => sum + box.height + label, 0) +
    edge * 2 +
    gap * (boards.length - 1)
  const scale = 1200 / Math.max(width, height)
  const canvas = createCanvas(width * scale, height * scale)
  const context = context2d(canvas)
  context.scale(scale, scale)
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  context.font = `600 4.2px ui-sans-serif, system-ui, sans-serif`
  context.textAlign = 'center'
  let top = edge + label
  for (const { art, place, box, cut } of boards) {
    const left = (width - label - box.width) / 2
    context.save()
    context.translate(left - box.x, top - box.y)
    tracePath(context, cut)
    context.fillStyle = '#e6f3f7'
    context.fill('evenodd')
    context.imageSmoothingQuality = 'high'
    context.drawImage(art, place.x, place.y, place.width, place.height)
    context.strokeStyle = '#e4007f'
    context.lineWidth = 0.35
    context.stroke()
    context.restore()
    context.fillStyle = '#38505c'
    context.fillText(`${box.width.toFixed(1)} mm`, left + box.width / 2, top - 3)
    context.save()
    context.translate(left + box.width + 6, top + box.height / 2)
    context.rotate(-Math.PI / 2)
    context.fillText(`${box.height.toFixed(1)} mm`, 0, 0)
    context.restore()
    top += box.height + gap + label
  }
  return canvas
}

export async function exportStandPrint(
  picture: PopPicture,
  spec: FaceSpec,
  stand: Stand,
  names: PrintNames,
  readme: string,
) {
  const { plan }: { plan: StandPlan } = stand
  const whole = { x: 0, y: 0, width: plan.base.width, height: plan.base.depth }
  const boards: Board[] = [
    {
      art: await paintArtwork(picture, stand),
      place: { x: 0, y: 0, ...plan.art },
      box: plan.box,
      cut: standPath(plan),
    },
    {
      art: paintBaseArt(spec, plan, { scale: PX_PER_MM, stretch: 1 }),
      place: whole,
      box: whole,
      cut: basePath(plan),
    },
  ]
  const [front, base] = [await printBoard(boards[0]), await printBoard(boards[1])]
  await nextFrame()
  const proof = paintProof(boards)
  const files = {
    [names.pdf]: writePdf([...front.pages, ...base.pages]),
    [names.standArt]: front.color,
    [names.standWhite]: front.white,
    [names.baseArt]: base.color,
    [names.baseWhite]: base.white,
    [names.proof]: await toPng(proof),
    // 开头的标记让旧版 Windows 记事本也能认出 UTF-8
    [names.readme]: new TextEncoder().encode(`\uFEFF${readme.replace(/\n/g, '\r\n')}`),
  }
  // 里面的文件都压缩过，这里只打包
  const blob = new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' })
  return { blob, image: proof.toDataURL('image/png') }
}
