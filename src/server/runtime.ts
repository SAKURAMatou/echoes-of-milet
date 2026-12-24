/**
 * 把一次渲染的结果填进 HTML 模板。Pages Function、SSG 预渲染和本地验证都用这一份。
 * 占位符只在模板上匹配一次，内容用函数返回：直接传字符串时，内容里的 `$&`、`$'` 会被当成
 * 替换符号，把模板片段插进页面；多次替换时，正文里碰巧出现的占位符也会被误换。
 */
export function injectHtml(
  template: string,
  payload: {
    htmlLang: string
    headTags: string
    assetTags?: string
    appHtml: string
    initialState: unknown
  },
) {
  const slots: Record<string, string> = {
    __HTML_LANG__: payload.htmlLang,
    '<!--app-head-->': payload.headTags,
    '</head>': `${payload.assetTags || ''}</head>`,
    '<!--app-html-->': payload.appHtml,
    '<!--app-state-->': `<script>window.__INITIAL_STATE__=${JSON.stringify(payload.initialState).replace(/</g, '\\u003c')}</script>`,
  }

  return template.replace(
    /__HTML_LANG__|<!--app-(?:head|html|state)-->|<\/head>/g,
    (slot) => slots[slot],
  )
}
