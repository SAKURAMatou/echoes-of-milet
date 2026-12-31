import type { TimelineStageTheme } from '@/composables/timeline/timelineStages'

/**
 * 阶段背景的可选场景。每个场景都是“同一条路”在不同时期的样子，画法在
 * src/composables/timeline/scenes/，这里只有编号和配套的颜色，首屏也会用到。
 *
 * 编号会保存在服务端，不要改名。增删后运行 npm run export:timeline-kit 同步给管理端。
 */
export const TIMELINE_SCENE_IDS = [
  'default',
  'fog-forest',
  'coast',
  'viaduct',
  'city-dawn',
  'lakeside-night',
  'cross-border',
  'after-rain',
] as const

export type TimelineSceneId = (typeof TIMELINE_SCENE_IDS)[number]

/** 场景编号认不出来，或者阶段读不出来时用它 */
export const DEFAULT_TIMELINE_SCENE: TimelineSceneId = 'default'

/** 取色工具和管理端里显示的名称 */
export const TIMELINE_SCENE_LABELS: Record<TimelineSceneId, string> = {
  default: '默认背景',
  'fog-forest': '雾中的林间公路',
  coast: '海岸公路',
  viaduct: '山谷高架',
  'city-dawn': '凌晨的城市',
  'lakeside-night': '湖畔的夜路',
  'cross-border': '跨国公路',
  'after-rain': '雨后山路',
}

export const isTimelineSceneId = (value: unknown): value is TimelineSceneId =>
  TIMELINE_SCENE_IDS.includes(value as TimelineSceneId)

/** 每个场景配套的颜色。场景也能配别的颜色，画面会跟着变，文字始终保持可读 */
export const TIMELINE_SCENE_THEMES: Record<TimelineSceneId, TimelineStageTheme> = {
  // 电车经过的街道
  default: {
    mode: 'light',
    bg: ['#cfe2ee', '#f6f1e6', '#c8d1d3'],
    axis: '#2c6b78',
    date: '#1d4a5e',
    title: '#133750',
  },
  // 雾中的陌生公路
  'fog-forest': {
    mode: 'dark',
    bg: ['#2b3a40', '#46565a', '#141d21'],
    axis: '#a9c9c4',
    date: '#d3e6e3',
    title: '#f3f8f6',
  },
  // 沿着海岸延伸的公路
  coast: {
    mode: 'light',
    bg: ['#c3d9e8', '#dfeef5', '#9cc4da'],
    axis: '#17597f',
    date: '#07344f',
    title: '#04263b',
  },
  // 穿越山谷的高架公路；轴线和日期沿用 Live 主题 visions2022
  viaduct: {
    mode: 'dark',
    bg: ['#0d1438', '#4a3a78', '#0a0f28'],
    axis: '#f58be0',
    date: '#8cecff',
    title: '#f8f9ff',
  },
  // 凌晨五点的城市道路
  'city-dawn': {
    mode: 'light',
    bg: ['#a3b2cb', '#f2dfd3', '#a9b3c4'],
    axis: '#48526b',
    date: '#1f2a40',
    title: '#151d2e',
  },
  // 湖畔的夜路：月光的蓝，轴线用路灯的暖色
  'lakeside-night': {
    mode: 'dark',
    bg: ['#1c2c49', '#4c6283', '#141e33'],
    axis: '#f0cd8f',
    date: '#dbe6f5',
    title: '#f8fafd',
  },
  // 跨越国境的国际公路
  'cross-border': {
    mode: 'light',
    bg: ['#f6d9b0', '#fdeccd', '#d9b98c'],
    axis: '#8a4a10',
    date: '#512b05',
    title: '#3c1f03',
  },
  // 雨后透明的山间道路
  'after-rain': {
    mode: 'light',
    bg: ['#dbe9e6', '#f3f9f6', '#adc6bf'],
    axis: '#32695b',
    date: '#1b4238',
    title: '#142f28',
  },
}
