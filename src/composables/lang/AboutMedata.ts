/**
 * About 页（Liner Notes）文案。按页面上的分段组织，与 AboutMeView.vue 的区块一一对应：
 *
 * - header：抬头（目录号、标题、导语、署名、目录）
 * - sections：i–iv 四段的小标题
 * - letter：i. 写在前面（信纸）
 * - name：ii.「echoes」的由来（歌词页）
 * - credits：iii. 制作名单
 * - reply / confirm / toast / validation：iv. 回函（反馈表单、寄出前确认、提示）
 * - fine：页脚的非官方声明与版权说明
 *
 * 首页的 Liner Notes 和页脚沿用这里的说法（src/config/siteHome.ts），改动时两边保持一致。
 * 页面是 SSG，文案里不要放依赖当前时间的内容；`header.revised` 是手写的改订日期。
 */

export type AboutLang = 'zh' | 'jp'

export interface AboutSectionHead {
  /** 英文小标题，如 FOREWORD */
  en: string
  title: string
  /** 抬头目录里的短名，不填时用 title */
  index?: string
}

export interface AboutCredit {
  /** 英文职能，如 WRITTEN & CURATED */
  role: string
  label: string
  /** 多个名字之间用 “ · ” 分隔 */
  value: string
  /** 外部链接（新窗口打开） */
  href?: string
  /** 值下方的小字说明 */
  note?: string
}

export interface AboutField {
  /** 英文标签，如 FROM */
  en: string
  label: string
  placeholder?: string
}

export interface AboutCopy {
  header: {
    /** 抬头右侧竖排侧标中间的字 */
    obi: string
    catalog: string
    title: string
    sub: string
    tagline: string
    lead: string
    byline: string
    revised: string
    indexLabel: string
  }
  sections: {
    letter: AboutSectionHead
    name: AboutSectionHead
    credits: AboutSectionHead
    reply: AboutSectionHead
  }
  letter: {
    paragraphs: string[]
    ps: string
    sign: string
  }
  name: {
    /** 每节保留原文分行 */
    stanzas: string[][]
    lyric: {
      line: string
      echo: string
      source: string
    }
    after: string[]
  }
  credits: AboutCredit[]
  reply: {
    desc: string
    /** 表单只能写文字，后面接邮箱地址 */
    mail: string
    postcard: string
    postcardSub: string
    to: AboutField & { name: string; site: string }
    from: AboutField
    re: AboutField
    /** 快捷标签：点一下把对应前缀填进标题 */
    chips: string[]
    chipsLabel: string
    message: AboutField
    honeypotLabel: string
    turnstileLoading: string
    turnstileFailed: string
    hint: string
    submit: string
    submitting: string
  }
  confirm: {
    eyebrow: string
    title: string
    desc: string
    back: string
    submit: string
  }
  toast: {
    title: string
    message: string
    failedTitle: string
  }
  fine: {
    items: { key: string; body: string }[]
    mark: string[]
  }
  validation: {
    emailRequired: string
    emailInvalid: string
    titleRequired: string
    titleTooLong: string
    contentRequired: string
    contentTooLong: string
    turnstileRequired: string
    honeypotBlocked: string
    submitFailed: string
    checkForm: string
  }
}

const INSTAGRAM_URL = 'https://www.instagram.com/dml_4016/'
const OFFICIAL_URL = 'https://milet.jp/'

