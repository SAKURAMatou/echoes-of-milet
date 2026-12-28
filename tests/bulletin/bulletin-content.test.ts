import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  cleanNews,
  dateLabel,
  hasUnreadNotice,
  pickNotices,
  pickRecentNews,
  pickUpcoming,
  recordNoticeIds,
  shouldPeekNotices,
} from '../../src/composables/bulletinContent'

const notice = (id: number, patch = {}) => ({
  id,
  category: 'update' as const,
  title: { zh: `公告${id}`, ja: `お知らせ${id}` },
  link: '',
  ...patch,
})
const event = (id: string, date: string, patch = {}) => ({
  id,
  date,
  title: { zh: '亚巡', ja: 'アジアツアー' },
  city: '新加坡',
  venue: 'The Star Theatre',
  liveSlug: 'asia-2027',
  ...patch,
})
const news = (id: string, publishDate: string, url = 'https://www.example.com/a') => ({
  id,
  title: `新闻${id}`,
  url,
  publishDate,
  sourceHost: 'www.example.com',
})

test('notices: at most two, only those written in the page language', () => {
  const payload = [notice(4), notice(3, { title: { zh: '只有中文', ja: '' } }), notice(2)]
  assert.deepEqual(
    pickNotices(payload, 'zh').map((item) => item.id),
    [4, 3],
  )
  assert.deepEqual(
    pickNotices(payload, 'ja').map((item) => item.title),
    ['お知らせ4', 'お知らせ2'],
  )
  assert.deepEqual(pickNotices(null, 'zh'), [])
})

test('notice links: site paths get the language, other schemes are dropped', () => {
  const link = (value: string) => {
    const [item] = pickNotices([notice(1, { link: value })], 'ja')
    return [item.link, item.external]
  }
  assert.deepEqual(link('/milet/live?year=2026#top'), ['/ja/milet/live?year=2026#top', false])
  assert.deepEqual(link('https://example.com/x'), ['https://example.com/x', true])
  assert.deepEqual(link(''), ['', false])
  assert.deepEqual(link('//evil.example'), ['', false])
  assert.deepEqual(link('javascript:alert(1)'), ['', false])
})

test('schedule: drops days already past for the visitor and counts the days left', () => {
  const payload = [
    event('a', '2026-12-24'),
    event('b', '2026-12-25', { title: { zh: '', ja: 'テレビ' } }),
    event('c', '2026-12-25', { city: '', venue: '', liveSlug: '' }),
    event('d', '2027-02-27'),
    event('e', '2027-03-01'),
    event('f', '2027-04-10'),
  ]
  const upcoming = pickUpcoming(payload, 'zh', '2026-12-25')
  assert.deepEqual(
    upcoming.map((item) => [item.id, item.inDays, item.place]),
    [
      ['c', 0, ''],
      ['d', 64, '新加坡 · The Star Theatre'],
      ['e', 66, '新加坡 · The Star Theatre'],
    ],
  )
  // 美洲访客还在前一天时仍能看到
  assert.equal(pickUpcoming(payload, 'zh', '2026-12-24')[0].id, 'a')
  assert.deepEqual(pickUpcoming(payload, 'zh', ''), [])
})

test('news: the bulletin keeps two items from the last 30 days', () => {
  const items = cleanNews([
    news('1', '2026-12-20'),
    news('2', '2026-11-25'),
    news('3', '2026-11-24'),
    news('4', '2026-12-01', 'javascript:alert(1)'),
  ])
  assert.deepEqual(
    items.map((item) => [item.id, item.sourceHost]),
    [
      ['1', 'example.com'],
      ['2', 'example.com'],
      ['3', 'example.com'],
    ],
  )
  assert.deepEqual(
    pickRecentNews(items, '2026-12-25').map((item) => item.id),
    ['1', '2'],
  )
  assert.deepEqual(pickRecentNews(items, '2027-01-25'), [])
})

test('dates omit the current year', () => {
  assert.equal(dateLabel('2026-12-28', '2026-12-25'), '12.28')
  assert.equal(dateLabel('2027-01-24', '2026-12-25'), '2027.01.24')
})

test('read notices are remembered until they stop being shown', () => {
  const payload = [notice(7), notice(5)]
  const shown = pickNotices(payload, 'zh')
  assert.equal(hasUnreadNotice(shown, []), true)
  const read = recordNoticeIds([1, 5], shown, payload)
  assert.deepEqual(read, [5, 7])
  assert.equal(hasUnreadNotice(shown, read), false)
  assert.equal(recordNoticeIds(read, shown, payload), read)
  assert.equal(hasUnreadNotice(pickNotices([notice(8), ...payload], 'zh'), read), true)
})

test('只为没看过、没自动展开过的公告自动展开', () => {
  const notices = [notice(7), notice(5)]
  assert.equal(shouldPeekNotices(notices, {}), true)
  assert.equal(shouldPeekNotices(notices, { read: [5], shown: [7] }), false)
  assert.equal(shouldPeekNotices([notice(8), ...notices], { read: [5], shown: [7] }), true)
  assert.equal(shouldPeekNotices(notices, { collapsed: true }), false)
  assert.equal(shouldPeekNotices([], {}), false)
})
