import { markRaw, onScopeDispose, ref, shallowRef } from 'vue'

import jeanUrl from '@/assets/pop-card/jean.webp'
import miletJeanUrl from '@/assets/pop-card/milet-jean.webp'
import { tightenMask } from '@/composables/sticker/tightenMask'
import {
  context2d,
  createCanvas,
  loadImage,
  PhotoError,
  type PhotoErrorCode,
  scaledCopy,
} from '@/composables/wallpaper/photoSource'
import { measureCut } from './layout'
import { hashBytes, hashText } from './random'
import type { PopOriginal, PopPicture } from './types'

type PhotoBase = Pick<PopPicture, 'image' | 'fingerprint' | 'original'>

/** 导出最大 1200，留出放大的余地；再大手机显存吃不消 */
const PICTURE_EDGE = 1400
const CUT_GRID = 200

export const POP_SAMPLES = { jean: jeanUrl, 'milet-jean': miletJeanUrl } as const
export type PopSample = keyof typeof POP_SAMPLES

export type PhotoStatus = 'idle' | 'opening' | 'cutting' | 'downloading' | 'refining'
export type PhotoIssue = PhotoErrorCode | 'no-person' | 'cutout' | 'fine'

/** 透明底的图片（插画、已经抠好的图）直接用自带的透明度，不再识别人物 */
function readTransparency(image: HTMLCanvasElement) {
  const sample = scaledCopy(image, image.width, image.height, 128)
  const { data } = context2d(sample).getImageData(0, 0, sample.width, sample.height)
  let holes = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] < 40) holes += 1
  if (holes < (data.length / 4) * 0.03) return null
  const mask = createCanvas(image.width, image.height)
  context2d(mask).drawImage(image, 0, 0)
  return mask
}

/** 打开原图；用完要 close，大图很占内存 */
async function openImage(from: File | string) {
  const url = typeof from === 'string' ? from : URL.createObjectURL(from)
  try {
    const image = await loadImage(url)
    return {
      image,
      close: () => {
        image.src = ''
      },
    }
  } finally {
    if (typeof from !== 'string') URL.revokeObjectURL(url)
  }
}

/** 记下人物的范围和被截断的边；没有人物就不带遮罩 */
async function describe(
  { image, fingerprint, original }: PhotoBase,
  mask: HTMLCanvasElement,
  kind: 'photo' | 'transparent',
): Promise<PopPicture> {
  const { measureSubject } = await import('@/composables/wallpaper/subjectMask')
  const subject = measureSubject(mask)
  if (!subject) {
    const cut = { left: false, right: false, bottom: false }
    return { image, mask: null, ownAlpha: false, subject, cut, fingerprint, original }
  }
  const sample = createCanvas(CUT_GRID, CUT_GRID)
  const context = context2d(sample)
  context.drawImage(mask, 0, 0, CUT_GRID, CUT_GRID)
  const { data } = context.getImageData(0, 0, CUT_GRID, CUT_GRID)
  const alpha = new Uint8ClampedArray(CUT_GRID * CUT_GRID)
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3]
  const cut = measureCut(alpha, CUT_GRID, CUT_GRID, subject, kind)
  const ownAlpha = kind === 'transparent'
  return { image, mask: markRaw(mask), ownAlpha, subject, cut, fingerprint, original }
}

