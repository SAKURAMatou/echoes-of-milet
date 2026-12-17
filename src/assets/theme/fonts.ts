// 站点字体自托管：替代原先 CSS 中的 Google Fonts 外链（大陆访问不稳定且阻塞渲染）。
// fontsource 按 unicode-range 拆分子集，浏览器只会下载页面实际用到的字符子集，
// 且只下载当前语言字体栈里出现的字体（中文页不会下载日文字体，反之亦然）。
// 字体族名称在 src/assets/theme/tokens.css 的 --font-* 变量中引用，皮肤可以覆盖这些变量。
//
// 拉丁字体体积小，随全局 CSS 一起加载；中日文字体的 @font-face 声明很大，
// 单独输出为 cjk-fonts.css，由 SSR 以非阻塞方式插入 <head>（见 renderCjkFontLinkTags）。
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/600-italic.css'
import '@fontsource/montserrat/400.css'
import '@fontsource/montserrat/500.css'
import '@fontsource/montserrat/600.css'

import cjkFontStylesheetUrl from './cjk-fonts.css?url'

export const CJK_FONT_LINK_ATTR = 'data-cjk-fonts'

export { cjkFontStylesheetUrl }

/** SSR / SSG 输出到 <head> 的非阻塞样式表标签：先 preload，加载完成后切换为 all 生效。 */
export function renderCjkFontLinkTags(): string {
  const href = cjkFontStylesheetUrl
  return [
    `<link rel="preload" as="style" href="${href}">`,
    `<link rel="stylesheet" href="${href}" media="print" onload="this.media='all'" ${CJK_FONT_LINK_ATTR}>`,
    `<noscript><link rel="stylesheet" href="${href}"></noscript>`,
  ].join('')
}

/** 客户端兜底：纯 CSR（vite dev）没有 SSR 注入的 <link> 时补上。 */
export function ensureCjkFontStylesheet(): void {
  if (typeof document === 'undefined') return
  if (document.querySelector(`link[${CJK_FONT_LINK_ATTR}]`)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = cjkFontStylesheetUrl
  link.setAttribute(CJK_FONT_LINK_ATTR, '')
  document.head.appendChild(link)
}
