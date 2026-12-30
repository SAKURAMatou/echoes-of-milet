import loaderUrl from '../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs?url'
import { env, InferenceSession, Tensor } from 'onnxruntime-web/webgpu'

import type {
  CancelRequest,
  Device,
  GpuInfo,
  GpuRequest,
  Precision,
  RepairReply,
  RepairRequest,
  StepStats,
} from '../composables/photoLab/messages'
import {
  MODEL_SPECS,
  runtimeFiles,
  weightFiles,
  type ModelName,
  type Step,
} from '../composables/photoLab/models'
import { colorShift, processTiles, type Picture } from '../composables/photoLab/tiles'

const graphs = import.meta.glob<string>('../assets/photo-lab/*.onnx', {
  query: '?url',
  import: 'default',
  eager: true,
})

type Reply = RepairReply extends infer R
  ? R extends { id: number }
    ? Omit<R, 'id'>
    : never
  : never
interface Attempt {
  device: Device
  precision: Precision
}
interface Loaded extends Attempt {
  key: string
  session: InferenceSession
  loadMs: number
}

class Cancelled extends Error {}

/** 一块的平均颜色变化超过这个数就当作算错了（正常结果不到 0.01） */
const MAX_COLOR_SHIFT = 0.05

/** 显存有限，只留最近用过的两个模型 */
const MAX_SESSIONS = 2
let sessions: Loaded[] = []
let gpu: Promise<GpuInfo> | null = null
let runtime: Promise<void> | null = null
/** 在这台设备上失败过的方式，之后不再重试 */
const failed = new Set<string>()
const cancelled = new Set<number>()

async function readGpu(): Promise<GpuInfo> {
  const none = { available: false, name: '', half: false }
  // lib.dom 里还没有 WebGPU 的类型
  const api = (self.navigator as any).gpu
  if (!api) return none
  try {
    const adapter = await api.requestAdapter({ powerPreference: 'high-performance' })
    if (!adapter) return none
    const { vendor, architecture, description } = adapter.info || {}
    return {
      available: true,
      name: description || [vendor, architecture].filter(Boolean).join(' ') || '未知型号',
      half: adapter.features.has('shader-f16'),
    }
  } catch {
    return none
  }
}

/** 文件按 Pages 的单文件上限拆开存放，边下载边拼回一整份 */
async function download(
  { size, urls }: { size: number; urls: string[] },
  onBytes: (bytes: number) => void,
) {
  const data = new Uint8Array(size)
  let offset = 0
  for (const url of urls) {
    const response = await fetch(url)
    // 文件缺失时站点会返回网页，不能当成模型
    if (!response.ok || !response.body || response.headers.get('content-type')?.includes('html')) {
      throw new Error('MODEL_MISSING')
    }
    const reader = response.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (offset + value.length > size) throw new Error('MODEL_BROKEN')
      data.set(value, offset)
      offset += value.length
      onBytes(value.length)
    }
  }
  if (offset !== size) throw new Error('MODEL_BROKEN')
  return data
}

function progress(total: number, reply: (message: Reply) => void) {
  let received = 0
  let reported = -1
  return (bytes: number) => {
    received += bytes
    const percent = Math.floor((received / total) * 100)
    if (percent === reported) return
    reported = percent
    reply({ type: 'download', percent })
  }
}

function checkCancelled(id: number) {
  if (cancelled.has(id)) throw new Cancelled()
}

async function loadModel(
  id: number,
  { model, variant }: Step,
  attempt: Attempt,
  reply: (message: Reply) => void,
) {
  const key = [model, variant, attempt.device, attempt.precision].join('/')
  const existing = sessions.find((item) => item.key === key)
  if (existing) {
    sessions = [existing, ...sessions.filter((item) => item !== existing)]
    return { ...existing, loadMs: 0 }
  }

  const weights = weightFiles(model, variant)
  const files = runtimeFiles()
  const onBytes = progress(weights.size + (runtime ? 0 : files.size), reply)
  runtime ??= download(files, onBytes)
    .then(async (binary) => {
      // 运行库只能启动一次，失败后换成处理器也没用。先单独加载脚本，加载不了就直接报出原因
      await import(/* @vite-ignore */ loaderUrl).catch((error) => {
        throw new Error(`RUNTIME_FAILED ${error?.message || error}`)
      })
      env.wasm.wasmBinary = binary
      env.wasm.wasmPaths = { mjs: loaderUrl }
      env.wasm.numThreads = 1
    })
    .catch((error) => {
      runtime = null
      throw error
    })
  const [data, graph] = await Promise.all([
    download(weights, onBytes),
    fetch(graphs[`../assets/photo-lab/${model}${attempt.precision === 'half' ? '-f16' : ''}.onnx`])
      .then((response) => response.arrayBuffer())
      .then((buffer) => new Uint8Array(buffer)),
    runtime,
  ])
  checkCancelled(id)

  reply({ type: 'loading', model })
  while (sessions.length >= MAX_SESSIONS) await sessions.pop()?.session.release()
  const started = performance.now()
  const { tile } = MODEL_SPECS[model]
  const session = await InferenceSession.create(graph, {
    executionProviders: [attempt.device === 'gpu' ? 'webgpu' : 'wasm'],
    externalData: [{ path: 'weights.bin', data }],
    // 尺寸固定下来，运行库就能提前算好和尺寸有关的部分
    freeDimensionOverrides: { height: tile, width: tile },
  })
  const loaded: Loaded = { ...attempt, key, session, loadMs: performance.now() - started }
  sessions.unshift(loaded)
  return loaded
}

