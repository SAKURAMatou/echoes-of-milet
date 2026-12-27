import test from 'node:test'
import assert from 'node:assert/strict'

import {
  dockPetPosition,
  petPositionFromSpot,
  petSpotFromPosition,
} from '../../src/composables/pet/petGeometryCore.ts'
import { parsePetPreferences } from '../../src/composables/pet/petPreferences.ts'

const insets = { left: 8, right: 8, top: 8, bottom: 8 }
const desktop = { left: 0, top: 0, width: 1440, height: 900 }
const phone = { left: 0, top: 0, width: 390, height: 664 }
const size = { width: 160, height: 160 }

test('broken or missing preferences fall back to the default', () => {
  const fallback = { collapsed: false, spot: null }
  for (const raw of [
    null,
    '',
    '{',
    'null',
    '[]',
    '{"spot":{"x":"1","y":0}}',
    '{"spot":{"x":2,"y":0}}',
  ]) {
    assert.deepEqual(parsePetPreferences(raw), fallback)
  }
  assert.deepEqual(parsePetPreferences('{"collapsed":true,"spot":{"x":0.5,"y":1}}'), {
    collapsed: true,
    spot: { x: 0.5, y: 1 },
  })
})

test('a saved place survives a reload and follows the screen size', () => {
  const point = { x: 300, y: 412 }
  const spot = petSpotFromPosition(point, size, desktop, insets)
  const restored = petPositionFromSpot(spot, size, desktop, insets)
  assert.ok(Math.abs(restored.x - point.x) < 0.001 && Math.abs(restored.y - point.y) < 0.001)

  // 右下角换到手机上还是右下角
  const corner = petSpotFromPosition({ x: 1272, y: 732 }, size, desktop, insets)
  assert.deepEqual(petPositionFromSpot(corner, { width: 96, height: 96 }, phone, insets), {
    x: 390 - 8 - 96,
    y: 664 - 8 - 96,
  })
  // 屏幕小到放不下时也不会出界
  const tiny = { left: 0, top: 0, width: 100, height: 100 }
  assert.deepEqual(petSpotFromPosition({ x: 8, y: 8 }, size, tiny, insets), { x: 0, y: 0 })
  assert.deepEqual(petPositionFromSpot(corner, size, tiny, insets), { x: 8, y: 8 })
})

test('a collapsed pet docks at the nearer edge, level with where it stood', () => {
  const dock = (x: number, y: number) => dockPetPosition({ x, y }, 160, 48, desktop, insets)
  assert.deepEqual(dock(1240, 652), { x: 1440 - 8 - 48, y: 652 + 56 })
  assert.deepEqual(dock(100, 300), { x: 8, y: 356 })
  assert.deepEqual(dock(100, 0), { x: 8, y: 56 })
})
