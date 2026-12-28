import assert from 'node:assert/strict'
import test from 'node:test'

import { wrapCaption } from '@/composables/sticker/wrapCaption'

/** 中日文算一个字宽，其余算半个 */
const widthOf = (line: string) =>
  Array.from(line).reduce(
    (sum, char) => sum + (/[\u3000-\u9fff\uff00-\uffef]/.test(char) ? 1 : 0.5),
    0,
  )
const wrap = (text: string) => wrapCaption(text, widthOf, 1)

test('短句和自己换过行的文字保持原样', () => {
  assert.deepEqual(wrap('抽中了！'), ['抽中了！'])
  assert.deepEqual(wrap(''), [''])
  assert.deepEqual(wrap('好\n一二三四五六七八九十一二三'), ['好', '一二三四五六七八九十一二三'])
})

test('长句折成长度接近的两行，不丢字', () => {
  for (const text of [
    '今天的演唱会真的太好听了我要哭了',
    '今日のライブは本当に最高すぎて泣いちゃった',
  ]) {
    const lines = wrap(text)
    assert.equal(lines.length, 2)
    assert.equal(lines.join(''), text)
    assert.ok(Math.abs(widthOf(lines[0]) - widthOf(lines[1])) <= 4, lines.join(' / '))
  }
})

test('标点和小假名不放在行首，英文单词不拆开', () => {
  assert.doesNotMatch(wrap('等了好久终于抽中了！！马上出发去现场')[1], /^！/)
  assert.deepEqual(wrap('see you at the next live tour'), ['see you at the', 'next live tour'])
  assert.deepEqual(wrap('Supercalifragilisticexpialidocious'), [
    'Supercalifragilisticexpialidocious',
  ])
})
