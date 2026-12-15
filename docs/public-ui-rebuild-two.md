# 公开端界面重构记录（第二轮）

最后更新：2026-12-15

分支：`feature/rebuild-two`

本文记录这一轮公开端（echoes-of-milet）界面优化中已经落地的内容：问题修复、字体与颜色 token、“曲目单”侧栏菜单、背景“舞台”布局、海报边栏、公告栏，以及 /milet 首屏的“专辑封面”。字体和颜色的使用规则写在《design-tokens-and-skins.md》，本文只记录改了什么、为什么这样改、代码在哪里，以及以后修改时要注意的地方。

“背景音频律动可视化”还在讨论阶段，没有实现，不在本文范围。/milet 首屏封面上的环形律动是另一件事，见第 8 节。

## 1. 提交一览

| 提交 | 内容 |
| --- | --- |
| `9f3868c` | 修复公开端已发现的显示与 SSR 问题 |
| `a3d99ce` | 统一字体与颜色 token，为皮肤切换打基础 |
| `c10f6ac` | 字体混合方案：网站用手记风格，文章用书页风格 + 手写体正文 |
| `31bc613` | 侧栏菜单改为“曲目单”风格，并重新设计菜单配色 |
| `863db0a` | 背景改为“舞台”布局，新增海报边栏与公告栏 |
| `f45e4b0` | /milet 首屏改为“专辑封面”：网站主题曲与选曲轮播、唱片旋转与环形律动 |
| `49e52be` | /milet 首屏律动数据改为自动收集，数据由管理端生成 |

## 2. 问题修复（9f3868c）

| 问题 | 处理 | 位置 |
| --- | --- | --- |
| Live Archive 的年份选项在 SSR 时只输出 2019，导致 hydration 不一致 | 年份选项改为由 items 推导的 computed | `MiletLiveArchiveView.vue` |
| Live Archive 卡片被 grid 拉高后，简介露出第三行的半截文字 | 简介按行数截断，不随卡片高度伸展 | `MiletLiveArchiveView.vue` |
| 侧栏底部的 MORE 提示压住菜单文字 | 提示出现时让菜单内容底部淡出 | `SideMenuLeft.vue` |
| 加载失败时直接显示原始请求错误 | 新增 `getFriendlyLoadErrorMessage`，显示本地化的友好提示 | `src/utils/loadErrorMessage.ts` 及各列表、详情页 |
| 手机端 Jean 偏大、阅读时挡住内容 | 尺寸 120px → 96px；滚动阅读时暂时变淡并让出点击 | `src/config/pet.ts`、`PetHost.vue` |
| 侧栏菜单有嵌套的 `<nav>`，还有乱码注释 | 去掉内层 nav，删除乱码注释 | `SideMenuItems.vue` |

## 3. 字体与颜色 token（a3d99ce、c10f6ac）

详细规则见《design-tokens-and-skins.md》，这里只列结论：

- 所有字体和颜色变量集中在 `src/assets/theme/tokens.css`（`@theme static`），作为默认皮肤。以后做皮肤切换时只需覆盖这些变量。
- 原来写死在组件里的色值批量换成了 22 个语义颜色 token，旧的 `--echo-color-*` 迁移为 `--color-echo-*`。
- Live 详情页按演出区分的主题色、巡礼地图 marker 配色属于“内容主题”，不纳入站点皮肤。
- 拉丁字体 Cormorant Garamond / Montserrat 改为 `@fontsource` 自托管，去掉了 Google Fonts 外链。
- 字体分工：**网站用「手记」风格，文章用「书页」风格 + 手写体正文**。
  - 站点标题：站酷小薇（中文）/ しっぽり明朝（日文）。
  - 手写体：霞鹜文楷（中文）/ Klee One（日文），用于首页独白、/milet 首屏导语、why 卡片、Jean 气泡和文章正文。
  - 文章标题与导语：思源宋体 / しっぽり明朝。
- 中日文字体单独打包为 `cjk-fonts.css`，由 SSR 在 `<head>` 中非阻塞加载，全局 CSS 体积不变。构建时去掉 woff 回退，并禁止字体内联。
- `src/assets/article-magazine.css` 的字体部分改用了 token。管理端预览复用这套文章样式，**需要同步到 data-admin**（见第 11 节）。

## 4. 侧栏菜单：曲目单（31bc613）

