import type { PetQuickMenuKey } from '@/config/pet'
import type { PetSpeechKey, PetSpeechMessage, PetTopicSpeechKey } from '@/composables/pet/petTypes'
import { shortenPetSpeechTitle } from '@/composables/pet/petSpeechCore'

export interface PetQuickMenuItemText {
  label: string
  hint: string
}

export interface PetQuickMenuText {
  menuLabel: string
  items: Record<PetQuickMenuKey, PetQuickMenuItemText>
  /** 代替当前页的那一项 */
  home: PetQuickMenuItemText
  collapse: PetQuickMenuItemText
}

/** 活动可能是演出、音乐节或电视放送，措辞要都说得通 */
interface PetSpeechEventText {
  today: (title: string) => string
  tomorrow: (title: string) => string
  soon: (title: string, days: number) => string
  todayOnThisPage: () => string
  tomorrowOnThisPage: () => string
  soonOnThisPage: (days: number) => string
}

interface PetLocalizedText extends PetQuickMenuText {
  petButtonLabel: string
  /** 收起后点小头像 */
  expandLabel: string
  menuOpenHint: string
  menuCloseHint: string
  speech: Record<PetSpeechKey, string>
  speechTopic: Record<PetTopicSpeechKey, (title: string) => string>
  speechEvent: PetSpeechEventText
}

