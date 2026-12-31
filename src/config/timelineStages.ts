import { TIMELINE_SCENE_THEMES, type TimelineSceneId } from '@/config/timelineScenes'
import type { TimelineStage } from '@/composables/timeline/timelineStages'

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
