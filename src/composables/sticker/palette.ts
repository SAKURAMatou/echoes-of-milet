/** 文字配色：[文字, 描边]。都带描边，放在深色或浅色画面上都看得清 */
export const CAPTION_COLORS: [color: string, stroke: string][] = [
  ['#1a2c50', '#ffffff'],
  ['#ffffff', '#1a2c50'],
  ['#ffffff', '#276d7b'],
  ['#b25a72', '#ffffff'],
  ['#f4d397', '#1a2c50'],
  ['#ffffff', '#6857ab'],
]

/** 背景颜色；null 为透明 */
export const BACKGROUNDS: (string | null)[] = [
  null,
  '#ffffff',
  '#cfe8f5',
  '#f4d397',
  '#fbd9d2',
  '#d9cffc',
  '#1a2c50',
]
