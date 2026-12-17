type LoadErrorKind = 'network' | 'timeout' | 'notFound' | 'busy' | 'server' | 'generic'

const LOAD_ERROR_TEXT: Record<'zh' | 'jp', Record<LoadErrorKind, string>> = {
  zh: {
    network: '网络连接好像中断了，请检查网络后再试一次。',
    timeout: '等待的时间有点久，请稍后再试一次。',
    notFound: '没有找到对应的内容，它可能已被移动或暂未公开。',
    busy: '访问有点频繁，请稍等片刻再试。',
    server: '服务器暂时有些忙，请稍后再试。',
    generic: '读取时出了点小问题，请稍后再试。',
  },
  jp: {
    network: 'ネットワークに接続できませんでした。接続を確認して、もう一度お試しください。',
    timeout: '応答に時間がかかっています。しばらくしてから、もう一度お試しください。',
    notFound: 'お探しのコンテンツが見つかりませんでした。移動したか、まだ公開されていない可能性があります。',
    busy: 'アクセスが集中しています。少し待ってから、もう一度お試しください。',
    server: 'サーバーが混み合っています。しばらくしてから、もう一度お試しください。',
    generic: '読み込み中に問題が発生しました。しばらくしてから、もう一度お試しください。',
  },
}

function resolveLoadErrorKind(rawMessage: string): LoadErrorKind {
  const status = Number(rawMessage.match(/status code (\d{3})/i)?.[1] || 0)
  if (status === 404) return 'notFound'
  if (status === 429) return 'busy'
  if (status >= 500) return 'server'
  if (/timeout|timed out/i.test(rawMessage)) return 'timeout'
  if (/network error|failed to fetch|err_network/i.test(rawMessage)) return 'network'
  if (/not found|missing/i.test(rawMessage)) return 'notFound'
  return 'generic'
}

/**
 * 把请求失败时保存下来的原始错误文本（如 axios 的 "Request failed with status code 500"）
 * 转成面向访客的本地化提示。保存原始文本、在展示时转换，可保持 SSR 状态可序列化并跟随语言切换。
 */
export function getFriendlyLoadErrorMessage(rawMessage: string | null | undefined, lang: string) {
  const message = String(rawMessage || '').trim()
  if (!message) return ''
  const locale = lang === 'ja' || lang === 'jp' ? 'jp' : 'zh'
  return LOAD_ERROR_TEXT[locale][resolveLoadErrorKind(message)]
}
