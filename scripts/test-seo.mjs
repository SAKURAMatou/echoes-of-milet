import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import apiProxyConfig from '../api-proxy.config.json' with { type: 'json' }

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
  const sitemap = await readFile(path.join(root, 'public', 'sitemap.xml'), 'utf-8')
  for (const [, href] of sitemap.matchAll(/(?:<loc>|href=")(https:[^"<]+)/g)) {
    assert.match(new URL(href).pathname, /^\/$|^\/(?:zh|ja)(?:\/|$)/, href)
  }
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
        for (const route of ['live', 'live?year=2025', 'galleryList', 'news']) {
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
    // 预览链接本来就不收录，失效时维持 200，只显示提示
    assert.equal((await render('/zh/milet/live-preview/1?token=x', { apiFetch })).status, 200)
  } finally {
    console.error = silenced
    setSsrApiFetch(undefined)
  }

  // Exercise the actual Vue SSR path with deterministic API fixtures, never the network.
  let fail = false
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
    if (url.includes('/piclist/'))
      return {
        code: 200,
        maxPage: 2,
        data: [{ link: '/photo.webp', prelink: '/photo.webp', comment: 'SSR photo fixture' }],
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
        result.headTags.includes('/background/article-hero-bg.png'),
    )
    assert.ok(
      result.headTags.includes('name="twitter:image" content="') &&
        result.headTags.includes('/background/article-hero-bg.png'),
    )
    assert.ok(result.appHtml.includes('/background/article-hero-bg.png'))
    const detail = await render('/' + lang + '/milet/articles/public-fixture')
    assert.ok(detail.appHtml.includes('SSR detail ' + lang))
    assert.equal(detail.initialState.miletArticleData.requestedLang, lang)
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
    for (const route of ['news', 'release', 'galleryDetail/gallery_38']) {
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
