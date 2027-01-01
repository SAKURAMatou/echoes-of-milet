import assert from 'node:assert/strict'
import test from 'node:test'

import { insetSolid, type Point } from '@/composables/popCard/outline'
import {
  CLEAR,
  cutAtFloor,
  GRID,
  GRID_PAD,
  planStand,
  standPath,
  STAND_SIZES,
  THICKNESS,
} from '@/composables/popCard/standPlan'

type Rect = [left: number, top: number, right: number, bottom: number]

/** 按最长边 340 格画出人物；坐标是 0 到 1 */
function figure(ratio: number, ...rects: Rect[]) {
  const [wide, tall] = ratio > 1 ? [GRID, GRID / ratio] : [GRID * ratio, GRID]
  const [columns, rows] = [Math.round(wide) + GRID_PAD * 2, Math.round(tall) + GRID_PAD * 2]
  const alpha = new Uint8ClampedArray(columns * rows)
  const at = (value: number, size: number) => GRID_PAD + Math.round(value * (size - GRID_PAD * 2))
  for (const [left, top, right, bottom] of rects) {
    for (let y = at(top, rows); y < at(bottom, rows); y += 1) {
      alpha.fill(255, y * columns + at(left, columns), y * columns + at(right, columns))
    }
  }
  return { alpha, columns, rows }
}

const PEOPLE = {
  站立: figure(0.4, [0.2, 0, 0.8, 0.5], [0.25, 0.5, 0.45, 1], [0.55, 0.5, 0.75, 1]),
  一只脚抬高: figure(0.8, [0, 0, 1, 0.6], [0.05, 0.6, 0.2, 1], [0.6, 0.6, 0.75, 0.93]),
  横向: figure(2.2, [0, 0, 1, 0.5], [0.1, 0.5, 0.2, 1], [0.8, 0.5, 0.9, 1]),
  重心偏一边: figure(1, [0.3, 0, 1, 0.4], [0.3, 0.4, 0.5, 1]),
  半身: figure(0.7, [0.2, 0, 0.8, 0.5], [0, 0.5, 1, 1]),
}

/** 把切割线拆成密集的点 */
function trace(steps: ReturnType<typeof standPath>) {
  const points: Point[] = []
  let [x, y] = [0, 0]
  for (const step of steps) {
    if (step[0] === 'Z') continue
    const [endX, endY] = step.slice(-2) as Point
    for (let i = 1; i <= 8; i += 1) {
      const t = i / 8
      if (step[0] === 'C') {
        const mix = (a: number, b: number, c: number, d: number) =>
          a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + d * t ** 3
        points.push([mix(x, step[1], step[3], endX), mix(y, step[2], step[4], endY)])
      } else if (step[0] === 'L') points.push([x + (endX - x) * t, y + (endY - y) * t])
    }
    ;[x, y] = [endX, endY]
  }
  return points
}

const inside = (points: Point[], [x, y]: Point) =>
  points.reduce((odd, [ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]
    return ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay) ? !odd : odd
  }, false)

