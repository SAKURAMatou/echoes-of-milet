import type { TimelineSceneId } from '@/config/timelineScenes'
import type { TimelineStageTheme } from '../timelineStages'
import { afterRain } from './afterRain'
import { cityDawn } from './cityDawn'
import { coast } from './coast'
import { crossBorder } from './crossBorder'
import { fogForest } from './fogForest'
import { createTones } from './kit'
import { lakesideNight } from './lakesideNight'
import { quietStreet } from './quietStreet'
import { createRoad } from './road'
import { paper } from './sketch'
import type { SceneDefinition } from './types'
import { viaduct } from './viaduct'

const SCENES: Record<TimelineSceneId, SceneDefinition> = {
  default: quietStreet,
  'fog-forest': fogForest,
  coast,
  viaduct,
  'city-dawn': cityDawn,
  'lakeside-night': lakesideNight,
  'cross-border': crossBorder,
  'after-rain': afterRain,
}

/** 按画面大小和阶段配色准备一个场景，返回三层各自的画法 */
export function createTimelineScene(
  id: TimelineSceneId,
  theme: TimelineStageTheme,
  width: number,
  height: number,
) {
  const { shape, span = 1, create } = SCENES[id]
  const road = createRoad({
    ...shape,
    width,
    height,
    // 窄屏上路太细，放宽一些
    halfWidth: shape.halfWidth * (width < 600 ? 1.3 : 1),
  })
  const tones = createTones(theme)
  const layers = create(road, tones)
  const backWidth = Math.round(width * span)
  return {
    backWidth,
    paintBack: (ctx: CanvasRenderingContext2D) => layers.back(ctx, backWidth),
    paintWay: (ctx: CanvasRenderingContext2D, travel: number) => layers.way(ctx, road.at(travel)),
    paintFront: (ctx: CanvasRenderingContext2D) => {
      layers.front?.(ctx)
      paper(ctx, width, height, tones.dark)
    },
  }
}
export type PaintedScene = ReturnType<typeof createTimelineScene>