async function runTile({ session }: Loaded, input: Float32Array, tile: number) {
  const tensor = new Tensor('float32', input, [1, 3, tile, tile])
  const output = (await session.run({ image: tensor })).out
  const data = Float32Array.from((await output.getData()) as Float32Array)
  output.dispose()
  // 个别显卡会算出无效数值或者偏色，要换一种方式重算；写成“不小于”，无效数值也会算作超出
  if (!(colorShift(input, data) <= MAX_COLOR_SHIFT)) throw new Error('BAD_OUTPUT')
  return data
}

/** 依次尝试：显卡半精度、显卡单精度、处理器 */
async function runStep(
  id: number,
  index: number,
  step: Step,
  source: Picture,
  attempts: Attempt[],
  reply: (message: Reply) => void,
): Promise<{ picture: Picture; stats: StepStats }> {
  const usable = attempts.filter(
    (item) => !failed.has(`${step.model}/${item.device}/${item.precision}`),
  )
  for (const [order, attempt] of usable.entries()) {
    try {
      const loaded = await loadModel(id, step, attempt, reply)
      const times: number[] = []
      const average = () => {
        const rest = times.slice(1)
        return rest.length ? rest.reduce((sum, ms) => sum + ms, 0) / rest.length : times[0]
      }
      const picture = await processTiles(
        source,
        { ...MODEL_SPECS[step.model], scale: step.scale },
        async (input, tile) => {
          // 让出一次执行机会，才能收到取消的消息
          await new Promise((resolve) => setTimeout(resolve))
          checkCancelled(id)
          const started = performance.now()
          const output = await runTile(loaded, input, tile)
          times.push(performance.now() - started)
          return output
        },
        (done, total) =>
          reply({
            type: 'tile',
            step: index,
            done,
            total,
            remainingMs: done > 1 || done === total ? (total - done) * average() : null,
          }),
      )
      return {
        picture,
        stats: {
          model: step.model,
          ...attempt,
          loadMs: loaded.loadMs,
          firstTileMs: times[0],
          tileMs: average(),
          tiles: times.length,
        },
      }
    } catch (error) {
      const message = String(error?.message || error)
      const next = usable[order + 1]
      // 文件或运行库的问题，换一种方式算也解决不了
      const fatal = /^(MODEL|RUNTIME)_/.test(message)
      if (error instanceof Cancelled || fatal || !next) throw error
      failed.add(`${step.model}/${attempt.device}/${attempt.precision}`)
      const broken = sessions.filter((item) => item.key.startsWith(`${step.model}/`))
      sessions = sessions.filter((item) => !broken.includes(item))
      for (const item of broken) await item.session.release().catch(() => {})
      reply({ type: 'fallback', model: step.model, ...next, reason: message.slice(0, 300) })
    }
  }
  throw new Error('NO_DEVICE')
}

async function reportGpu(reply: (message: Reply) => void) {
  gpu ??= readGpu()
  const info = await gpu
  reply({ type: 'gpu', info })
  return info
}

async function run(request: RepairRequest, reply: (message: Reply) => void) {
  const info = await reportGpu(reply)
  const attempts: Attempt[] = [{ device: 'cpu', precision: 'single' }]
  if (info.available && request.device === 'auto') {
    attempts.unshift({ device: 'gpu', precision: 'single' })
    if (info.half) attempts.unshift({ device: 'gpu', precision: 'half' })
  }
  const started = performance.now()
  const stats: StepStats[] = []
  let picture: Picture = { width: request.width, height: request.height, data: request.data }
  for (const [index, step] of request.steps.entries()) {
    const result = await runStep(request.id, index, step, picture, attempts, reply)
    picture = result.picture
    stats.push(result.stats)
  }
  const { width, height, data } = picture
  self.postMessage(
    {
      id: request.id,
      type: 'done',
      width,
      height,
      data,
      stats,
      totalMs: performance.now() - started,
    } satisfies RepairReply,
    { transfer: [data.buffer] },
  )
}

type Request = RepairRequest | CancelRequest | GpuRequest
self.onmessage = ({ data: request }: MessageEvent<Request>) => {
  const { id } = request
  if (request.type === 'cancel') {
    cancelled.add(id)
    return
  }
  const reply = (message: Reply) => self.postMessage({ ...message, id })
  if (request.type === 'gpu') {
    void reportGpu(reply)
    return
  }
  run(request, reply).catch((error) => {
    if (error instanceof Cancelled) reply({ type: 'cancelled' })
    else reply({ type: 'error', message: String(error?.message || error) })
  })
}
