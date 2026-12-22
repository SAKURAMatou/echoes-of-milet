// 下载壁纸“精细抠图”用的人像模型（ormbg，Apache-2.0，约 44 MB）。
// 模型不进 git；构建和启动开发服务器前自动运行，已有完整文件时直接跳过。
// Cloudflare Pages 单个文件不能超过 25 MB，所以拆成几份保存，浏览器里再拼回去。
// 下载失败只提示、不中断构建：页面上的精细抠图会退回快速抠图，其他功能不受影响。
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const model = JSON.parse(
  readFileSync(path.join(root, 'src/composables/wallpaper/matting-model.json'), 'utf8'),
)
const folder = path.join(root, 'public/wallpaper/matting')
const version = model.sha256.slice(0, 12)
const parts = Array.from({ length: Math.ceil(model.size / model.partSize) }, (_, index) => ({
  file: path.join(folder, `ormbg-${version}-${index}.bin`),
  start: index * model.partSize,
  end: Math.min(model.size, (index + 1) * model.partSize),
}))

const complete = () =>
  parts.every(({ file, start, end }) => existsSync(file) && statSync(file).size === end - start)

async function download(origin) {
  const url = `${origin}/${model.repo}/resolve/${model.revision}/${model.file}`
  const abort = new AbortController()
  // 连接超过 15 秒没有响应就换下一个来源；开始下载后放宽到 5 分钟
  let timer = setTimeout(() => abort.abort(), 15_000)
  try {
    const response = await fetch(url, { signal: abort.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    clearTimeout(timer)
    timer = setTimeout(() => abort.abort(), 300_000)
    const data = Buffer.from(await response.arrayBuffer())
    if (createHash('sha256').update(data).digest('hex') !== model.sha256) {
      throw new Error('文件校验不通过')
    }
    return data
  } finally {
    clearTimeout(timer)
  }
}

if (complete()) process.exit(0)

const origins = process.env.HF_ENDPOINT
  ? [process.env.HF_ENDPOINT.replace(/\/+$/, '')]
  : ['https://huggingface.co', 'https://hf-mirror.com']

for (const origin of origins) {
  try {
    console.log(`[精细抠图] 正在从 ${origin} 下载模型（约 44 MB，只需一次）…`)
    const data = await download(origin)
    rmSync(folder, { recursive: true, force: true })
    mkdirSync(folder, { recursive: true })
    for (const { file, start, end } of parts) writeFileSync(file, data.subarray(start, end))
    console.log('[精细抠图] 模型已就绪。')
    process.exit(0)
  } catch (error) {
    console.warn(`[精细抠图] 下载失败：${error.cause?.code || error.message}`)
  }
}
console.warn(
  '[精细抠图] 模型没有下载成功，本次先不包含精细抠图。稍后可运行 npm run fetch:matting 重试。',
)