把侧栏菜单做成专辑背面的“曲目单”，突出 fan site 的音乐主题。

### 4.1 结构

| 分面 | 说明文字 | 曲目 |
| --- | --- | --- |
| SIDE A | the milet archive | HOME、MILET、TIMELINE、DISCOGRAPHY、LIVE ARCHIVE |
| SIDE B | with miles | NEWS、PILGRIMAGE、ECHO ROOM（BONUS）、ANNIVERSARY、ABOUT ME（LINER NOTES） |

- 每一行由编号、英文曲名、点线和中日文副标题组成。悬停或聚焦时编号变成 ▶。
- 编号只给显示中的菜单项（`shown: true`）按顺序编号，A / B 面之间连续，补足两位（01、02……）。GALLERY 目前隐藏，不占编号。
- ECHO ROOM、ABOUT ME 带上标小标签（`tag`）：BONUS、LINER NOTES。
- ANNIVERSARY 的标题和副标题由 `getAnniversaryMenuMeta` 按当前月份生成。

### 4.2 当前页状态

- 当前页的编号位置显示均衡器图标。
- 曲名下方显示 “NOW PLAYING · xx%” 进度条，数值取页面滚动进度。只有页面可滚动距离超过半个视口高度时才显示，短页面不显示。
- 有子锚点的页面（MILET、DISCOGRAPHY、PILGRIMAGE、ABOUT ME）把锚点列成 i. ii. iii. 的“乐章”。滚动时把视口 35% 高度处所在的区块标为当前乐章（`aria-current="location"`）。
- 动效在 `prefers-reduced-motion: reduce` 下关闭。

### 4.3 配色

原来的 Tailwind 色板换成 6 个曲目色 token（`--color-echo-track-*`）。图形与底纸的对比度 ≥3:1；小字用曲目色与 navy 按 55% 混合，对比度 ≥4.5:1。色值和用法见《design-tokens-and-skins.md》的“菜单曲目色”。

| token | 色值 | 使用的菜单项 |
| --- | --- | --- |
| sky | `#3c80b0` | HOME、LIVE ARCHIVE、ECHO ROOM |
| rose | `#b25a72` | MILET |
| amber | `#a0711f` | TIMELINE |
| lavender | `#7a6cb2` | DISCOGRAPHY、ANNIVERSARY |
| sage | `#4a8769` | NEWS、ABOUT ME |
| teal | `#317f8d` | PILGRIMAGE、（GALLERY） |

菜单底纸改用 token 渐变（`.track-menu-panel`），不再使用的 `StickerSVG.vue` 已删除。

### 4.4 日文副标题

与英文标题意思重复的片假名副标题改成更短的说法，避免在侧栏宽度下被截断：

- DISCOGRAPHY：音楽作品
- ANNIVERSARY：周年記念
- ABOUT ME：サイト紹介・ご意見

### 4.5 数据与代码

| 文件 | 内容 |
| --- | --- |
| `src/composables/SideMenueData.ts` | `getMenu()` 菜单定义（`side`、`color`、`tag`、`children`）；`menuSubLabels` 中日文副标题；`getMenuTracks(lang)` 生成带编号的可见曲目；`isMenuItemActive(item, routeName)` 判断当前页 |
| `src/components/menu/SideMenuItems.vue` | 曲目单渲染、分面分组、当前页状态 |
| `src/components/menu/SideMenuTrackProgress.vue` | NOW PLAYING 进度条 |
| `src/components/menu/SideMenuTrackMovements.vue` | 子锚点“乐章”与滚动高亮 |
| `src/components/menu/SideMenuLeft.vue` | 桌面 / 手机两种菜单外框（`track-menu-panel`） |

`getMenuTracks` 和 `isMenuItemActive` 同时供背景海报边栏使用（第 6 节），所以菜单编号、副标题和当前页判断只有一处定义。

新增菜单项时：在 `getMenu()` 中加一项，指定 `side` 和 `color`，在 `menuSubLabels` 中补中日文副标题。有页内锚点时再加 `children`，`href` 要和页面上的 id 一致。

## 5. 背景“舞台”与内容宽度（863db0a）

### 5.1 设计思路

保留原来的思路：桌面端从左到右依次是菜单、内容、背景图右侧的人物，手机端不显示背景图。在这个前提下：

