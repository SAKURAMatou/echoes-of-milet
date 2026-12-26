import assert from 'node:assert/strict'
import test from 'node:test'

import { filmPreset, filmWear, nextFilmSeed } from '@/composables/wallpaper/filmLook'
import { applyPreset } from '@/composables/wallpaper/presets'
import { createEffect, createSettings, type WallpaperPhoto } from '@/composables/wallpaper/types'

test('胶片：连续点击每次都不同，编号在设计数据允许的范围内', () => {
  let seed = 1
  for (let i = 0; i < 500; i += 1) {
    const next = nextFilmSeed(seed)
    assert.ok(Number.isInteger(next) && next >= 1000 && next < 1e6)
    assert.notDeepEqual(filmWear(next), filmWear(seed))
    assert.notDeepEqual(filmPreset(next), filmPreset(seed))
    seed = next
  }
})

test('胶片：同一个编号总是同一种效果', () => {
  assert.deepEqual(filmPreset(4321), filmPreset(4321))
  assert.deepEqual(filmWear(4321), filmWear(4321))
})

test('胶片：旧设计里的编号保持原来的样子', () => {
  for (const seed of [0, 1, 2, 40]) {
    assert.deepEqual(filmWear(seed), [1, 1, 1, 1])
    assert.equal(filmPreset(seed).effect.warmth, 16)
    assert.equal(filmPreset(seed).settings.texture, undefined)
  }
})

test('胶片：风格用到全部照片，换成其他风格时不残留', () => {
  const photos = [1, 2].map(() => ({ effect: createEffect() })) as WallpaperPhoto[]
  const settings = createSettings()
  applyPreset('film', photos, settings, 4321)
  assert.deepEqual(photos[0].effect, photos[1].effect)
  assert.equal(settings.textureSeed, 4321)
  applyPreset('plain', photos, settings, 4321)
  assert.deepEqual(settings, createSettings())
  assert.deepEqual(photos[0].effect, createEffect())
})
