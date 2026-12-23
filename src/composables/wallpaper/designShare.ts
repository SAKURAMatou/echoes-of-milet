import { apiRoutes } from '@/config/api'
import { requestSubmission } from '@/utils/submissionRequest'
import {
  anonymizeDesign,
  parseDesign,
  SAMPLE_TEXT,
  type DesignLayer,
  type WallpaperDesign,
} from './design'
import { measureStickerText } from './stickerText'
import type { WallpaperDevice, WallpaperMode } from './types'

/** “设计参考”：由站点展示的公开设计。上传前去掉照片特征、文字和名称 */
const NEVER_ASK_KEY = 'echo-wallpaper-share-off'

export interface ReferenceFilter {
  device: WallpaperDevice | ''
  mode: WallpaperMode | ''
}

/** 文字换成示例后保持原来的字号，图层大小按新的文字宽度重新计算 */
async function sampleText(layer: DesignLayer): Promise<DesignLayer> {
  if (layer.kind !== 'text') return layer
  const [from, to] = await Promise.all([
    measureStickerText(layer),
    measureStickerText({ ...layer, text: SAMPLE_TEXT }),
  ])
  const ratio = Math.max(to.width, to.height) / Math.max(from.width, from.height)
  return { ...layer, size: Math.max(6, layer.size * ratio), aspect: to.width / to.height }
}

export async function prepareShare(design: WallpaperDesign) {
  return anonymizeDesign({
    ...design,
    layers: await Promise.all(design.layers.map(sampleText)),
  })
}

export async function uploadDesign(design: WallpaperDesign, turnstileToken: string) {
  await requestSubmission(apiRoutes.miletWallpaperDesigns, {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ design: await prepareShare(design), turnstileToken }),
  })
}

export async function fetchReferences(page: number, filter: ReferenceFilter, signal: AbortSignal) {
  const query = new URLSearchParams({ page: String(page) })
  if (filter.device) query.set('device', filter.device)
  if (filter.mode) query.set('mode', filter.mode)
  const { items, totalPages } = await requestSubmission<{
    items: { id: string; design: object }[]
    totalPages: number
  }>(`${apiRoutes.miletWallpaperDesigns}?${query}`, { cache: 'no-store' }, signal)
  return {
    // 比当前页面更新的版本或读不懂的设计直接跳过
    designs: items
      .map(({ id, design }) => parseDesign({ ...design, id }))
      .filter((design) => design !== null),
    totalPages,
  }
}

export function sharePromptOff() {
  try {
    return localStorage.getItem(NEVER_ASK_KEY) === '1'
  } catch {
    return false
  }
}

export function turnOffSharePrompt() {
  try {
    localStorage.setItem(NEVER_ASK_KEY, '1')
  } catch {
    // 存不下时下次仍会询问
  }
}
