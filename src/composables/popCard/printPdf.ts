import { zlibSync } from 'fflate'

import type { Box, PathStep } from './standPlan'

/**
 * 只为印刷文件写的最小 PDF：每页一张图加切割线，1:1 尺寸。
 * 白墨和切割线用专色，印刷软件能单独认出来；名称是行业里通用的写法。
 */
const POINTS_PER_MM = 72 / 25.4
/** 切割线的粗细，毫米 */
const HAIRLINE = 0.09

export type PdfImage = { place: Box; width: number; height: number } & (
  | { kind: 'color'; rgb: Uint8Array; alpha: Uint8Array }
  /** 每个像素 0 或 1，1 是要印白墨的地方 */
  | { kind: 'white'; solid: Uint8Array }
)

export interface PdfPage {
  /** 毫米 */
  width: number
  height: number
  image: PdfImage
  cut: PathStep[]
}

const round = (value: number) => String(Math.round(value * 10_000) / 10_000)
const drawPath = (steps: PathStep[]) =>
  steps
    .map(([type, ...values]) =>
      type === 'Z' ? 'h' : `${values.map(round).join(' ')} ${{ M: 'm', L: 'l', C: 'c' }[type]}`,
    )
    .join('\n')

/** 八个像素并成一个字节，每行从新的字节开始 */
function packBits(solid: Uint8Array, width: number, height: number) {
  const stride = Math.ceil(width / 8)
  const bits = new Uint8Array(stride * height)
  for (let i = 0; i < solid.length; i += 1) {
    if (!solid[i]) continue
    const x = i % width
    bits[Math.floor(i / width) * stride + (x >> 3)] |= 128 >> (x & 7)
  }
  return bits
}

export function writePdf(pages: PdfPage[]): Uint8Array {
  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let length = 0
  const write = (chunk: Uint8Array | string) => {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk
    chunks.push(bytes)
    length += bytes.length
  }
  const add = (id: number, dictionary: string, data?: Uint8Array) => {
    offsets[id] = length
    if (!data) return write(`${id} 0 obj\n${dictionary}\nendobj\n`)
    const packed = zlibSync(data, { level: 6 })
    write(`${id} 0 obj\n<<${dictionary} /Filter /FlateDecode /Length ${packed.length}>>\nstream\n`)
    write(packed)
    write('\nendstream\nendobj\n')
  }
  const spot = (name: string, cmyk: string) =>
    `[/Separation /${name} /DeviceCMYK <</FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [${cmyk}] /N 1>>]`

  // 第二行的高位字节让传输工具把它当作二进制文件
  write('%PDF-1.4\n')
  write(new Uint8Array([37, 226, 227, 207, 211, 10]))
  const first = 5
  // 每页依次是：页面、内容、图片、图片的透明度
  const pageId = (index: number) => first + index * 4
  add(1, '<</Type /Catalog /Pages 2 0 R>>')
  const kids = pages.map((_, index) => `${pageId(index)} 0 R`).join(' ')
  add(2, `<</Type /Pages /Count ${pages.length} /Kids [${kids}]>>`)
  add(3, spot('White', '0 0 0 1'))
  add(4, spot('CutContour', '0 1 0 0'))

  pages.forEach(({ width, height, image, cut }, index) => {
    const id = pageId(index)
    const { x, y, width: wide, height: tall } = image.place
    const [right, top] = [round(width * POINTS_PER_MM), round(height * POINTS_PER_MM)]
    const scale = round(POINTS_PER_MM)
    add(
      id,
      `<</Type /Page /Parent 2 0 R /MediaBox [0 0 ${right} ${top}] /Contents ${id + 1} 0 R ` +
        `/Resources <</ColorSpace <</White 3 0 R /CutContour 4 0 R>> /XObject <</Art ${id + 2} 0 R>>>>>>`,
    )
    // 先换成毫米、y 向下，和尺寸表用同样的坐标
    const content = [
      `${scale} 0 0 -${scale} 0 ${top} cm`,
      `q /White cs 1 scn ${round(wide)} 0 0 ${round(-tall)} ${round(x)} ${round(y + tall)} cm /Art Do Q`,
      `/CutContour CS 1 SCN ${HAIRLINE} w`,
      drawPath(cut),
      'S',
    ].join('\n')
    add(id + 1, '', encoder.encode(content))
    const size = `/Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height}`
    if (image.kind === 'white') {
      const bits = packBits(image.solid, image.width, image.height)
      add(id + 2, `${size} /ImageMask true /BitsPerComponent 1 /Decode [1 0]`, bits)
      add(id + 3, 'null')
    } else {
      const depth = '/BitsPerComponent 8'
      add(id + 2, `${size} ${depth} /ColorSpace /DeviceRGB /SMask ${id + 3} 0 R`, image.rgb)
      add(id + 3, `${size} ${depth} /ColorSpace /DeviceGray`, image.alpha)
    }
  })

  const start = length
  const total = first + pages.length * 4
  const entries = offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
  write(`xref\n0 ${total}\n0000000000 65535 f \n${entries.join('')}`)
  write(`trailer\n<</Size ${total} /Root 1 0 R>>\nstartxref\n${start}\n%%EOF\n`)

  const file = new Uint8Array(length)
  let at = 0
  for (const chunk of chunks) {
    file.set(chunk, at)
    at += chunk.length
  }
  return file
}