- **内容区是视觉中心**，人物只是页面的点缀：人物整体降低不透明度，靠内容一侧渐隐，允许被内容和公告栏遮挡。
- 原来整张背景图加 45% 不透明度，人物位置随视口比例漂移。现在人物贴住视口右边缘，按视口高度缩放，墙面改用 CSS 渐变。
- 宽屏（>1920px）时内容区继续随屏宽变宽，不再固定 900px，避免 2560px 屏幕上内容显得太窄。

### 5.2 背景层组成

背景由 `src/components/stage/SiteStage.vue` 渲染，替换了 `LayoutApp.vue` 中原来的背景图 div。它是 `fixed inset-0` 的装饰层，`aria-hidden`、不接收点击，手机端（<768px）不渲染（`max-md:hidden`）。

| 层 | 内容 | 说明 |
| --- | --- | --- |
| 墙面 | `--color-echo-stage-wall-from/mid/to` 线性渐变 | 所有桌面宽度都显示 |
| 人物 | 裁切后的照片（只有右侧人物） | 贴右下角，高度 = 视口高度；左侧 40%、底部 25% 用遮罩渐隐；不透明度 `--echo-stage-figure-opacity`（0.6） |
| 白色薄雾 | 左白右透的横向渐变 | 进一步压低人物存在感，保证内容区可读 |
| 海报边栏 | 竖排的当前曲目 | 见第 6 节 |

人物的显示规则：

| 视口宽度 | 普通页面 | 宽页面（`meta.widePage`） |
| --- | --- | --- |
| < 768px | 不渲染背景层 | 不渲染背景层 |
| 768–1279px | 只有墙面，不下载照片 | 只有墙面 |
| 1280–1679px | 显示人物，向右移出 250px | 只有墙面 |
| ≥ 1680px | 显示人物，完整贴右 | 只有墙面 |
| ≥ 2200px | 同上 | 显示人物 |

- 视口高度 ≥1100px 或屏幕像素比 ≥1.5 时使用 1600px 高清图，否则使用 1080px 图。
- 照片在 CSS 的媒体查询中引用，窄屏下 `display: none`，浏览器不会下载。
- 宽页面目前是 Live（演出档案）、Release（音乐作品）和 Pilgrimage（巡礼地图）。它们的内容本身很宽，人物只在超宽屏上露出。

### 5.3 内容宽度阶梯

主面板（`#main-content`）的最大宽度。≤1920px 与改动前一致，只有 `2xl` 一档改成随屏宽变化的 `clamp()`：

| 断点 | 普通页面 | 宽页面 |
| --- | --- | --- |
| `md`（≥768px） | 700px | 不限，占满可用宽度 |
| `lg`（≥1024px） | 760px | `100vw - 380px` |
| `xl`（≥1280px） | 820px | 1120px |
| `2xl`（≥1536px） | `clamp(900px, 47vw, 1200px)` | `clamp(1200px, 60vw, 1560px)` |

- 普通页面在约 2550px 时达到 1200px，宽页面在 2600px 时达到 1560px。
- 外层容器在 `2xl` 时同步放宽：普通页面为主面板宽度 + 600px，宽页面为主面板宽度 + 300px，保证菜单、内容和右侧留白的比例不变。
- 修改这些值时，要同时检查背景人物、海报边栏和公告栏在 1920px、2560px 下是否被挡住或挡住内容。

### 5.4 图片资源

| 文件 | 尺寸 | 体积 | 说明 |
| --- | --- | --- | --- |
| `public/background/stage-milet-1080.webp` | 1075×1080 | 34KB | 默认 |
| `public/background/stage-milet-1600.webp` | 1593×1600 | 56KB | 高视口 / 高像素比 |
| `public/background/bg-milet-home-pre.webp` | 原图 | 约 200KB | 背景不再使用；但 `miletHomeV2.ts`、`miletAnniversary.ts`、`miletPilgrimage.ts` 还用它做图片兜底，**不要删除** |

裁切方法：从原图宽度 52% 处切到右边缘，人物大约占裁切图宽度的 24%–85%，右侧留一段墙面。以后换图时按同样的构图（人物在右、右侧留墙面、左侧可渐隐）裁切，并更新 `--echo-stage-image-ratio`。相关 token 见《design-tokens-and-skins.md》的“背景舞台”。

照片署名本次不做。

## 6. 海报边栏（863db0a）

背景人物右侧的墙面上竖排当前页对应的“曲目”，像海报边上的文字：

