/**
 * Pure helpers for the sprite layers drawn by PetAvatar. One layer is one frame
 * of one image; a still pose is simply a 1×1 sheet.
 */

import type { PetAction, PetPlayback } from './petTypes'

export interface PetLayer {
  src: string
  columns: number
  rows: number
  frame: number
  /** Close to the idle stance, so fading to another neutral layer leaves no ghost. */
  neutral: boolean
}

export function isSamePetLayer(a: PetLayer | null, b: PetLayer | null): boolean {
  if (!a || !b) return a === b
  return a.src === b.src && a.frame === b.frame
}

/**
 * One-shot actions start and end standing. Drag hangs in the air, and the gaze
 * actions hold a turned head on their last frame, so those are not neutral.
 * Happy only wags its tail, and a double click always cuts into it early on.
 */
export function isNeutralPetFrame(
  action: PetAction,
  playback: PetPlayback,
  frame: number,
  frameCount: number,
): boolean {
  if (action === 'idle' || action === 'happy') return true
  if (action === 'drag') return false
  return frame === 0 || ((playback === 'once' || playback === 'rise') && frame === frameCount - 1)
}

/** Anything else is a hard cut: blending two different poses shows both at once. */
export function shouldBlendPetLayers(from: PetLayer | null, to: PetLayer | null): boolean {
  return Boolean(from && to && from.neutral && to.neutral && !isSamePetLayer(from, to))
}

function percentAlong(index: number, count: number): number {
  return count <= 1 ? 0 : (index / (count - 1)) * 100
}

export function petLayerStyle(layer: PetLayer): Record<string, string> {
  const column = Math.min(layer.columns - 1, layer.frame % layer.columns)
  const row = Math.min(layer.rows - 1, Math.floor(layer.frame / layer.columns))
  return {
    backgroundImage: `url("${layer.src}")`,
    backgroundSize: `${layer.columns * 100}% ${layer.rows * 100}%`,
    backgroundPosition: `${percentAlong(column, layer.columns)}% ${percentAlong(row, layer.rows)}%`,
  }
}
