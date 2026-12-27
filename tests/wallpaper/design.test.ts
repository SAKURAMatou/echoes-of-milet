import assert from 'node:assert/strict'
import test from 'node:test'

import { countCells } from '@/composables/wallpaper/cells'
import {
  anonymizeDesign,
  bringSlotForward,
  captureDesign,
  chooseSlot,
  designKey,
  fitSubject,
  isSamePhoto,
  parseDesign,
  printOf,
  SAMPLE_TEXT,
  type DesignSource,
  type WallpaperDesign,
} from '@/composables/wallpaper/design'
import { resolveCells } from '@/composables/wallpaper/dividers'
import { insertDesign } from '@/composables/wallpaper/designStore'
import { layoutsFor } from '@/composables/wallpaper/layouts'
import {
  createEffect,
  createPlacement,
  createSettings,
  createStickerLook,
  type WallpaperLayout,
  type WallpaperPhoto,
  type WallpaperSticker,
} from '@/composables/wallpaper/types'

const canvas = (width: number, height: number) => ({ width, height }) as HTMLCanvasElement

function photo(id: string, width = 1200, height = 1600, luma = 0.4) {
  return {
    id,
    name: `私人照片-${id}.jpg`,
    source: canvas(width, height),
    preview: canvas(width / 2, height / 2),
    mask: null,
    subject: null,
    stats: { luma, deviation: 0.2, cb: 0, cr: 0, mean: [luma, 0.3, 0.2] },
    placement: { ...createPlacement(), zoom: 1.4, x: 0.3, touched: true },
    effect: { ...createEffect(), background: 'mono', brightness: 12 },
  } as unknown as WallpaperPhoto
}

function sticker(options: Partial<WallpaperSticker>) {
  return {
    ...createStickerLook(),
    id: 's',
    kind: 'photo',
    name: '私人图层.png',
    source: canvas(800, 600),
    photoId: null,
    region: null,
    slot: null,
    ...options,
  } as WallpaperSticker
}

const source = (options: Partial<DesignSource> = {}): DesignSource => ({
  mode: 'grid',
  device: 'pc',
  width: 1920,
  height: 1080,
  settings: createSettings(),
  layout: layoutsFor('pc', 3)[4],
  photos: [photo('a'), photo('b', 1600, 1200, 0.5), photo('c', 1000, 1000, 0.6)],
  stickers: [],
  tiles: [],
  pending: null,
  ...options,
})

const resolveOrder = (layout: WallpaperLayout) =>
  resolveCells(layout, 1000, 1000, { gap: 0, margin: 0, radius: 0 }).map(({ path }) => path)

const roundTrip = (design: WallpaperDesign) => parseDesign(JSON.parse(JSON.stringify(design)))

test('设计里没有图片、文件名和照片编号，存取后内容不变', () => {
  const design = captureDesign(
    source({
      settings: { ...createSettings(), backdropMode: 'photo', backdropPhoto: 'b' },
      stickers: [
        sticker({ kind: 'text', text: 'milet\n幾億光年', size: 40, rotation: 12 }),
        sticker({ kind: 'subject', photoId: 'c' }),
        sticker({ kind: 'image' }),
      ],
    }),
  )
  const json = JSON.stringify(design)
  assert.doesNotMatch(json, /私人|jpg|png|data:|blob:/)
  assert.ok(json.length < 12_000, `${json.length} 字节`)
  assert.deepEqual(roundTrip(design), design)
  assert.deepEqual(
    design.slots.map(({ backdrop }) => backdrop),
    [false, true, false],
  )
  assert.equal(design.layers[1].slot, design.slots[2].id)
  assert.ok(!design.slots.some(({ id }) => id === design.layers[2].slot), '上传的素材另外补')
})

