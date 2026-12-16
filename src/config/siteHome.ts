import type { MiletLang } from '@/components/milet/home/types'

/**
 * 首页（SSG）首屏以下的文案：曲目单、Liner Notes、On Air、页脚。
 * 曲目的一句话说明在菜单数据里（SideMenueData.ts 的 description），这里不重复。
 * Liner Notes 和页脚的说法沿用 About 页（AboutMedata.ts），改动时两边保持一致。
 */

export interface SiteHomeNote {
  /** 罗马数字序号 */
  no: string
  en: string
  title: string
  body: string
}

export interface SiteHomeCopy {
  /** 首屏底部去往曲目单的提示，参数是曲目数 */
  cue: (count: number) => string
  tracklist: {
    title: string
    lede: string
    nowPlaying: string
  }
  notes: {
    title: string
    quote: string
    sign: string
    read: string
    feedback: string
    items: SiteHomeNote[]
  }
  onAir: {
    title: string
    lede: string
    next: string
    news: string
    today: string
    daysLater: (days: number) => string
    timeline: string
    allNews: string
    loading: string
    fallback: string
    noUpcoming: string
    noNews: string
  }
  footer: {
    disclaimer: string
    official: string
    site: string
    tracklist: string
    about: string
    feedback: string
    /** 切到另一种语言：链接文字用目标语言书写 */
    switchLang: string
    switchLangHint: string
    bottom: string
  }
}

export const siteHomeCopy: Record<MiletLang, SiteHomeCopy> = {
  zh: {
    cue: (count) => `全部 ${count} 首`,
    tracklist: {
      title: '全站曲目单',
      lede: '这个网站的每一个模块，都是这张专辑里的一首歌。A 面整理 milet 的作品与足迹，B 面是 miles 一起留下的记录。',
      nowPlaying: 'NOW PLAYING',
    },
    notes: {
      title: '关于这座档案馆',
      quote:
        '我希望这里不是信息的堆砌，而更像一本不断更新的 miles 的手账：有热爱，有整理，也带着一点执拗的审美。',
      sign: '— miles DML',
      read: '读读 Liner Notes',
      feedback: '反馈 / 资料勘误',
      items: [
        {
          no: 'i.',
          en: 'UNOFFICIAL',
          title: '非官方',
          body: '这里不是官方信息的发布地。内容会尽力核对，但难免有疏漏，最新、准确的信息请以官方为准。',
        },
        {
          no: 'ii.',
          en: 'SOURCES',
          title: '来自公开信息',
          body: '所有内容都基于网络公开信息整理。引用内容的版权归原权利方所有，如有不妥请联系删除。',
        },
        {
          no: 'iii.',
          en: 'KEPT BY MILES',
          title: '由 miles 维护',
          body: '由 miles DML 持续整理和更新；2026 年 5 月起，有更多 miles 伙伴加入了资料维护。',
        },
      ],
    },
    onAir: {
      title: '最近更新',
      lede: '接下来的日程与最新的新闻。',
      next: '下一个日程',
      news: '最新新闻与采访',
      today: '今天',
      daysLater: (days) => `${days} 天后`,
      timeline: '查看时间线',
      allNews: '全部新闻',
      loading: '正在读取最近的日程与新闻…',
      fallback: '暂时读不到最近的日程与新闻，可以直接去时间线和新闻页查看。',
      noUpcoming: '暂时没有已公布的日程。',
      noNews: '暂时没有新的新闻。',
    },
    footer: {
      disclaimer:
        '本站为个人非商业站点，与 milet 本人及所属事务所、唱片公司无关。引用内容的版权归原权利方所有，如有不妥请联系删除。',
      official: '官方入口',
      site: '本站',
      tracklist: '曲目单',
      about: '关于本站',
      feedback: '反馈',
      switchLang: '日本語',
      switchLangHint: '切换语言',
      bottom: '非官方 · 非商业',
    },
  },
  ja: {
    cue: (count) => `全${count}曲`,
    tracklist: {
      title: 'サイトの曲目',
      lede: 'このサイトのページは、ひとつひとつがアルバムの曲です。A 面は milet の作品と足跡、B 面は miles と一緒に残していく記録。',
      nowPlaying: 'NOW PLAYING',
    },
    notes: {
      title: 'このアーカイブについて',
      quote:
        'ここを単なる情報の集積ではなく、書き続けていく「miles の手帳」のような場所にしたいと思っています。',
      sign: '— miles DML',
      read: 'Liner Notes を読む',
      feedback: 'ご意見・訂正',
      items: [
        {
          no: 'i.',
          en: 'UNOFFICIAL',
          title: '非公式',
          body: 'ここは公式な情報の発信場所ではありません。正確さには気を配っていますが、誤りが含まれることもあります。最新の情報は公式でご確認ください。',
        },
        {
          no: 'ii.',
          en: 'SOURCES',
          title: '公開情報から',
          body: '内容はすべて公開されている情報をもとに整理しています。引用物の権利は各権利者に帰属し、問題があればご連絡ください。',
        },
        {
          no: 'iii.',
          en: 'KEPT BY MILES',
          title: 'miles が更新',
          body: 'miles DML が整理・更新を続けています。2026年5月からは、さらに多くの miles の仲間がメンテナンスに参加しています。',
        },
      ],
    },
    onAir: {
      title: '最近の更新',
      lede: 'これからの予定と、新しいニュース。',
      next: '次の予定',
      news: '新しいニュース',
      today: '今日',
      daysLater: (days) => `${days} 日後`,
      timeline: 'タイムラインへ',
      allNews: 'ニュース一覧',
      loading: '最近の予定とニュースを読み込んでいます…',
      fallback:
        '最近の予定とニュースを読み込めませんでした。タイムラインとニュースのページで確認できます。',
      noUpcoming: '公表されている予定はまだありません。',
      noNews: '新しいニュースはまだありません。',
    },
    footer: {
      disclaimer:
        'このサイトは個人による非商用のファンサイトで、milet 本人および所属事務所・レーベルとは関係ありません。引用物の権利は各権利者に帰属します。',
      official: '公式',
      site: 'このサイト',
      tracklist: '曲目',
      about: 'サイト紹介',
      feedback: 'ご意見',
      switchLang: '中文',
      switchLangHint: '言語を切り替える',
      bottom: 'UNOFFICIAL · NON-COMMERCIAL',
    },
  },
}
