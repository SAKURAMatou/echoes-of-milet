import { spawn } from 'node:child_process'
import { existsSync, readFileSync, statSync, watch } from 'node:fs'
import { readFile, rm, stat } from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { build } from 'esbuild'

import apiProxyConfig from '../api-proxy.config.json' with { type: 'json' }

/*
 * 本地 SSR 验证服务：直接运行线上的 Page Function（functions/[[path]].ts），这里只模拟
 * Cloudflare 提供的环境。跳转、白名单、代理和渲染的规则都在 Page Function 里，不要在这里重写。
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const clientRoot = path.join(root, 'dist', 'client')
const templatePath = path.join(clientRoot, 'ssr-template.html')
const runtimeRoot = path.join(root, '.ssr-runtime', 'verify-ssr-local')
const port = Number(process.env.PORT || 5173)
const localOrigin = `http://127.0.0.1:${port}`
const watchMode = process.argv.includes('--watch')
// 默认使用正式 Worker 的数据；加上 --local-worker 改为请求本地 Worker（npm run dev 启动的 8787）
const useLocalWorker = process.argv.includes('--local-worker')
const { development, production } = apiProxyConfig.origins
const workerOrigins = useLocalWorker ? development : production
const imagePrefixes = Object.values(apiProxyConfig.staticRoutes)
const sourceGuardToken = loadSourceGuardToken()

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
}

// 只对浏览器到本服务这一段连接有效的请求头，不能转发
const connectionHeaders = new Set([
  'connection',
  'expect',
  'host',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
])

function parseEnvValue(value = '') {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }

  return trimmed
}

function loadEnvFiles() {
  const envFiles = ['.env', '.env.local', '.env.development', '.env.development.local']
  const shellEnvKeys = new Set(Object.keys(process.env))

  for (const file of envFiles) {
    const envPath = path.join(root, file)
    if (!existsSync(envPath)) {
      continue
    }

    const content = readFileSync(envPath, 'utf8')
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) {
        continue
      }

      const matched = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/)
      if (!matched || shellEnvKeys.has(matched[1])) {
        continue
      }

      process.env[matched[1]] = parseEnvValue(matched[2])
    }
  }
}

function loadSourceGuardToken() {
  loadEnvFiles()
  return process.env.MILET_SOURCE_GUARD_TOKEN || ''
}

const nativeFetch = globalThis.fetch

/** 补齐 Page Function 里的 fetch 在 Node 和 Cloudflare 上的差异 */
globalThis.fetch = (input, init) => {
  // Node 要求流式正文声明 duplex
  const request = new Request(input, init?.body ? { ...init, duplex: 'half' } : init)
  // Worker 前面的 Cloudflare 会拒绝带这个头的请求；访客 IP 已由 Page Function 写进 X-Milet-Client-IP
  request.headers.delete('CF-Connecting-IP')

  const url = new URL(request.url)
  if (imagePrefixes.some((prefix) => url.pathname.startsWith(prefix))) {
    // 与 vite.config.js 一致：图片始终取自正式 Worker。它只向正式域名的页面提供 JPG 和 PNG
    request.headers.set('referer', `${production.site}/`)
    return nativeFetch(new URL(url.pathname + url.search, production.backend), request)
  }
  return nativeFetch(request)
}

function createFileResponse(filePath, content, status = 200) {
  const contentType = mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream'
  return new Response(content, { status, headers: { 'Content-Type': contentType } })
}

/** 模拟 Pages 的静态文件服务：读取 dist/client，缺失时返回 404.html */
function createAssets(template) {
  return {
    async fetch(request) {
      const { pathname } = new URL(request.url)
      // 重新构建期间 dist/client 会被清空，模板使用加载时读到的那份
      if (pathname === '/ssr-template.html') return createFileResponse(pathname, template)

      const filePath = path.join(clientRoot, decodeURIComponent(pathname))
      const content = filePath.startsWith(clientRoot + path.sep)
        ? await readFile(filePath).catch(() => null)
        : null
      if (content) return createFileResponse(filePath, content)

      const missingPage = await readFile(path.join(clientRoot, '404.html')).catch(() => 'Not Found')
      return createFileResponse('404.html', missingPage, 404)
    },
  }
}