for (const [name, { alpha, columns, rows }] of Object.entries(PEOPLE)) {
  test(`${name}：各种尺寸下，切割线离画面都够远`, () => {
    for (const size of STAND_SIZES) {
      const unit = size / GRID
      const plan = planStand(alpha, columns, rows, unit, 20)!
      const line = trace(standPath(plan))
      let nearest = Infinity
      for (let y = 1; y < rows; y += 1) {
        for (let x = (y * 3) % 5; x < columns; x += 1) {
          const i = y * columns + x
          // 只看画面最外圈的像素
          const rim = !(alpha[i - 1] && alpha[i + 1] && alpha[i - columns] && alpha[i + columns])
          if (!alpha[i] || !rim || (x + y) % 5) continue
          const spot: Point = [(x + 0.5 - GRID_PAD) * unit, (y + 0.5 - GRID_PAD) * unit]
          assert.ok(inside(line, spot), `${size}: ${spot}`)
          for (const [px, py] of line) {
            nearest = Math.min(nearest, Math.hypot(px - spot[0], py - spot[1]))
          }
        }
      }
      // 脚底到肩是 2 毫米，其他地方约 3 毫米；平滑会吃掉一点
      assert.ok(nearest > 1.8 && nearest < CLEAR + 1, `${size}: ${nearest}`)
    }
  })

  test(`${name}：插脚、插槽和底座对得上`, () => {
    for (const size of STAND_SIZES) {
      for (const wanted of [10, 20, 40]) {
        const { tongue, floor, curve, base, box } = planStand(
          alpha,
          columns,
          rows,
          size / GRID,
          wanted,
        )!
        const width = tongue.right - tongue.left
        assert.ok(width <= wanted + 1e-9 && width >= Math.min(wanted, 9))
        // 两边都有肩，并且肩在同一条水平线上
        assert.ok(tongue.left - curve[0][0] >= 1.99 && curve.at(-1)![0] - tongue.right >= 1.99)
        assert.ok(curve[0][1] === floor && curve.at(-1)![1] === floor)
        assert.ok(Math.abs(box.y + box.height - floor - THICKNESS) < 1e-9)
        // 插槽和插脚一样宽，留在底座里面，位置和立牌对应
        assert.ok(Math.abs(base.slot.width - width) < 1e-9 && base.slot.height === THICKNESS)
        assert.ok(base.slot.x >= 5.99 && base.slot.x + width <= base.width - 5.99)
        const slotCenter = base.slot.x + width / 2 - base.width / 2 + base.center
        assert.ok(Math.abs(slotCenter - (tongue.left + tongue.right) / 2) < 1e-9)
      }
    }
  })
}

test('抬高的脚和两脚之间都补实，不会只剩一条细边', () => {
  const { alpha, columns, rows } = PEOPLE.一只脚抬高
  const plan = planStand(alpha, columns, rows, 100 / GRID, 20)!
  const line = trace(standPath(plan))
  const { width, height } = plan.art
  // 抬高的脚正下方
  assert.ok(inside(line, [width * 0.67, height * 0.965]))
  // 两脚之间，离地 6 毫米
  assert.ok(inside(line, [width * 0.4, height - 6]))
})

test('窄缝填上，宽的空隙保留', () => {
  // 两条手臂和身体之间分别隔 9 毫米和 25 毫米，减去两边的透明边后是 3 和 19 毫米
  const { alpha, columns, rows } = figure(
    1,
    [0.4, 0, 0.6, 1],
    [0.3, 0.1, 0.7, 0.2],
    [0.21, 0.1, 0.31, 0.6],
    [0.85, 0.1, 0.95, 0.6],
    [0.6, 0.1, 0.9, 0.2],
  )
  const line = trace(standPath(planStand(alpha, columns, rows, 100 / GRID, 20)!))
  assert.ok(inside(line, [35.5, 45]))
  assert.ok(!inside(line, [72.5, 45]))
})

test('重心偏到一边时，底座跟着重心走', () => {
  const { alpha, columns, rows } = PEOPLE.重心偏一边
  const { base, tongue, art } = planStand(alpha, columns, rows, 100 / GRID, 20)!
  assert.ok(base.center > (tongue.left + tongue.right) / 2)
  assert.ok(base.center > art.width * 0.45)
})

test('留下水平线以上最长的一段，切口落在线上', () => {
  const points: Point[] = [
    [10, 12],
    [10, 0],
    [0, 0],
    [0, 12],
    [2, 12],
    [3, 9],
    [4, 12],
  ]
  const curve = cutAtFloor(points, 10)!
  assert.deepEqual(curve, [
    [0, 10],
    [0, 0],
    [10, 0],
    [10, 10],
  ])
  assert.equal(cutAtFloor(points, -5), null)
})

test('没有人物时不生成', () => {
  const { alpha, columns, rows } = figure(1)
  assert.equal(planStand(alpha, columns, rows, 1, 20), null)
})

test('白墨比画面往里缩，贴着画布边缘的地方也缩', () => {
  const [width, height] = [20, 12]
  const alpha = new Uint8ClampedArray(width * height)
  for (let y = 0; y < 10; y += 1) alpha.fill(255, y * width + 4, y * width + 16)
  const solid = insetSolid(alpha, width, height, 2)
  const at = (x: number, y: number) => solid[y * width + x]
  assert.deepEqual([at(5, 5), at(6, 5), at(13, 5), at(14, 5)], [0, 1, 1, 0])
  assert.deepEqual([at(9, 1), at(9, 2), at(9, 7), at(9, 8)], [0, 1, 1, 0])
})
