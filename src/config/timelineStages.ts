import {
  DEFAULT_STAGE_THEME,
  type TimelineMilestone,
  type TimelineStage,
} from '@/composables/timeline/timelineStages'

/**
 * 时间线的内置阶段。接口没有返回 stages 时使用；服务端配置后以服务端为准，两边不合并。
 * 格式与 system_config 里保存的一致，见 docs/timeline-stages.md。
 */
export const BUILT_IN_TIMELINE_STAGES: TimelineStage[] = [
  {
    id: 'debut',
    start: '2019-03-06',
    title: { zh: '出道', jp: 'デビュー' },
    theme: DEFAULT_STAGE_THEME,
  },
  {
    id: 'eyes',
    start: '2020-06-03',
    title: { zh: 'eyes', jp: 'eyes' },
    theme: {
      mode: 'light',
      bg: ['#d6edfd', '#b4e0fd', '#8fcdf5'],
      axis: '#1e6ea7',
      date: '#005487',
      title: '#033657',
    },
  },
  {
    // 配色取自 Live 主题 visions2022
    id: 'visions',
    start: '2022-01-22',
    title: { zh: 'visions', jp: 'visions' },
    theme: {
      mode: 'dark',
      bg: ['#0b1230', '#141d4a', '#080d22'],
      axis: '#f06bd7',
      date: '#4ee5ff',
      title: '#f4f6ff',
    },
  },
  {
    // 配色取自 Live 主题 5am2023，日期和轴线略微压深以达到对比度
    id: '5am',
    start: '2023-08-30',
    title: { zh: '5 am', jp: '5 am' },
    theme: {
      mode: 'light',
      bg: ['#edf1e9', '#dfe9e4', '#cfdcd6'],
      axis: '#5d7d75',
      date: '#46605a',
      title: '#252d2c',
    },
  },
  {
    id: 'hiatus',
    start: '2025-04-01',
    title: { zh: '休止', jp: '活動休止' },
    theme: {
      mode: 'light',
      bg: ['#e7e9ee', '#d7d9de', '#c2c4c9'],
      axis: '#616a76',
      date: '#48505d',
      title: '#2c333f',
    },
  },
  {
    id: 'return',
    start: '2025-08-14',
    title: { zh: '复活', jp: '活動再開' },
    theme: {
      mode: 'light',
      bg: ['#fef4e6', '#f9ead4', '#eadcc5'],
      axis: '#b06a2c',
      date: '#934f04',
      title: '#673704',
    },
  },
  {
    // 配色取自 Live 主题 madaOfGlass
    id: 'made-of-glass',
    start: '2026-08-19',
    title: { zh: 'Made of Glass', jp: 'Made of Glass' },
    theme: {
      mode: 'light',
      bg: ['#e6e8e3', '#d5dad7', '#bcc5c2'],
      axis: '#4f6860',
      date: '#354f46',
      title: '#252d2c',
    },
  },
]

/**
 * 2019-03 到 2024-07 时间线还没有记录，用站内已有的作品和演出补成路标。
 * 之后补录了时间线记录，就从这里删掉对应的一条。
 */
export const TIMELINE_MILESTONES: TimelineMilestone[] = [
  { date: '2024-07-26', kind: 'single', title: 'We All Lie' },
  { date: '2024-06-05', kind: 'single', title: 'hanataba' },
  {
    date: '2024-03-15',
    kind: 'live',
    title: 'milet 5th anniversary live “GREEN LIGHTS”',
    slug: 'live-2024-msoqx60c',
  },
  { date: '2024-01-31', kind: 'single', title: 'Anytime Anywhere' },
  { date: '2023-11-29', kind: 'live', title: 'Hey Taipei, I’m milet', slug: 'live-2023-mtvksvw1' },
  {
    date: '2023-09-10',
    kind: 'live',
    title: 'milet live tour “5AM”',
    slug: 'live-2023-mtwxv4oq',
  },
  { date: '2023-08-30', kind: 'album', title: '5 am' },
  { date: '2023-06-22', kind: 'live', title: 'milet×miles Room #301', slug: 'live-2023-mtzmbgm2' },
  {
    date: '2023-05-20',
    kind: 'live',
    title: 'milet live at 日本武道館',
    slug: 'live-2026-mr7s9oyv',
  },
  {
    date: '2022-10-14',
    kind: 'live',
    title: 'milet livehouse tour 2022 “UNZEPP”',
    slug: 'live-2022-mtzp3ka0',
  },
  { date: '2022-10-03', kind: 'single', title: 'Final Call' },
  { date: '2022-08-17', kind: 'single', title: 'Always You' },
  {
    date: '2022-07-20',
    kind: 'live',
    title: 'milet 3rd anniversary live “INTO THE MIRROR”',
    slug: 'live-2022-mtzxh969',
  },
  { date: '2022-05-25', kind: 'single', title: 'Walkin’ In My Lane' },
  { date: '2022-03-09', kind: 'single', title: 'Flare' },
  { date: '2022-02-22', kind: 'album', title: 'visions' },
  {
    date: '2022-01-22',
    kind: 'live',
    title: 'milet live tour “visions” 2022',
    slug: 'live-2022-mu1ao2c5',
  },
  { date: '2021-12-17', kind: 'single', title: 'おもかげ (produced by Vaundy)' },
  { date: '2021-08-04', kind: 'single', title: 'Ordinary days' },
  {
    date: '2021-06-05',
    kind: 'live',
    title: 'milet 1st tour SEVENTH HEAVEN',
    slug: 'live-2021-mu3t8zds',
  },
  { date: '2021-04-29', kind: 'single', title: 'checkmate' },
  {
    date: '2021-03-06',
    kind: 'live',
    title: 'milet 2nd anniversary live “You & I”',
    slug: 'live-2021-mu5ltmif',
  },
  {
    date: '2021-01-21',
    kind: 'live',
    title: 'milet special acoustic live 2021',
    slug: 'live-2021-muc22o6g',
  },
  {
    date: '2020-12-05',
    kind: 'live',
    title: 'milet ONLINE LIVE “eyes” 2020',
    slug: 'live-2020-muc9wrqr',
  },
  { date: '2020-12-02', kind: 'single', title: 'Who I Am' },
  { date: '2020-06-03', kind: 'album', title: 'eyes' },
  { date: '2020-02-19', kind: 'single', title: 'Prover / Tell me' },
  { date: '2019-11-07', kind: 'live', title: 'milet first live “eye”', slug: 'live-2019-mucanyjg' },
  { date: '2019-11-06', kind: 'single', title: 'Drown / You & I' },
  { date: '2019-08-21', kind: 'single', title: 'us' },
  {
    date: '2019-06-11',
    kind: 'live',
    title: 'milet SPECIAL SHOW CASE Vol.2',
    slug: 'live-2019-muccs0fa',
  },
  { date: '2019-05-15', kind: 'single', title: 'Wonderland' },
  {
    date: '2019-03-25',
    kind: 'live',
    title: 'milet SPECIAL SHOW CASE Vol.1',
    slug: 'live-2019-muccjfsf',
  },
  { date: '2019-03-06', kind: 'single', title: 'inside you' },
]
