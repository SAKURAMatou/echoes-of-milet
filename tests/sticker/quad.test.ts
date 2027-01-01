import assert from 'node:assert/strict'
import test from 'node:test'

import {
  boundsOf,
  fillPolygon,
  hullOf,
  insidePolygon,
  isUpright,
  partAt,
  polygonArea,
  pullQuad,
  rectQuad,
  simplify,
  tightRect,
  tiltedRect,
  tiltOf,
  traceOutline,
  wrapQuad,
  type Point,
  type Quad,
} from '@/composables/sticker/quad'

const box = { x: 20, y: 10, width: 100, height: 40 }
const near = (a: Point, b: Point, slack: number) => Math.hypot(a.x - b.x, a.y - b.y) <= slack
const spin = (points: Point[], degrees: number, cx: number, cy: number) => {
  const angle = (degrees * Math.PI) / 180
  return points.map(({ x, y }) => ({
    x: cx + (x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle),
    y: cy + (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle),
  }))
}

test('画成遮罩再描边，回到原来的四边形', () => {
  const quad = rectQuad(box)
  const mask = fillPolygon(quad, 160, 70)
  assert.equal(
    mask.reduce((sum, value) => sum + value, 0),
    4000,
  )
  const outline = simplify(traceOutline(mask, 160, 70), 0.5)
  assert.equal(outline.length, 4)
  assert.ok(quad.every((corner) => outline.some((point) => near(point, corner, 0.01))))
})

test('描边能处理只靠一个角相连的像素', () => {
  const mask = Uint8Array.from([1, 0, 0, 0, 1, 1, 0, 1, 1])
  const outline = traceOutline(mask, 3, 3)
  assert.ok(outline.length < 20)
  assert.ok(polygonArea(outline) >= 1)
})

test('倾斜的长方形：最小外框和角度都对得上', () => {
  for (const degrees of [-35, -12, 7, 30]) {
    const points = spin(rectQuad(box), degrees, 70, 30)
    const { angle, area } = tightRect(hullOf(points))
    assert.ok(Math.abs((angle * 180) / Math.PI - degrees) < 0.01)
    assert.ok(Math.abs(area - 4000) < 0.01)
    assert.ok(Math.abs((tiltOf(points as Quad) * 180) / Math.PI - degrees) < 0.01)
  }
})

test('近大远小的牌子和被磨圆的角都还原成四个角', () => {
  const board: Quad = [
    { x: 10, y: 20 },
    { x: 140, y: 5 },
    { x: 150, y: 95 },
    { x: 15, y: 75 },
  ]
  // 每个角切掉一小块
  const cut = board.flatMap((corner, index) =>
    [board[(index + 3) % 4], board[(index + 1) % 4]].map((other) => ({
      x: corner.x + (other.x - corner.x) * 0.06,
      y: corner.y + (other.y - corner.y) * 0.06,
    })),
  )
  const wrapped = wrapQuad(hullOf(cut))!
  board.forEach((corner, index) =>
    assert.ok(near(wrapped[index], corner, 0.01), `第 ${index} 个角`),
  )
})

test('按下的位置：角、边、里面、外面', () => {
  const quad = spin(rectQuad(box), 20, 70, 30) as Quad
  const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  quad.forEach((corner, index) => {
    assert.deepEqual(partAt(quad, corner, 8), { corner: index })
    assert.deepEqual(partAt(quad, middle(corner, quad[(index + 1) % 4]), 8), { edge: index })
  })
  assert.equal(partAt(quad, { x: 70, y: 30 }, 8), 'move')
  assert.equal(partAt(quad, { x: 5, y: 65 }, 8), 'draw')
  // 很小的选区，中间仍然能按住移动
  assert.equal(partAt(rectQuad({ x: 0, y: 0, width: 16, height: 14 }), { x: 8, y: 7 }, 18), 'move')
})

test('拖边时长方形还是长方形，拖角只动一个角，拖过头不接受', () => {
  const quad = rectQuad(box)
  const wider = pullQuad(quad, { edge: 1 }, 15, 40, 10)!
  assert.ok(isUpright(wider))
  assert.deepEqual(boundsOf(wider), { ...box, width: 115 })
  const corner = pullQuad(quad, { corner: 2 }, 6, -5, 10)!
  assert.deepEqual(corner[2], { x: 126, y: 45 })
  assert.deepEqual(corner.slice(0, 2), quad.slice(0, 2))
  assert.equal(pullQuad(quad, { edge: 1 }, -95, 0, 10), null)
  assert.equal(pullQuad(quad, { corner: 0 }, 90, 35, 10), null)
  assert.deepEqual(boundsOf(pullQuad(quad, 'move', 3, 4, 10)!), { ...box, x: 23, y: 14 })
})

test('点在不在多边形里', () => {
  const quad = tiltedRect(rectQuad(box), 0.3)
  assert.ok(insidePolygon(quad, { x: 70, y: 30 }))
  assert.ok(!insidePolygon(quad, { x: 200, y: 30 }))
})
