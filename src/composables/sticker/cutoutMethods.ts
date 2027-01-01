import type { SubjectMask } from '@/composables/wallpaper/subjectMask'

/** 快速：很快，适合背景简单的画面；精细：头发和手更完整，每张约 10 秒。两种都和壁纸制作共用 */
export type CutoutMethod = 'fast' | 'fine'
export type CutoutChoice = 'off' | CutoutMethod
/** fine：精细抠图用不了，已改用快速 */
export type CutoutIssue = 'no-person' | 'cutout' | 'fine'

/** 每张精细抠图大约要几秒，还没有实际速度时用来估计 */
export const FINE_SECONDS = 9

type FineModule = typeof import('@/composables/wallpaper/fineMask')
let fineModule: FineModule | null = null

/** 抠出画布里的人物；onDownload 只在下载精细抠图模型时调用，下载完成后传 null */
export async function extractBy(
  method: CutoutMethod,
  canvas: HTMLCanvasElement,
  onDownload: (percent: number | null) => void = () => undefined,
): Promise<SubjectMask> {
  if (method === 'fast') {
    const { extractSubject } = await import('@/composables/wallpaper/subjectMask')
    return extractSubject(canvas)
  }
  fineModule ??= await import('@/composables/wallpaper/fineMask')
  return fineModule.extractFineSubject(canvas, (progress) =>
    onDownload(progress.phase === 'download' ? progress.percent : null),
  )
}

/** 离开页面时关掉后台线程，释放模型占用的内存 */
export const releaseFine = () => fineModule?.releaseMatting()
