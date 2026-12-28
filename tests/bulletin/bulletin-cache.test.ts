import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'

import {
  BULLETIN_CACHE_TTL_MS,
  openedByReload,
  readBulletinCache,
  writeBulletinCache,
} from '../../src/composables/bulletinCache.ts'

const NOW = Date.parse('2026-12-28T04:00:00Z')
const payload = { notices: [], schedule: [], news: [] }
let store: Map<string, string>

function stubWindow(navigationType: string) {
  store = new Map()
  Object.assign(globalThis, {
    window: {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
      },
      performance: { getEntriesByType: () => [{ type: navigationType }] },
    },
  })
}

beforeEach(() => stubWindow('navigate'))

test('10 分钟内使用本机缓存，过期或时间倒退时不使用', () => {
  writeBulletinCache(payload, NOW)
  assert.deepEqual(readBulletinCache(NOW + BULLETIN_CACHE_TTL_MS - 1), { at: NOW, data: payload })
  assert.equal(readBulletinCache(NOW + BULLETIN_CACHE_TTL_MS), null)
  assert.equal(readBulletinCache(NOW - 1), null)
})

test('有一类读取失败时不缓存', () => {
  writeBulletinCache({ ...payload, notices: null }, NOW)
  assert.equal(store.size, 0)
})

test('内容损坏或无法读写时当作没有缓存', () => {
  writeBulletinCache(payload, NOW)
  const [key] = store.keys()
  for (const value of [
    '{',
    '1',
    '{"at":1}',
    `{"at":${NOW},"data":{"notices":[]}}`,
    `{"data":${JSON.stringify(payload)}}`,
  ]) {
    store.set(key, value)
    assert.equal(readBulletinCache(NOW), null, value)
  }
  const denied = () => {
    throw new Error('denied')
  }
  Object.assign(window, { localStorage: { getItem: denied, setItem: denied } })
  assert.equal(readBulletinCache(NOW), null)
  assert.doesNotThrow(() => writeBulletinCache(payload, NOW))
})

test('识别刷新打开的页面', () => {
  assert.equal(openedByReload(), false)
  stubWindow('reload')
  assert.equal(openedByReload(), true)
})