/** 使用本地 Worker 时，把 Page Function 里写定的正式地址换成本地地址 */
const useLocalWorkerConfig = {
  name: 'local-worker-config',
  setup({ onLoad }) {
    if (!useLocalWorker) return

    onLoad({ filter: /[\\/]api-proxy\.config\.json$/ }, () => ({
      contents: JSON.stringify({
        ...apiProxyConfig,
        origins: { development, production: development },
      }),
      loader: 'json',
    }))
  },
}

// 打包文件加载后就会删除，靠内联的 source map 让错误堆栈指回 functions/ 和 dist/server/
process.setSourceMapsEnabled(true)

let runtime = await loadRuntime()
let runtimeReload = null
let isRebuilding = false
let pendingRebuild = false
let rebuildStartedAt = Date.now()
const activeWatchers = []

/** 模板在客户端和服务端代码都构建完之后才生成，用它的修改时间代表这次构建；构建中途文件不存在 */
async function readBuildTime() {
  return (await stat(templatePath).catch(() => null))?.mtimeMs
}

/**
 * 服务运行期间可能在别处重新执行过构建。旧脚本已被删除，继续用内存里的旧代码会让页面
 * 白屏或点不动，所以每次处理请求前检查一次，有新的构建就换用。
 */
async function refreshRuntime() {
  const buildTime = await readBuildTime()
  if (isRebuilding || !buildTime || buildTime === runtime.buildTime) return

  runtimeReload ??= loadRuntime()
    .then((nextRuntime) => {
      runtime = nextRuntime
      console.log('[ssr-verify] dist was rebuilt; switched to the new build')
    })
    .finally(() => {
      runtimeReload = null
    })
  await runtimeReload
}

/**
 * 把 Page Function 和 dist/server 打包成单个文件再加载，选项与 wrangler 部署时一致，
 * 这样只在打包后才出现的问题（见 src/utils/defineSsrAsyncComponent.ts）本地也能发现。
 */
async function loadRuntime() {
  const buildTime = await readBuildTime()
  const template = await readFile(templatePath, 'utf-8')
  const bundlePath = path.join(
    runtimeRoot,
    `${Date.now()}-${Math.random().toString(36).slice(2)}.mjs`,
  )

  try {
    await build({
      entryPoints: [path.join(root, 'functions', '[[path]].ts')],
      outfile: bundlePath,
      bundle: true,
      format: 'esm',
      platform: 'browser',
      conditions: ['workerd', 'worker', 'browser'],
      target: 'es2022',
      define: { 'process.env.NODE_ENV': '"production"' },
      sourcemap: 'inline',
      logLevel: 'error',
      plugins: [useLocalWorkerConfig],
    })
    const { onRequest } = await import(pathToFileURL(bundlePath).href)
    return {
      onRequest,
      env: {
        ASSETS: createAssets(template),
        // 线上是 Service Binding，本地直接请求 Worker 地址
        API_WORKER: { fetch: (request) => fetch(request) },
        MILET_SOURCE_GUARD_TOKEN: sourceGuardToken,
      },
      buildTime,
      loadedAt: new Date(),
    }
  } finally {
    await rm(bundlePath, { force: true })
  }
}

function runBuild() {
  return new Promise((resolve, reject) => {
    const npmRunner = resolveNpmRunner()
    const child = spawn(npmRunner.command, [...npmRunner.args, 'run', 'build:ssr'], {
      cwd: root,
      env: process.env,
      stdio: 'inherit',
    })

    child.once('error', reject)
    child.once('exit', (code) => {
      if (code === 0) {
        resolve()
        return
      }

      reject(new Error(`SSR rebuild failed with exit code ${code}`))
    })
  })
}

function resolveNpmRunner() {
  const npmExecPath = process.env.npm_execpath
  if (npmExecPath && !/\.(cmd|bat)$/i.test(npmExecPath) && existsSync(npmExecPath)) {
    return {
      command: process.execPath,
      args: [npmExecPath],
    }
  }

  const nodeInstallNpmCli = path.join(
    path.dirname(process.execPath),
    'node_modules',
    'npm',
    'bin',
    'npm-cli.js',
  )
  if (existsSync(nodeInstallNpmCli)) {
    return {
      command: process.execPath,
      args: [nodeInstallNpmCli],
    }
  }

  if (process.platform === 'win32') {
    return {
      command: process.env.ComSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', 'npm.cmd'],
    }
  }

  return {
    command: 'npm',
    args: [],
  }
}