```
TRACK 03
TIMELINE
活动时间线
```

- 文字取自 `getMenuTracks(lang).find(isMenuItemActive)`，编号、标题、副标题和侧栏曲目单一致，颜色使用对应的曲目色。当前路由不在菜单里时不显示。
- 只依赖路由和语言，SSR 输出确定，不会引起 hydration 不一致。
- 位置：右边距 1.5rem，下边距 272px（Jean 默认 bottom 88px + 高 160px + 间隔 24px），不和 Jean 重叠。Jean 的位置没有调整。
- 显示条件：普通页面在视口 ≥1680×760 时显示；宽页面在宽度 ≥1920px 时显示。
- 避让：`LayoutApp` 把公告栏当前的位置传给 `SiteStage`（`avoid-rect`）。海报和公告栏的矩形（外扩 12px）相交时，海报淡出隐去。窗口缩放时重新计算。
- 隐去和重新出现时有 0.35 秒的淡入淡出；减少动效模式下没有过渡。

## 7. 公告栏（863db0a）

在页面右上角显示“milet 动态”，让访问者一进站就能看到最近的日程和新闻。本次不改服务端接口，复用现有的时间线和新闻接口。

### 7.1 内容与数据来源

| 区块 | 内容 | 接口 |
| --- | --- | --- |
| NEXT | 今天及以后最近的一条时间线日程（日期 + 标题），点击进入 Timeline 页 | `${apiRoutes.miletTimeline}/{page}`，按当前语言取 `zh` 或 `jp` |
| NEWS | 最新 3 条新闻（标题 + 来源域名），点击在新标签页打开原文 | `apiRoutes.miletNews`，`page=1&pageSize=3` |
| 底部链接 | 全部新闻 → / ニュース一覧 → | 站内 News 页 |

- 时间线接口按日期倒序分页，每页每种语言 10 条。为找到“最近的未来日程”，从第 1 页往后最多翻 3 页，某一页最旧的日期早于今天、或没有下一页时停止。
- 日程在 7 天以内时，页眉按钮和胶囊上显示青色圆点，按钮的读屏名称中也会说明“近期有日程”。不在今年的日程显示完整年份。
- 新闻只保留 http(s) 链接；来源域名去掉 `www.`。
- 两个接口用 `Promise.allSettled` 并行请求，一个失败不影响另一个。两个都没有内容时整个公告栏不显示。
- 加载结果在内存中缓存 10 分钟，同时发起的请求会合并为一次。

### 7.2 显示形态

公告栏根据视口宽度和内容区右侧的空白（视口右边缘到 `#main-content` 右边缘的距离）自动选择形态：

| 条件 | 形态 | 位置 |
| --- | --- | --- |
| 视口 < 1024px | 页眉按钮 + 底部弹出面板 | 手机端按钮在页眉左侧，与右侧汉堡菜单对称；768–1023px 在汉堡菜单左边 |
| ≥1024px，右侧空白 < 212px | 页眉按钮，点击弹出卡片 | 桌面端在语言切换按钮左侧 |
| ≥1024px，右侧空白 ≥ 212px | 悬浮卡片 / 胶囊 | 默认右上角（距右 20px、距顶 72px） |

悬浮形态下：

- 右侧空白 ≥392px（卡片宽 344px + 48px）时默认展开为卡片，否则收起为胶囊。
- 胶囊显示标题和最近日程的日期，点击展开。
- 用户手动展开或收起过之后，本次访问内不再根据宽度自动切换。

### 7.3 交互

- **展开 / 收起**：卡片右上角的按钮收起为胶囊，按 Esc 也会收起。展开后焦点移到卡片，收起后焦点回到胶囊。
- **拖动**：按住卡片或胶囊左侧的抓手拖动，移动 4px 以上才开始拖动，位置限制在视口内（顶部不进入页眉区域）。用于避开某些宽度下被遮住的背景人物，或挡住内容的情况。
- **键盘移动**：抓手获得焦点时，方向键每次移动 16px，按住 Shift 移动 64px，Home 键回到默认位置。
- **复位**：移动过位置后卡片上出现“回到原位置”按钮。
- **底部弹出面板（手机）**：打开时页面不能滚动，焦点在关闭按钮上，Tab 在面板内循环。点击遮罩、关闭按钮、按 Esc，或在顶部拖条处下滑 90px 以上都会关闭。切换页面时自动关闭。

