import assert from 'node:assert/strict'
import test from 'node:test'

import { CardMotion, openness, StandMotion } from '@/composables/popCard/motion'

const STEP = 1 / 60
function settle(motion: CardMotion | StandMotion) {
  let steps = 0
  while (motion.tick(STEP)) {
    steps += 1
    assert.ok(steps < 1200, '一直停不下来')
  }
  return steps
}
const near = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 0.01, `${actual} / ${expected}`)

test('正面和背面附近完全拉开，侧面完全收拢', () => {
  assert.equal(openness(0), 1)
  assert.equal(openness(0.3), 1)
  assert.equal(openness(-0.3), 1)
  for (const yaw of [1.06, Math.PI / 2, 2, -1.4]) assert.equal(openness(yaw), 0)
  let last = 1
  for (let yaw = 0; yaw < Math.PI / 2; yaw += 0.05) {
    assert.ok(openness(yaw) <= last)
    last = openness(yaw)
  }
  near(openness(Math.PI), 1)
})

test('立体卡拖不到侧面，松手回正', () => {
  const card = new CardMotion(false)
  settle(card)
  card.grab()
  card.drag(200, 0)
  card.tick(STEP)
  assert.ok(card.yaw > 0.5 && card.yaw < 0.8, `${card.yaw}`)
  card.release()
  settle(card)
  near(card.yaw, 0)
})

test('拖得够远会翻面，再翻一次回到正面', () => {
  const card = new CardMotion(false)
  settle(card)
  card.grab()
  card.drag(260, 0)
  // 翻面途中继续拖动不会连翻两次
  card.drag(260, 0)
  settle(card)
  near(card.yaw, Math.PI)
  card.turn(-1)
  card.turn(-1)
  settle(card)
  near(card.yaw, 0)
})

test('没人碰时慢慢摆动，碰过就停', () => {
  const card = new CardMotion(true)
  for (let i = 0; i < 600; i += 1) {
    assert.equal(card.tick(STEP), true)
    assert.ok(Math.abs(card.yaw) < 0.45)
  }
  card.grab()
  card.release()
  settle(card)
  near(card.yaw, 0)
})

test('立牌能一直转，方向键每次转 30 度', () => {
  const stand = new StandMotion(false)
  const start = stand.yaw
  stand.grab()
  for (let i = 0; i < 60; i += 1) stand.drag(20)
  assert.ok(stand.yaw - start > Math.PI * 2)
  // 停住再松手，不会继续滑
  for (let i = 0; i < 60; i += 1) stand.tick(STEP)
  const held = stand.yaw
  stand.release()
  settle(stand)
  near(stand.yaw, held)
  stand.turn(1)
  stand.turn(1)
  settle(stand)
  near(stand.yaw, held + Math.PI / 3)
})
