// 站点字体自托管：替代原先 CSS 中的 Google Fonts 外链（大陆访问不稳定且阻塞渲染）。
// fontsource 按 unicode-range 拆分子集，浏览器只会下载实际用到的拉丁字符子集。
// 字体族名称在 src/assets/theme/tokens.css 的 --font-* 变量中引用，皮肤可以覆盖这些变量。
import '@fontsource/cormorant-garamond/600.css'
import '@fontsource/cormorant-garamond/600-italic.css'
import '@fontsource/montserrat/400.css'
import '@fontsource/montserrat/500.css'
import '@fontsource/montserrat/600.css'
