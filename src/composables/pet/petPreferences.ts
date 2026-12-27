/**
 * 访客对 Jean 的偏好：有没有收起、放在哪里。只存在本机浏览器里。
 */

import type { PetPoint } from './petGeometryCore'

const STORAGE_KEY = 'eom:pet'

export interface PetPreferences {
  collapsed: boolean
  /** 在可放置范围里的比例（0–1），换屏幕尺寸后仍在差不多的地方；没拖过时为 null */
  spot: PetPoint | null
}

export function parsePetPreferences(raw: string | null): PetPreferences {
  try {
    const parsed = raw ? JSON.parse(raw) : null
    const { x, y } = parsed?.spot ?? {}
    const valid = [x, y].every((value) => Number.isFinite(value) && value >= 0 && value <= 1)
    return { collapsed: parsed?.collapsed === true, spot: valid ? { x, y } : null }
  } catch {
    return { collapsed: false, spot: null }
  }
}

export function readPetPreferences(): PetPreferences {
  try {
    return parsePetPreferences(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return parsePetPreferences(null)
  }
}

export function writePetPreferences(preferences: PetPreferences) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
  } catch {
    // 隐私模式等无法写入时只在本次访问内生效
  }
}
