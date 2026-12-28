import assert from 'node:assert/strict'
import test from 'node:test'

import { FRAME, measureCut, OPENING, placeSubject } from '@/composables/popCard/layout'
import { createAdjust } from '@/composables/popCard/types'

const NONE = { left: false, right: false, bottom: false }
const FULL = { x: 0.3, y: 0.1, width: 0.4, height: 0.8 }
const BUST = { x: 0.2, y: 0.2, width: 0.6, height: 0.8 }

type Placement = ReturnType<typeof placeSubject>
/** 人物在画框里的实际范围 */
const bounds = (place: Placement, subject: typeof FULL) => ({
  left: place.x + (subject.x - 0.5) * place.width,
  right: place.x + (subject.x + subject.width - 0.5) * place.width,
  top: place.y + (0.5 - subject.y) * place.height,
  bottom: place.y + (0.5 - subject.y - subject.height) * place.height,
})

test('完整的人物站在说明区上方，头顶探出开口', () => {
  const box = bounds(placeSubject(FULL, NONE, 0.7, createAdjust()), FULL)
  assert.ok(box.bottom > OPENING.bottom && box.bottom < OPENING.bottom + 0.2)
  assert.ok(box.top > OPENING.top && box.top < FRAME.height / 2 + 0.2)
  assert.ok(Math.abs(box.left + box.right) < 1e-9)
})

test('下面被截断的照片，断口始终藏在说明区后面', () => {
  const cut = { ...NONE, bottom: true }
  for (const y of [-1, 0, 1]) {
    const box = bounds(placeSubject(BUST, cut, 1, { scale: 1, x: 0, y }), BUST)
    assert.ok(box.bottom <= OPENING.bottom - 0.19, `${box.bottom}`)
  }
  // 断口不能比画框宽，否则转动时会露在外面
  const wide = { x: 0.05, y: 0.4, width: 0.9, height: 0.6 }
  const box = bounds(placeSubject(wide, cut, 1.5, createAdjust()), wide)
  assert.ok(box.right < FRAME.width / 2 - 0.15)
})

test('左右被截断的照片，移动后断口也不会露出来', () => {
  const side = { x: 0, y: 0.1, width: 0.5, height: 0.9 }
  for (const x of [-1, 0, 1]) {
    const cut = { left: true, right: false, bottom: true }
    const box = bounds(placeSubject(side, cut, 0.8, { scale: 0.7, x, y: 0 }), side)
    assert.ok(box.left <= OPENING.left - 0.19)
  }
  const across = { x: 0, y: 0.4, width: 1, height: 0.6 }
  const both = { left: true, right: true, bottom: true }
  const box = bounds(placeSubject(across, both, 0.7, { scale: 0.7, x: 0, y: 0 }), across)
  assert.ok(box.left <= OPENING.left - 0.19 && box.right >= OPENING.right + 0.19)
})

test('贴着照片边缘才算截断；透明图的鼻尖和脚底不算', () => {
  const size = 100
  const alpha = new Uint8ClampedArray(size * size)
  const fill = (left: number, top: number, right: number, bottom: number) => {
    for (let y = top; y < bottom; y += 1) alpha.fill(255, y * size + left, y * size + right)
  }
  const whole = { x: 0, y: 0, width: 1, height: 1 }
  fill(20, 10, 80, 90)
  assert.deepEqual(measureCut(alpha, size, size, whole, 'photo'), NONE)
  fill(0, 30, 20, 36)
  fill(30, 90, 42, 100)
  fill(60, 90, 72, 100)
  assert.deepEqual(measureCut(alpha, size, size, whole, 'transparent'), NONE)
  assert.deepEqual(measureCut(alpha, size, size, whole, 'photo'), {
    left: true,
    right: false,
    bottom: true,
  })
  fill(20, 90, 80, 100)
  assert.equal(measureCut(alpha, size, size, whole, 'transparent').bottom, true)
})