### 7.4 本机记忆

状态保存在 `localStorage` 的 `eom:bulletin` 中：

```json
{ "collapsed": true, "pos": { "right": 20, "top": 72 } }
```

- `collapsed`：用户最后一次选择的展开 / 收起状态。
- `pos`：拖动后的位置，以右边距和上边距记录，窗口缩放时位置仍贴近右侧。复位时删除。
- 读写失败（隐私模式等）时忽略，使用默认值。

### 7.5 无障碍

- 卡片是 `<aside>`，用 `aria-labelledby` 关联标题；手机面板是 `role="dialog"` + `aria-modal="true"`。
- 页眉按钮和胶囊有中日文 `aria-label`，近期有日程时在名称中说明。
- 新闻链接附加读屏文字“（在新标签页打开）/（新しいタブで開く）”，标题按新闻自身语言标注 `lang`。
- 所有动画在减少动效模式下关闭。

### 7.6 SSR 与性能

- 公告栏只在浏览器端挂载（`mounted` 之后才渲染），SSR 输出中没有公告栏，首屏 HTML 不受影响。
- 日期比较、`localStorage`、视口测量都只在浏览器端进行。
- 数据在浏览器空闲时（`requestIdleCallback`，最长 2.5 秒；不支持时延迟 800ms）才请求，不和页面自身的首屏请求竞争。

### 7.7 代码位置

| 文件 | 内容 |
| --- | --- |
| `src/composables/useMiletBulletin.ts` | 数据加载、缓存、最近日程与“近期”判断 |
| `src/components/bulletin/SiteBulletin.vue` | 形态切换、展开收起、拖动、本机记忆、手机面板、向背景层报告位置 |
| `src/components/bulletin/SiteBulletinBody.vue` | NEXT / NEWS 内容，卡片与手机面板共用 |
| `src/views/LayoutApp.vue` | 挂载 `SiteBulletin`，把位置（`@rect`）传给 `SiteStage` |
| `src/components/TWHeader.vue` | 手机端有公告按钮时，标题区左侧留出按钮宽度，保证标题仍然居中 |

## 8. /milet 首屏：专辑封面（f45e4b0、49e52be）

### 8.1 设计思路

原来的首屏是“大标题 + 波浪线”，和其他网站没有区别。新首屏把整个网站当成一张 CD：

- “echoes of milet”是专辑名，侧栏的 10 个菜单是曲目，/milet 是 SIDE A 的 TRACK 02。
- 封套左侧是日本 CD 常见的腰封（帯），竖排写 `hero.lead`（“回响仍未消失”）。
- 封面中央是一圈律动，按侧栏曲目分成 10 段，每段用对应的曲目色。
- 右侧的“曲目信息”在网站主题曲 TRACK 00 和 highlight 里的选曲之间循环。只放选曲会和下方的 music selected 卡片重复，所以加了一首代表网站本身的 TRACK 00。

数据结构没有改动，只是 `hero.sublead` 不再显示：它的意思已经写进 TRACK 00 的简介。

### 8.2 结构与数据来源

| 部分 | 内容 | 数据来源 |
| --- | --- | --- |
| 编目行 | `SIDE A · TRACK 02 ——— EOM-0001` | `getMenuTracks` 中 milet 的面、编号和颜色 |
| 封套 | 腰封、A / B 面说明、环形律动、专辑名（页面唯一的 h1）、`10 tracks · compiled by miles`、FAN ARCHIVE 贴纸 | 腰封用 `hero.lead`；曲目数等于侧栏可见曲目数 |
| 唱片 | TRACK 00 是乐迷手写的 CD-R（“余韵”“for miles ♡”）；选曲是压制 CD，内圈刻目录号和曲名，带曲目色光泽 | 前端内置 / highlight |
| 曲目信息 | 编号与类别、曲名、MILET、简介（最多 3 行）、按钮 | TRACK 00 的文案在 `src/config/miletHero.ts`；选曲用 highlight 的 `badge`、`trackTitle` 或 `title`、`description`、`actionLabel` |
| 曲目编号 | 暂停按钮、`TRACK 00 / 01 …`，点编号可切换 | — |
| TIMELINE | 时间线的第一条，链接到对应页面 | `timeline.items[0]`（按优先级） |
| 底部提示 | `hero.buttonLabel ↓`，点击滚动到 highlight | `hero.buttonLabel`；`hero.scrollLabel` 作为读屏补充 |

