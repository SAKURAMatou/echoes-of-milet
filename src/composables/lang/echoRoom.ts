import { computed } from 'vue'
import { useRoute } from 'vue-router'

interface EchoRoomEntry {
  key: 'wallpaper' | 'sticker' | 'pop-card' | 'song-guess'
  routeName: string
  title: string
  description: string
  meta: string
  cta: string
}

interface EchoRoomText {
  title: string
  lead: string
  /** 模块页顶部的返回按钮，按目标页面取 */
  back: Record<'miletEchoRoom' | 'miletSongGuess', string>
  /** 首页上只露出一部分模块时用 */
  all: string
  previous: string
  next: string
  /** 按页面上的显示顺序 */
  entries: EchoRoomEntry[]
}

const zh: EchoRoomText = {
  title: 'Echo Room',
  lead: '和 milet 有关的互动小房间：做壁纸、做聊天表情、把照片做成能转动的立体卡，或听一段音频猜歌。',
  back: { miletEchoRoom: '返回 Echo Room', miletSongGuess: '返回听歌挑战' },
  all: '查看全部',
  previous: '上一组',
  next: '下一组',
  entries: [
    {
      key: 'wallpaper',
      routeName: 'miletWallpaper',
      title: '壁纸制作',
      description:
        '用自己的照片或相册里的照片做手机、电脑壁纸。可以抠出人物、换背景、叠纹理和文字。',
      meta: '照片不上传 / 完整功能建议用电脑',
      cta: '开始制作',
    },
    {
      key: 'sticker',
      routeName: 'miletSticker',
      title: '表情包制作',
      description:
        '用 Jean、自己的图片或一小段视频配上文字做成表情，还能换掉图里的字、拼接台词长图。',
      meta: '文件不上传 / 手机也能做',
      cta: '做一个表情',
    },
    {
      key: 'pop-card',
      routeName: 'miletPopCard',
      title: '立体卡与立牌',
      description:
        '把照片装进画框，人物会从里面探出来。花纹和颜色由照片、名字、日期决定，每张都不一样。',
      meta: '照片不上传 / 可以保存成动图',
      cta: '做一张立体卡',
    },
    {
      key: 'song-guess',
      routeName: 'miletSongGuess',
      title: '听歌挑战',
      description: '选择难度，听一段音频，在倒计时结束前猜出是哪首歌。',
      meta: '10 题 / 即时显示对错',
      cta: '开始听歌识曲',
    },
  ],
}

const ja: EchoRoomText = {
  title: 'Echo Room',
  lead: 'milet で遊べる小さな部屋。自分だけの壁紙やチャット用のスタンプ、くるくる回せる立体カードを作ったり、曲の一部を聴いてタイトルを当てたりできます。',
  back: { miletEchoRoom: 'Echo Room に戻る', miletSongGuess: '楽曲クイズに戻る' },
  all: 'すべて見る',
  previous: '前へ',
  next: '次へ',
  entries: [
    {
      key: 'wallpaper',
      routeName: 'miletWallpaper',
      title: '壁紙メーカー',
      description:
        '手持ちの写真やアルバムの写真で、スマホと PC の壁紙を作れます。人物の切り抜き、背景の変更、テクスチャや文字も。',
      meta: '写真は送信されません / 全機能は PC で',
      cta: '壁紙を作る',
    },
    {
      key: 'sticker',
      routeName: 'miletSticker',
      title: 'スタンプメーカー',
      description:
        'Jean や手持ちの画像、短い動画に文字を添えてスタンプに。画像の文字の書き換えや、セリフの縦長画像も作れます。',
      meta: 'ファイルは送信されません / スマホでも',
      cta: 'スタンプを作る',
    },
    {
      key: 'pop-card',
      routeName: 'miletPopCard',
      title: '立体カード＆アクスタ',
      description:
        '写真を額に入れると、人物が飛び出して見えます。模様と色は写真・名前・日付から決まり、一枚ずつ違います。',
      meta: '写真は送信されません / GIF で保存',
      cta: '立体カードを作る',
    },
    {
      key: 'song-guess',
      routeName: 'miletSongGuess',
      title: '楽曲クイズ',
      description: '難しさを選び、曲の一部を聴いて、時間内にタイトルを当ててください。',
      meta: '10問 / 即時フィードバック',
      cta: '曲当てに挑戦',
    },
  ],
}

export function useEchoRoomText() {
  const route = useRoute()
  return computed(() => (route.params.lang === 'ja' ? ja : zh))
}
