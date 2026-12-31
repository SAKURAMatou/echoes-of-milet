import { TIMELINE_SCENE_THEMES, type TimelineSceneId } from '@/config/timelineScenes'
import type { TimelineMilestone, TimelineStage } from '@/composables/timeline/timelineStages'

const stage = (
  id: string,
  start: string,
  zh: string,
  jp: string,
  scene: TimelineSceneId,
): TimelineStage => ({
  id,
  start,
  title: { zh, jp },
  scene,
  theme: TIMELINE_SCENE_THEMES[scene],
})

/**
 * 时间线的内置阶段。接口没有返回 stages 时使用；服务端配置后以服务端为准，两边不合并。
 * 格式见 docs/timeline-stages.md。
 */
export const BUILT_IN_TIMELINE_STAGES: TimelineStage[] = [
  stage('debut', '2019-03-06', '出道', 'デビュー', 'fog-forest'),
  stage('eyes', '2020-06-03', 'eyes', 'eyes', 'coast'),
  stage('visions', '2022-01-22', 'visions', 'visions', 'viaduct'),
  stage('5am', '2023-08-30', '5 am', '5 am', 'city-dawn'),
  // 2025-04-01 宣布暂停活动，2025-08-14 宣布重新开始；日文用她公告里的说法
  stage('hiatus', '2025-04-01', '休止', 'お休み期間', 'lakeside-night'),
  // 从复活开始，经过第二次武道馆和海外演出
  stage('journey', '2025-08-14', '漫长的旅途', '長い旅路', 'cross-border'),
  stage('made-of-glass', '2026-08-19', 'Made of Glass', 'Made of Glass', 'after-rain'),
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
