import assert from 'node:assert/strict'
import test from 'node:test'

import { galleryImageCaption, imageCommentText } from '../../src/utils/galleryImageCaption'

// 用例都取自线上真实的图片说明
const zh = (comment: string | null) => imageCommentText(comment, 'zh')
const ja = (comment: string | null) => imageCommentText(comment, 'ja')

test('有意义的文件名保留，去掉扩展名、序号、时间戳和修图标记', () => {
  for (const [comment, expected] of [
    ['MadeofGlass-福冈-5.jpg', 'MadeofGlass-福冈'],
    ['MadeofGlass-大阪-1102-19.jpg', 'MadeofGlass-大阪-1102'],
    ['MadeofGlass-冈山-20-保真修复.png', 'MadeofGlass-冈山'],
    ['cdj&fm802-2025-11.jpg', 'cdj&fm802-2025'],
    ['stairs-22-11.jpg', 'stairs-22'],
    ['FUJI ROCK 2021 2021-08-21.jpg', 'FUJI ROCK 2021 2021-08-21'],
    ['tour visons_2026-08-09_22-00-04.png', 'tour visons'],
    ['RayofWatere_2026-06-20_17-03.png', 'RayofWatere'],
    ['Flare_IMG_1366.JPG', 'Flare'],
    ['flare art.jpg', 'flare art'],
    ['武道馆结束后1.jpg', '武道馆结束后1'],
    ['20250216d2apbankfes0020.jpg', '20250216d2apbankfes0020'],
    ['Nippon_Budokan_2010.jpg', 'Nippon_Budokan_2010'],
  ]) {
    assert.equal(zh(comment), expected, comment)
  }
})

test('平台编号、相机编号、截图和生成图的名称不当作描述', () => {
  for (const comment of [
    'HBL_Pv4bUAE5ZfE.jpg',
    'G_6CPDDasAMCYkf.jpg',
    'b73JxETJB.jpg',
    '690283618_18264807673290728_2426701957113907523_n.jpg',
    '17A38A038AF085051D21986B96B25169.PNG',
    '1790296719245.png',
    'IMG_1308_restored.png',
    'IMG_1350_left_1352_restored.png',
    'IMG20260916193818_restored.png',
    'IMG_0513.JPEG',
    'Snipaste_2026-03-22_21-50-59.png',
    'QQ图片20251011114657.jpg',
    '微信图片_20260625091043_2074_5.jpg',
    'ChatGPT Image 2026年9月19日 21_40_55.png',
    'Image 2026年8月21日',
    'ins_2026-04-24_19-28-14.png',
    'ins_story-18.jpg',
    '10 (4).jpg',
    '',
    null,
  ]) {
    assert.equal(zh(comment), '', String(comment))
  }
})

test('只有来源和日期的文件名保留日期', () => {
  assert.equal(zh('2024-12-30-1.jpg'), '2024-12-30')
  assert.equal(zh('ins-2024-09-21-6.jpg'), '2024-09-21')
  assert.equal(zh('sub-ins-2026-06-05.jpg-.jpg'), '2026-06-05')
  assert.equal(zh('2026-01-3.jpg'), '2026-01')
  // 日期后面直接跟着时间，看不出是不是照片日期
  assert.equal(zh('2025-09-18100224.jpg'), '')
})

test('中日文成对的手写说明只显示当前语言，日期两边都保留', () => {
  const comment = 'Venue101后台签到牌自拍;Venue101楽屋札セルフィー;2022-09-24'
  assert.equal(zh(comment), 'Venue101后台签到牌自拍 · 2022-09-24')
  assert.equal(ja(comment), 'Venue101楽屋札セルフィー · 2022-09-24')
  assert.equal(imageCommentText(comment, 'jp'), ja(comment))

  const pending =
    '白色T恤黑色破洞裤休息室沙发照;白Tシャツと黒いダメージパンツの控室ソファ写真;黑色长靴;黒いブーツ;出处待确认;出典未確認'
  assert.equal(zh(pending), '白色T恤黑色破洞裤休息室沙发照 · 黑色长靴')
  assert.equal(ja(pending), '白Tシャツと黒いダメージパンツの控室ソファ写真 · 黒いブーツ')
})

test('关键词列表和普通说明原样显示，只去掉内部标记', () => {
  assert.equal(zh('omokage;おもかげ;面影'), 'omokage · おもかげ · 面影')
  assert.equal(ja('アジアツアー;tour;亚巡;'), 'アジアツアー · tour · 亚巡')
  assert.equal(zh('series-03.9;武道馆;武道館'), '武道馆 · 武道館')
  assert.equal(zh('series-12.10'), '')
  assert.equal(zh('Sunny MV'), 'Sunny MV')
  assert.equal(zh('圣维特斯大教堂 · 焦糖海盐'), '圣维特斯大教堂 · 焦糖海盐')
})

test('文件名前加相册名，不重复；没有描述时用序号', () => {
  const caption = (comment: string | null, subject: string, lang: 'zh' | 'ja' = 'zh') =>
    galleryImageCaption(comment, { lang, subject, index: 2 })
  assert.equal(caption('MadeofGlass-福冈-5.jpg', '秋巡'), '秋巡 · MadeofGlass-福冈')
  assert.equal(caption('亚巡-台北-3.jpg', '亚巡'), '亚巡-台北')
  assert.equal(caption('cdj&fm802-2025-11.jpg', 'cdj&fm802-2025'), 'cdj&fm802-2025 · 照片 3')
  assert.equal(caption('IMG_1308_restored.png', '照片修复计划'), '照片修复计划 · 照片 3')
  assert.equal(caption(null, 'milet の日', 'ja'), 'milet の日 · 写真 3')
  assert.equal(caption('Sunny MV', 'Sunny单曲'), 'Sunny MV')
})
