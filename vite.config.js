import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite'
import apiProxyConfig from './api-proxy.config.json' with { type: 'json' }
import { collectRouteAssets } from './scripts/route-assets.mjs'

const hopByHopResponseHeaders = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
])

// 自托管字体只保留 woff2：所有目标浏览器都支持 woff2，去掉 fontsource 附带的 woff 回退，
// 让字体 CSS 体积和构建产物文件数大幅减少（CJK 字体按 unicode-range 拆成上百个子集）。
// 以 PostCSS 插件实现，才能作用到 @import 内联进来的字体 CSS（见 src/assets/theme/cjk-fonts.css）。
const stripWoffFontFallback = {
  postcssPlugin: 'strip-woff-font-fallback',
  // 用 Once 而不是 AtRule 访问器：需要在 Vite 内部的 url() 重写（同为 Once）之前执行
  Once(root) {
    root.walkAtRules('font-face', (atRule) => {
      atRule.walkDecls('src', (decl) => {
        decl.value = decl.value.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, '')
      })
    })
  },
}

// 客户端构建（--ssrManifest）后，从 ssr-manifest 里只挑出「组件 → 路由分包 CSS 和页面脚本」写到
// dist/route-assets.json，由 src/server/render.ts 在服务端构建时内联，SSR / SSG 输出时补上
// 当前页用到的样式表和脚本预加载标签。完整清单里有上千个字体子集，约 6MB，直接内联会让服务端包
// 膨胀几十倍；用完就从 dist/client 删掉，避免作为静态资源发布，公开源码文件名。
const routeAssetsManifest = {
  name: 'route-assets-manifest',
  apply: 'build',
  writeBundle(outputOptions, bundle) {
    const manifest = bundle['.vite/ssr-manifest.json']
    if (!manifest || manifest.type !== 'asset' || !outputOptions.dir) return
    const assets = collectRouteAssets(JSON.parse(String(manifest.source)), bundle)
    const target = path.resolve(outputOptions.dir, '..', 'route-assets.json')
    mkdirSync(path.dirname(target), { recursive: true })
    writeFileSync(target, JSON.stringify(assets))
    rmSync(path.resolve(outputOptions.dir, manifest.fileName), { force: true })
  },
}

function buildProxyResponseHeaders(response) {
  const responseHeaders = {}

  for (const [key, value] of response.headers.entries()) {
    if (hopByHopResponseHeaders.has(key.toLowerCase())) {
      continue
    }

    responseHeaders[key] = value
  }

  return responseHeaders
}

export default defineConfig(({ mode }) => {
  const runtimeConfig = apiProxyConfig.origins[mode] || apiProxyConfig.origins.production
  const apiOrigin = runtimeConfig.backend
  const publicSiteOrigin = runtimeConfig.site
  const env = loadEnv(mode, process.cwd(), '')
  // const imageProxyMode = env.MILET_DEV_IMAGE_PROXY_MODE === 'worker' ? 'worker' : 'site'
  // const imageTarget =
  //   env.MILET_DEV_IMAGE_TARGET ||
  //   (imageProxyMode === 'worker'
  //     ? runtimeConfig.backend
  //     : apiProxyConfig.origins.production.site)
  const imageTarget = apiProxyConfig.origins.production.backend
  return {
    plugins: [
      vue(),
      vueDevTools(),
      tailwindcss(),
      routeAssetsManifest,
      {
        name: 'api-proxy-guard',
        configureServer(server) {
          server.middlewares.use('/api', async (req, res, next) => {
            try {
              const relativePath = req.url?.startsWith('/') ? req.url : `/${req.url || ''}`
              const requestUrl = new URL(`/api${relativePath}`, publicSiteOrigin)

              const bodyAllowed = !['GET', 'HEAD'].includes(req.method || 'GET')
              const targetUrl = new URL(requestUrl.pathname + requestUrl.search, apiOrigin)
              const response = await fetch(targetUrl, {
                method: req.method,
                headers: {
                  ...req.headers,
                  'x-milet-client-ip': req.socket.remoteAddress || '',
                  host: targetUrl.host,
                  origin: publicSiteOrigin,
                  referer: `${publicSiteOrigin}/`,
                  'accept-encoding': 'identity',
                  'x-forwarded-host': req.headers.host || '',
                  'x-forwarded-proto': publicSiteOrigin.startsWith('https://') ? 'https' : 'http',
                  'x-forwarded-origin': publicSiteOrigin,
                  'X-Milet-Source-Token': env.MILET_SOURCE_GUARD_TOKEN || '',
                },
                body: bodyAllowed ? req : undefined,
                duplex: bodyAllowed ? 'half' : undefined,
              })

              res.writeHead(response.status, buildProxyResponseHeaders(response))

              if (response.body) {
                for await (const chunk of response.body) {
                  res.write(chunk)
                }
              }

              res.end()
            } catch (error) {
              next(error)
            }
          })
        },
      },
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        // 默认入口会把 28.7 MB 的运行库整个打包，超过 Pages 的单文件上限；这个入口由页面自己分段下载
        'onnxruntime-web/webgpu': fileURLToPath(
          new URL('./node_modules/onnxruntime-web/dist/ort.webgpu.min.mjs', import.meta.url),
        ),
      },
    },
    css: {
      postcss: {
        plugins: [stripWoffFontFallback],
      },
    },
    build: {
      // 字体子集不内联为 base64，避免把几十 KB 字体塞进阻塞渲染的全局 CSS
      assetsInlineLimit: (filePath) => (/\.woff2?$/.test(filePath) ? false : undefined),
    },
    ssr: {
      noExternal: ['vue3-lazyload'],
    },
    optimizeDeps: {
      // 壁纸抠图按需加载；不提前打包的话，开发时第一次点击会触发整页刷新，丢掉已放好的照片
      include: ['onnxruntime-web/wasm', 'onnxruntime-web/webgpu', '@mediapipe/tasks-vision'],
      exclude: ['@jsquash/webp'],
    },
    worker: {
      format: 'es',
    },
    server: {
      proxy: {
        '^/static/(?:milet|blog)/(?:img|img-preview)/': {
          target: imageTarget,
          changeOrigin: true,
          headers: env.MILET_SOURCE_GUARD_TOKEN
            ? {
                'X-Milet-Source-Token': env.MILET_SOURCE_GUARD_TOKEN,
              }
            : undefined,
        },
      },
    },
  }
})
