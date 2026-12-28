import { computed } from 'vue'
import { useRoute } from 'vue-router'

interface EchoRoomEntry {
  key: 'wallpaper' | 'sticker' | 'song-guess'
  routeName: string
  title: string
  description: string
  meta: string
  cta: string
}

interface EchoRoomText {
  title: string
  lead: string
  /** 按页面上的显示顺序 */
  entries: EchoRoomEntry[]
}

const zh: EchoRoomText = {
  title: 'Echo Room',
  lead: '和 milet 有关的互动小房间：做一张自己的壁纸、做几个聊天表情，或听一段音频猜歌。',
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
      description: '用 Jean 的动作、自己的图片或一小段视频，加上一句话，做成聊天里能用的动态表情。',
      meta: '文件不上传 / 手机也能做',
      cta: '做一个表情',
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
  lead: 'milet で遊べる小さな部屋。自分だけの壁紙やチャット用のスタンプを作ったり、曲の一部を聴いてタイトルを当てたりできます。',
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
        'Jean の動きや手持ちの画像、短い動画にひとことを添えて、チャット用の動くスタンプを作れます。',
      meta: 'ファイルは送信されません / スマホでも',
      cta: 'スタンプを作る',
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
