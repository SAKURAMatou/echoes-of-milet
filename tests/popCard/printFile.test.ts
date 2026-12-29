import assert from 'node:assert/strict'
import test from 'node:test'
import { crc32, inflateSync } from 'node:zlib'

import { withDpi } from '@/composables/popCard/pngDpi'
import { writePdf } from '@/composables/popCard/printPdf'

const unzip = (bytes: Uint8Array) => new Uint8Array(inflateSync(bytes))

function samplePdf() {
  const place = { x: 5, y: 5, width: 10, height: 20 }
  const cut = [['M', 5, 5], ['L', 15, 5], ['C', 15, 10, 15, 20, 5, 25], ['Z']] as const
  const size = { place, width: 10, height: 2 }
  const solid = new Uint8Array(20)
  solid.set([1, 0, 0, 0, 0, 0, 0, 1, 1, 0], 0)
  return writePdf([
    {
      width: 20,
      height: 30,
      cut: cut.map((step) => [...step]) as never,
      image: { kind: 'color', ...size, rgb: new Uint8Array(60), alpha: new Uint8Array(20) },
    },
    { width: 20, height: 30, cut: [], image: { kind: 'white', ...size, solid } },
  ])
}

test('PDF 的索引指向每个对象的开头', () => {
  const pdf = Buffer.from(samplePdf())
  const text = pdf.toString('latin1')
  const start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)![1])
  assert.equal(text.slice(start, start + 4), 'xref')
  const offsets = [...text.slice(start).matchAll(/(\d{10}) 00000 n /g)].map(([, at]) => Number(at))
  assert.equal(offsets.length, 12)
  offsets.forEach((at, index) => {
    assert.ok(text.startsWith(`${index + 1} 0 obj\n`, at), `对象 ${index + 1}`)
  })
})

test('PDF 是 1:1 尺寸，白墨和切割线是专色', () => {
  const pdf = Buffer.from(samplePdf())
  const text = pdf.toString('latin1')
  // 20×30 毫米
  assert.equal(text.match(/\/MediaBox \[0 0 56\.6929 85\.0394\]/g)?.length, 2)
  assert.match(text, /\/Separation \/White/)
  assert.match(text, /\/Separation \/CutContour/)

  const streams = [...text.matchAll(/\/Length (\d+)>>\nstream\n/g)].map((match) => {
    const from = match.index + match[0].length
    return unzip(pdf.subarray(from, from + Number(match[1])))
  })
  const content = Buffer.from(streams[0]).toString()
  assert.match(content, /\/CutContour CS 1 SCN/)
  assert.match(content, /5 5 m\n15 5 l\n15 10 15 20 5 25 c\nh\nS/)
  // 每行 10 个像素，补齐到两个字节
  assert.deepEqual([...streams.at(-1)!], [0b10000001, 0b10000000, 0, 0])
})

test('PNG 写入实际尺寸，其余内容不变', () => {
  const png = new Uint8Array(60).map((_, index) => index)
  const file = Buffer.from(withDpi(png, 350))
  assert.deepEqual([...file.subarray(0, 33)], [...png.subarray(0, 33)])
  assert.deepEqual([...file.subarray(54)], [...png.subarray(33)])
  assert.equal(file.toString('latin1', 37, 41), 'pHYs')
  // 350 dpi 约等于每米 13780 个像素
  assert.equal(file.readUInt32BE(41), 13780)
  assert.equal(file[49], 1)
  assert.equal(file.readUInt32BE(50), crc32(file.subarray(37, 50)))
})