export const PET_TEXT = {
  zh: {
    petButtonLabel: 'Jean 互动宠物',
    expandLabel: '叫 Jean 回来',
    menuLabel: 'Jean 快捷入口',
    menuOpenHint: '已打开快捷入口',
    menuCloseHint: '已关闭快捷入口',
    speech: {
      gentleTouch: '轻轻碰一下，也许会有小路从身边展开。',
      doubleWag: '尾巴摇两下的时候，常会有新发现。',
      stayClose: '多停一会儿吧，我会把耳朵借给你。',
      cozySpot: '这里风有点大，带我换个舒服的位置吧。',
      nearbyPresence: '你靠近时，我的耳朵总会先知道。',
      timelineSniff: '日子一格一格排好了，我想从头闻一遍。',
      timelineStroll: '往下走慢一点，我会跟在你旁边。',
      timelineRemember: '这些日子里，有没有哪一天你也记得？',
      releaseCovers: '每张封面的味道都不一样，我正在一张张闻。',
      releaseEars: '想听哪一首？我先把耳朵竖好。',
      releaseBeside: '你放歌的时候，我会安静地趴在旁边。',
      liveWhichOne: '这么多场演出，我的尾巴不知道先为哪一场摇。',
      livePickOne: '挑一场你喜欢的吧，我陪你慢慢看。',
      liveBeenThere: '这里面，有你去过的那一场吗？',
      pilgrimageLeash: '看到地图我就想出门，牵绳在哪儿呢？',
      pilgrimageNose: '远的地方交给地图，近的地方交给我的鼻子。',
      pilgrimageWater: '出发前记得带水，也给我带一点。',
      newsFetch: '报纸我叼来了，你慢慢看。',
      newsEars: '翻到新消息的时候，我的耳朵会动一下。',
      newsSit: '我坐好了，念一条给我听吧。',
      albumPaws: '我保证，不把爪印留在照片上。',
      albumLinger: '看到喜欢的，就在那一张多停一会儿。',
      albumPose: '我也很会摆姿势，要不要看看我？',
      liveDetailTell: '这一场的故事，我想听你讲。',
      liveDetailSeat: '我就坐你旁边，这个位置不用抽选。',
      liveDetailQuiet: '看演出的时候，我会乖乖不出声。',
      anniversaryCount: '一年又一年，我都想陪你一起数。',
      anniversaryCake: '纪念日的蛋糕，我可以只闻一下。',
      anniversaryLively: '谢谢你来，热闹的日子我最喜欢了。',
    },
    speechTopic: {
      locationScent: (title) => `「${title}」的味道，我先记下了。`,
      locationTakeMe: (title) => `哪天要去「${title}」的话，记得带上我。`,
      locationWind: (title) => `「${title}」那边的风，会是什么味道呢？`,
      liveNameWag: (title) => `「${title}」……光听名字，我的尾巴就摇起来了。`,
      livePagesTogether: (title) => `「${title}」这一页，我陪你慢慢翻。`,
      liveSitStill: (title) => `要是我也在「${title}」的现场，一定乖乖坐好。`,
    },
    speechEvent: {
      today: (title) => `就是今天！「${title}」。我的耳朵已经竖起来了。`,
      tomorrow: (title) => `明天就是「${title}」了，我大概会睡不着。`,
      soon: (title, days) => `再过 ${days} 天就是「${title}」了，我的尾巴已经摇起来了。`,
      todayOnThisPage: () => '这一页的演出，今天就有一场！我的尾巴停不下来。',
      tomorrowOnThisPage: () => '这一页的演出，明天就有一场。我大概会睡不着。',
      soonOnThisPage: (days) => `这一页的演出，再过 ${days} 天就有一场。我也在数日子。`,
    },
    items: {
      timeline: { label: '时间线', hint: 'milet 活动时间线' },
      release: { label: '音乐作品', hint: '音乐作品与试听' },
      live: { label: '演出记录', hint: 'Live 演出记录' },
      pilgrimage: { label: '朝圣之旅', hint: 'milet 朝圣之旅' },
    },
    home: { label: '返回主页', hint: '回到网站首页' },
    collapse: { label: '收起 Jean', hint: '停到屏幕边上，点一下就回来' },
  },
  jp: {
    petButtonLabel: 'Jean インタラクティブペット',
    expandLabel: 'Jean を呼び戻す',
    menuLabel: 'Jean クイックメニュー',
    menuOpenHint: 'クイックメニューを開きました',
    menuCloseHint: 'クイックメニューを閉じました',
    speech: {
      gentleTouch: 'そっと触れたら、小さな道がひらくかも。',
      doubleWag: 'しっぽが二度ゆれると、何か見つかるかも。',
      stayClose: 'もう少しそばにいて。耳を澄ませるから。',
      cozySpot: '風が強いね。居心地のいい場所へ連れていって。',
      nearbyPresence: '近づく気配は、耳が先に気づくよ。',
      timelineSniff: '日々がきれいに並んでるね。はじめから嗅いでみたいな。',
      timelineStroll: 'ゆっくり下っていこう。となりを歩くから。',
      timelineRemember: 'この中に、覚えている日はあるかな。',
      releaseCovers: 'ジャケットごとに匂いがちがうみたい。一枚ずつ嗅いでるよ。',
      releaseEars: 'どの曲にする？耳はもう立てておいたよ。',
      releaseBeside: '曲が流れたら、となりで静かに伏せてるね。',
      liveWhichOne: 'こんなにライブがあると、どれにしっぽを振ろうか迷うな。',
      livePickOne: '好きな公演を選んでみて。ゆっくり付き合うよ。',
      liveBeenThere: 'この中に、行ったことのある公演はある？',
      pilgrimageLeash: '地図を見ると出かけたくなる。リードはどこかな。',
      pilgrimageNose: '遠くは地図に、近くはこの鼻におまかせ。',
      pilgrimageWater: '出かける前にお水を忘れずに。ふたり分だとうれしいな。',
      newsFetch: '新聞、くわえてきたよ。ゆっくり読んでね。',
      newsEars: '新しい話を見つけると、耳がぴくっとするんだ。',
      newsSit: 'おすわりできたよ。ひとつ読んで聞かせて。',
      albumPaws: '写真に足あとはつけないって、約束するね。',
      albumLinger: '好きな一枚があったら、そこで少し止まろう。',
      albumPose: 'ポーズなら得意だよ。ちょっとこっちも見てみる？',
      liveDetailTell: 'この公演の話、聞かせてほしいな。',
      liveDetailSeat: 'となりの席にいるよ。ここは抽選いらないからね。',
      liveDetailQuiet: 'ライブのあいだは、ちゃんと静かにしてるよ。',
      anniversaryCount: '一年、また一年。一緒に数えていきたいな。',
      anniversaryCake: '記念日のケーキは、匂いだけでがまんするね。',
      anniversaryLively: '来てくれてありがとう。にぎやかな日が大好きなんだ。',
    },
    speechTopic: {
      locationScent: (title) => `「${title}」の匂い、ちゃんと覚えたよ。`,
      locationTakeMe: (title) => `いつか「${title}」に行くなら、連れていってね。`,
      locationWind: (title) => `「${title}」には、どんな風が吹いてるのかな。`,
      liveNameWag: (title) => `「${title}」。名前を聞くだけで、しっぽが揺れちゃう。`,
      livePagesTogether: (title) => `「${title}」のページ、一緒にゆっくりめくろう。`,
      liveSitStill: (title) => `「${title}」の会場にいたら、ちゃんとおすわりしてるよ。`,
    },
    speechEvent: {
      today: (title) => `今日だよ！「${title}」。もう耳が立っちゃってる。`,
      tomorrow: (title) => `明日は「${title}」だよ。今夜は眠れないかも。`,
      soon: (title, days) => `あと${days}日で「${title}」。しっぽがもう揺れてるよ。`,
      todayOnThisPage: () => 'このページの公演、今日あるよ！しっぽが止まらない。',
      tomorrowOnThisPage: () => 'このページの公演、明日あるよ。今夜は眠れないかも。',
      soonOnThisPage: (days) => `このページの公演、あと${days}日だよ。一緒に数えてるね。`,
    },
    items: {
      timeline: { label: 'タイムライン', hint: 'milet の活動年表' },
      release: { label: '音楽作品', hint: '音楽作品と試聴' },
      live: { label: 'ライブ', hint: 'ライブ記録' },
      pilgrimage: { label: '巡礼の旅', hint: 'milet 巡礼の旅' },
    },
    home: { label: 'ホームへ', hint: 'サイトのトップに戻る' },
    collapse: { label: 'しまう', hint: 'Jean を画面の端へ。押すと戻ってきます' },
  },
} as const satisfies Record<'zh' | 'jp', PetLocalizedText>

export function petSpeechText(lang: keyof typeof PET_TEXT, message: PetSpeechMessage): string {
  const text = PET_TEXT[lang]
  if (message.kind === 'line') return text.speech[message.key]
  if (message.kind === 'topic') {
    return text.speechTopic[message.key](shortenPetSpeechTitle(message.title))
  }
  const { inDays, onThisPage } = message
  const event = text.speechEvent
  if (onThisPage) {
    if (inDays === 0) return event.todayOnThisPage()
    return inDays === 1 ? event.tomorrowOnThisPage() : event.soonOnThisPage(inDays)
  }
  const title = shortenPetSpeechTitle(message.title)
  if (inDays === 0) return event.today(title)
  return inDays === 1 ? event.tomorrow(title) : event.soon(title, inDays)
}
