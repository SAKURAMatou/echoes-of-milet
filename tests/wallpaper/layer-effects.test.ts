import assert from 'node:assert/strict'
import test from 'node:test'

import { effectLook, effectOf, LAYER_EFFECTS } from '../../src/composables/wallpaper/layerEffects'
import { createStickerLook, type WallpaperSticker } from '../../src/composables/wallpaper/types'

const layer = (kind: WallpaperSticker['kind']) =>
  ({ ...createStickerLook(), kind, x: 0.3, size: 120, flip: true }) as WallpaperSticker

test('每种效果套用后都能认出来，换效果时不会叠加，位置和大小不变', () => {
  for (const kind of ['photo', 'subject', 'image'] as const) {
    const item = layer(kind)
    assert.equal(effectOf(item), 'none')
    for (const id of [...LAYER_EFFECTS, ...[...LAYER_EFFECTS].reverse()]) {
      Object.assign(item, effectLook(id, kind))
      assert.equal(effectOf(item), id)
      assert.deepEqual([item.x, item.size, item.flip], [0.3, 120, true])
    }
    assert.deepEqual(item, layer(kind))
  }
})

test('手动调过之后不再显示为某种效果', () => {
  const item = layer('photo')
  Object.assign(item, effectLook('ghost', 'photo'), { opacity: 50 })
  assert.equal(effectOf(item), null)
})
