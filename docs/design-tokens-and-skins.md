# 设计 token 与皮肤扩展约定

最后更新：2026-12-16

公开端的字体和颜色统一在 `src/assets/theme/tokens.css` 中定义，作为默认皮肤。之后新增的“皮肤切换”功能只需要覆盖这些变量，组件不需要再改。

## 1. 文件结构

| 文件 | 作用 |
| --- | --- |
| `src/assets/theme/tokens.css` | 默认皮肤：`@theme static` 定义字体、颜色和按钮圆角变量，并按 `:lang(ja)` 调整日文页面的字体优先顺序 |
| `src/assets/theme/fonts.ts` | 自托管拉丁字体（Cormorant Garamond、Montserrat，随全局 CSS 加载）；导出中日文字体样式表的 URL 和 SSR `<head>` 标签 |
| `src/assets/theme/cjk-fonts.css` | 中日文字体的 `@font-face` 集合（霞鹜文楷屏幕阅读版、思源宋体、しっぽり明朝、Klee One），单独打包、非阻塞加载 |
| `src/assets/main.css` | 导入 tailwind 和 tokens，保留全局 base / utilities / 动效变量，以及操作按钮组件 `EchoButton` 的样式（`.echo-btn`） |

使用 `@theme static` 而不是 `@theme`：保证所有变量始终输出到 `:root`。这样 `<style>` 块里的 `var(--color-echo-*)` 一定能取到值，皮肤也能在运行时覆盖。

## 2. 字体 token

整体分工：**网站用「手记」风格，文章用「书页」风格 + 手写体正文**。

| Tailwind 类 | 变量 | 中文页 | 日文页 | 用途 |
| --- | --- | --- | --- | --- |
| `font-sans`（默认） | `--font-sans` | 系统黑体 | 系统ゴシック | 界面正文、按钮、说明文字 |
| `font-serif` | `--font-serif` | 思源宋体 | しっぽり明朝 | 站点标题：栏目标题、卡片标题（拉丁字符走系统衬线） |
| `font-display` | `--font-display` | Cormorant Garamond + 思源宋体 | Cormorant Garamond + しっぽり明朝 | logo、页面大标题、`.milet-page-title-font` |
| `font-accent` | `--font-accent` | Montserrat | Montserrat | 英文小标签、菜单、数字 |
| `font-hand` | `--font-hand` | 霞鹜文楷屏幕阅读版 | Klee One | 手写体：首页独白、/milet 首屏导语、why 卡片、Jean 气泡、文章摘要与引语 |
| `font-article` | `--font-article` | 同 `--font-hand` | 同 `--font-hand` | 文章正文（`.article-magazine`），单独成 token 便于皮肤替换 |
| `font-article-serif` | `--font-article-serif` | 思源宋体 | しっぽり明朝 | 文章内小标题、导语（lead）、章节标题 |
| `font-article-title` | `--font-article-title` | Cormorant Garamond + 思源宋体 | Cormorant Garamond + しっぽり明朝 | 文章页大标题（配合 `lining-nums`） |

规则：

- 不要再写 `font-['Montserrat',...]`、`font-family: 'Cormorant Garamond'` 之类的字体名，用上面的类或 `var(--font-*)`。
- 日文页面在 `:root:lang(ja)` 中整体替换字体栈，避免汉字使用中文字形；中文页不会下载日文字体，反之亦然。
- Cormorant Garamond 默认是旧式数字（高低不齐），标题里有日期、场次编号时加 `lining-nums`。
- 霞鹜文楷只有 400 字重，用在需要半粗体的地方时（如 Jean 气泡、文章引语）只对 `:lang(ja)`（Klee One 有 600）加粗，避免浏览器合成粗体。
- canvas 绘制（如 Song Guess 结果图）不能读取 CSS 变量，仍直接写字体名。
- 中文站点标题最初用站酷小薇，它的“回”会显示成实心方块、“本”少一笔，已改为思源宋体（见《public-ui-rebuild-two.md》第 13.4 节）。新换中文显示字体时，先检查“回”“本”“函”等常用字的字形。

### 中日文字体的加载方式

- CJK 字体按 unicode-range 拆成上百个子集，浏览器只下载页面实际用到的字符所在子集（实测首次访问：中文页约 1.1–1.6MB、日文页约 0.6–1.1MB woff2，各页面共用子集，之后走缓存）。
- 但 `@font-face` 声明本身很大（约 750KB，gzip 约 250KB），所以 `cjk-fonts.css` 不进入阻塞渲染的全局 CSS，由 `src/server/render.ts` 在 `<head>` 中以 `preload` + `media="print" onload` 的方式非阻塞插入；纯 CSR（`npm run dev`）由 `entry-client.ts` 的 `ensureCjkFontStylesheet()` 补上。
- 字体都是 `font-display: swap`，加载完成前先显示字体栈中的系统字体。
- `vite.config.js` 中的 PostCSS 插件去掉了 fontsource 附带的 `.woff` 回退（只保留 woff2），并禁止把字体内联成 base64。
- 新增或替换 CJK 字体时，加到 `cjk-fonts.css`，不要在组件或路由里直接 `import` 字体 CSS（SSR 不输出路由级 CSS，会导致字体闪烁）。
- `src/assets/article-magazine.css` 需要与 data-admin 保持一致。其中的字体都写成带回退的形式（如 `var(--font-article, inherit)`），data-admin 未定义这些 token 时会沿用原字体；若希望后台预览也显示手写体，需要在 data-admin 引入同样的字体与 token。