曲目与按钮：

- TRACK 00 · INTRO：“余韵 / 余韻”，按钮“读读 Liner Notes / Liner Notes を読む”，跳转 About。
- TRACK 01 起：highlight 中 kind 为 `music` 或 `release` 的条目，按优先级排列。按钮行为和下方 music selected 相同：打开曲目弹窗，找不到曲目时跳转条目链接。
- 用鼠标点封面，等同于点当前曲目的按钮；键盘用户使用右侧的按钮。
- 鼠标悬停在封面或曲目按钮上时，唱片会多滑出一点，提示可以点击。

### 8.3 动效规则

| 状态 | 唱片 | 环形律动 | 自动切换 |
| --- | --- | --- | --- |
| 可见且在播放 | 印刷层 7 秒转一圈（反光层不转） | 按片段数据逐帧绘制 | 片段播完后切到下一首；片段不足 5.2 秒时整段循环到超过 5.2 秒 |
| 点了暂停 | 0.7 秒内减速停下 | 回落到片段的平均形状 | 停止；仍可点编号手动切换 |
| 指针或焦点在曲目信息上 | 照常 | 照常 | 推迟到下一次片段结束，避免正在读的内容被换走 |
| 离开视口、页面隐藏 | 停止 | 停止 | 停止 |
| `prefers-reduced-motion` | 不转 | 静态 SVG | 不自动切换；点编号直接切换，没有动画 |
| SSR、脚本未加载 | 静态 | 静态 SVG | — |

切换一次 1.3 秒：

1. 旧唱片边转边收回封套（前 34%），封套被碰到时轻轻一顿。
2. 新唱片从封套里转着滑出（38% 开始）。
3. 曲目信息先上移淡出，再从下方淡入；曲目编号在 40% 处换色。
4. 律动先回落到旧曲目的平均形状，再过渡到新曲目的平均形状；新唱片出来后从平均形状淡入播放。

canvas 帧率上限：桌面 30fps，手机 20fps。动效等浏览器空闲时才启动（`requestIdleCallback`），不和首屏内容抢资源。

### 8.4 片段可视化数据

环形律动读的是事先分析好的数据，页面不播放音频。

**生成**：管理端（data-admin）「特殊操作 → 首屏律动数据」。在浏览器里选择本地音频，在波形上选取片段（可以按 BPM 和小节数定长度、循环试听），生成后预览环形律动，再下载 `<id>.json`。音频只在浏览器里解码和计算，不会上传。分析方法：

- 统一为 44.1 kHz 单声道，Hann 窗、4096 点 FFT，每秒 20 帧。
- 40 Hz–16 kHz 按对数分成 48 段，每倍频程加 3 dB 补偿高频。
- 以整段的 98% 分位为上限，向下取 42 dB 作为显示范围。
- “起音快、回落慢”平滑后归一化到 0–255。帧以片段内循环取样，首尾可以无缝衔接。

显示范围、高频补偿和平滑系数可以在“高级参数”里调整，参数会写进文件。

**提交**：把下载的文件放进公开端 `src/assets/visual/hero/`，提交并部署，不需要改代码。

- 文件名就是 id。TRACK 00 是 `site-theme.json`，选曲用 highlight 的 id。
- 构建时用 `import.meta.glob` 收集这个目录下的 JSON，输出为带内容哈希的静态文件（如 `/assets/site-theme-<hash>.json`）。替换文件后地址随之变化，不会读到旧缓存。
- 没有数据文件的曲目不发请求，直接使用占位数据。
- 文件缺失、格式不对或请求失败时，同样退回占位数据，不影响首屏。

**格式**：

```json
{
  "id": "us-inside-you",
  "clip": "片段说明",
  "fps": 20,
  "bands": 48,
  "frames": "base64：Uint8Array(帧数 × bands)，每个值 0–255",
  "average": [48 个 0–255 的数，整段平均]
}
```

- 管理端还会写入 `source`（起点、时长、采样率）、`params`（分析参数）和 `version`，便于以后按同样参数重新生成。公开端不读这些字段。
- 频段数不是 48 时，读取时会重采样到 48，保证切换时可以逐段混合。
- 一段 8 秒的片段约 11KB（gzip 后约 7.5KB）。动效在浏览器空闲时启动，这时才一次请求首屏各曲目的数据。
- 带扩展名的路径由 Pages 静态资源直接返回（`functions/[[path]].ts` 的 `isAssetRequest`），不经过 API 白名单和 Worker。

