/** gifenc 没有自带类型，这里只写用到的部分 */
declare module 'gifenc' {
  export type GifPalette = number[][]

  export interface GifFrameOptions {
    palette?: GifPalette
    delay?: number
    transparent?: boolean
    transparentIndex?: number
    /** 1 保留上一帧，2 先清空再画 */
    dispose?: number
    /** 0 一直循环，-1 只播一次 */
    repeat?: number
  }

  export function GIFEncoder(): {
    writeFrame(index: Uint8Array, width: number, height: number, options?: GifFrameOptions): void
    finish(): void
    bytes(): Uint8Array<ArrayBuffer>
  }

  export function quantize(
    rgba: Uint8Array | Uint8ClampedArray,
    maxColors: number,
    options?: { format?: 'rgb565' | 'rgb444' | 'rgba4444' },
  ): GifPalette

  export function applyPalette(
    rgba: Uint8Array | Uint8ClampedArray,
    palette: GifPalette,
    format?: 'rgb565' | 'rgb444' | 'rgba4444',
  ): Uint8Array
}