export const ABOUT_COPY: Record<AboutLang, AboutCopy> = {
  zh: {
    header: {
      obi: '关于本站',
      catalog: 'EOM-0001 · LINER NOTES',
      title: 'Liner Notes',
      sub: '关于本站与 miles DML',
      tagline: 'For milet, for miles — a quiet place to stay.',
      lead: '这是一个围绕 milet，由 miles 创造的小小角落。从 2024 年成为 miles 开始，我在这里记录她的音乐、现场与点滴，也记录作为听众逐渐加深的理解与共鸣。',
      byline: 'liner notes by miles DML',
      revised: '2026.12 改订',
      indexLabel: '本页目录',
    },
    sections: {
      letter: { en: 'FOREWORD', title: '写在前面' },
      name: { en: 'THE NAME', title: '「echoes」的由来' },
      credits: { en: 'CREDITS', title: '制作名单', index: 'Credits' },
      reply: { en: 'REPLY CARD', title: '回函' },
    },
    letter: {
      paragraphs: [
        '我希望这里不是信息的堆砌，而更像一本不断更新的 miles 的手账：有热爱，有整理，也带着一点执拗的审美。',
        '围绕 milet 的内容，是这个站点最初的起点。从 2024 年成为 miles 开始，我逐渐了解并记录关于她的作品与现场。这里不会停留在“资料整理”，而更希望保留作品带来的情绪、现场的感受，以及作为听众的观察。',
      ],
      ps: '一个追寻 milet 脚步的普通 miles，但至今还没有拿到过签名 ::>_<:: ……果然还是想要一份亲签。',
      sign: '— miles DML',
    },
    name: {
      stanzas: [
        [
          '「echoes of milet」这个名字，源于我对现场音乐的一种感受。',
          '每一次参加 milet 的 live 之后，总会留下难以消散的余韵——',
          '即使演出已经结束，那些声音、情绪与瞬间，仍然在心中不断回响。',
        ],
        [
          '成为 miles 的时间不算长，参与过的 live 也不多。',
          '但我相信，这种“意犹未尽”的感觉，并不只属于我一个人。',
        ],
        [
          '「echoes」，正是这种回响的具象。',
          '它不仅来自现场，也延续在每一次回忆、记录与再次聆听之中。',
          '同时，这个名字也来自我非常喜欢的一首歌《Rewrite》中的一句歌词：',
        ],
      ],
      lyric: {
        line: '壁伝いの',
        echo: 'Echoes will go',
        source: 'FROM “REWRITE”',
      },
      after: ['那些回响，也许微弱，却始终在某个地方继续传递着。'],
    },
    credits: [
      { role: 'WRITTEN & CURATED', label: '整理与撰写', value: 'miles DML', href: INSTAGRAM_URL },
      {
        role: 'SPECIAL THANKS',
        label: '资料维护协助',
        value: 'Affogato · gd_gumi',
        note: '2026 年 5 月起，更多 miles 伙伴加入了内容维护',
      },
      { role: 'OFFICIAL SITE', label: '官方网站', value: 'milet.jp', href: OFFICIAL_URL },
      { role: 'BUILT WITH', label: '技术', value: 'Vue 3 · Vite · Tailwind CSS · Cloudflare' },
      {
        role: 'TYPEFACES',
        label: '字体',
        value: 'Cormorant Garamond · Montserrat · 思源宋体 · 霞鹜文楷',
      },
      { role: 'LANGUAGES', label: '语言', value: '中文 · 日本語' },
      { role: 'MASCOT', label: '看板犬', value: 'Jean' },
    ],
    reply: {
      desc: '如果你想反馈问题、交流内容、纠正资料，或者只是想打个招呼，都可以写在这张回函上。',
      mail: '回函只能写文字，想附上截图或照片时，请直接发邮件到 ',
      postcard: 'POST CARD',
      postcardSub: 'REPLY CARD · 回函',
      to: { en: 'TO', label: '收件人', name: 'miles DML', site: 'Echoes of milet' },
      from: { en: 'FROM', label: '你的邮箱', placeholder: 'you@example.com' },
      re: { en: 'RE', label: '标题', placeholder: '例如：页面建议、资料勘误、合作沟通' },
      chips: ['资料勘误', '页面建议', '打个招呼'],
      chipsLabel: '快捷标题',
      message: {
        en: 'MESSAGE',
        label: '内容',
        placeholder: '想说的话可以写在这里，建议尽量描述清楚背景与需求。',
      },
      honeypotLabel: '请勿填写此字段',
      turnstileLoading: '安全验证加载中…',
      turnstileFailed: '安全验证没有加载出来，请刷新页面后再试。',
      hint: '寄出前会让你再确认一次。',
      submit: '寄出前确认',
      submitting: '寄出中…',
    },
    confirm: {
      eyebrow: 'BEFORE SENDING',
      title: '寄出前确认',
      desc: '请确认以下内容。寄出后，回函会被清空。',
      back: '返回修改',
      submit: '确认寄出',
    },
    toast: {
      title: '已寄出',
      message: '回函已经寄出，谢谢你的来信。',
      failedTitle: '没有寄出',
    },
    fine: {
      items: [
        {
          key: 'UNOFFICIAL',
          body: '本站是非官方粉丝站，不是官方信息的发布地。内容会尽力核对，但难免有疏漏和错误，最新、准确的信息请以官方为准。',
        },
        {
          key: 'COPYRIGHT',
          body: '本站为个人非商业站点，内容基于网络公开信息整理；引用内容的原始版权归对应权利方所有，如有不妥请通过回函联系删除。页面设计、文案整理与前端实现由 miles DML 维护。',
        },
      ],
      mark: ['EOM-0001', 'echoes of milet', 'UNOFFICIAL FAN SITE'],
    },
    validation: {
      emailRequired: '请输入邮箱地址。',
      emailInvalid: '请输入有效的邮箱地址。',
      titleRequired: '请输入标题。',
      titleTooLong: '标题不能超过 120 个字符。',
      contentRequired: '请输入留言内容。',
      contentTooLong: '内容不能超过 2000 个字符。',
      turnstileRequired: '请先完成安全验证。',
      honeypotBlocked: '提交未通过安全校验。',
      submitFailed: '回函没有寄出，内容仍然保留，请稍后重试。',
      checkForm: '请检查回函中标出的内容',
    },
  },
  jp: {
    header: {
      obi: 'サイト紹介',
      catalog: 'EOM-0001 · LINER NOTES',
      title: 'Liner Notes',
      sub: 'このサイトと miles DML について',
      tagline: 'For milet, for miles — a quiet place to stay.',
      lead: 'ここは milet を中心にした、miles が作った小さな場所です。2024年に miles になってから、彼女の音楽やライブ、さまざまな瞬間を記録しながら、リスナーとして深まっていく理解や共鳴も残しています。',
      byline: 'liner notes by miles DML',
      revised: '2026.12 改訂',
      indexLabel: 'このページの目次',
    },
    sections: {
      letter: { en: 'FOREWORD', title: 'まえがき' },
      name: { en: 'THE NAME', title: '「echoes」の由来' },
      credits: { en: 'CREDITS', title: 'クレジット' },
      reply: { en: 'REPLY CARD', title: '返信はがき' },
    },
    letter: {
      paragraphs: [
        'ここを単なる情報の集積ではなく、書き続けていく「miles の手帳」のような場所にしたいと思っています。好きという気持ちと整理、そして少しのこだわりを込めて。',
        'milet を軸としたコンテンツは、このサイトの出発点です。2024年に miles になってから、彼女の作品やライブについて少しずつ知り、記録してきました。単なるアーカイブではなく、音楽から受け取った感情やライブの空気、そして一人のリスナーとしての視点を残していきたいと思っています。',
      ],
      ps: 'milet を追いかけている、ただの miles です。いまだにサインはもらえていなくて ::>_<:: ……いつか直筆サインを手に入れたいと思っています。',
      sign: '— miles DML',
    },
    name: {
      stanzas: [
        [
          '「echoes of milet」という名前は、ライブの余韻から生まれました。',
          'milet のライブが終わったあとも、',
          '音や感情、あの瞬間の空気はすぐには消えず、心の中で静かに響き続けます。',
        ],
        [
          'miles になってまだ日が浅く、参加したライブの数も多くはありません。',
          'それでも、この「終わってほしくない」と感じる余韻は、',
          'きっと多くの miles が共有しているものだと思います。',
        ],
        [
          '「echoes」は、その余韻を表す言葉です。',
          'ライブの中だけでなく、記憶や記録、そして何度も聴き返す中で、静かに続いていく響き。',
          'そしてこの名前は、私の好きな楽曲「Rewrite」の歌詞からも着想を得ています。',
        ],
      ],
      lyric: {
        line: '壁伝いの',
        echo: 'Echoes will go',
        source: 'FROM “REWRITE”',
      },
      after: ['その響きは小さくても、どこかで確かに続いていく——', 'そんなイメージを込めています。'],
    },
    credits: [
      { role: 'WRITTEN & CURATED', label: '執筆・整理', value: 'miles DML', href: INSTAGRAM_URL },
      {
        role: 'SPECIAL THANKS',
        label: 'データ協力',
        value: 'Affogato · gd_gumi',
        note: '2026年5月から、さらに多くの miles がメンテナンスに参加',
      },
      { role: 'OFFICIAL SITE', label: '公式サイト', value: 'milet.jp', href: OFFICIAL_URL },
      { role: 'BUILT WITH', label: '技術', value: 'Vue 3 · Vite · Tailwind CSS · Cloudflare' },
      {
        role: 'TYPEFACES',
        label: 'フォント',
        value: 'Cormorant Garamond · Montserrat · しっぽり明朝 · Klee One',
      },
      { role: 'LANGUAGES', label: '言語', value: '中文 · 日本語' },
      { role: 'MASCOT', label: '看板犬', value: 'Jean' },
    ],
    reply: {
      desc: '内容の誤り、ページ改善の提案、感想、ちょっとした挨拶まで、気軽にこのはがきに書いてください。',
      mail: 'はがきで送れるのは文字だけです。画像を添えたいときは、メールでどうぞ：',
      postcard: 'POST CARD',
      postcardSub: 'REPLY CARD · 返信はがき',
      to: { en: 'TO', label: '宛先', name: 'miles DML', site: 'Echoes of milet' },
      from: { en: 'FROM', label: 'メールアドレス', placeholder: 'you@example.com' },
      re: { en: 'RE', label: 'タイトル', placeholder: '例: ページ改善、情報修正、コラボ相談' },
      chips: ['情報の訂正', 'ページの提案', 'ごあいさつ'],
      chipsLabel: 'タイトルの候補',
      message: {
        en: 'MESSAGE',
        label: '本文',
        placeholder: '背景や要望が伝わるように、できるだけ具体的に書いてください。',
      },
      honeypotLabel: 'この項目は入力しないでください',
      turnstileLoading: 'セキュリティ認証を読み込み中…',
      turnstileFailed: 'セキュリティ認証を読み込めませんでした。ページを再読み込みしてください。',
      hint: '送る前に、もう一度確認できます。',
      submit: '送る前に確認',
      submitting: '送信中…',
    },
    confirm: {
      eyebrow: 'BEFORE SENDING',
      title: '送る前に確認',
      desc: '以下の内容を確認してください。送信後、はがきは空に戻ります。',
      back: '修正に戻る',
      submit: '確認して送る',
    },
    toast: {
      title: '送信しました',
      message: 'はがきを送りました。お便りありがとうございます。',
      failedTitle: '送信できませんでした',
    },
    fine: {
      items: [
        {
          key: 'UNOFFICIAL',
          body: '非公式のファンサイトです。公式な情報の発信場所ではありません。内容の正確性にはできる限り配慮していますが、誤りや不備が含まれる可能性があります。最新の情報は公式サイトをご確認ください。',
        },
        {
          key: 'COPYRIGHT',
          body: '個人による非商用サイトです。公開されている情報をもとに整理しています。引用物の権利は各権利者に帰属し、問題があればはがきでご連絡ください。ページ設計・文章整理・フロントエンド実装は miles DML が管理しています。',
        },
      ],
      mark: ['EOM-0001', 'echoes of milet', 'UNOFFICIAL FAN SITE'],
    },
    validation: {
      emailRequired: 'メールアドレスを入力してください。',
      emailInvalid: '有効なメールアドレスを入力してください。',
      titleRequired: 'タイトルを入力してください。',
      titleTooLong: 'タイトルは 120 文字以内で入力してください。',
      contentRequired: '本文を入力してください。',
      contentTooLong: '本文は 2000 文字以内で入力してください。',
      turnstileRequired: 'セキュリティ認証を完了してください。',
      honeypotBlocked: 'セキュリティチェックに失敗しました。',
      submitFailed:
        '送信できませんでした。内容は残っています。しばらくしてから再試行してください。',
      checkForm: '入力内容を確認してください',
    },
  },
}