test('公开的设计不带文字、名称、时间和能认出照片的数据，套用时文字换成示例', () => {
  const design = captureDesign(
    source({ stickers: [sticker({ kind: 'text', text: '写给你的话', font: 'hand' })] }),
  )
  const shared = anonymizeDesign({ ...design, name: '生日礼物' })
  const json = JSON.stringify(shared)
  assert.doesNotMatch(json, /写给你的话|生日礼物|savedAt|print|placement|luma|"id":"design/)
  // 剩下的字符串只有编号、颜色和选项名
  for (const [, value] of json.matchAll(/:"([^"]*)"/g)) {
    assert.match(value, /^(|#[0-9a-f]{6}|[a-z0-9]+(-[a-z0-9]+)*)$/i)
  }
  const restored = parseDesign({ ...shared, id: 'server-id' })
  assert.ok(restored)
  assert.equal(restored.id, 'server-id')
  assert.equal(restored.layers[0].text, SAMPLE_TEXT)
  assert.equal(restored.layers[0].font, 'hand')
  assert.deepEqual(restored.settings, design.settings)
  assert.deepEqual(restored.layout, design.layout)
  assert.deepEqual(restored.slots[0].effect, design.slots[0].effect)
  assert.equal(restored.slots[0].print, null)
  assert.deepEqual(restored.slots[0].tone, [0.4, 0.3, 0.2])
})

test('清空了内容的文字图层不记进设计', () => {
  const design = captureDesign(source({ stickers: [sticker({ kind: 'text', text: ' ' })] }))
  assert.equal(design.layers.length, 0)
})

test('自由图层只记用到的照片；照片已移除的图层也留出位置', () => {
  const design = captureDesign(
    source({
      mode: 'layers',
      stickers: [
        sticker({ photoId: 'c', region: { x: 0, y: 0, width: 1, height: 1 } }),
        sticker({ photoId: 'c', kind: 'subject' }),
        sticker({ photoId: 'gone', kind: 'subject' }),
      ],
    }),
  )
  assert.equal(design.slots.length, 2)
  const [first, second, third] = design.layers.map(({ slot }) => slot)
  assert.equal(first, second)
  assert.notEqual(third, first)
  assert.deepEqual(roundTrip(design), design)
})

test('没填完的设计再存一次，空位和占位图层都保留', () => {
  const before = captureDesign(source())
  const [filled, ...rest] = before.slots
  const again = captureDesign(
    source({
      photos: [photo('new', 900, 1600, 0.2)],
      pending: { mode: 'grid', slots: rest, tiles: 0, tileOrder: {} },
      stickers: [sticker({ kind: 'subject', slot: rest[1].id })],
    }),
  )
  assert.equal(again.slots.length, 3)
  assert.deepEqual(again.slots[2].effect, before.slots[2].effect)
  assert.notDeepEqual(again.slots[0].print, filled.print)
  assert.equal(again.layers[0].slot, again.slots[2].id)
})

test('空格子不算要补的照片', () => {
  const design = captureDesign(source({ photos: [photo('a')] }))
  assert.deepEqual(
    design.slots.map(({ required }) => required),
    [true, false, false],
  )
})

test('按原照片、指定位置、先后顺序决定放在哪里，格子位置保持不变', () => {
  const { slots, layout } = captureDesign(source())
  const same = printOf(photo('x', 1000, 1000, 0.601))
  assert.ok(isSamePhoto(slots[2].print, same))
  assert.equal(chooseSlot(slots, same, false), 2)
  assert.equal(chooseSlot(slots, same, true), 0)
  assert.equal(chooseSlot(slots, printOf(photo('y', 500, 900)), false), 0)
  assert.equal(chooseSlot([], same, false), -1)

  const before = resolveOrder(layout)
  const next = bringSlotForward({ mode: 'grid', slots, tiles: 0, tileOrder: {} }, layout, 0, 2)
  const after = resolveOrder(next.layout)
  // 原来 2 号位的格子现在排第一，位置没动
  assert.deepEqual(after[0], before[2])
  assert.equal(next.pending.slots[0].id, slots[2].id)
  assert.equal(countCells(next.layout), 3)
})

test('换了体型不同的人物，脚下仍然对齐，不会过宽', () => {
  const [W, H] = [1920, 1080]
  const box = { x: 0.3, y: 0.6, size: 80, rotation: 0 }
  const bottom = (item: { y: number; size: number }, aspect: number) =>
    item.y * H + ((item.size / 100) * H * (aspect > 1 ? 1 / aspect : 1)) / 2
  for (const aspect of [0.3, 0.5, 0.9, 1.6]) {
    const next = fitSubject(box, 0.5, aspect, W, H)
    assert.ok(Math.abs(bottom(next, aspect) - bottom(box, 0.5)) < 0.01)
    const width = (next.size / 100) * H * Math.min(1, aspect)
    assert.ok(width <= 0.8 * H * 0.5 * 1.35 + 0.01)
    assert.equal(next.x, box.x)
  }
})

test('坏掉或被改过的文件不会带来异常数值', () => {
  const design = captureDesign(source({ stickers: [sticker({ kind: 'text', text: 'hi' })] }))
  const change = (edit: (value: Record<string, never>) => void) => {
    const value = JSON.parse(JSON.stringify(design))
    edit(value)
    return parseDesign(value)
  }
  for (const value of [null, 1, 'x', [], {}, { type: 'other' }]) {
    assert.equal(parseDesign(value), null)
  }
  assert.equal(
    change((v) => Object.assign(v, { version: 99 })),
    null,
  )
  assert.equal(
    change((v) => Object.assign(v, { layout: 3 })),
    null,
  )
  assert.equal(
    change((v) => Object.assign(v, { layout: { before: 0, after: 0 } })),
    null,
  )
  assert.equal(
    change((v) => Object.assign(v, { slots: [] })),
    null,
  )
  let deep: unknown = 0
  for (let i = 0; i < 5000; i += 1) deep = { axis: 'x', before: deep, after: null }
  assert.equal(parseDesign({ ...design, layout: deep }), null)

  const fixed = change((value) => {
    Object.assign(value.settings, { gap: 1e9, backdrop: 'url(evil)', texture: 'x', extra: 1 })
    Object.assign(value.layers[0], { size: null, blend: 'nope', x: 'a', opacity: -5 })
    Object.assign(value.slots[0], { placement: { quarter: 45, zoom: 99 }, effect: null })
  })
  assert.ok(fixed)
  assert.equal(fixed.settings.gap, 8)
  assert.equal(fixed.settings.backdrop, '#ffffff')
  assert.equal(fixed.settings.texture, 'none')
  assert.ok(!('extra' in fixed.settings))
  assert.equal(fixed.layers[0].blend, 'source-over')
  assert.equal(fixed.layers[0].opacity, 0)
  assert.equal(fixed.slots[0].placement.quarter, 0)
  assert.equal(fixed.slots[0].placement.zoom, 4)
})

test('同一设计重复保存只留一份并保留名字；超出数量先清没起名的', () => {
  const design = captureDesign(source())
  const named = { ...design, name: '巡演' }
  const twice = insertDesign([named], { ...captureDesign(source()), id: 'later' })
  assert.equal(twice.length, 1)
  assert.equal(twice[0].name, '巡演')
  assert.equal(twice[0].id, design.id)
  assert.equal(designKey(twice[0]), designKey(design))

  let list: WallpaperDesign[] = [named]
  for (let i = 0; i < 40; i += 1) {
    list = insertDesign(list, { ...design, id: `d${i}`, width: 1000 + i })
  }
  assert.equal(list.length, 30)
  assert.equal(list[0].id, 'd39')
  assert.ok(list.some(({ name }) => name === '巡演'))
})

test('移出格子的照片：自己的设计能还原位置，超出范围的数值会收回来', () => {
  const moved = photo('a')
  Object.assign(moved.placement, { x: 1.8, y: -2.2, zoom: 0.5, spare: 'backdrop' })
  const design = captureDesign(source({ photos: [moved, photo('b'), photo('c')] }))
  const { placement } = parseDesign(JSON.parse(JSON.stringify(design)))!.slots[0]
  assert.deepEqual(
    [placement.x, placement.y, placement.zoom, placement.spare],
    [1.8, -2.2, 0.5, 'backdrop'],
  )
  Object.assign(design.slots[0].placement, { x: 99, zoom: 0, spare: 'x' })
  const fixed = parseDesign(JSON.parse(JSON.stringify(design)))!.slots[0].placement
  assert.deepEqual([fixed.x, fixed.zoom, fixed.spare], [2.5, 0.2, 'blur'])
})
