// 准备照片修复测试页用的模型权重和运行库；都不进 git，构建和启动开发服务器前自动运行。
// 权重从官方文件里按 photo-lab/weights.json 取出，转成半精度，大小减半。
// Cloudflare Pages 单个文件不能超过 25 MB，所以拆成几份保存，浏览器里再拼回去。
// 下载失败只提示、不中断构建：缺哪个模型，页面上就是哪个用不了，其他功能不受影响。
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (file) => JSON.parse(readFileSync(path.join(root, file), 'utf8'))
const { sources, models } = read('scripts/photo-lab/weights.json')
const { partSize } = read('src/assets/photo-lab/parts.json')
const folder = path.join(root, 'public/photo-lab')
const sha256 = (data) => createHash('sha256').update(data).digest('hex')

function partsOf(prefix, extension, size) {
  return Array.from({ length: Math.ceil(size / partSize) }, (_, index) => ({
    file: path.join(folder, `${prefix}-${index}.${extension}`),
    start: index * partSize,
    end: Math.min(size, (index + 1) * partSize),
  }))
}
const complete = (parts) =>
  parts.every(({ file, start, end }) => existsSync(file) && statSync(file).size === end - start)
const save = (parts, data) => {
  for (const { file, start, end } of parts) writeFileSync(file, data.subarray(start, end))
}

const roundEven = (value) => {
  const floor = Math.floor(value)
  const rest = value - floor
  return rest > 0.5 || (rest === 0.5 && floor % 2) ? floor + 1 : floor
}
/** 数值转成半精度的 16 位编码 */
function toHalf(value) {
  const sign = value < 0 || Object.is(value, -0) ? 0x8000 : 0
  const size = Math.abs(value)
  if (size === 0) return sign
  if (size >= 65520) return sign | 0x7c00
  const exponent = Math.max(-14, Math.floor(Math.log2(size)))
  return sign | (((exponent + 14) << 10) + roundEven(size / 2 ** (exponent - 10)))
}

async function download({ url, size, sha256: expected }) {
  const mirrors = process.env.HF_ENDPOINT
    ? [process.env.HF_ENDPOINT.replace(/\/+$/, '')]
    : ['https://huggingface.co', 'https://hf-mirror.com']
  const urls = url.startsWith('https://huggingface.co')
    ? mirrors.map((origin) => url.replace('https://huggingface.co', origin))
    : [url]
  for (const target of urls) {
    const abort = new AbortController()
    // 连接超过 15 秒没有响应就换下一个来源；开始下载后放宽到 5 分钟
    let timer = setTimeout(() => abort.abort(), 15_000)
    try {
      const response = await fetch(target, { signal: abort.signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      clearTimeout(timer)
      timer = setTimeout(() => abort.abort(), 300_000)
      const data = Buffer.from(await response.arrayBuffer())
      if (data.length !== size || sha256(data) !== expected) throw new Error('文件校验不通过')
      return data
    } catch (error) {
      console.warn(
        `[照片修复] ${new URL(target).host} 下载失败：${error.cause?.code || error.message}`,
      )
    } finally {
      clearTimeout(timer)
    }
  }
  return null
}

/** 从官方文件里取出权重；有两份时按比例混合 */
function extract({ size, ranges }, { mix, sha256: expected }, files) {
  const output = Buffer.alloc(size)
  const entries = Object.entries(mix)
  ranges[entries[0][0]].forEach(([, count, offset], index) => {
    for (let i = 0; i < count; i += 1) {
      let total = 0
      for (const [name, share] of entries) {
        total += files[name].readFloatLE(ranges[name][index][0] + i * 4) * share
      }
      output.writeUInt16LE(toHalf(total), offset + i * 2)
    }
  })
  if (sha256(output) !== expected) throw new Error('转换后的权重校验不通过')
  return output
}

mkdirSync(folder, { recursive: true })

const ortRoot = 'node_modules/onnxruntime-web'
const ortVersion = read(`${ortRoot}/package.json`).version
const runtime = readFileSync(path.join(root, ortRoot, 'dist/ort-wasm-simd-threaded.asyncify.wasm'))
const runtimeParts = partsOf(`ort-${ortVersion}`, 'wasm', runtime.length)
if (!complete(runtimeParts)) save(runtimeParts, runtime)

const targets = Object.entries(models).flatMap(([name, model]) =>
  Object.entries(model.variants).map(([variant, detail]) => ({
    model,
    detail,
    label: `${name}-${variant}`,
    parts: partsOf(`${name}-${variant}-${detail.sha256.slice(0, 12)}`, 'bin', model.size),
  })),
)
const missing = targets.filter(({ parts }) => !complete(parts))
const needed = [...new Set(missing.flatMap(({ detail }) => Object.keys(detail.mix)))]
if (needed.length) {
  const total = needed.reduce((sum, name) => sum + sources[name].size, 0)
  console.log(`[照片修复] 正在下载模型（约 ${Math.round(total / 1e6)} MB，只需一次）…`)
}
const files = Object.fromEntries(
  await Promise.all(needed.map(async (name) => [name, await download(sources[name])])),
)
for (const { model, detail, label, parts } of missing) {
  if (Object.keys(detail.mix).some((name) => !files[name])) {
    console.warn(`[照片修复] ${label} 没有准备好。稍后可运行 npm run fetch:photo-lab 重试。`)
    continue
  }
  save(parts, extract(model, detail, files))
  console.log(`[照片修复] ${label} 已就绪。`)
}

// 换过版本后，清掉这个脚本以前留下的旧文件
const current = new Set(
  [...runtimeParts, ...targets.flatMap(({ parts }) => parts)].map(({ file }) => file),
)
for (const name of readdirSync(folder)) {
  const file = path.join(folder, name)
  if (/^(ort|general|nafnet|swin2sr)-.+-\d+\.(bin|wasm)$/.test(name) && !current.has(file))
    rmSync(file)
}
