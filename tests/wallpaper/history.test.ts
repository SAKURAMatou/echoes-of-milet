import assert from 'node:assert/strict'
import test from 'node:test'

import { createHistory } from '@/composables/wallpaper/history'

test('撤销、重做，以及撤销后再修改会丢弃后续步骤', () => {
  const history = createHistory<number>()
  for (const value of [1, 2, 3]) history.commit(String(value), value)
  assert.equal(history.undo(), 2)
  assert.equal(history.undo(), 1)
  assert.equal(history.undo(), null)
  assert.equal(history.redo(), 2)
  history.commit('9', 9)
  assert.equal(history.canRedo.value, false)
  assert.equal(history.undo(), 2)
})

test('相同内容不新增步骤，只更新快照', () => {
  const history = createHistory<string>()
  history.commit('a', '旧')
  history.commit('a', '新')
  assert.equal(history.canUndo.value, false)
  assert.deepEqual(history.snapshots(), ['新'])
})

test('超过上限时丢弃最早的步骤', () => {
  const history = createHistory<number>(3)
  for (const value of [1, 2, 3, 4, 5]) history.commit(String(value), value)
  assert.deepEqual(history.snapshots(), [3, 4, 5])
  assert.equal(history.undo(), 4)
})
