import { getAnniversaryMenuMeta } from '@/composables/miletAnniversary'

/** 曲目识别色，对应 tokens.css 中的 --color-echo-track-* */
export type MenuTrackColor = 'sky' | 'rose' | 'amber' | 'lavender' | 'sage' | 'teal'

/** 曲目单分面：A 面是 milet 本身的内容，B 面是和 miles 一起的互动与站点信息 */
export type MenuTrackSide = 'A' | 'B'

export type MenuItem = {
  key: string
  label: string
  sub?: string
  shown: boolean
  color: MenuTrackColor
  side: MenuTrackSide
  /** 曲目单上的小标签，如 BONUS、LINER NOTES */
  tag?: string
  /** 一句话说明 [中文, 日文]，首页曲目单使用 */
  description?: [string, string]
  routerName?: string
  activeRouteNames?: string[]
  routeParams?: Record<string, string | number>
  children?: { key: string; label: string; href?: string }[]
}

/** 曲目副标题 [中文, 日文]，侧栏曲目单与背景海报边栏共用 */
export const menuSubLabels: Record<string, [string, string]> = {
  home: ['网站首页', 'サイトトップ'],
  milet: ['关于 milet', 'milet について'],
  timeline: ['活动时间线', '活動の記録'],
  release: ['音乐作品', '音楽作品'],
  'live-archive': ['演出档案', 'ライブの記録'],
  news: ['新闻与采访', 'ニュース・インタビュー'],
  pilgrimage: ['巡礼地图', '聖地巡礼マップ'],
  'echo-room': ['壁纸、卡片与猜歌', '壁紙・カード・クイズ'],
  anniversary: ['周年纪念', '周年記念'],
  about: ['关于本站与反馈', 'サイト紹介・ご意見'],
}

export type MenuTrack = {
  item: MenuItem
  /** 当前语言的一句话说明 */
  description: string
  /** 两位数曲目编号，A / B 面之间连续 */
  number: string
  index: number
}

/** 当前语言下可见的曲目：副标题已本地化，编号按显示顺序连续 */
export function getMenuTracks(lang: string, now = new Date()): MenuTrack[] {
  return getMenu(now)
    .filter((item) => item.shown)
    .map((item, index) => ({
      item: { ...item, sub: menuSubLabels[item.key]?.[lang === 'ja' ? 1 : 0] || item.sub },
      description: item.description?.[lang === 'ja' ? 1 : 0] ?? '',
      number: String(index + 1).padStart(2, '0'),
      index,
    }))
}

export function isMenuItemActive(item: MenuItem, routeName: unknown) {
  return (
    routeName === item.routerName || item.activeRouteNames?.includes(String(routeName)) === true
  )
}

