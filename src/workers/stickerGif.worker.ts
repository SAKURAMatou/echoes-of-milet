import { encodeWithin, type GifFrame, type GifResult } from '../composables/sticker/encodeGif'

export interface GifRequest {
  frames: GifFrame[]
  size: number
  maxBytes: number
}
export type GifReply = { result: GifResult } | { error: string }

const reply = (message: GifReply, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer })

self.onmessage = ({ data }: MessageEvent<GifRequest>) => {
  try {
    const result = encodeWithin(data.frames, data.size, data.maxBytes)
    reply({ result }, [result.bytes.buffer])
  } catch (error) {
    reply({ error: error instanceof Error ? error.message : 'GIF_FAILED' })
  }
}