占位数据是确定性的合成节奏：鼓点、军鼓、镲片，加上一条缓慢游走的旋律，再做“起音快、回落慢”的平滑。TRACK 00 为 76 BPM、6.32 秒、偏柔和；选曲按 id 在 92–132 BPM 中取值，长度 4 小节。

绘制规则：

- 48 个频段左右镜像铺满圆周，低频在正上方。
- 柱长 = 片段平均形状 + 围绕平均值的起伏，所以停下来时也看得出是哪首歌。
- 透明度随当前能量变化。

### 8.5 SSR 与性能

- 服务端只输出 TRACK 00 的静态结构。静态环由固定种子生成，服务端与客户端输出一致。
- 删除了原来用 `new Date().getFullYear()` 生成的“{年份} archive”文字。它会让 SSR 结果随时间变化。
- canvas、片段数据和唱片旋转只在客户端启动。旋转使用 Web Animations，由合成线程处理。
- 首屏 HTML 约 17KB（未压缩），其中静态环约 110 根线。

### 8.6 无障碍

- h1 仍然是 “echoes of milet”。
- 暂停按钮满足 WCAG 2.2.2：自动播放超过 5 秒的动态内容必须可以暂停。按钮用 `aria-pressed` 表示状态，标签固定为“暂停动态效果 / 動きを止める”。
- 曲目编号按钮带 `aria-label`（如“TRACK 01 My Voice My Life”）和 `aria-current`。
- 非当前曲目的信息为 `visibility: hidden`，读屏和 Tab 都不会经过。
- 唱片、贴纸和编目行是装饰，设为 `aria-hidden`。
- 自动切换不使用 live region，避免读屏反复播报。

### 8.7 已知情况

- 手机端 Jean 会盖住曲目编号右侧的一部分。Jean 的位置按约定不调整。
- 首屏的 TIMELINE 按优先级取第一条，公告栏的 NEXT 按日期取最近一条，两者可能不同。

### 8.8 代码位置

| 文件 | 内容 |
| --- | --- |
| `src/config/miletHero.ts` | 文案、时长与帧率、片段数据收集（`heroClipSources`）、占位参数 |
| `src/assets/visual/hero/` | 片段数据文件，附 README 说明 |
| `src/composables/miletHeroVisual.ts` | 静态环、片段解析与占位合成、canvas 绘制 |
| `src/composables/useMiletHeroPlayer.ts` | 播放与暂停、可见性、切换动画、减弱动效 |
| `src/components/milet/home/MiletHomeHero.vue` | 首屏结构、唱片、曲目信息、曲目编号 |
| `src/components/milet/home/MiletHomeHeroSleeve.vue` | 封套 |
| `src/views/milet/MiletHomeView.vue` | 传入选曲和时间线第一条，处理选曲按钮 |

### 8.9 修改时注意

- 首屏曲目跟随 highlight：增删 kind 为 `music` 或 `release` 的条目，曲目就随之增减。条目的 `id` 也是律动数据的文件名，修改 `id` 时要同时重命名 `src/assets/visual/hero/` 里的文件。
- TRACK 00 的标题、简介、按钮，腰封和贴纸上的小字，以及暂停按钮的标签，都在 `src/config/miletHero.ts` 的 `miletHeroCopy`，中日文成对修改。
- 侧栏曲目单增删曲目时，封面环的分段数和颜色、编目行的曲目号、`10 tracks` 都会自动跟随，不需要改首屏。
- 唱片和曲目信息的切换由脚本控制，不要给它们另加 CSS animation。组件与播放逻辑通过 `data-hero-*` 属性对接，切换的实现方式和需要保留的属性见《echoes of milet网站.md》第 12.13 节。
- 管理端有一份环形律动的绘制代码用于预览（`src/lib/hero-visual/ring.ts`），修改绘制规则时两边一起改。

## 9. 固定层级一览

以后新增固定定位的元素时，参照下表选择层级：