async function rebuildRuntime(reason) {
  if (isRebuilding) {
    pendingRebuild = true
    return
  }

  isRebuilding = true
  rebuildStartedAt = Date.now()
  console.log(`[ssr-watch] rebuilding because ${reason}`)

  try {
    await runBuild()
    runtime = await loadRuntime()
    console.log(`[ssr-watch] deployed new SSR bundle at ${runtime.loadedAt.toLocaleTimeString()}`)
  } catch (error) {
    console.error('[ssr-watch] rebuild failed; keeping previous SSR bundle')
    console.error(error)
  } finally {
    isRebuilding = false
  }

  if (pendingRebuild) {
    pendingRebuild = false
    rebuildRuntime('additional changes arrived during rebuild')
  }
}

/** Windows 上读取文件也会触发监听（更新了上次访问时间），只有写入、替换或删除才算改动 */
function isModifiedSinceRebuild(filePath) {
  const fileStat = statSync(filePath, { throwIfNoEntry: false })
  return !fileStat || fileStat.ctimeMs > rebuildStartedAt
}

function startWatchMode() {
  const watchTargets = [
    path.join(root, 'src'),
    path.join(root, 'functions'),
    path.join(root, 'api-proxy.config.json'),
    path.join(root, 'render.config.json'),
    path.join(root, 'index.html'),
    path.join(root, 'vite.config.js'),
  ]
  let debounceTimer = null

  function scheduleRebuild(eventType, filename) {
    clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      rebuildRuntime(`${eventType}${filename ? ` ${filename}` : ''}`)
    }, 300)
  }

  for (const target of watchTargets) {
    if (!existsSync(target)) {
      continue
    }

    const isDirectory = statSync(target).isDirectory()
    const handleEvent = (eventType, filename) => {
      const filePath = isDirectory && filename ? path.join(target, filename) : target
      if (isModifiedSinceRebuild(filePath)) scheduleRebuild(eventType, filename)
    }

    try {
      activeWatchers.push(watch(target, { recursive: true }, handleEvent))
    } catch {
      activeWatchers.push(watch(target, handleEvent))
    }
  }

  console.log('[ssr-watch] watching source files for hot deployment')
}

function toRequest(req) {
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (connectionHeaders.has(key)) continue
    for (const item of [value].flat()) headers.append(key, item)
  }
  headers.set('CF-Connecting-IP', req.socket.remoteAddress)

  const url = `${localOrigin}${req.url}`
  // 本地验证可用 ?lang=ja 指定跳转到哪种语言
  const lang = new URL(url).searchParams.get('lang')
  if (lang)
    headers.set('cookie', `lang=${encodeURIComponent(lang)}; ${headers.get('cookie') ?? ''}`)

  const body = ['GET', 'HEAD'].includes(req.method) ? null : Readable.toWeb(req)
  return new Request(url, { method: req.method, headers, body, duplex: 'half' })
}

const server = http.createServer(async (req, res) => {
  try {
    await refreshRuntime()
    const response = await runtime.onRequest({ request: toRequest(req), env: runtime.env })

    res.statusCode = response.status
    res.setHeaders(response.headers)
    if (response.body) await pipeline(Readable.fromWeb(response.body), res)
    else res.end()
  } catch (error) {
    // 浏览器中途取消了请求
    if (['ERR_STREAM_PREMATURE_CLOSE', 'ERR_STREAM_UNABLE_TO_PIPE'].includes(error?.code)) return

    console.error(error)
    if (res.headersSent) {
      res.destroy()
      return
    }
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Internal Server Error')
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Local SSR verify server ready on ${localOrigin}`)
  console.log(`API upstream: ${workerOrigins.backend}`)
  console.log(`Proxy public origin: ${workerOrigins.site}`)
  console.log(
    `Source guard token: ${sourceGuardToken ? 'loaded' : 'not set, every request will get a 500'}`,
  )

  if (watchMode) {
    startWatchMode()
  }
})
