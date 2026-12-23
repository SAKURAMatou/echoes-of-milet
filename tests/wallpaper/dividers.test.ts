import assert from 'node:assert/strict'
import test from 'node:test'

import {
  cellSpan,
  createSplit,
  dividerAt,
  dividerLimits,
  dividerSpan,
  dragDivider,
  findDividers,
  insideCell,
  isValidLayout,
  popOutPath,
  resolveCells,
  setCurve,
  updateDivider,
} from '@/composables/wallpaper/dividers'
import { framePhoto, layoutsFor, photoToCanvas, placePhoto } from '@/composables/wallpaper/layouts'
import {
  createPlacement,
  type WallpaperLayout,
  type WallpaperPhoto,
} from '@/composables/wallpaper/types'

const FLAT = { gap: 0, margin: 0, radius: 0 }
const DEVICES = { phone: [1170, 2532], pc: [1920, 1080] } as const

let seed = Number(process.env.WALLPAPER_SEED) || 11
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

function hasBlank(layout: WallpaperLayout): boolean {
  if (layout === null) return true
  return typeof layout !== 'number' && (hasBlank(layout.before) || hasBlank(layout.after))
}

/** 撒点检查：没有空隙，重叠只允许出现在防露底的 1.5 像素窄边上 */
function assertTiled(layout: WallpaperLayout, width: number, height: number, label: string) {
  const cells = resolveCells(layout, width, height, FLAT)
  const blank = hasBlank(layout)
  let overlaps = 0
  for (let i = 0; i < 400; i += 1) {
    const x = 1 + random() * (width - 2)
    const y = 1 + random() * (height - 2)
    const hits = cells.filter((cell) => insideCell(cell, x, y)).length
    if (!blank) assert.ok(hits > 0, `${label} 在 ${x.toFixed()},${y.toFixed()} 露缝`)
    if (hits > 1) overlaps += 1
  }
  assert.ok(overlaps < 12, `${label} 重叠点过多：${overlaps}`)
  for (const cell of cells) assert.doesNotMatch(cell.path, /NaN|Infinity/)
}

test('内置版式都合法，并且铺满画面', () => {
  for (const device of ['phone', 'pc'] as const) {
    for (const count of [1, 2, 3, 4]) {
      layoutsFor(device, count).forEach((layout, index) => {
        const label = `${device}-${count}-${index}`
        assert.ok(isValidLayout(layout), `${label} 不合法`)
        const cells = resolveCells(layout, ...DEVICES[device], FLAT)
        assert.equal(cells.filter(Boolean).length, count, label)
        assertTiled(layout, ...DEVICES[device], label)
      })
    }
  }
})

test('随意拖动、倾斜、弯曲之后，格子不露缝、不重叠、不消失', () => {
  for (const device of ['phone', 'pc'] as const) {
    for (const count of [1, 2, 3, 4]) {
      layoutsFor(device, count).forEach((template, index) => {
        let layout = template
        for (let step = 0; step < 14; step += 1) {
          const lines = findDividers(layout)
          if (!lines.length) break
          const line = lines[Math.floor(random() * lines.length)]
          const action = Math.floor(random() * 5)
          const span = dividerSpan(line)!
          if (action === 0) layout = setCurve(layout, line.id, random() < 0.5 ? 'arc' : 'wave')
          else if (action === 1) {
            layout = updateDivider(layout, line.id, {
              bend: random() - 0.5,
              waves: 1 + Math.floor(random() * 6),
            })
          } else {
            const part = (['middle', 'start', 'end'] as const)[action - 2]
            const cross = { middle: (span[0] + span[1]) / 2, start: span[0], end: span[1] }[part]
            layout = dragDivider(layout, line, part, cross, random() * 1.4 - 0.2)
          }
          assert.ok(isValidLayout(layout))
          assertTiled(layout, ...DEVICES[device], `${device}-${count}-${index} 第 ${step} 步`)
        }
      })
    }
  }
})