export function getMenu(now = new Date()): MenuItem[] {
  const anniversaryMeta = getAnniversaryMenuMeta(undefined, now)

  return [
    {
      key: 'home',
      side: 'A',
      label: 'HOME',
      sub: '- Welcome page',
      color: 'sky',
      routerName: 'home',
      description: ['你在这里。网站的入口与主旨。', 'いまここ。サイトの入口です。'],
      shown: true,
    },
    {
      key: 'milet',
      side: 'A',
      label: 'MILET',
      sub: '- About milet',
      color: 'rose',
      routerName: 'milet',
      description: [
        'milet 的介绍、精选作品与官方入口。',
        'milet の紹介、注目の作品、公式への入口。',
      ],
      children: [
        { key: 'hero', label: 'top', href: '#hero' },
        { key: 'why', label: 'why milet', href: '#why' },
        { key: 'highlight', label: 'highlight', href: '#highlight' },
        { key: 'timeline-preview', label: 'timeline', href: '#timeline' },
        { key: 'gallery-preview', label: 'gallery', href: '#gallery' },
        { key: 'official-links', label: 'official', href: '#links' },
      ],
      shown: true,
    },

    {
      key: 'timeline',
      side: 'A',
      label: 'TIMELINE',
      sub: '- Activity of milet',
      color: 'amber',
      routerName: 'miletTimeLine',
      description: ['按时间排列的 live、发行与重要节点。', 'ライブ、リリース、節目を時系列で。'],
      shown: true,
    },

    {
      key: 'release',
      side: 'A',
      label: 'DISCOGRAPHY',
      sub: '- The milet anthology',
      color: 'lavender',
      routerName: 'miletRelease',
      description: [
        '专辑、EP / 单曲与 Live BD / DVD，附曲目与版本。',
        'アルバム、EP・シングル、Live BD / DVD と収録曲。',
      ],
      children: [
        { key: 'albums', label: 'albums', href: '#chapter-albums' },
        { key: 'eps', label: 'EP / Single', href: '#chapter-ep-single' },
        { key: 'live', label: 'Live BD / DVD', href: '#chapter-live' },
      ],
      shown: true,
    },

    {
      key: 'live-archive',
      side: 'A',
      label: 'LIVE ARCHIVE',
      sub: '- Live records',
      color: 'sky',
      routerName: 'miletLiveArchive',
      description: ['每一场 live 的日期、会场与 setlist。', '公演ごとの日付、会場、setlist。'],
      shown: true,
    },
    {
      key: 'news',
      side: 'B',
      label: 'NEWS',
      sub: '- Curated news links',
      color: 'sage',
      routerName: 'miletNews',
      description: [
        '整理过的新闻与采访链接，按主题分类。',
        'ニュースとインタビューのリンクをテーマ別に。',
      ],
      shown: true,
    },
    {
      key: 'pilgrimage',
      side: 'B',
      label: 'PILGRIMAGE',
      sub: '- Places on the map',
      color: 'teal',
      routerName: 'miletPilgrimage',
      description: [
        'MV 拍摄地与街景 spot，附照片、坐标与路线。',
        'MV ロケ地や街の spot を、写真・座標・ルートつきで。',
      ],
      children: [
        { key: 'pilgrimage-map', label: 'map', href: '#pilgrimage-map' },
        { key: 'pilgrimage-detail', label: 'detail', href: '#pilgrimage-detail' },
      ],
      shown: true,
    },
    {
      key: 'echo-room',
      side: 'B',
      tag: 'BONUS',
      label: 'ECHO ROOM',
      sub: '- Interactive room',
      color: 'sky',
      routerName: 'miletEchoRoom',
      activeRouteNames: [
        'miletWallpaper',
        'miletSticker',
        'miletPopCard',
        'miletSongGuess',
        'miletSongGuessPlay',
        'miletSongGuessResult',
      ],
      description: [
        '做壁纸、聊天表情、立体卡，或听一段音频猜歌。',
        '壁紙・スタンプ・立体カードを作ったり、曲の一部を聴いて当てたり。',
      ],
      shown: true,
    },

    {
      key: 'gallery',
      side: 'B',
      label: 'GALLERY',
      sub: '- Visual journey',
      color: 'teal',
      routerName: 'miletPicAlbum',
      children: [
        { key: 'pickup-gallery', label: 'pickup gallery', href: '#pick-gallery' },
        { key: 'all-gallery', label: 'all gallery', href: '#all-gallery' },
      ],
      shown: false,
    },
    {
      key: 'anniversary',
      side: 'B',
      label: anniversaryMeta.label,
      sub: anniversaryMeta.sub,
      color: 'lavender',
      description: [
        '按年份整理的出道周年纪念：年度活动、作品与照片。',
        'デビュー記念日を年ごとに。その年の活動、作品、写真。',
      ],
      routerName: anniversaryMeta.routeParams?.year ? 'miletAnniversaryYear' : 'miletAnniversary',
      activeRouteNames: ['miletAnniversary', 'miletAnniversaryYear'],
      routeParams: anniversaryMeta.routeParams,
      shown: true,
    },
    {
      key: 'about',
      side: 'B',
      tag: 'LINER NOTES',
      label: 'ABOUT ME',
      sub: '- Site story & feedback',
      color: 'sage',
      routerName: 'aboutMe',
      description: [
        '本站的由来、维护者与反馈表单。',
        'このサイトの成り立ち、運営者、ご意見フォーム。',
      ],
      children: [
        { key: 'intro', label: 'intro', href: '#about-intro' },
        { key: 'feedback', label: 'feedback', href: '#about-feedback' },
      ],
      shown: true,
    },
    {
      key: 'gallery-detail',
      side: 'B',
      label: 'GALLERY DETAIL',
      sub: '- Gallery detail page',
      color: 'rose',
      routerName: 'galleryDetail',
      shown: false,
    },
  ]
}