## 3. 颜色 token

Tailwind 类名形如 `text-echo-teal`、`bg-echo-paper/60`、`border-echo-line`；CSS 中使用 `var(--color-echo-teal)`，需要透明度时使用 `color-mix(in srgb, var(--color-echo-teal) 20%, transparent)`。

| token | 默认值 | 语义 |
| --- | --- | --- |
| `echo-teal` / `echo-teal-deep` | `#317f8d` / `#276d7b` | 主强调色及其 hover/深色态 |
| `echo-sky` | `#8fc5df` | 浅天蓝装饰、进度 |
| `echo-blue` / `echo-blue-strong` / `echo-blue-deep` | `#4e9ac5` / `#3f8fbd` / `#356f98` | 明亮蓝、hover、深湖蓝 |
| `echo-gold` / `echo-gold-bright` / `echo-gold-deep` / `echo-gold-soft` | `#d9b77c` / `#ddbe5f` / `#b89444` / `#f4d397` | 暖金系 |
| `echo-rose` | `#8c4855` | 玫瑰红强调 |
| `echo-navy` / `echo-ink` / `echo-body` | `#1a2c50` / `#143d63` / `#1f3a5f` | logo 与主按钮、页面标题、全站默认正文 |
| `echo-text-strong` / `echo-text` / `echo-muted` | `#1e2a35` / `#26313a` / `#60717a` | 正文层级 |
| `echo-mist` / `echo-cream` / `echo-paper` | `#f7fcff` / `#fffdf6` / `#f3eadf` | 底色 |
| `echo-line` / `echo-line-soft` | `#b8c8d5` / `#d8e8f3` | 分隔线 |

本次迁移中合并了肉眼无法区分的近似色：`#60707a`/`#60717b` → `echo-muted`，`#23313d`/`#24323a` → `echo-text`，`#1d2b36` → `echo-text-strong`，`#172b48`/`#182c4a` → `echo-navy`，`#5dade2`（logo 中的 “of”）→ `echo-blue`。

新增颜色时先判断能否复用已有 token；确实需要新的语义色时，加到 `tokens.css` 并补充到本表。

### 菜单曲目色

侧栏“曲目单”菜单（`src/components/menu/SideMenuItems.vue`）中每个栏目的识别色，由原来 Tailwind 的 pink / amber / violet 等色板改为与站点蓝青、暖金协调的低饱和色。菜单数据 `SideMenueData.ts` 中的 `color` 字段直接对应 token 后缀。

| token | 默认值 | 栏目 |
| --- | --- | --- |
| `echo-track-sky` | `#3c80b0` | HOME、LIVE ARCHIVE、ECHO ROOM |
| `echo-track-rose` | `#b25a72` | MILET |
| `echo-track-amber` | `#a0711f` | TIMELINE |
| `echo-track-lavender` | `#7a6cb2` | DISCOGRAPHY、ANNIVERSARY |
| `echo-track-sage` | `#4a8769` | NEWS、ABOUT ME |
| `echo-track-teal` | `#317f8d` | PILGRIMAGE |

- 原色直接用于图形（均衡器、进度条、当前行底色），对菜单底色对比度 ≥ 3:1。
- 小字需要用色时，与 `echo-navy` 按 55% 调和（组件中的 `--track-text`），对比度 ≥ 4.5:1。
- 皮肤可以整体覆盖这 6 个变量。Jean 快捷菜单（`PetQuickMenu.vue`）也使用这组 token：`PET_QUICK_MENU_ROUTES` 的 `color` 与侧栏同一栏目一致（时间线 amber、音乐作品 lavender、演出记录 sky、巡礼 teal），换皮肤时一起变化。

### 背景舞台

桌面端（≥768px）的通用背景由 `src/components/stage/SiteStage.vue` 绘制：墙面渐变，右侧叠一张淡化的人物照片，人物右边的墙面上竖排当前曲目（海报边栏）。手机端不渲染、也不下载照片。

