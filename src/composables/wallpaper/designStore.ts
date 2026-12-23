import { shallowRef } from 'vue'

import { designKey, parseDesign, type WallpaperDesign } from './design'

/** 设计只有几 KB，存在浏览器的 localStorage 里，这里的记录不会自动上传 */
const KEY = 'echo-wallpaper-designs'
export const MAX_DESIGNS = 30
/** 正常的设计文件不到 50 KB */
const MAX_FILE_SIZE = 1024 * 1024

function load(): WallpaperDesign[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (!Array.isArray(list)) return []
    return list.map(parseDesign).filter((design) => design !== null)
  } catch {
    return []
  }
}

/** 超出数量时先清掉最早的、没有起过名字的 */
export function trimDesigns(list: WallpaperDesign[], max = MAX_DESIGNS) {
  const kept = [...list]
  while (kept.length > max) {
    const unnamed = kept.map((design) => !design.name).lastIndexOf(true)
    kept.splice(unnamed > 0 ? unnamed : kept.length - 1, 1)
  }
  return kept
}

/** 最新的放在最前面；和已有的设计相同时只更新，不重复添加 */
export function insertDesign(list: WallpaperDesign[], design: WallpaperDesign) {
  const key = designKey(design)
  const same = list.find((item) => designKey(item) === key)
  const next = same ? { ...design, id: same.id, name: design.name || same.name } : design
  return trimDesigns([next, ...list.filter((item) => item !== same && item.id !== next.id)])
}

export function useDesignStore() {
  const designs = shallowRef<WallpaperDesign[]>([])

  /** 返回是否存进了浏览器；空间不足或无痕模式时本次仍可使用 */
  function write(next: WallpaperDesign[]) {
    designs.value = next
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
      return true
    } catch (error) {
      console.warn('wallpaper designs not saved', error)
      return false
    }
  }

  return {
    designs,
    /** 每次写之前重新读，另一个标签页里存的不会被盖掉 */
    refresh: () => (designs.value = load()),
    add: (design: WallpaperDesign) => write(insertDesign(load(), design)),
    remove: (id: string) => write(load().filter((design) => design.id !== id)),
    rename: (id: string, name: string) =>
      write(
        load().map((design) =>
          design.id === id ? { ...design, name: name.trim().slice(0, 40) } : design,
        ),
      ),
  }
}

export async function readDesignFile(file: File) {
  if (file.size > MAX_FILE_SIZE) return null
  try {
    return parseDesign(JSON.parse(await file.text()))
  } catch {
    return null
  }
}

export function downloadDesign(design: WallpaperDesign) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(design, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  const name = design.name.replace(/[\\/:*?"<>|\s]+/g, '-') || `${design.width}x${design.height}`
  link.href = url
  link.download = `milet-design-${name}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
