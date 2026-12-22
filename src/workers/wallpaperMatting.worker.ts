import wasmUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url'
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'

import { cleanMatte, matteBounds } from '../composables/wallpaper/maskShapes'
import model from '../composables/wallpaper/matting-model.json'
import type { MattingReply, MattingRequest } from '../composables/wallpaper/fineMask'

const EDGE = 1024

env.wasm.wasmPaths = { wasm: wasmUrl }
env.wasm.numThreads = 1

let session: Promise<InferenceSession> | null = null
const reply = (message: MattingReply, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer })

/** 模型按 Pages 的单文件上限拆开存放，边下载边拼回一整份 */
async function downloadModel(id: number) {
  const data = new Uint8Array(model.size)
  const count = Math.ceil(model.size / model.partSize)
  let received = 0
  let reported = -1
  for (let index = 0; index < count; index += 1) {
    const start = index * model.partSize
    const end = Math.min(model.size, start + model.partSize)
    const url = `/wallpaper/matting/ormbg-${model.sha256.slice(0, 12)}-${index}.bin`
    const response = await fetch(url)
    // 文件缺失时站点会返回网页，不能当成模型
    if (!response.ok || !response.body || response.headers.get('content-type')?.includes('html')) {
      throw new Error('MODEL_MISSING')
    }
    let offset = start
    const reader = response.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (offset + value.length > end) throw new Error('MODEL_BROKEN')
      data.set(value, offset)
      offset += value.length
      received += value.length
      const percent = Math.floor((received / model.size) * 100)
      if (percent !== reported) {
        reported = percent
        reply({ id, type: 'download', percent })
      }
    }
    if (offset !== end) throw new Error('MODEL_BROKEN')
  }
  return data
}

function loadSession(id: number) {
  session ??= downloadModel(id)
    .then((data) => InferenceSession.create(data))
    .catch((error) => {
      session = null
      throw error
    })
  return session
}

async function run({ id, pixels }: MattingRequest) {
  const loaded = await loadSession(id)
  reply({ id, type: 'running' })
  const count = EDGE * EDGE
  const input = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    input[i] = pixels[i * 4] / 255
    input[count + i] = pixels[i * 4 + 1] / 255
    input[count * 2 + i] = pixels[i * 4 + 2] / 255
  }
  const output = await loaded.run({
    [loaded.inputNames[0]]: new Tensor('float32', input, [1, 3, EDGE, EDGE]),
  })
  const matte = Float32Array.from(output[loaded.outputNames[0]].data as Float32Array)
  for (const tensor of Object.values(output)) tensor.dispose()
  cleanMatte(matte, EDGE, EDGE)
  const subject = matteBounds(matte, EDGE, EDGE)
  const image = new Uint8ClampedArray(count * 4).fill(255)
  for (let i = 0; i < count; i += 1) image[i * 4 + 3] = matte[i] * 255
  reply({ id, type: 'done', image, subject }, [image.buffer])
}

self.onmessage = (event: MessageEvent<MattingRequest>) => {
  run(event.data).catch((error) => {
    reply({ id: event.data.id, type: 'error', message: String(error?.message || error) })
  })
}
