/**
 * 图片说明（img_info.comment）的显示规则。
 *
 * 上传时原文件名会写进 comment，所以里面既有手写说明，也有文件名。
 * 有意义的文件名（场次、城市、作品名）保留；平台编号、相机编号、截图时间戳这类
 * 随机名称改用相册名或地点名代替。只影响显示，数据库里的原文不变；拿不准的保留原文。
 */
export type CaptionLang = 'zh' | 'ja' | 'jp'

const EXTENSION = /(?:\.\s*(?:jpe?g|png|webp|gif|heic|avif|bmp))+$/i
const HAN = /\p{Script=Han}/u
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u

/** 整理图片时留下的标记，不给访客看 */
const INTERNAL_MARK = /^(?:出处待确认|出典未確認|要確認|no tags|series-\d+(?:\.\d+)?)$/i
const GENERATED_NAME = /^(?:chatgpt\s*)?image\s*\d{4}年/i
const DATE_SEGMENT = /^\d{4}(?:[-/.年]\d{1,2}(?:[-/.月]\d{1,2})?)?[年月日]?$/

/** 修图工具附加的标记，以及夹在名称里的相机编号 */
const PROCESSING_MARK =
  /[_\s-]+(?:restored|electronic|二次保真增强|保真修复|加强降噪|faithful)(?:-?2x)?|(?:^|[_\s-]+)I?MG_\d+/gi
const SCREENSHOT_TIME = /[_\s]\d{4}-\d{2}-\d{2}_\d{2}-\d{2}(?:-\d{2})?$/
/** 只说明图片从哪里保存、不描述内容的词 */
const SOURCE_WORDS = new Set(
  (
    'img mg dsc dscf pxl snipaste screenshot mmexport wechat image chatgpt photo milet ' +
    'ins insta instagram story stroy sub sns post poat left right person full ' +
    'upscaled natural resize main qq图片 微信图片 截图 图片 下载 download 年 月 日'
  ).split(' '),
)
/** 这些来源的名称里是保存或生成时间，不是照片日期 */
const SAVED_TIME_SOURCE = /snipaste|screenshot|image|图片|截图|^img/i

function isRandomId(name: string) {
  // 推特图片编号：固定 15 位
  if (/^[D-H][\w-]{14}$/.test(name) && /[a-z]/.test(name) && /[A-Z]/.test(name)) return true
  // 哈希、时间戳和纯数字编号
  if (/^[0-9a-f]{16,}(?:\s*\(\d+\))?$/i.test(name) || /^\d{6,}(?:_+\d+)*(?:_n)?$/.test(name)) {
    return true
  }
  // 其他短编号：字母大小写和数字频繁交替。先去掉首尾的日期和序号，避免误伤活动名
  const core = name.replace(/^\d{8}/, '').replace(/\d{3,}$/, '')
  if (!/^[a-z0-9]{8,}$/i.test(core) || !/\d/.test(core)) return false
  let switches = 0
  for (let i = 1; i < core.length; i += 1) {
    const pair = core.slice(i - 1, i + 1)
    if (/[a-z][A-Z]|[a-z]\d|\d[a-z]/.test(pair) || /[A-Z]\d|\d[A-Z]/.test(pair)) switches += 1
  }
  return switches >= 3
}

function readDate(name: string) {
  if (SAVED_TIME_SOURCE.test(name)) return ''
  const matched = name.match(/(?:^|\D)(\d{4})-(\d{2})(?!\d|-\d{3})(?:-(\d{2}))?/)
  if (!matched) return ''
  const [, year, month, day] = matched
  if (Number(month) < 1 || Number(month) > 12 || Number(day || 1) > 31) return ''
  return [year, month, day].filter(Boolean).join('-')
}

/** 文件名里可以当描述的文字；没有时返回空字符串 */
function describeFilename(filename: string) {
  const name = filename.normalize('NFKC').replace(EXTENSION, '').trim()
  if (isRandomId(name)) return ''

  const withoutMarks = name.replace(PROCESSING_MARK, '').replace(SCREENSHOT_TIME, '')
  const serial = withoutMarks.replace(/\s*\(\d+\)$/, '').match(/^(.*?)[_\s.-]+(\d{1,3})$/)
  // 结尾的 1–3 位数字是序号，除非它是日期里的“日”
  const isDay = serial && /\d{4}-\d{1,2}$/.test(serial[1]) && serial[2].length === 2
  const text = (serial && !isDay ? serial[1] : withoutMarks.replace(/\s*\(\d+\)$/, ''))
    .replace(/[_\s-]+$/, '')
    .replace(EXTENSION, '')
    .trim()

  const words = text
    .replace(/\d+/g, ' ')
    .split(/[\s_\-.,、&]+/)
    .filter(Boolean)
  const describesNothing = words.every(
    (word) => word.length === 1 || SOURCE_WORDS.has(word.toLowerCase()),
  )
  return describesNothing ? readDate(text) : text
}

/** 手写说明常写成“中文;日文;日期”或一串关键词 */
function describeSegments(comment: string, lang: CaptionLang) {
  const segments = [...new Set(comment.split(/[;；]/).map((item) => item.trim()))].filter(
    (item) => item && !INTERNAL_MARK.test(item),
  )
  const dates = segments.filter((item) => DATE_SEGMENT.test(item))
  let texts = segments.filter((item) => !DATE_SEGMENT.test(item))
  // 第一段是中文长句、第二段含假名，才当作中日文成对；短关键词两种语言都显示
  if (texts.length > 1 && texts[0].length >= 6 && HAN.test(texts[0]) && KANA.test(texts[1])) {
    texts = texts.filter((_, index) => index % 2 === (lang === 'zh' ? 0 : 1))
  }
  return [...texts, ...dates].join(' · ')
}

/** comment 里能给访客看的文字；随机名称和内部标记返回空字符串 */
export function imageCommentText(comment: string | null | undefined, lang: CaptionLang) {
  const source = comment?.trim() || ''
  if (!source || GENERATED_NAME.test(source)) return ''
  return EXTENSION.test(source) ? describeFilename(source) : describeSegments(source, lang)
}

const compareKey = (value: string) =>
  value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s_\-.·・]+/g, '')

/**
 * 图片的完整说明。来自文件名的文字比较简略，前面加上相册名或地点名；
 * 没有可用文字时显示“相册名 · 照片 1”。
 */
export function galleryImageCaption(
  comment: string | null | undefined,
  options: { lang: CaptionLang; subject: string; index: number },
) {
  const { lang, subject, index } = options
  const text = imageCommentText(comment, lang)
  if (text && !EXTENSION.test(comment!.trim())) return text

  const textKey = compareKey(text)
  const subjectKey = compareKey(subject)
  if (!textKey || subjectKey.includes(textKey)) {
    return `${subject} · ${lang === 'zh' ? '照片' : '写真'} ${index + 1}`
  }
  return textKey.includes(subjectKey) ? text : `${subject} · ${text}`
}
