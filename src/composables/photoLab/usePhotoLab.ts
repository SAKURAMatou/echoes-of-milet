import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef } from 'vue'

import type {
  CancelRequest,
  GpuInfo,
  GpuRequest,
  RepairReply,
  RepairRequest,
  StepStats,
} from './messages'
import { canScale, fitSize, planSteps, type ModelName, type RunOptions, type Scale } from './models'

export interface LabPhoto {
  name: string
  bitmap: ImageBitmap
}

export interface LabResult {
  id: number
  label: string
  bitmap: ImageBitmap
  input: { width: number; height: number }
  stats: StepStats[]
  totalMs: number
}

/** 每张结果可能有上百 MB，只留最近几张 */
const MAX_RESULTS = 5
/** 原图再大也先缩到这个尺寸，避免占满内存 */
const MAX_PHOTO_EDGE = 6000

export const MODEL_LABELS: Record<ModelName, string> = {
  general: 'Real-ESRGAN',
  swin2sr: 'Swin2SR',
  nafnet: 'NAFNet',
}
const DENOISE_LABELS = { strong: '降噪强', normal: '降噪中', soft: '降噪弱' }

export function formatTime(ms: number) {
  if (ms < 950) return `${Math.round(ms)} 毫秒`
  const seconds = ms / 1000
  if (seconds < 10) return `${seconds.toFixed(1)} 秒`
  if (seconds < 90) return `${Math.round(seconds)} 秒`
  if (seconds < 3600) return `${Math.round(seconds / 60)} 分钟`
  return `${(seconds / 3600).toFixed(1)} 小时`
}

const ERRORS: Record<string, string> = {
  MODEL_MISSING: '模型文件没有准备好。请运行 npm run fetch:photo-lab 后重试。',
  MODEL_BROKEN: '模型下载不完整，请重试。',
  BAD_OUTPUT: '算出来的颜色不对，这个模型在你的设备上用不了。请换一个模型。',
  PHOTO: '这张照片打不开，请换成 JPG、PNG 或 WebP。',
  WORKER: '后台处理意外停止，可能是内存不够。请把处理尺寸调小后重试。',
}

async function readPhoto(file: File): Promise<LabPhoto> {
  const full = await createImageBitmap(file)
  const { width, height } = fitSize(full.width, full.height, MAX_PHOTO_EDGE)
  if (width === full.width && height === full.height) return { name: file.name, bitmap: full }
  const bitmap = await createImageBitmap(full, {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: 'high',
  })
  full.close()
  return { name: file.name, bitmap }
}

/** 缩到处理尺寸并取出像素；透明部分垫成白色 */
function readPixels(bitmap: ImageBitmap, width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, width, height)
  return context.getImageData(0, 0, width, height).data
}