| 元素 | 层级 | 说明 |
| --- | --- | --- |
| 背景舞台 `SiteStage` | 无（DOM 顺序最前） | 位于所有内容之下 |
| 公告栏悬浮卡片 / 胶囊 | 35 | 在内容之上、Jean 之下 |
| Jean（`mountPetHost`） | 40 | `fixed inset-0` 整层，不接收点击，只有角色本身可以点 |
| 页眉、语言切换、回到顶部 | 50 | |
| 公告栏页眉按钮 | 51 | 叠在页眉上 |
| 手机面板遮罩 / 面板 | 60 / 61 | 最上层 |

## 10. 验证方式

命令：

```bash
npm run type-check
```

```bash
npm run build:ssr
```

```bash
npm run test:seo
```

```bash
npm run test:pet
```

本地 SSR 联调用 `npm run verify:ssr:local:watch`，可以取到真实的时间线和新闻数据。

浏览器检查的尺寸和要点：

| 视口 | 检查点 |
| --- | --- |
| 2560×1440 | 内容区约 1200px 宽且居中；人物使用高清图；公告栏展开在右上角；海报边栏显示 |
| 1920×1080 / 1920×960 | 公告栏展开，海报边栏与公告栏不重叠 |
| 1440 | 公告栏收起为胶囊，不压住内容 |
| 1440 宽页面（Release） | 不显示人物，公告栏为页眉按钮 |
| 1280 / 1024 | 公告栏为页眉按钮；1024 不下载背景照片 |
| 390 / 320 | 页眉左侧公告按钮与汉堡菜单对齐；标题居中；底部面板可打开、可关闭 |

/milet 首屏检查：

| 视口 / 条件 | 检查点 |
| --- | --- |
| 1440 / 1920 / 2560 | 封套在左、曲目信息在右；唱片转动，律动在动；约 6–8 秒后自动切到 TRACK 01 |
| 1024 / 390 / 320 | 上下排列，无横向滚动；手机上 CD-R 只保留大字 |
| ja | 腰封竖排“響きは、まだ消えていない”不溢出 |
| 点暂停 | 唱片减速停下，律动回落后静止，不再自动切换；点编号仍能切换 |
| 滚出视口、切到其他标签页 | 旋转与绘制停止，回来后继续 |
| 减弱动效 | 没有 canvas 和旋转，不自动切换，点编号直接切换 |
| 按钮 | TRACK 00 跳转 About；选曲打开曲目弹窗；底部提示滚到 highlight |

公告栏交互检查：展开 / 收起与刷新后保持、拖动与超出边界时的限制、方向键移动、复位、Esc、焦点去向、切换页面时海报文字更新、手机面板的滚动锁定与解除。各尺寸下控制台不应出现 hydration 警告。

## 11. 跨工程影响

| 工程 | 是否需要修改 | 原因 |
| --- | --- | --- |
| echoes-of-milet | 已修改 | 本文全部内容 |
| data-admin | 新增律动数据工具；文章样式需同步 | 「特殊操作」页新增“首屏律动数据”面板（分支 `feature/hero-visual-clip`），用来生成第 8.4 节的 JSON，只新增文件，不改接口和权限。菜单、背景、公告栏只属于公开端的布局。首屏沿用 `homeV2` 的 hero、highlights、timeline 字段，结构未改；只是 `hero.sublead` 不再显示（目前线上 hero 为空，使用默认文案）。`article-magazine.css` 的字体 token 化（c10f6ac）需要同步到管理端的文章预览，作为后续工作 |
| milet-worker-ts | 不需要 | 公告栏复用现有的时间线、新闻公开接口，没有新增接口、参数或缓存 key；首屏的片段可视化数据是 Pages 静态文件，不经过 Worker；BFF 白名单 `api-proxy.config.json` 也无需改动 |

## 12. 后续工作

- 确定 TRACK 00 和各选曲用哪段音乐，用管理端生成真实片段数据并提交（第 8.4 节）。
- 真实数据就位后，考虑让静态 SVG 环使用 TRACK 00 的平均形状。
- 公告栏服务端聚合接口：一次返回最近日程和最新新闻，替代现在最多 3 页的时间线翻页。
- Jean 快捷菜单（PetQuickMenu）改用曲目色 token。
- 皮肤切换功能，以及剩余写死色值的第二轮迁移（见《design-tokens-and-skins.md》第 5 节）。
- `article-magazine.css` 同步到 data-admin。
- 320px 宽度下 logo 与公告按钮之间只剩约 2px，必要时缩小 logo。
- 背景音频律动可视化：方案讨论中，未实现。
