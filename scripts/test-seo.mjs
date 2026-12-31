import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import apiProxyConfig from '../api-proxy.config.json' with { type: 'json' }
import renderConfig from '../render.config.json' with { type: 'json' }
import { collectRouteAssets } from './route-assets.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const server = await createServer({
  root,
  configFile: false,
  plugins: [vue()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
})

try {
  const { renderSeoTags } = await server.ssrLoadModule('/src/server/seo.ts')
  const { pageSeoOptions, pageDataUnavailable } =
    await server.ssrLoadModule('/src/server/page-seo.ts')
  const { createInitialState } = await server.ssrLoadModule('/src/composables/useAppState.ts')
  const { normalizeGalleryImageSources } = await server.ssrLoadModule(
    '/src/composables/miletGalleryPage.ts',
  )
  const canonical = (html) => html.match(/rel="canonical" href="([^"]+)"/)?.[1]
  const xDefault = (html) => html.match(/hreflang="x-default" href="([^"]+)"/)?.[1]
  const title = (html) => html.match(/<title[^>]*>(.*?)<\/title>/)?.[1]
  for (const lang of ['zh', 'ja']) {
    for (const [key, route] of [
      ['news', 'news'],
      ['articles', 'articles'],
      ['release', 'release'],
      ['galleryDetail', 'galleryDetail/gallery_38'],
      ['timeline', 'timeline'],
    ]) {
      const html = renderSeoTags(key, lang, { path: `/${lang}/milet/${route}?tracking=1` })
      assert.ok(canonical(html).endsWith(`/${lang}/milet/${route}`))
      assert.equal((html.match(/data-milet-seo rel="alternate"/g) || []).length, 3)
      assert.equal(xDefault(html), canonical(html).replace(`/${lang}/milet/`, '/zh/milet/'))
    }
  }
  // 首页以外，不带语言的跳转地址不能作为 hreflang 目标
  assert.equal(new URL(xDefault(renderSeoTags('home', 'zh', { path: '/zh' }))).pathname, '/')
  const archive = renderSeoTags('anniversary', 'zh', { path: '/zh/milet/anniversary' })
  const year = renderSeoTags('anniversary', 'zh', { path: '/zh/milet/anniversary/2026' })
  assert.notEqual(title(archive), title(year))
  assert.notEqual(canonical(archive), canonical(year))
  const article = {
    slug: 'sample',
    title: 'A < B "quoted"',
    summary: '',
    html: '<script>secret()</script><p>真实正文 &amp; 摘要</p>',
    requestedLang: 'ja',
    lang: 'zh',
    fallbackLang: 'zh',
    i18nEnabled: true,
  }
  const fallback = renderSeoTags('article', 'ja', { path: '/ja/milet/articles/sample', article })
  assert.ok(canonical(fallback).endsWith('/zh/milet/articles/sample'))
  assert.ok(!fallback.includes('hreflang='))
  assert.ok(fallback.includes('&lt; B &quot;quoted&quot;'))
  assert.ok(!fallback.includes('secret()'))
  assert.ok(fallback.includes('"inLanguage":"zh-CN"'))
  assert.ok(fallback.includes('property="og:locale" content="zh_CN"'))
  const state = createInitialState({ miletArticleData: article })
  assert.equal(pageSeoOptions('/zh/milet/news', state).article, null)
  assert.equal(pageSeoOptions('/ja/milet/articles/another', state).article, null)
  assert.match(
    renderSeoTags(undefined, 'zh', { path: '/zh/milet/interactive/song-guess' }),
    /noindex/,
  )
  assert.match(
    renderSeoTags('article', 'zh', { path: '/zh/milet/article-preview/preview-fixture' }),
    /noindex,nofollow,noarchive/,
  )
  const imageWithPreview = normalizeGalleryImageSources({
    link: 'photos/original.jpg',
    prelink: 'preview/photo.webp',
    url_original: '/static/milet/img/photos/original.jpg',
    url_webp: '/static/milet/img/preview/photo.webp',
  })
  assert.equal(imageWithPreview.link, '/static/milet/img/photos/original.jpg')
  assert.equal(imageWithPreview.prelink, '/static/milet/img/preview/photo.webp')
  assert.equal(imageWithPreview.previewLink, '/static/milet/img-preview/photos/original.jpg')
  const imageWithoutPreview = normalizeGalleryImageSources({
    link: 'photos/original.jpg',
    prelink: '',
    url_original: '/static/milet/img/photos/original.jpg',
    url_webp: '',
  })
  assert.equal(imageWithoutPreview.link, '/static/milet/img/photos/original.jpg')
  assert.equal(imageWithoutPreview.prelink, imageWithoutPreview.link)
  assert.equal(imageWithoutPreview.previewLink, '/static/milet/img-preview/photos/original.jpg')
  state.miletNewsPageData = {
    key: 'zh',
    payload: { items: [], topics: [], hasMore: false, error: 'temporary failure' },
  }
  assert.equal(pageDataUnavailable('/zh/milet/news', state), true)
  assert.equal(Boolean(pageDataUnavailable('/ja/milet/news', state)), false)

  // 路由表决定渲染方式，render.config.json 决定构建时预渲染哪些页面，两边的 SSG 页面必须一致
  const { routes } = await server.ssrLoadModule('/src/router/routes.ts')
  const listSsgPaths = (records, parent = '') =>
    records.flatMap(({ path: segment, meta, children = [] }) => {
      const full = segment.startsWith('/') ? segment : [parent, segment].filter(Boolean).join('/')
      const own = meta?.renderMode === 'ssg' ? [full.replace('/:lang(zh|ja)', '') || '/'] : []
      return [...own, ...listSsgPaths(children, full)]
    })
  assert.deepEqual(listSsgPaths(routes).sort(), [...renderConfig.ssgRoutes].sort())

  // 演出日期不随访客时区变化；美洲访客曾经看到前一天
  const { formatLiveDate } = await server.ssrLoadModule('/src/composables/liveArchive.ts')
  const { TZ } = process.env
  try {
    for (const zone of ['America/Los_Angeles', 'Asia/Tokyo']) {
      process.env.TZ = zone
      assert.notEqual(new Date(0).getTimezoneOffset(), 0, 'timezone must be applied')
      assert.equal(formatLiveDate('2026-09-12'), '2026.09.12', zone)
    }
  } finally {
    if (TZ === undefined) delete process.env.TZ
    else process.env.TZ = TZ
  }

  const { default: axios, setSsrApiFetch } = await server.ssrLoadModule('/src/AxiosUtil.ts')
  const { render } = await server.ssrLoadModule('/src/server/render.ts')

  // SSR 取数直接请求 Worker：地址、来源 token、白名单和错误都要与经过 /api 代理时一致。
  const { createWorkerApiFetch } = await server.ssrLoadModule('/src/server/worker-api.ts')
  const workerCalls = []
  let workerReply = () => Response.json({ success: true, items: [], hasMore: false })
  const apiFetch = createWorkerApiFetch({
    fetch: async (url, init) => {
      workerCalls.push({ url, init })
      return workerReply(init)
    },
    upstreamOrigin: 'https://worker.invalid',
    siteOrigin: 'https://site.invalid',
    sourceToken: 'fixture-token',
    isAllowedPath: (pathname) =>
      Object.values(apiProxyConfig.routes).some((prefix) => pathname.startsWith(prefix)),
  })
  const silenced = console.error
  console.error = () => {}
  try {
    const viaWorker = await render('/zh/milet/news', { apiFetch })
    assert.equal(viaWorker.status, 200)
    assert.ok(workerCalls.length > 0)
    assert.ok(workerCalls.every(({ url }) => url.startsWith('https://worker.invalid/api/milet/')))
    assert.ok(!JSON.stringify(viaWorker).includes('fixture-token'))

    workerCalls.length = 0
    await axios.get('/api/milet/news', { params: { page: 2 }, headers: { 'X-Milet-Lang': 'ja' } })
    const { url, init } = workerCalls[0]
    assert.equal(url, 'https://worker.invalid/api/milet/news?page=2')
    assert.equal(init.method, 'GET')
    assert.equal(init.headers.get('X-Milet-Source-Token'), 'fixture-token')
    assert.equal(init.headers.get('X-Milet-Lang'), 'ja')
    assert.equal(init.headers.get('Origin'), 'https://site.invalid')

    await axios.post('/api/milet/homedata')
    assert.equal(workerCalls[1].init.method, 'POST')

    // 页面参数拼出的 `..` 不能越过白名单访问其他接口
    workerCalls.length = 0
    for (const escape of ['../../../admin/users', '%2e%2e/%2e%2e/%2e%2e/admin/users']) {
      await assert.rejects(axios.get(`/api/milet/news/${escape}`), /status code 403/)
    }
    assert.equal(workerCalls.length, 0)

    workerReply = () => new Response('missing', { status: 404 })
    const missing = await axios.get('/api/milet/news').catch((error) => error)
    assert.equal(missing.message, 'Request failed with status code 404')
    assert.equal(missing.response.status, 404)
    assert.ok(!JSON.stringify(missing).includes('fixture-token'))

    workerReply = ({ signal }) =>
      new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
    await assert.rejects(axios.get('/api/milet/news', { timeout: 20 }), /timeout of 20ms exceeded/)

    // 接口明确表示内容不存在时页面返回 404；被拦截或服务器出错不能当成“不存在”
    const details = [
      ['galleryDetail/gallery_201', [400, 404, 411]],
      ['live/no-such-live', [404]],
      ['articles/no-such-article', [400, 404]],
      ['anniversary/1999', [404]],
    ]
    for (const lang of ['zh', 'ja']) {
      for (const [route, missingStatuses] of details) {
        for (const status of missingStatuses) {
          workerReply = () => new Response('missing', { status })
          const page = await render(`/${lang}/milet/${route}`, { apiFetch })
          assert.equal(page.status, 404, `${lang} ${route} ${status}`)
        }
        for (const status of [403, 500]) {
          workerReply = () => new Response('failed', { status })
          const page = await render(`/${lang}/milet/${route}`, { apiFetch })
          assert.equal(page.status, 503, `${lang} ${route} ${status}`)
        }
      }
      for (const status of [403, 404, 500]) {
        workerReply = () => new Response('failed', { status })
        // 列表页的接口返回 404 也属于故障，不代表页面不存在
        for (const route of ['live', 'live?year=2025', 'galleryList', 'news', 'timeline']) {
          const page = await render(`/${lang}/milet/${route}`, { apiFetch })
          assert.equal(page.status, 503, `${lang} ${route} ${status}`)
        }
        // 周年页有本地记录可以显示，接口失败时仍是正常页面
        for (const route of ['anniversary', 'anniversary/2026']) {
          const page = await render(`/${lang}/milet/${route}`, { apiFetch })
          assert.equal(page.status, 200, `${lang} ${route} ${status}`)
        }
      }
    }
    // 相册列表：两个请求同时发出；任何一个失败、或普通相册是空的，都不能当成“暂无相册”
    const albums = (...ids) => ({ code: 200, maxPage: 1, data: ids.map((galleryId) => ({ galleryId })) })
    for (const [pinned, normal, status] of [
      [albums('gallery_2'), albums('gallery_9'), 200],
      [albums(), albums('gallery_9'), 200],
      [null, albums('gallery_9'), 503],
      [albums('gallery_2'), null, 503],
      [albums('gallery_2'), albums(), 503],
      [albums('gallery_2'), { code: 500 }, 503],
    ]) {
      let pending = 0
      let maxPending = 0
      const page = await render('/zh/milet/galleryList', {
        apiFetch: async (requestPath) => {
          maxPending = Math.max(maxPending, (pending += 1))
          await new Promise((resolve) => setTimeout(resolve, 5))
          pending -= 1
          const reply = requestPath.includes('/gallery/1/') ? pinned : normal
          return reply ? Response.json(reply) : new Response('failed', { status: 500 })
        },
      })
      assert.equal(maxPending, 2)
      assert.equal(page.status, status)
      // 失败时客户端只能还原错误提示，服务端也不能输出加载成功的那一半
      assert.equal(Boolean(page.initialState.miletGalleryListData), status === 200)
      assert.equal(page.appHtml.includes('暂时无法显示相册'), status === 503)
      assert.equal(page.appHtml.includes('album-card'), status === 200)
      assert.ok(!page.appHtml.includes('暂无相册数据'))
    }
    // 预览链接本来就不收录，失效时维持 200，只显示提示
    assert.equal((await render('/zh/milet/live-preview/1?token=x', { apiFetch })).status, 200)

    // sitemap.xml 按路由表和已发布内容生成
    const { renderSitemap } = await server.ssrLoadModule('/src/server/sitemap.ts')
    const updatedAt = '2026-09-30T08:33:32.755Z'
    const published = {
      '/api/milet/gallery/1/1': { data: [{ galleryId: 'gallery_2', updatedAt }], maxPage: 1 },
      '/api/milet/gallery/0/1': { data: [{ galleryId: 'gallery_38' }], maxPage: 2 },
      '/api/milet/gallery/0/2': { data: [{ galleryId: 'gallery_38' }, { galleryId: 'gallery_9' }] },
      '/api/milet/live/events?page=1': { items: [{ slug: 'live-1', updatedAt }], totalPages: 2 },
      '/api/milet/live/events?page=2': { items: [{ slug: 'live-2' }], totalPages: 2 },
      '/api/articles/zh': {
        items: [
          { slug: 'both', lang: 'zh', updatedAt },
          { slug: 'zh-only', lang: 'zh', updatedAt },
          { slug: 'ja-only', lang: 'ja', updatedAt },
        ],
      },
      '/api/articles/ja': {
        items: [
          { slug: 'both', lang: 'ja', updatedAt },
          { slug: 'zh-only', lang: 'zh', updatedAt },
          { slug: 'ja-only', lang: 'ja', updatedAt },
        ],
      },
      '/api/milet/anniversary': { data: { recordYears: [2026] } },
    }
    const contentFetch = (overrides = {}) => async (requestPath) => {
      const { pathname, searchParams } = new URL(requestPath, 'https://worker.invalid')
      const page = searchParams.get('page')
      const reply = { ...published, ...overrides }[page ? `${pathname}?page=${page}` : pathname]
      return reply ? Response.json(reply) : new Response('failed', { status: 500 })
    }
    const sitemap = await renderSitemap(contentFetch())
    const entries = new Map(
      [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, entry]) => [
        new URL(entry.match(/<loc>(.*?)<\/loc>/)[1]).pathname,
        entry,
      ]),
    )
    const fixed = ['', '/milet', ...['about', 'anniversary', 'articles', 'galleryList', 'live']
      .concat('news', 'pilgrimage', 'release', 'timeline')
      .map((name) => `/milet/${name}`)]
    const detailPages = ['anniversary/2026', 'live/live-1', 'live/live-2', 'articles/both']
      .concat(['gallery_2', 'gallery_38', 'gallery_9'].map((id) => `galleryDetail/${id}`))
      .map((name) => `/milet/${name}`)
    assert.deepEqual(
      [...entries.keys()].sort(),
      [
        ...[...fixed, ...detailPages].flatMap((name) => [`/zh${name}`, `/ja${name}`]),
        '/zh/milet/articles/zh-only',
        '/ja/milet/articles/ja-only',
      ].sort(),
    )
    assert.equal(sitemap.match(/<url>/g).length, entries.size)
    assert.ok(entries.get('/ja/milet/live/live-1').includes(`<lastmod>${updatedAt}</lastmod>`))
    assert.ok(!entries.get('/ja/milet/live/live-2').includes('<lastmod>'))
    assert.ok(!entries.get('/zh/milet/articles/zh-only').includes('hreflang'))
    // 地址和语言版本必须与页面自己声明的一致，否则搜索引擎会收到矛盾的信号
    const alternates = (html) =>
      [...html.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => [lang, href])
    const warn = console.warn
    console.warn = () => {} // 巡礼页取不到数据时会改用内置内容并提示，这里只核对标签
    for (const pathname of fixed.flatMap((name) => [`/zh${name}`, `/ja${name}`])) {
      const { headTags } = await render(pathname, { apiFetch: contentFetch() })
      assert.equal(canonical(headTags), entries.get(pathname).match(/<loc>(.*?)<\/loc>/)[1])
      assert.deepEqual(alternates(headTags), alternates(entries.get(pathname)), pathname)
      assert.ok(headTags.includes('content="index,follow'), pathname)
    }
    console.warn = warn
    // 任何一类内容取不到都不能输出残缺的列表
    for (const source of Object.keys(published)) {
      await assert.rejects(renderSitemap(contentFetch({ [source]: undefined })), source)
    }
    const emptyAlbums = { '/api/milet/gallery/0/1': { data: [], maxPage: 1 } }
    await assert.rejects(renderSitemap(contentFetch(emptyAlbums)), /source is empty/)
  } finally {
    console.error = silenced
    setSsrApiFetch(undefined)
  }

  // 内容里的 `$` 和占位符都要原样写进页面，不能被当成替换符号
  const { injectHtml } = await server.ssrLoadModule('/src/server/runtime.ts')
  const htmlTemplate = await readFile(path.join(root, 'index.html'), 'utf-8')
  const tricky = "$` $' $& $$ $1 <!--app-state--> </head> <!--app-html-->"
  const injected = injectHtml(htmlTemplate, {
    htmlLang: 'ja-JP',
    headTags: `<title>${tricky}</title>`,
    assetTags: '<link rel="stylesheet" href="/route.css">',
    appHtml: `<p>${tricky}</p>`,
    initialState: { text: tricky },
  })
  assert.ok(injected.includes('<html lang="ja-JP">'))
  assert.ok(injected.includes(`<title>${tricky}</title>`))
  assert.ok(injected.includes(`<div id="app"><p>${tricky}</p></div>`))
  assert.match(injected, /<link rel="stylesheet" href="\/route\.css"><\/head>\s*<body/)
  assert.equal((injected.match(/<!doctype/gi) || []).length, 1)
  const stateJson = injected.match(/__INITIAL_STATE__=(.*?)<\/script>/)[1]
  assert.deepEqual(JSON.parse(stateJson), { text: tricky })

  // 提前加载的文件：组件所在分包连同静态依赖的脚本，不含入口已加载的分包
  const chunk = (imports = [], isEntry = false) => ({ type: 'chunk', isEntry, imports })
  assert.deepEqual(
    collectRouteAssets(
      {
        'src/views/PageView.vue': ['/assets/PageView.js', '/assets/PageView.css', '/assets/a.woff2'],
        'src/views/PageView.vue?vue&type=style': ['/assets/PageView.css'],
        'src/components/AsyncBlock.vue': ['/assets/AsyncBlock.js', '/assets/AsyncBlock.css'],
        'src/components/Inline.vue': ['/assets/PageView.js'],
        'src/util.ts': ['/assets/shared.js'],
      },
      {
        'assets/index.js': chunk(['assets/vendor.js'], true),
        'assets/vendor.js': chunk(),
        'assets/PageView.js': chunk(['assets/index.js', 'assets/shared.js']),
        // 分包之间可能互相引用，不能死循环
        'assets/shared.js': chunk(['assets/vendor.js', 'assets/PageView.js']),
        'assets/AsyncBlock.js': chunk(['assets/vendor.js']),
        'assets/PageView.css': { type: 'asset' },
      },
    ),
    {
      'src/views/PageView.vue': ['/assets/PageView.css', '/assets/PageView.js', '/assets/shared.js'],
      'src/components/AsyncBlock.vue': ['/assets/AsyncBlock.css', '/assets/AsyncBlock.js'],
      'src/components/Inline.vue': ['/assets/PageView.js', '/assets/shared.js'],
    },
  )
  // 已经构建过时，再用真实产物检查：标签指向的文件都存在，没渲染的弹窗不提前下载
  const clientDist = path.join(root, 'dist', 'client')
  if (existsSync(path.join(root, 'dist', 'route-assets.json'))) {
    // 只检查标签，不关心数据；让取数失败，页面用内置内容渲染
    console.error = () => {}
    for (const [route, view] of [
      ['/zh', 'MiletSiteHome'],
      ['/zh/milet', 'MiletHomeView'],
      ['/zh/milet', 'MiletHomeGallery'],
      ['/zh/milet/no-such-page', 'NotFoundView'],
    ]) {
      const { assetTags } = await render(route, { apiFetch })
      const preloads = [...assetTags.matchAll(/rel="modulepreload" crossorigin href="([^"]+)"/g)]
      const names = preloads.map(([, href]) => href)
      assert.ok(names.some((name) => name.includes(`/${view}-`)), `${route} preloads ${view}`)
      assert.ok(!names.some((name) => /\/(TrackModal|index)-/.test(name)), route)
      assert.equal(new Set(names).size, names.length, route)
      for (const [, href] of assetTags.matchAll(/href="([^"]+)"/g)) {
        assert.ok(existsSync(path.join(clientDist, href)), href)
      }
    }
    console.error = silenced
    setSsrApiFetch(undefined)
    assert.ok(!existsSync(path.join(clientDist, '.vite', 'ssr-manifest.json')))
  }

  // 访客语言：按权重选第一个受支持的语言；cookie 优先，损坏的 cookie 忽略
  const { resolvePreferredUrlLang } = await server.ssrLoadModule('/src/composables/useLangRoute.ts')
  for (const [acceptLanguage, expected] of [
    ['ja', 'ja'],
    ['ja,en-US;q=0.9,en;q=0.8', 'ja'],
    ['ja-JP,ja;q=0.9,en;q=0.8', 'ja'],
    ['en-US,en;q=0.9,ja;q=0.8', 'ja'],
    ['zh;q=0.5, ja;q=0.9', 'ja'],
    ['zh-CN,zh;q=0.9,ja;q=0.8', 'zh'],
    ['zh-TW,zh;q=0.9', 'zh'],
    ['ja;q=0,zh', 'zh'],
    ['en-US,en;q=0.9', 'zh'],
    ['', 'zh'],
    [undefined, 'zh'],
  ]) {
    const actual = resolvePreferredUrlLang({ 'accept-language': acceptLanguage })
    assert.equal(actual, expected, String(acceptLanguage))
  }
  const preferred = (cookie) => resolvePreferredUrlLang({ cookie, 'accept-language': 'ja' })
  assert.equal(preferred('a=1; lang=zh'), 'zh')
  assert.equal(preferred('lang=%E0%A4%A'), 'ja')

  // 未知地址返回 404 并显示提示，不能是空白页，也不能冒充首页
  for (const [route, text] of [
    ['/zh/no-such-page', '没有找到这个页面'],
    ['/zh/milet/no-such-page', '没有找到这个页面'],
    ['/ja/milet/no/such/page', 'ページが見つかりません'],
  ]) {
    const page = await render(route)
    assert.equal(page.status, 404, route)
    assert.ok(page.appHtml.includes(text), route)
    assert.match(page.headTags, /noindex/)
    assert.ok(!page.headTags.includes('hreflang='))
    assert.ok(title(page.headTags).includes(route.startsWith('/ja') ? 'ページ' : '页面不存在'))
  }
  assert.equal((await render('/zh')).status, 200)
  assert.equal((await render('/zh/sg')).status, 200)

  // Pages Function：跳转、缺失文件、请求方法和渲染失败
  const { onRequest } = await server.ssrLoadModule('/functions/[[path]].ts')
  const requestPage = (url, init) =>
    onRequest({
      request: new Request(`https://site.invalid${url}`, init),
      env: {
        MILET_SOURCE_GUARD_TOKEN: 'fixture-token',
        ASSETS: {
          fetch: async (request) =>
            new URL(request.url).pathname === '/ssr-template.html'
              ? new Response(htmlTemplate)
              : new Response('missing file', { status: 404 }),
        },
      },
    })
  const japanese = { headers: { 'accept-language': 'ja,en-US;q=0.9' } }
  for (const [url, status, location] of [
    ['/?utm_source=x', 302, '/ja?utm_source=x'],
    ['/milet/live?year=2025&keyword=%24', 301, '/ja/milet/live?year=2025&keyword=%24'],
    ['/sg?from=qr', 302, '/ja/milet/interactive/song-guess?from=qr'],
    ['/zhfoo', 301, '/ja/zhfoo'],
  ]) {
    const response = await requestPage(url, japanese)
    assert.equal(response.status, status, url)
    assert.equal(response.headers.get('location'), location)
  }
  const missingFile = await requestPage('/assets/old-chunk.js')
  assert.equal(missingFile.status, 404)
  assert.equal(missingFile.headers.get('cache-control'), 'no-store')
  const posted = await requestPage('/zh/milet/live', { method: 'POST', body: 'a=1' })
  assert.equal(posted.status, 405)
  assert.equal(posted.headers.get('allow'), 'GET, HEAD')

  console.error = () => {}
  try {
    // 无法解码的地址会让渲染抛错：访客拿到可由浏览器渲染的空模板，状态码仍是 500
    const failedPage = await requestPage('/ja/milet/live/%E0%A4%A')
    assert.equal(failedPage.status, 500)
    assert.match(failedPage.headers.get('content-type'), /text\/html/)
    const failedHtml = await failedPage.text()
    assert.ok(failedHtml.includes('<html lang="ja-JP">'))
    assert.ok(failedHtml.includes('<div id="app"></div>'))
    assert.ok(failedHtml.includes('/src/entry-client.ts'))
    assert.ok(!failedHtml.includes('fixture-token'))
  } finally {
    console.error = silenced
  }

  // 发版后旧标签页：站内跳转缺少脚本时完整打开目标页，其他情况不刷新
  const { reloadOnMissingChunk } = await server.ssrLoadModule('/src/router/reloadOnMissingChunk.ts')
  let onPreloadError
  let onRouteError
  const opened = []
  const browser = {
    navigator: { onLine: true },
    location: { assign: (url) => opened.push(url) },
    addEventListener: (_type, listener) => (onPreloadError = listener),
  }
  reloadOnMissingChunk({ onError: (listener) => (onRouteError = listener) }, browser)
  const chunkError = new Error('missing chunk')
  onPreloadError({ payload: chunkError })
  const target = { fullPath: '/zh/milet/live?year=2025' }
  const current = { matched: [{}] }
  onRouteError(new Error('other failure'), target, current)
  onRouteError(chunkError, target, { matched: [] })
  browser.navigator.onLine = false
  onRouteError(chunkError, target, current)
  assert.deepEqual(opened, [])
  browser.navigator.onLine = true
  onRouteError(chunkError, target, current)
  assert.deepEqual(opened, [target.fullPath])

  // Exercise the actual Vue SSR path with deterministic API fixtures, never the network.
  let fail = false
  let timelineStages
  let timelineMilestones
  axios.get = async (url) => {
    if (fail) throw new Error('fixture unavailable')
    if (url.endsWith('/public-fixture')) {
      const lang = url.includes('/ja/') ? 'ja' : 'zh'
      return {
        success: true,
        item: {
          ...article,
          id: 1,
          slug: 'public-fixture',
          title: 'SSR detail ' + lang,
          requestedLang: lang,
          lang,
          fallbackLang: null,
          publishedAt: '2026-09-22',
          updatedAt: '2026-09-22',
          toc: [],
          imageIds: [],
        },
      }
    }
    if (url === '/api/articles/zh' || url === '/api/articles/ja')
      return {
        success: true,
        items: [
          {
            id: 1,
            slug: 'public-fixture',
            title: 'SSR article fixture',
            summary: '公開記事の要約',
            lang: 'zh',
            publishedAt: '2026-09-22',
          },
        ],
      }
    if (url.includes('/news/topics')) return { success: true, items: [] }
    if (url.includes('/news'))
      return {
        success: true,
        items: [
          {
            id: 1,
            title: 'SSR news fixture',
            url: 'https://example.org/news',
            publishDate: '2026-09-09',
            topic: 'News',
            summary: 'Fixture summary',
          },
        ],
        hasMore: false,
      }
    if (url.includes('/timelinedata/')) {
      const event = (id, lang) => ({
        timeline_id: id,
        event_date: '2026-09-09',
        timeline_title: `SSR timeline fixture ${lang} ${id}`,
        timeline_body: '- fixture',
        link_url: '',
      })
      const data = { zh: [event(1, 'zh'), event(2, 'zh')], jp: [event(1, 'jp')], maxPageSize: 2 }
      return {
        code: 200,
        data: { data, hasMore: true, stages: timelineStages, milestones: timelineMilestones },
      }
    }
    if (url.includes('/piclist/'))
      return {
        code: 200,
        maxPage: 2,
        data: [
          'SSR photo fixture',
          '后台签到牌自拍照;楽屋札セルフィー;出处待确认;出典未確認',
          'MadeofGlass-福冈-5.jpg',
          'HBL_Pv4bUAE5ZfE.jpg',
        ].map((comment) => ({ link: '/photo.webp', prelink: '/photo.webp', comment })),
        album: {
          galleryId: url.split('/').pop(),
          imgCount: 4,
          description: url.endsWith('/gallery_38')
            ? [
                { lang: 'zh-CN', title: '相册标题', description: '相册简介' },
                { lang: 'ja-JP', title: 'アルバム名', description: 'アルバム紹介' },
              ]
            : [{ lang: 'zh-CN', title: '相册标题', description: '相册标题' }],
        },
      }
    if (url.includes('/release/type/'))
      return {
        data: [
          {
            id: url,
            title: 'SSR release fixture',
            artist: 'milet',
            releaseType: 'ALBUM',
            distributionType: 'PHYSICAL',
            releaseDate: '2026-09-09',
            editions: [],
          },
        ],
        total: 1,
      }
    if (url.includes('/live/events/'))
      return {
        event: { id: 1, slug: 'fixture', title: 'SSR live fixture', type: 'one_man' },
        performances: [],
        relatedArticles: [],
        relatedGalleries: [],
      }
    throw new Error(`Unexpected fixture URL: ${url}`)
  }
  for (const [route, text] of [
    ['news', 'SSR news fixture'],
    ['articles', 'SSR article fixture'],
    ['release', 'SSR release fixture'],
    ['galleryDetail/gallery_38', 'SSR photo fixture'],
    ['live/fixture', 'SSR live fixture'],
  ]) {
    const result = await render(`/zh/milet/${route}`)
    assert.equal(result.status, 200, route)
    assert.ok(result.appHtml.includes(text), `${route} must contain server-rendered content`)
    assert.ok(
      !result.appHtml.includes('teleport start'),
      `${route} must not teleport to body before hydration`,
    )
    assert.doesNotThrow(() => JSON.stringify(result.initialState))
  }
  for (const lang of ['zh', 'ja']) {
    const result = await render('/' + lang + '/milet/articles')
    assert.ok(result.appHtml.includes('href="/' + lang + '/milet/articles/public-fixture"'))
    assert.equal(result.initialState.miletArticleListData.key, lang)
    assert.ok(result.headTags.includes('CollectionPage'))
    assert.ok(
      result.headTags.includes('property="og:image" content="') &&
        result.headTags.includes('/background/article-hero-bg.webp'),
    )
    assert.ok(
      result.headTags.includes('name="twitter:image" content="') &&
        result.headTags.includes('/background/article-hero-bg.webp'),
    )
    assert.ok(result.appHtml.includes('/background/article-hero-bg.webp'))
    const detail = await render('/' + lang + '/milet/articles/public-fixture')
    assert.ok(detail.appHtml.includes('SSR detail ' + lang))
    assert.equal(detail.initialState.miletArticleData.requestedLang, lang)
  }
  // 相册详情：简介直接可见，返回列表是真正的链接；图片说明不露出随机文件名和内部标记
  for (const [lang, title, description, captions] of [
    [
      'zh',
      '相册标题',
      '相册简介',
      ['后台签到牌自拍照', '相册标题 · MadeofGlass-福冈', '相册标题 · 照片 4'],
    ],
    [
      'ja',
      'アルバム名',
      'アルバム紹介',
      ['楽屋札セルフィー', 'アルバム名 · MadeofGlass-福冈', 'アルバム名 · 写真 4'],
    ],
  ]) {
    const { appHtml } = await render(`/${lang}/milet/galleryDetail/gallery_38`)
    assert.match(appHtml, new RegExp(`<p[^>]*>\\s*${description}\\s*</p>`))
    assert.match(appHtml, new RegExp(`<h1[^>]*>\\s*${title}\\s*</h1>`))
    assert.match(appHtml, new RegExp(`<a [^>]*href="/${lang}/milet/galleryList"`))
    // 图片来源说明是普通文字，不占用标题层级，并能直接去反馈区
    assert.match(appHtml, new RegExp(`<a [^>]*href="/${lang}/milet/about#about-feedback"`))
    assert.doesNotMatch(appHtml.slice(appHtml.indexOf('</h1>')), /<h2/)
    for (const caption of ['SSR photo fixture', ...captions]) {
      assert.ok(appHtml.includes(`alt="${caption}"`), caption)
      assert.ok(appHtml.includes(`data-caption="${caption}"`), caption)
    }
    assert.doesNotMatch(appHtml, /HBL_Pv4bUAE5ZfE|出处待确认|出典未確認/)
  }
  // 简介只是重复标题时不再显示一遍
  const repeated = await render('/zh/milet/galleryDetail/gallery_58')
  assert.doesNotMatch(repeated.appHtml, /<p[^>]*>\s*相册标题\s*<\/p>/)
  // 没有简介时，搜索摘要用图片说明，同样不带文件名，重复的只写一次
  const summaryFromPhotos = renderSeoTags('galleryDetail', 'zh', {
    path: '/zh/milet/galleryDetail/gallery_44',
    galleryTitle: '芙莉莲视听音乐会',
    galleryImages: ['フリーレンコンサート', 'HOpq7b2bcAE_u7P.jpg', '芙莉莲音乐会-3.jpg', '芙莉莲音乐会-4.jpg'].map(
      (comment) => ({ link: '/photo.webp', prelink: '/photo.webp', comment }),
    ),
  })
  assert.match(
    summaryFromPhotos,
    /name="description" content="フリーレンコンサート。芙莉莲音乐会 芙莉莲视听音乐会。/,
  )

  // 时间线：服务端输出的记录直接可见，两种语言都带上；年份按日本时间，不受服务器和访客时区影响
  const realNow = Date.now
  Date.now = () => Date.parse('2026-12-31T15:30:00Z')
  try {
    for (const [lang, key, count] of [
      ['zh', 'zh', 2],
      ['ja', 'jp', 1],
    ]) {
      const { status, appHtml, initialState } = await render(`/${lang}/milet/timeline`)
      assert.equal(status, 200)
      assert.equal(appHtml.split(`SSR timeline fixture ${key}`).length - 1, count)
      const records = [...appHtml.matchAll(/<li [^>]*data-page-scroll-anchor="timeline-[^>]*>/g)]
      assert.equal(records.length, count)
      assert.ok(records.every(([tag]) => tag.includes('opacity-100') && !tag.includes('opacity-0')))
      assert.match(appHtml, /2019 — 2027/)
      const { zh, jp, hasMore } = initialState.miletTimelineData
      assert.deepEqual([zh.length, jp.length, hasMore], [2, 1, true])
      // 接口没有下发阶段：使用内置阶段，也不把它们重复写进初始状态
      assert.match(appHtml, /data-timeline-stage="made-of-glass"/)
      assert.equal(initialState.miletTimelineData.stages, undefined)
    }

    // 接口下发阶段：首屏 HTML 直接带上对应的标题和配色
    timelineStages = [
      {
        id: 'fixture-stage',
        start: '2026-01-01',
        title: { zh: '服务端阶段', jp: 'サーバーの時期' },
        scene: 'coast',
        theme: {
          mode: 'dark',
          bg: ['#12331f', '#0c2416', '#07170d'],
          axis: '#4fa56b',
          date: '#7fd39a',
          title: '#d8f5e2',
        },
      },
    ]
    timelineMilestones = [
      {
        date: '2026-10-01',
        kind: 'live',
        title: { zh: '服务端路标', jp: 'サーバーの道しるべ' },
        slug: 'fixture-live',
      },
    ]
    const staged = await render('/ja/milet/timeline')
    assert.match(staged.appHtml, /--tl-bg:#0c2416/)
    assert.match(staged.appHtml, /data-timeline-stage="fixture-stage"/)
    assert.ok(staged.appHtml.includes('サーバーの時期'))
    assert.deepEqual(staged.initialState.miletTimelineData.stages, timelineStages)
    // 路标由接口返回，首屏 HTML 里就有，并链接到演出详情
    assert.ok(staged.appHtml.includes('サーバーの道しるべ'))
    assert.match(staged.appHtml, /href="\/ja\/milet\/live\/fixture-live"/)
    assert.deepEqual(staged.initialState.miletTimelineData.milestones, timelineMilestones)
    timelineStages = undefined
    timelineMilestones = undefined
  } finally {
    Date.now = realNow
  }
  fail = true
  const failedDetail = await render('/zh/milet/articles/public-fixture')
  assert.equal(failedDetail.initialState.miletArticleError.key, 'zh:public-fixture')
  // 页面展示面向访客的本地化提示，原始错误只保留在可序列化的 SSR 状态里
  assert.ok(failedDetail.appHtml.includes('读取时出了点小问题，请稍后再试。'))
  assert.ok(!failedDetail.appHtml.includes('fixture unavailable'))
  assert.ok(JSON.stringify(failedDetail.initialState).includes('fixture unavailable'))
  const failedArticles = await render('/zh/milet/articles')
  assert.equal(failedArticles.status, 503)
  assert.ok(failedArticles.initialState.miletArticleListData.payload.error)
  const originalError = console.error
  console.error = () => {}
  try {
    for (const route of ['news', 'release', 'timeline', 'galleryDetail/gallery_38']) {
      const result = await render(`/zh/milet/${route}`)
      assert.equal(
        result.status,
        503,
        `${route} must not return an indexable success for an API failure`,
      )
      assert.ok(JSON.stringify(result.initialState).includes('fixture unavailable'))
    }
  } finally {
    console.error = originalError
  }
  console.log('SEO and SSR regression checks passed.')
} finally {
  await server.close()
}