export function usePhotoLab() {
  const photo = shallowRef<LabPhoto | null>(null)
  const results = shallowRef<LabResult[]>([])
  const gpu = shallowRef<GpuInfo | null>(null)
  const settings = reactive<RunOptions & { limit: number; device: 'auto' | 'cpu' }>({
    method: 'general',
    denoise: 'normal',
    denoiseFirst: true,
    scale: 2,
    limit: 1600,
    device: 'auto',
  })
  const running = ref(false)
  const status = ref('')
  /** 0–100；还不知道进度时是 null */
  const percent = ref<number | null>(null)
  const notice = ref('')
  const error = ref('')

  let worker: Worker | null = null
  let activeId = 0
  let label = ''
  let input = { width: 0, height: 0 }

  const inputSize = computed(() =>
    photo.value
      ? fitSize(photo.value.bitmap.width, photo.value.bitmap.height, settings.limit)
      : null,
  )
  const scaleAllowed = (scale: Scale) =>
    !inputSize.value || canScale(inputSize.value.width, inputSize.value.height, scale)
  const steps = computed(() => planSteps(settings))

  function stopWorker() {
    worker?.terminate()
    worker = null
  }

  function post(
    message: RepairRequest | CancelRequest | GpuRequest,
    transfer: Transferable[] = [],
  ) {
    if (!worker) {
      worker = new Worker(new URL('../../workers/photoRepair.worker.ts', import.meta.url), {
        type: 'module',
      })
      worker.onmessage = (event: MessageEvent<RepairReply>) => void receive(event.data)
      worker.onerror = () => {
        stopWorker()
        if (running.value) finish(ERRORS.WORKER)
      }
    }
    worker.postMessage(message, transfer)
  }

  function finish(message = '') {
    running.value = false
    status.value = ''
    percent.value = null
    error.value = message
  }

  async function receive(message: RepairReply) {
    if (message.type === 'gpu') {
      gpu.value = message.info
      return
    }
    if (message.id !== activeId || !running.value) return
    if (message.type === 'download') {
      status.value = `正在下载模型 ${message.percent}%`
      percent.value = message.percent
    } else if (message.type === 'loading') {
      status.value = `正在准备 ${MODEL_LABELS[message.model]}…`
      percent.value = null
    } else if (message.type === 'fallback') {
      const way = message.device === 'cpu' ? '处理器' : '显卡单精度'
      const reason = message.reason === 'BAD_OUTPUT' ? '算出来的颜色不对' : message.reason
      notice.value = `${MODEL_LABELS[message.model]} 在显卡上没有跑通，已改用${way}。原因：${reason}`
    } else if (message.type === 'tile') {
      const { model } = steps.value[message.step] || {}
      const count = steps.value.length > 1 ? `第 ${message.step + 1}/${steps.value.length} 步 ` : ''
      const rest = message.remainingMs === null ? '' : `，约剩 ${formatTime(message.remainingMs)}`
      status.value = `${count}${model ? MODEL_LABELS[model] : ''} ${message.done}/${message.total} 块${rest}`
      percent.value = (message.done / message.total) * 100
    } else if (message.type === 'done') {
      const { id, width, height, data, stats, totalMs } = message
      const bitmap = await createImageBitmap(
        new ImageData(data as Uint8ClampedArray<ArrayBuffer>, width, height),
      )
      // 等待期间换了照片，这份结果就不要了
      if (id !== activeId) return bitmap.close()
      const list = [...results.value, { id, label, bitmap, input, stats, totalMs }]
      results.value = list.slice(-MAX_RESULTS)
      for (const dropped of list.slice(0, -MAX_RESULTS)) dropped.bitmap.close()
      finish()
    } else if (message.type === 'cancelled') {
      finish()
    } else if (message.type === 'error') {
      const [code, ...detail] = message.message.split(' ')
      if (code === 'RUNTIME_FAILED') {
        // 后台线程会记住这次失败，换一个新的才能重试
        stopWorker()
        finish(`运行库没有加载成功，请重试。原因：${detail.join(' ')}`)
      } else finish(ERRORS[message.message] || `处理失败：${message.message}`)
    }
  }

  function clearResults() {
    for (const { bitmap } of results.value) bitmap.close()
    results.value = []
  }

  async function openPhoto(file: File) {
    let next: LabPhoto
    try {
      next = await readPhoto(file)
    } catch {
      error.value = ERRORS.PHOTO
      return
    }
    cancel()
    activeId += 1
    clearResults()
    photo.value?.bitmap.close()
    photo.value = next
    notice.value = ''
    finish()
    while (settings.scale > 1 && !scaleAllowed(settings.scale))
      settings.scale = (settings.scale / 2) as Scale
  }

  function run() {
    if (!photo.value || !inputSize.value || running.value) return
    const { width, height } = inputSize.value
    const plan = steps.value.map((step) => ({ ...step }))
    input = { width, height }
    label = plan
      .map(({ model, variant }) =>
        model === 'general'
          ? `${MODEL_LABELS.general}（${DENOISE_LABELS[variant as keyof typeof DENOISE_LABELS]}）`
          : MODEL_LABELS[model],
      )
      .join(' → ')
    if (settings.method !== 'nafnet') label += ` ${settings.scale}×`
    activeId += 1
    running.value = true
    status.value = '正在准备…'
    percent.value = null
    error.value = ''
    notice.value = ''
    const data = readPixels(photo.value.bitmap, width, height)
    const request: RepairRequest = {
      id: activeId,
      type: 'run',
      width,
      height,
      data,
      steps: plan,
      device: settings.device,
    }
    post(request, [data.buffer])
  }

  /** 当前这一块算完后停下；界面立刻恢复 */
  function cancel() {
    if (!running.value) return
    post({ id: activeId, type: 'cancel' })
    finish()
  }

  function removeResult(id: number) {
    const target = results.value.find((item) => item.id === id)
    results.value = results.value.filter((item) => item !== target)
    target?.bitmap.close()
  }

  /** 发给开发者用的测速结果，不含照片内容和文件名 */
  function report() {
    const lines = [
      `浏览器：${navigator.userAgent}`,
      `显卡：${gpu.value?.available ? `${gpu.value.name}，半精度${gpu.value.half ? '可用' : '不可用'}` : '用不了显卡加速'}`,
    ]
    for (const { label: name, input: size, bitmap, stats, totalMs } of results.value) {
      lines.push(
        `${name}：${size.width}×${size.height} → ${bitmap.width}×${bitmap.height}，总共 ${formatTime(totalMs)}`,
      )
      for (const item of stats) {
        const way =
          item.device === 'cpu'
            ? '处理器'
            : `显卡${item.precision === 'half' ? '半精度' : '单精度'}`
        lines.push(
          `  ${MODEL_LABELS[item.model]}（${way}）：准备 ${formatTime(item.loadMs)}，第一块 ${formatTime(item.firstTileMs)}，之后每块 ${formatTime(item.tileMs)}，共 ${item.tiles} 块`,
        )
      }
    }
    return lines.join('\n')
  }

  onMounted(() => post({ id: 0, type: 'gpu' }))
  onBeforeUnmount(() => {
    activeId += 1
    stopWorker()
    clearResults()
    photo.value?.bitmap.close()
  })

  return reactive({
    photo,
    results,
    gpu,
    settings,
    running,
    status,
    percent,
    notice,
    error,
    inputSize,
    scaleAllowed,
    openPhoto,
    run,
    cancel,
    removeResult,
    report,
  })
}
