import assert from 'node:assert/strict'
import test from 'node:test'

import { blendForLuma, textureKey, textureLook, TEXTURES } from '@/composables/wallpaper/textures'
import { createSettings } from '@/composables/wallpaper/types'

test('纹理：格子拼接里默认叠整张，否则会被照片盖住', () => {
  for (const kind of TEXTURES) assert.equal(textureLook(kind, true).textureScope, 'all')
  assert.equal(textureLook('marble', false).textureScope, 'backdrop')
  assert.equal(textureLook('film', false).textureScope, 'all')
})

test('纹理：上传的图按明暗选叠加方式', () => {
  assert.equal(blendForLuma(0.05), 'screen')
  assert.equal(blendForLuma(0.5), 'hard-light')
  assert.equal(blendForLuma(0.95), 'multiply')
})

test('纹理：只调强度和叠加方式时不重新生成', () => {
  const settings = { ...createSettings(), texture: 'marble' as const }
  const key = textureKey(settings, null)
  assert.equal(textureKey({ ...settings, textureStrength: 10, textureBlend: 'screen' }, null), key)
  assert.notEqual(textureKey({ ...settings, textureSeed: 2 }, null), key)
  assert.notEqual(textureKey({ ...settings, textureScale: 150 }, null), key)
})