| Token | 默认值 | 说明 |
| --- | --- | --- |
| `--color-echo-stage-wall-from` / `-mid` / `-to` | `#f6f7f8` / `#efeeec` / `#ebe8e4` | 墙面横向渐变，取自照片墙面的颜色 |
| `--echo-stage-image` | `stage-milet-1080.webp` | 人物照片（视口高 < 1100px 且 1x 屏） |
| `--echo-stage-image-hd` | `stage-milet-1600.webp` | 人物照片（高视口或高分屏） |
| `--echo-stage-image-ratio` | `3136 / 3148` | 照片宽高比，用于按视口高度缩放 |
| `--echo-stage-figure-opacity` | `0.6` | 人物浓度：人物只是点缀，内容区始终是视觉中心 |

- 照片构图约定：只保留人物所在的右侧，人物贴右边缘，右侧留出一条墙面给海报竖排文字。换皮肤时按同样构图替换两张图即可。
- 显示规则：≥1280px 才显示人物（1280–1679px 人物右移 250px，保证脸露在内容区右边）；宽页面（`meta.widePage`）≥2200px 才显示人物。海报边栏 ≥1680px 显示（宽页面 ≥1920px），与公告栏重叠时自动隐去。
- 后两项不是颜色或字体，写在 `tokens.css` 的 `:root` 中，不进 `@theme`。
- 页面可以在 `<html>` 上临时设置 `--echo-stage-tint`，给墙面加一层颜色，离开时清除。目前只有时间线按阶段使用，见《timeline-stages.md》。
- 背景舞台、海报边栏、公告栏和内容宽度阶梯的完整说明见《public-ui-rebuild-two.md》。

### 圆角

| token | 默认值 | 用法 |
| --- | --- | --- |
| `--radius-control` | `6px` | 主 / 次操作按钮（`EchoButton`）和图库搜索面板等小圆角控件；Tailwind 类 `rounded-control`，`<style>` 中写 `var(--radius-control)` |

- 标签、筛选、切换仍用 `rounded-full`（胶囊），只有图标的按钮用圆形，这两类不跟这个 token。
- 主 / 次操作按钮统一用组件 `EchoButton`，用法见《public-ui-rebuild-two.md》第 11 节。按钮的竖条颜色来自上面的菜单曲目色，底色、悬停色来自 navy、深湖蓝、teal、藤紫等颜色 token，换皮肤时一起变化。
- 皮肤可以把它改成 `2px`（更硬，接近票根和 CD 盒）或 `10px`（更软），按钮整体跟着变。

## 4. 新增皮肤的方式

1. 在 `src/assets/theme/skins/<skin>.css` 中覆盖变量，例如：

   ```css
   :root[data-skin='sakura'] {
     --color-echo-teal: #b5577a;
     --color-echo-teal-deep: #94405f;
     --color-echo-mist: #fff8fa;
     /* 需要时也可以覆盖 --font-display 等字体变量 */
   }
   ```

2. 在 `main.css` 中导入该文件。
3. 皮肤值写在 `<html data-skin="...">` 上。为避免首屏闪烁和 hydration 不一致，皮肤应在服务端确定：
   - 用 cookie 保存用户选择（不要只存 localStorage，服务端读不到）；
   - `functions/[[path]].ts` 和 `src/server/render.ts` 读取 cookie，像现在注入 `__HTML_LANG__` 一样注入 `data-skin`；
   - SSG 页面（`/`、`/milet/about`）预渲染时使用默认皮肤，客户端在 hydration 之前（`index.html` 内联脚本）根据 cookie 设置 `data-skin`。
4. 切换皮肤 UI 只修改 `document.documentElement.dataset.skin` 并写 cookie，不需要重新渲染组件。

Tailwind 的透明度修饰（如 `text-echo-teal/75`）编译为 `color-mix(in oklab, var(--color-echo-teal) 75%, transparent)`，同样会跟随皮肤变化。

## 5. 当前覆盖范围与后续工作

已迁移：全局样式、header、侧栏菜单、首页、MILET 综合页组件、Release、Timeline、News、Gallery、Articles、Live Archive 列表、Anniversary、Song Guess、巡礼页的界面部分，以及 `article-content.css`、`article-magazine.css` 中与 token 完全一致的色值（约 490 处引用）。

不纳入站点皮肤：

- Live 详情页：`src/config/liveDisplay.ts` 为每场演出定义了独立主题（`--live-detail-*`），属于内容主题；
- 巡礼地图 marker 素材的配色。

尚未迁移（下一轮处理）：

- 仍有约 840 处出现频率较低的 hex 色值（其中约 130 处在 `liveDisplay.ts`，属于上面的 Live 内容主题），主要集中在巡礼相关组件、`article-content.css`、`mixed-media.css`；
- 约 630 处 Tailwind 调色板类（`slate-*` 约 250 处，`sky-*` 约 190 处）。Tailwind 4 的调色板本身也是 CSS 变量（如 `--color-sky-50`），皮肤可以直接覆盖这些变量；更推荐的做法是逐步把这些类替换为语义 token；
- 白色卡片底色（`bg-white/xx`、`rgba(255,255,255,…)`）尚未抽成 surface token，做深色皮肤之前需要先补上 `echo-surface` 系列。
