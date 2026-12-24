import type { Router } from 'vue-router'

/**
 * 发版后，没刷新的旧标签页引用的页面脚本已经不存在，站内跳转会失败，点链接没有反应。
 * 这时改为完整打开目标页，直接拿到新版本。
 *
 * 只处理页面跳转：弹窗等组件加载失败时如果刷新页面，会丢掉访客正在填写的内容。
 */
export function reloadOnMissingChunk(router: Router, browser: Window = window) {
  const chunkErrors = new WeakSet<Error>()

  browser.addEventListener('vite:preloadError', (event) => {
    chunkErrors.add(event.payload)
  })

  router.onError((error, to, from) => {
    if (!chunkErrors.has(error)) return
    // 首次打开页面就失败时再刷新也没用，还会反复刷新；离线时留在当前页面
    if (from.matched.length === 0 || !browser.navigator.onLine) return
    browser.location.assign(to.fullPath)
  })
}
