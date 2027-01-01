import assert from 'node:assert/strict'
import test from 'node:test'

import { encodeGif, encodeWithin, type GifFrame } from '@/composables/sticker/encodeGif'

const SIZE = 48
const SQUARE = { width: SIZE, height: SIZE }

/** 读出 GIF 的尺寸、色表和每帧的时间、清除方式、是否有透明色 */
function inspect(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const word = (at: number) => view.getUint16(at, true)
  const frames: { delay: number; dispose: number; transparent: boolean }[] = []
  let at = 13 + (bytes[10] & 0x80 ? 3 * 2 ** ((bytes[10] & 7) + 1) : 0)
  let loops = false
  const skipBlocks = () => {
    while (bytes[at]) at += bytes[at] + 1
    at += 1
  }
  while (bytes[at] !== 0x3b) {
    assert.ok(at < bytes.length, 'GIF 没有正常结束')
    if (bytes[at] === 0x21) {
      if (bytes[at + 1] === 0xf9) {
        const flags = bytes[at + 3]
        frames.push({
          delay: word(at + 4) * 10,
          dispose: (flags >> 2) & 7,
          transparent: Boolean(flags & 1),
        })
      } else if (bytes[at + 1] === 0xff) loops = true
      at += 2
      skipBlocks()
    } else {
      assert.equal(bytes[at], 0x2c)
      const flags = bytes[at + 9]
      at += 10 + (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0) + 1
      skipBlocks()
    }
  }
  return { width: word(6), height: word(8), frames, loops }
}

function picture(color: (x: number, y: number) => number[]): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) pixels.set(color(x, y), (y * SIZE + x) * 4)
  }
  return pixels
}

/** 固定的伪随机数，测试结果每次一样 */
function noise(seed: number) {
  let state = seed
  return () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff
    return state % 256
  }
}

const square = (offset: number, background: number[]) =>
  picture((x, y) =>
    x >= offset && x < offset + 16 && y >= 16 && y < 32 ? [178, 90, 114, 255] : background,
  )

test('透明底：每帧先清空再画，时间和循环都写对', () => {
  const frames: GifFrame[] = [4, 12, 20].map((offset) => ({
    pixels: square(offset, [0, 0, 0, 0]),
    delay: 100,
  }))
  const gif = inspect(encodeGif(frames, SQUARE, 64))
  assert.deepEqual([gif.width, gif.height, gif.loops], [SIZE, SIZE, true])
  assert.equal(gif.frames.length, 3)
  assert.ok(gif.frames.every((frame) => frame.dispose === 2 && frame.transparent))
  assert.ok(gif.frames.every((frame) => frame.delay === 100))
})

test('不透明的画面只记录变化，静止背景几乎不占体积', () => {
  const random = noise(7)
  const background = picture(() => [random(), random(), random(), 255])
  const still = Array.from({ length: 10 }, () => ({ pixels: background, delay: 100 }))
  const one = encodeGif(still.slice(0, 1), SQUARE, 128).length
  const ten = encodeGif(still, SQUARE, 128)
  const extra = (ten.length - one) / 9
  assert.ok(extra < one * 0.1, `静止的一帧占 ${extra} 字节，第一帧 ${one} 字节`)
  const gif = inspect(ten)
  assert.equal(gif.frames[0].transparent, false)
  assert.ok(gif.frames.slice(1).every((frame) => frame.transparent && frame.dispose === 1))
})

test('四周固定透明时也只记录变化，体积不会变大', () => {
  const random = noise(11)
  const banded = picture((_, y) =>
    y < 12 || y >= 36 ? [0, 0, 0, 0] : [random(), random(), random(), 255],
  )
  const frames = Array.from({ length: 10 }, () => ({ pixels: banded, delay: 100 }))
  const one = encodeGif(frames.slice(0, 1), SQUARE, 128).length
  const ten = encodeGif(frames, SQUARE, 128)
  assert.ok((ten.length - one) / 9 < one * 0.15)
  assert.ok(inspect(ten).frames.every((frame) => frame.transparent && frame.dispose === 1))
})

test('全部透明的画面也能编码', () => {
  const pixels = picture(() => [0, 0, 0, 0])
  assert.equal(inspect(encodeGif([{ pixels, delay: 1000 }], SQUARE, 255)).frames.length, 1)
})

test('超出体积时先减颜色再抽帧，总时长不变', () => {
  const random = noise(3)
  const frames = Array.from({ length: 12 }, () => ({
    pixels: picture(() => [random(), random(), random(), 255]),
    delay: 100,
  }))
  const best = encodeWithin(frames, SQUARE, Infinity)
  assert.deepEqual([best.frames, best.colors, best.oversize], [12, 255, false])

  const limited = encodeWithin(frames, SQUARE, best.bytes.length * 0.45)
  assert.equal(limited.oversize, false)
  assert.ok(limited.colors < 255 && limited.frames < 12)
  const time = inspect(limited.bytes).frames.reduce((sum, { delay }) => sum + delay, 0)
  assert.equal(time, 1200)

  assert.equal(encodeWithin(frames, SQUARE, 100).oversize, true)
})