test('矩形版式的间距和外边距与原来一致', () => {
  const [left, right] = resolveCells(createSplit('x', 0.5, 0, 1), 1000, 500, {
    gap: 2,
    margin: 4,
    radius: 0,
  })
  assert.deepEqual(
    [left.x, left.y, left.width, left.height].map((value) => Math.round(value * 100) / 100),
    [20, 20, 475, 460],
  )
  assert.ok(Math.abs(right.x - 505) < 0.01)
})

test('斜线和弧线两侧的间距按垂直距离计算，处处等宽', () => {
  for (const shape of [{ slant: 0.3 }, { curve: 'arc', bend: 0.2 }] as const) {
    const [left, right] = resolveCells(createSplit('x', 0.5, 0, 1, shape), 1000, 1000, {
      gap: 4,
      margin: 0,
      radius: 0,
    })
    for (const y of [200, 350, 500, 650, 800]) {
      const edge = cellSpan(left, 'x', y)[1]
      const nearest = Math.min(
        ...Array.from({ length: 900 }, (_, i) => {
          const other = 50 + i
          return Math.hypot(cellSpan(right, 'x', other)[0] - edge, other - y)
        }),
      )
      assert.ok(Math.abs(nearest - 40) < 1.5, `间距 ${nearest.toFixed(1)}`)
    }
  }
})

test('拖动一端时另一端不动，接近水平时自动摆正', () => {
  const layout = createSplit('y', 0.5, 0, 1)
  const [line] = findDividers(layout)
  const slanted = dragDivider(layout, line, 'end', 0.9, 0.7)
  const [next] = findDividers(slanted)
  assert.ok(Math.abs(dividerAt(next, 0) - 0.5) < 1e-9)
  assert.ok(Math.abs(dividerAt(next, 0.9) - 0.7) < 1e-9)
  const [straight] = findDividers(dragDivider(slanted, next, 'end', 0.9, 0.505))
  assert.equal(straight.split.slant, 0)
})

test('主线倾斜后，相接的分割线端点跟着移动', () => {
  const layout = layoutsFor('phone', 3)[2]
  const next = updateDivider(layout, 'line', { slant: 0.2 })
  const [main, child] = findDividers(next)
  const [start] = dividerSpan(child)!
  assert.ok(Math.abs(start - dividerAt(main, dividerAt(child, start))) < 1e-3)
})

test('滑块范围内的倾斜和弧度都能真正调到', () => {
  const layout = setCurve(layoutsFor('pc', 3)[1], 'line', 'arc')
  for (const key of ['slant', 'bend'] as const) {
    const [low, high] = dividerLimits(layout, 'line', key)
    assert.ok(low < 0 && high > 0)
    for (const value of [low, high]) {
      const [line] = findDividers(updateDivider(layout, 'line', { [key]: value }))
      assert.ok(Math.abs(line.split[key] - value) < 1e-3)
    }
  }
})

test('斜切格子里自动构图对准实际形状的中间，照片仍盖满轮廓', () => {
  const layout = createSplit('x', 0.5, 0, 1, { slant: -0.3 })
  const cell = resolveCells(layout, 1920, 1080, FLAT)[0]
  const photo = {
    source: { width: 3000, height: 2000 },
    placement: createPlacement(),
    subject: { x: 0.4, y: 0.2, width: 0.2, height: 0.7 },
  } as unknown as WallpaperPhoto
  framePhoto(photo, cell)
  const placed = placePhoto(photo, cell)
  const focus = photoToCanvas(placed, 0.5, 0.2 + 0.7 * 0.36)
  assert.ok(insideCell(cell, focus.x, focus.y))
  for (const { x, y } of cell.points) {
    assert.ok(Math.abs(x - placed.centerX) <= placed.width / 2 + 0.01)
    assert.ok(Math.abs(y - placed.centerY) <= placed.height / 2 + 0.01)
  }
})

test('圆角和出框路径没有无效数字', () => {
  for (const device of ['phone', 'pc'] as const) {
    for (const count of [1, 2, 3, 4]) {
      for (const layout of layoutsFor(device, count)) {
        const settings = { gap: 3, margin: 5, radius: 12 }
        for (const cell of resolveCells(layout, ...DEVICES[device], settings)) {
          assert.doesNotMatch(cell.path + popOutPath(cell, 1000, 40), /NaN|Infinity|undefined/)
        }
      }
    }
  }
})
