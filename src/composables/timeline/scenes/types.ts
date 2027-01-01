import type { Tones } from './kit'
import type { Road, RoadShape, RoadView } from './road'

type Ctx = CanvasRenderingContext2D

/**
 * 一个场景分三层：
 * - back：天空和远景，进入阶段时画一次；
 * - way：路面和路边的东西，滚动时重画；
 * - front：雾、枝叶等前景，进入阶段时画一次。
 */
export interface SceneLayers {
  back: (ctx: Ctx, width: number) => void
  way: (ctx: Ctx, view: RoadView) => void
  front?: (ctx: Ctx) => void
}

export interface SceneDefinition {
  shape: Omit<RoadShape, 'width' | 'height'>
  /** 远景比画面宽多少倍；大于 1 时远景随阶段进度缓慢横移，表示沿途景色在变 */
  span?: number
  create: (road: Road, tones: Tones) => SceneLayers
}
