import assert from 'node:assert/strict'
import test from 'node:test'

import { createRandom, hashBytes, popSeeds } from '@/composables/popCard/random'
import { PATTERNS, type PopStyle, type PopWords } from '@/composables/popCard/types'

const WORDS: PopWords = { title: 'milet', date: '2026-12-28', line: '' }
const STYLE: PopStyle = { pattern: 'auto', patternRoll: 0, colorRoll: 0, signature: 'both' }
const seeds = (words: Partial<PopWords> = {}, style: Partial<PopStyle> = {}, photo = 'file:1') =>
  popSeeds(photo, { ...WORDS, ...words }, { ...STYLE, ...style })

test('内容相同，花纹、颜色和编号都相同', () => {
  assert.deepEqual(seeds(), seeds())
  assert.match(seeds().code, /^EOM-[0-9A-Z]{3}-[0-9A-Z]{4}$/)
  assert.deepEqual(seeds({ title: ' milet ' }), seeds())
})

test('照片、名字、日期改了任何一个，就是另一张', () => {
  const others = [seeds({ title: 'Jean' }), seeds({ date: '' }), seeds({}, {}, 'file:2')]
  for (const other of others) {
    assert.notEqual(other.patternSeed, seeds().patternSeed)
    assert.notEqual(other.colorSeed, seeds().colorSeed)
    assert.notEqual(other.code, seeds().code)
  }
})

test('换花纹不动颜色，换颜色不动花纹，写一句话两个都不动', () => {
  const pattern = seeds({}, { patternRoll: 1 })
  assert.notEqual(pattern.patternSeed, seeds().patternSeed)
  assert.equal(pattern.colorSeed, seeds().colorSeed)
  const color = seeds({}, { colorRoll: 1 })
  assert.equal(color.patternSeed, seeds().patternSeed)
  assert.equal(color.pattern, seeds().pattern)
  assert.notEqual(color.colorSeed, seeds().colorSeed)
  const line = seeds({ line: '武道馆' })
  assert.equal(line.patternSeed, seeds().patternSeed)
  assert.notEqual(line.code, seeds().code)
})

test('自动花纹四种都会出现，指定后固定', () => {
  const found = new Set(Array.from({ length: 60 }, (_, i) => seeds({ title: `${i}` }).pattern))
  assert.deepEqual([...found].sort(), [...PATTERNS].sort())
  assert.equal(seeds({}, { pattern: 'wave', patternRoll: 5 }).pattern, 'wave')
})

test('随机数在 0 到 1 之间，可以重复', () => {
  const [first, second] = [createRandom(7), createRandom(7)]
  for (let i = 0; i < 500; i += 1) {
    const value = first()
    assert.ok(value >= 0 && value < 1)
    assert.equal(value, second())
  }
  assert.notEqual(hashBytes(new Uint8Array([1, 2])), hashBytes(new Uint8Array([2, 1])))
})
