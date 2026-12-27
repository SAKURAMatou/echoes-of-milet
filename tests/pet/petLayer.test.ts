import test from 'node:test'
import assert from 'node:assert/strict'

import {
  isNeutralPetFrame,
  isSamePetLayer,
  petLayerStyle,
  shouldBlendPetLayers,
} from '../../src/composables/pet/petLayerCore.ts'
import type { PetLayer } from '../../src/composables/pet/petLayerCore.ts'

const sheet: PetLayer = {
  src: '/happy.webp',
  columns: 4,
  rows: 3,
  frame: 0,
  neutral: true,
}

test('sheet frames map to background positions, including single row and still images', () => {
  assert.equal(petLayerStyle(sheet).backgroundPosition, '0% 0%')
  assert.equal(petLayerStyle(sheet).backgroundSize, '400% 300%')
  assert.equal(petLayerStyle({ ...sheet, frame: 7 }).backgroundPosition, '100% 50%')
  assert.equal(petLayerStyle({ ...sheet, frame: 11 }).backgroundPosition, '100% 100%')

  const still = petLayerStyle({ ...sheet, columns: 1, rows: 1 })
  assert.equal(still.backgroundPosition, '0% 0%')
  assert.equal(still.backgroundSize, '100% 100%')
})

test('only a changed picture counts as a different layer', () => {
  assert.equal(isSamePetLayer(sheet, { ...sheet }), true)
  assert.equal(isSamePetLayer(sheet, { ...sheet, frame: 1 }), false)
  assert.equal(isSamePetLayer(sheet, { ...sheet, src: '/idle.webp' }), false)
  assert.equal(isSamePetLayer(null, sheet), false)
  assert.equal(isSamePetLayer(null, null), true)
})

test('only standing frames are neutral enough to cross-fade', () => {
  assert.equal(isNeutralPetFrame('idle', 'loop', 5, 8), true)
  assert.equal(isNeutralPetFrame('happy', 'once', 6, 32), true)
  assert.equal(isNeutralPetFrame('sleep', 'once', 0, 16), true)
  assert.equal(isNeutralPetFrame('sleep', 'once', 8, 16), false)
  assert.equal(isNeutralPetFrame('sleep', 'once', 15, 16), true)
  assert.equal(isNeutralPetFrame('drag', 'loop', 0, 8), false)
  assert.equal(isNeutralPetFrame('lookLeft', 'forwardHold', 0, 6), true)
  assert.equal(isNeutralPetFrame('lookLeft', 'forwardHold', 5, 6), false)
})

test('layers blend between different neutral pictures only', () => {
  const idle = { ...sheet, src: '/idle.webp' }
  assert.equal(shouldBlendPetLayers(idle, sheet), true)
  assert.equal(shouldBlendPetLayers(idle, { ...idle }), false)
  assert.equal(shouldBlendPetLayers({ ...idle, neutral: false }, sheet), false)
  assert.equal(shouldBlendPetLayers(idle, { ...sheet, neutral: false }), false)
  assert.equal(shouldBlendPetLayers(null, sheet), false)
})
