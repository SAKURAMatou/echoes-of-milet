/**
 * 管理端“时间线阶段”用到的内容：场景的画法、照片取色和内置阶段。
 * 改动这里导出的任何东西之后运行 npm run export:timeline-kit，把结果提交到 data-admin。
 */
import {
  DEFAULT_TIMELINE_SCENE,
  TIMELINE_SCENE_IDS,
  TIMELINE_SCENE_LABELS,
  TIMELINE_SCENE_THEMES,
  type TimelineSceneId,
} from '@/config/timelineScenes'
import { BUILT_IN_TIMELINE_STAGES } from '@/config/timelineStages'

export { createTimelineScene } from './scenes'
export { lowestContrast } from './stageColor'
export {
  buildStageCandidates,
  extractSwatches,
  pickAccentSwatch,
  pickBaseSwatch,
  seedColor,
} from './stagePalette'
export { GRAPHIC_CONTRAST, TEXT_CONTRAST } from './timelineStages'
export { DEFAULT_TIMELINE_SCENE }

/** 只有管理端显示 */
const descriptions: Record<TimelineSceneId, string> = {
  default: '电车经过的日式街道，适合还没想好画面的阶段',
  'fog-forest': '深色树林，远处一点微光',
  coast: '一侧是海，一侧是山崖，半晴半雨',
  viaduct: '夜色里的高架路，远处群山',
  'city-dawn': '天色泛白，路灯还亮着',
  'lakeside-night': '湖面映着月光，长椅空着，灯还亮着',
  'cross-border': '依次经过城市、海岸和山脉',
  'after-rain': '湿润的路面映着天光，叶尖挂着雨滴',
}

export const TIMELINE_SCENES = TIMELINE_SCENE_IDS.map((id) => ({
  id,
  label: TIMELINE_SCENE_LABELS[id],
  description: descriptions[id],
  theme: TIMELINE_SCENE_THEMES[id],
}))

/** 内置阶段都用场景配套的颜色，保存时不重复写一份 */
export const BUILT_IN_STAGES = BUILT_IN_TIMELINE_STAGES.map(({ id, start, title, scene }) => ({
  id,
  start,
  title,
  scene,
  theme: null,
}))