/** 当前这张照片：读取、抠图、修补 */
export function usePopPhoto() {
  const picture = shallowRef<PopPicture | null>(null)
  const sample = ref<PopSample | null>(null)
  const status = ref<PhotoStatus>('idle')
  const percent = ref(0)
  const issue = ref<PhotoIssue | null>(null)
  /** 照片自带透明底，用不到抠图 */
  const transparent = ref(false)
  /** 精细抠图；换照片后保持选择 */
  const fine = ref(false)
  /** 每换一张照片加一，过期的结果不再使用 */
  let ticket = 0

  async function cut(base: PhotoBase, mine: number) {
    const { image } = base
    const measure = await import('@/composables/wallpaper/subjectMask')
    if (mine !== ticket) return
    let result: Awaited<ReturnType<typeof measure.extractSubject>> | null = null
    if (fine.value) {
      status.value = 'refining'
      try {
        const { extractFineSubject } = await import('@/composables/wallpaper/fineMask')
        result = await extractFineSubject(image, (progress) => {
          if (mine !== ticket) return
          status.value = progress.phase === 'download' ? 'downloading' : 'refining'
          if (progress.phase === 'download') percent.value = progress.percent
        })
      } catch (error) {
        console.error('pop card fine cutout failed', error)
        if (mine !== ticket) return
        fine.value = false
        issue.value = 'fine'
      }
    }
    if (mine !== ticket) return
    if (!result) {
      status.value = 'cutting'
      // 先让“正在抠图”显示出来，再占用主线程
      await new Promise((resolve) => window.setTimeout(resolve, 30))
      result = await measure.extractSubject(image)
      tightenMask(result.mask)
    }
    const next = await describe(base, result.mask, 'photo')
    if (mine !== ticket) return
    if (!next.mask) issue.value = 'no-person'
    picture.value = next
  }

  async function open(
    load: () => Promise<{ fingerprint: string; open: PopOriginal['open'] }>,
    chosen: PopSample | null,
  ) {
    const mine = (ticket += 1)
    status.value = 'opening'
    issue.value = null
    try {
      const { fingerprint, open: openOriginal } = await load()
      const source = await openOriginal()
      const { naturalWidth, naturalHeight } = source.image
      const image = markRaw(scaledCopy(source.image, naturalWidth, naturalHeight, PICTURE_EDGE))
      source.close()
      const original = { scale: naturalWidth / image.width, open: openOriginal }
      const base = { image, fingerprint, original }
      if (mine !== ticket) return
      sample.value = chosen
      const mask = readTransparency(image)
      transparent.value = Boolean(mask)
      if (mask) {
        const next = await describe(base, mask, 'transparent')
        if (mine === ticket) picture.value = next
      } else await cut(base, mine)
    } catch (error) {
      if (mine !== ticket) return
      console.error('pop card photo failed', error)
      issue.value = error instanceof PhotoError ? error.code : 'cutout'
    } finally {
      if (mine === ticket) status.value = 'idle'
    }
  }

  const openFile = (file: File) =>
    open(async () => {
      // 按文件内容认照片，换个浏览器打开同一个文件，花纹也一样
      const fingerprint = `file:${hashBytes(new Uint8Array(await file.arrayBuffer()))}`
      return { fingerprint, open: () => openImage(file) }
    }, null)

  const openAlbum = (url: string) =>
    open(async () => ({ fingerprint: `album:${hashText(url)}`, open: () => openImage(url) }), null)

  const openSample = (id: PopSample) =>
    open(async () => ({ fingerprint: `sample:${id}`, open: () => openImage(POP_SAMPLES[id]) }), id)

  /** 切换精细抠图，马上用新的方式重新抠一次 */
  async function setFine(on: boolean) {
    fine.value = on
    const current = picture.value
    if (!current || transparent.value) return
    const mine = (ticket += 1)
    issue.value = null
    try {
      await cut(current, mine)
    } catch (error) {
      if (mine !== ticket) return
      console.error('pop card cutout failed', error)
      issue.value = 'cutout'
    } finally {
      if (mine === ticket) status.value = 'idle'
    }
  }

  async function saveMask(mask: HTMLCanvasElement) {
    const current = picture.value
    if (!current) return
    const next = await describe(current, mask, 'photo')
    if (picture.value !== current) return
    issue.value = next.mask ? null : 'no-person'
    picture.value = next
  }

  onScopeDispose(() => {
    ticket += 1
    picture.value = null
  })

  return {
    picture,
    sample,
    status,
    percent,
    issue,
    transparent,
    fine,
    openFile,
    openAlbum,
    openSample,
    setFine,
    saveMask,
  }
}

export type PopPhoto = ReturnType<typeof usePopPhoto>
