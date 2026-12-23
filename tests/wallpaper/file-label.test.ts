import assert from 'node:assert/strict'
import test from 'node:test'

import { fileLabel, shortName } from '../../src/composables/wallpaper/fileLabel'

test('去掉扩展名，短名称原样显示', () => {
  assert.equal(fileLabel('IMG_0001.JPG'), 'IMG_0001')
  assert.equal(fileLabel('milet v1.5'), 'milet v1.5')
})

test('长名称省略中间，只有末尾不同的仍能分清', () => {
  const [a, b] = [1, 2].map((n) => fileLabel(`Screenshot_2026-12-23-19-05-33_${n}.png`))
  assert.equal([...a].length, 20)
  assert.ok(a.startsWith('Screenshot') && a.endsWith('_1'))
  assert.notEqual(a, b)
})

test('报错用的名称保留扩展名', () => {
  assert.equal(shortName('坏文件.heic'), '坏文件.heic')
  assert.ok(shortName('Screenshot_2026-12-23-19-05-33_very_long.heic').endsWith('.heic'))
})
