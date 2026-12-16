# 公开端界面重构记录（第二轮）

最后更新：2026-12-16

分支：`feature/rebuild-two`

本文记录这一轮公开端（echoes-of-milet）界面优化中已经落地的内容：问题修复、字体与颜色 token、“曲目单”侧栏菜单、背景“舞台”布局、海报边栏、公告栏，/milet 首屏的“专辑封面”，以及首页向下滚动的曲目单、Liner Notes、On Air 和页脚。字体和颜色的使用规则写在《design-tokens-and-skins.md》，本文只记录改了什么、为什么这样改、代码在哪里，以及以后修改时要注意的地方。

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
| `c2b20fc` | 首页向下延伸：曲目单（含真实条码）、Liner Notes、On Air 与页脚 |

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
- `src/assets/article-magazine.css` 的字体部分改用了 token。管理端预览复用这套文章样式，**需要同步到 data-admin**（见第 13 节）。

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
| `src/composables/useMiletBulletin.ts` | 数据加载、缓存、最近日程与“近期”判断；首页 On Air 共用（第 9.4 节） |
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
| 背景 | 与 Timeline、News、Live Archive、Discography 的页头相同：只有顶部两角圆角，右上角一团浅天蓝光，整体铺一层几乎透明的浅色，向下淡到白；底部一条两端淡出的细线，与顶部编目行一上一下 | — |

曲目与按钮：

- TRACK 00 · INTRO：“余韵 / 余韻”，按钮“读读 Liner Notes / Liner Notes を読む”，跳转 About。
- TRACK 01 起：highlight 中 kind 为 `music` 或 `release` 的条目，按优先级排列。按钮行为和下方 music selected 相同：打开曲目弹窗，找不到曲目时跳转条目链接。
- 用鼠标点封面，等同于点当前曲目的按钮；键盘用户使用右侧的按钮。
- 鼠标悬停在封面或曲目按钮上时，唱片会多滑出一点，提示可以点击。

背景原来是一整块不透明的天蓝渐变，四角圆角，越往下越深，和下方没有底色的各段之间有明显的切口，也和其他模块的页头不一致。现在改用其他模块页头的写法（见上表），首屏和下方内容之间看不出交界。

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
- 首屏背景的渐变和 Timeline、News、Live Archive 页头是同一套数值，写在各自模板的 Tailwind 类里。调整其中一处时其他页一起改；以后做皮肤切换时，可以把它收成一个公共 token。

## 9. 首页：向下滚动的曲目单、Liner Notes 与 On Air（c2b20fc）

首页原来只有一屏：主旨、两个按钮和 4 个推荐入口，10 个栏目里只有 4 个能直接进入，也没有页脚。这次保留首屏不变，在下面接上可以继续滚动的内容，按“专辑”的说法排列：背封上的曲目单（PART 1）、小册子里的 Liner Notes（PART 2）、电台式的最近更新（PART 3），最后是页脚。

### 9.1 结构

| 顺序 | 内容 | 渲染 | 数据来源 |
| --- | --- | --- | --- |
| 首屏 | 不变。桌面端仍是一屏高，只把固定高度从 `<main>` 移到外层 `.site-home-first`；推荐入口下方加一行“全部 10 首 · TRACKLIST ↓”，点击平滑滚到曲目单 | SSG | 原有文案 |
| ① Tracklist | CD 背封：左右两条书脊，A / B 两面各 5 首，每首有编号、名称、副标题和一句说明；HOME 显示 NOW PLAYING。底部是编号、曲目数和条码 | SSG | 菜单数据 `getMenuTracks` |
| ② Liner Notes | 横线纸面，左侧引言与两个按钮（读读 Liner Notes → About、反馈 / 资料勘误 → About 的反馈表单），右侧三条说明：非官方、来自公开信息、由 miles 维护 | SSG | `src/config/siteHome.ts`，说法与 About 页一致 |
| ③ On Air | 两张卡片：NEXT 显示最近一条未来日程（大号日期、标题、今天 / N 天后）和之后的两条；NEWS 显示最新 3 条新闻 | 客户端区块 | 与公告栏共用 `useMiletBulletin` |
| ④ 页脚 | 非官方声明、官方入口（官网、FC、Instagram、X）、本站链接（曲目单、关于本站、反馈、切换语言） | SSG，官方入口滚动到附近时更新 | 官方入口与 /milet 同一份 `homeV2` 数据 |


### 9.2 曲目单

- 曲目、颜色、A / B 面、标签直接来自侧栏菜单数据，菜单增删曲目时首页跟着变，首屏提示里的曲目数和背封上的 `10 tracks` 也一样。
- 每首的一句话说明是菜单数据新增的可选属性 `description: [中文, 日文]`（`SideMenueData.ts`）。`getMenuTracks` 会按当前语言取出放在 `MenuTrack.description`，侧栏不使用它。隐藏的曲目（相册等）没有说明。
- 周年一项在纪念月会指向当年的页面（路由带 `year`）。首页是 SSG，构建日和访问日可能不在同一个月，所以首页固定指向档案页 `miletAnniversary`，侧栏仍按当天判断。
- 编号、标签、NOW PLAYING 等小字用 `--track-text`（曲目色与海军蓝调和），和侧栏一致；色条、均衡器等图形用原曲目色。
- 小字和接口文字使用 `--font-accent` / `--font-sans`。`--font-serif` 里的站酷小薇在小字号下“本”像“朩”，只用于 17px 以上的副标题和说明标题。

### 9.3 条码

背封右下角是真实的 Code 128 条码（B 字符集），扫码读出的是站点地址 `https://miles-dml.org`，条码下方印同样的文字。

- 编码在 `src/composables/code128.ts`，纯函数，服务端和浏览器结果一致，不需要依赖。内容取自 `getSiteOrigin()`：构建产物里是正式域名，本地开发时是 `localhost`。
- SVG 按 1 模块 = 1px 绘制，`shape-rendering="crispEdges"`。`https://miles-dml.org` 为 266 个模块。
- 两侧 10 模块的静区不画进 SVG，桌面端由 `.tl-barcode` 的左右内边距提供；手机上条码单独占一行并伸进卡片内边距，320px 宽也能不缩放地放下（卡片内宽 278px）。比 320px 更窄时才等比缩小。
- 已用 ZXing 在真实页面截图上验证：1440 / 1920 / 2560 / 1024 / 390 / 320 宽，像素比 1、2、3 倍都能读出正确内容。
- 修改站点地址、条码高度或卡片内边距后，重新做一次扫码检查。

### 9.4 On Air

- 只在浏览器端加载：`IntersectionObserver` 观察整段，距视口 300px 以内时才请求，请求一次后停止观察。没有 `IntersectionObserver` 时挂载后直接请求。
- 数据与右侧公告栏共用 `useMiletBulletin`（内存缓存 10 分钟，并发请求合并）。这次给它加了两项：保留最近 3 条未来日程（`upcoming`，公告栏仍只用第一条），以及距今天的天数 `nextInDays`。
- SSG 输出两张卡片的外框、“正在读取…”和去时间线 / 新闻页的链接。组件挂载前一律按未加载渲染（`mounted && status === 'ready'` 才显示数据），即使站内跳转时数据已经缓存，服务端和客户端首帧也一致。
- 读取失败时显示“暂时读不到…”，并保留两个链接；某一类数据为空时显示“暂时没有…”。
- 卡片有最小高度（桌面 22rem、手机 15rem），数据在进入视口前就开始加载，页面下方的跳动基本发生在视口外。
- “今天 / N 天后”依赖访问者当天的日期，只在浏览器端计算。

### 9.5 页脚

- 官方入口用 /milet 的同一份数据：`officialViewSection(buildMiletHomeV2Data(appState.miletHomeData || {}, lang), lang)`。SSG 中 `miletHomeData` 为空，输出的是 `defaultMiletHomeV2.official` 的默认入口。
- 页脚距视口 300px 以内时请求一次 `/api/milet/homedata`，结果写入 `appState.miletHomeData` 和 `miletHomeDataFetchedAt`，入口文字换成接口里的配置（例如中文默认“milet 官方网站”换成接口的“官方网站”）。5 分钟内已有数据时不再请求，之后进入 /milet 也直接使用这份数据。取数据的函数 `resolveMiletHomePayload` 从 `MiletHomeView.vue` 移到了 `miletHomeV2.ts`，两处共用。
- Instagram、X 显示为 `@账号名`，取链接路径的第一段；官网和 FC 显示域名。
- 首页顶栏没有语言菜单，所以页脚的本站链接里放了语言切换。点击时和 `LanguageSelect` 一样先 `$toggleLang`，再替换路由里的语言；不执行脚本时链接本身指向另一种语言的首页。
- “曲目单”链接平滑滚到 `#tracklist`，不改地址栏。
- 手机端页脚底部多留 72px，给右下角的 Jean 留位置。新内容都没有加 `data-pet-avoid`，Jean 的行为不变。

### 9.6 SSR 与性能

- SSG 构建时不请求任何接口。曲目单、Liner Notes 和页脚都是仓库里的静态内容，最近更新和官方入口的接口数据都在浏览器端、滚动到附近时才取。
- 首屏 HTML 里没有 `Date.now()`、随机数、时区格式化或视口相关的分支。周年链接和条码都是确定的。
- 首次打开首页时不发出任何 API 请求，滚到下方才会有时间线、新闻和 homedata 三个请求。

### 9.7 代码位置

| 文件 | 内容 |
| --- | --- |
| `src/views/MiletSiteHome.vue` | 首屏外层、首屏提示、挂载下面四段 |
| `src/components/site-home/SiteHomeSectionHead.vue` | 每段开头的 PART 编号行、大标题与引言 |
| `src/components/site-home/SiteHomeTracklist.vue` | 曲目单、书脊、条码 |
| `src/components/site-home/SiteHomeLinerNotes.vue` | Liner Notes |
| `src/components/site-home/SiteHomeOnAir.vue` | On Air 客户端区块 |
| `src/components/site-home/SiteHomeFooter.vue` | 页脚、官方入口懒加载、语言切换 |
| `src/config/siteHome.ts` | 以上各段的中日文文案 |
| `src/composables/code128.ts` | Code 128 B 编码 |
| `src/composables/SideMenueData.ts` | 曲目的一句话说明 `description` |

### 9.8 修改时注意

- 曲目说明改 `SideMenueData.ts` 里对应曲目的 `description`，中日文成对修改；其余文案改 `src/config/siteHome.ts`。
- Liner Notes 的三条说明和页脚声明沿用 About 页（`AboutMedata.ts`）的说法，About 改了立场类的文字时这里一起改。
- 官方入口不要在首页另写一份，改 /milet 的 `homeV2.official`（或管理端的对应配置）即可两处同步。
- 首屏提示在桌面端占在一屏之内，增大首屏推荐区的高度时，在 1440×900 和 1024×768 确认首屏仍是一屏高、提示仍可见。

## 10. 周年纪念页：从清晨到夜晚的四章

路由 `/:lang/milet/anniversary/:year`。整页当成一张“周年特典碟”（编号 EOM-0001 · BONUS DISC），四个章节按一天的时间走：清晨的问候、白天的年度回顾、黄昏的歌曲、夜晚的照片烟花。接口和数据结构没有改动，字段说明见《milet-anniversary-data-contract.md》。

### 10.1 时间与配色

| 章节 | `data-time` | 天空 | 主要内容 |
| --- | --- | --- | --- |
| 1 问候 `greeting` | `dawn` | 淡紫到浅粉，月亮未落，太阳在左下刚升起，带三道光 | 大标题、正文、手写便签、周年光盘 |
| 2 年度回顾 `year` | `day` | 晴空蓝，太阳在右上 | 纪念票根、一年十二个月的时间轴 |
| 3 歌曲 `songs` | `dusk` | 蓝紫到珊瑚、杏黄，太阳一半落进海平线，出现第一批星 | 唱片盒与唱片、曲目单 |
| 4 照片 `photos` | `night` | 深蓝夜空、星星、海面反光 | 照片烟花、礼炮纸屑、终章数字 |

- 颜色全部来自 `tokens.css` 新增的四组 `--color-echo-{dawn,day,dusk,night}-*`、薰衣草色 `--color-echo-lavender-*` 和烟花色 `--color-echo-spark-*`，另外新增了 `--font-mono`。
- 页面样式只使用语义变量（`--anniv-ink`、`--anniv-body`、`--anniv-surface`、`--anniv-nav-*`、`--anniv-control-*` 等）。`MiletAnniversaryView.vue` 先写一套清晨的值，再按 `[data-time='day'|'dusk'|'night']` 覆盖。以后做皮肤切换，只需要换这几组变量。
- `<main data-time>` 跟随当前章节，控制天空、章节导航、左上角站名胶囊和左右翻页按钮；每个章节根元素有固定的 `data-time`，控制自己内容的颜色。所以手机上从上往下滚时，每一段的颜色都正确。

### 10.2 两种布局

| 布局 | 条件 | 表现 |
| --- | --- | --- |
| 舞台（stage） | 宽度 ≥ 768、高度 > 640，且不是又矮又宽的横屏 | 四章横向排列，滚轮、方向键、左右按钮翻章；`AnniversarySky` 画一层共享天空，四层渐变交叉淡入（650ms），同一个太阳沿弧线移动，海面在 90.6% 以下 |
| 紧凑（compact） | 其他尺寸，或舞台放不下时 | 四章上下排列、正常滚动；每章自己画渐变，首尾相接，照片章的夜空画在 `.fw-backdrop` 里 |

- 服务端首屏按紧凑布局输出，客户端挂载后再切到舞台，避免首屏依赖视口。
- **舞台放不下时自动退回紧凑**：每次内容、语言或年份变化后，逐章比较 `.mobile-slide-shell` 的高度和可用高度。任何一章溢出就退回紧凑，并记住当时的视口；之后只有视口变大才重新尝试舞台。
- 为了让测量可靠，舞台里会变化的内容都有固定的上限：年度回顾的票根按最长的一条留出高度（隐藏的占位副本，`aria-hidden`），自动轮播时版面不跳；歌曲章的文字和曲目单同在左栏 `.songs-side`，左栏最高一屏，作品多时曲目单在栏内滚动，当前作品的说明也限高、在说明内部滚动，两处都有底部渐隐。曲目单和说明带 `data-scroll-region`，滚轮和方向键不会误翻章；切换作品时把当前曲目滚到可见处。
- 用真实 2026 数据实测：1024×768、1280×720、1366×768、1440×900、1920×1080、2560×1440 的中日文都保持舞台布局；更矮的屏幕走紧凑布局。

### 10.3 四章的版式

- **问候**：左侧 `milet` 斜体大字和标题、正文、手写便签（胶带、横线纸，略微倾斜）和“打开这一年的回声 →”按钮；右侧是周年光盘：彩虹光泽、细纹、环形小字（milet · 7th ANNIVERSARY · 年份 · BONUS DISC · EOM-0001），中间是薰衣草色标签和周年数字。进入时光盘转入，撒下一次纸屑（固定种子，只落一次）。
- **年度回顾**：票根左边是日期和类别标签，右边是标题和正文，底部有“01 / 06”计数、进度条和暂停按钮。标签颜色按 `label` 关键字分四类：休止（薰衣草）、演出（玫瑰）、回归与发布（金）、其他（天蓝）。舞台布局下方是从第一个节点所在月开始、至少 12 个月的时间轴，日期用 UTC 计算；紧凑布局换成日期 + 标题的列表。屏幕宽度 ≤ 520px 时，票根横放在正文上方。
- **歌曲**：右侧唱片盒，盒子上是封面，唱片从盒子侧面露出、播放时转动；切换作品时唱片滑出再换。左侧是曲目单，当前作品显示说明和律动小图标。
- **照片**：见下一节。
- 章节标题由 `AnniversaryChapterHeading` 拆分：`2025-2026：重逢与新生` 拆成年份行加标题，`歌曲篇：那些陪伴我们的旋律` 拆成小标题加标题；冒号作为屏幕阅读器可读的分隔符保留。标题统一使用等高数字，日文用 `word-break: auto-phrase` 按词组换行。
- 章节导航改成曲目单样式：编号、名称，当前章节带律动图标；下方一条从清晨到夜晚的渐变线，太阳圆点停在当前章节，最后一章变成星星。

### 10.4 照片烟花

每张照片是一朵烟花：先升起一道光，炸开后照片出现在自己的位置；最后一张之后是终章，金色和薰衣草色的环形烟花、垂柳、海面反光，夜空中用点阵画出周年数字和“HAPPY 7th ANNIVERSARY · milet · 2019 — 2026”，同时屏幕左下和右下各打出一门礼炮纸屑（右侧的位置避开 Jean）。

- 状态：`static`（服务端输出、减弱动效、播放结束后）→ `armed`（照片先隐藏，等待开始）→ `playing` → 播完回到 `static`。
- 开始条件：第 4 章是当前章节、内容可见、页面可见、没有减弱动效、不在翻章过程中、至少有一张照片；紧凑布局下还要求照片区进入视口 35% 以上。
- 播放中切到其他标签页、翻走章节或照片区滚出视口时暂停（`animation-play-state`），回来后继续；舞台和紧凑布局互相切换时直接结束。
- 时间：第一发 0.4 秒，每张间隔 0.5 秒，终章在最后一发后 1.4 秒（11 张约 6.8 秒），再过 4.4 秒结束。按钮“✦ 再放一次烟花”随时可以从头重播（减弱动效时不显示）；“是否播放过”记在页面状态里，返回这一页时不会自动再放。
- 粒子在开始播放时按实际尺寸生成，随机数全部来自固定种子（mulberry32），服务端输出里没有随机内容。
- 照片位置：舞台使用数据里的 `final.x/y/w/r`；紧凑布局自动排成 3 列（超过 12 张时 4 列），分成上下两半，中间留给终章数字。
- 播放结束后，鼠标悬停、键盘聚焦或手指轻点照片，会显示那一天的文字：优先 `caption`；`caption` 是文件名（`.jpg` 等）时改用 `alt`；都没有时显示“这一天还没有留下文字。”。Esc 或点空白处关闭。
- 礼炮纸屑 `AnniversaryConfetti` 是固定定位层，放在 View 里、横向轨道之外（轨道有 transform，固定定位放在里面会失效），层级 35，不接收点击。

### 10.5 条数与周年数字

管理端的条数不固定（照片最多 12 张，年度回顾和作品条数不定），页面不写死任何条数：

| 数据 | 处理 |
| --- | --- |
| `timeline` | 计数“01 / N”、进度、时间轴节点都按实际条数；时间轴至少 12 个月，日期跨度更长时自动变长；日期挨得近的节点至少相隔 2.4%，日期标签放不下就换到上一排。只有 1 条时不自动轮播，也不显示进度条和暂停按钮 |
| `releases` | 曲目单按条数生成，舞台布局下放不下时在左栏内滚动，不会因为条数多退回纵向布局 |
| `photos` | 烟花发数、终章时间、礼炮时间都由张数算出；舞台用数据里的位置，紧凑布局 3 列（超过 12 张时 4 列） |
| `anniversaryNo` | 光盘标签、环形小字、终章点阵数字和贺词都来自数据；点阵数字的画布随位数变宽，两位数整体缩到 80% |
| 年份 | `debutDate` 的年份 — 当年；没有 `debutDate` 时用 `year - anniversaryNo` |
| 空数据 | 三章各自显示“仍在整理中”，照片为空时不放烟花，只显示终章贺词 |

页面上的 `EOM-0001` 是全站这张“专辑”的编号（侧栏、首页曲目单、/milet 首屏都用它），周年页是它的 BONUS DISC，不是周年序号，所以保持不变。

已用改造过的真实数据验证（三组都在 1280×720 下检查；第一组另查了 1024×768 和 390 宽，第三组另查了 390 宽）：① 12 张照片 + 5 个作品 + 10 条日期扎堆的回顾 + 第 10 周年；② 各 1 条；③ 全部为空。均没有溢出或控制台报错。

### 10.6 SSR、性能与无障碍

- 首屏 HTML 是确定的：没有 `Date.now()`、随机数、时区格式化或视口分支；纸屑、星星、海面反光都用固定种子生成。
- 天空只在舞台布局、内容就绪后挂载；烟花粒子和礼炮只在客户端播放时生成，播完即移除。
- 页面隐藏时暂停全部动画；减弱动效时关闭天空过渡、纸屑、光盘转入、唱片转动和烟花，照片直接以最终布局显示。
- 年度回顾的自动轮播有暂停按钮，鼠标停留或键盘聚焦在票根、时间轴上时也会暂停。
- 翻章时焦点移到新章节标题（键盘与按钮翻章）；不可见的章节设为 `inert`。

### 10.7 代码位置

| 文件 | 内容 |
| --- | --- |
| `src/views/milet/MiletAnniversaryView.vue` | 布局切换与放不下时的退回、翻章、烟花状态机、语义变量、共享样式（`.anniv-eyebrow`、`.anniv-heading`、`.anniv-primary`、`.anniv-eq` 等） |
| `src/components/milet/anniversary/anniversaryDisplay.ts` | 章节与时间的对应、标题拆分、日期格式、类别配色、固定种子随机数、星星与反光生成、烟花时间常量 |
| `AnniversarySky.vue` | 舞台布局的共享天空 |
| `AnniversaryIntroSection.vue` / `AnniversaryYearReviewSection.vue` / `AnniversaryReleaseSection.vue` / `AnniversaryPhotoSection.vue` | 四个章节 |
| `AnniversaryConfetti.vue` | 礼炮纸屑 |
| `AnniversaryChapterHeading.vue` / `AnniversaryChapterNav.vue` / `AnniversaryChapterControls.vue` | 标题、曲目单式导航、左右翻页按钮 |
| `AnniversaryArchiveIndex.vue` | 档案页（年份圆盘与卡片换成同一套配色） |

原来的 `AnniversaryEchoRibbon.vue`（章节之间的回声丝带）已删除，它的作用由天空和导航上的日程线代替。

### 10.8 修改时注意

- 新增章节或调整顺序时，`phaseOfChapter()` 决定章节对应的时间；四种时间以外的章节会沿用夜晚。
- 舞台里新增会变高的内容时，要给它一个上限（像票根和歌曲说明那样），否则只在部分内容下溢出，自动退回也测不到。
- 烟花的时间点集中在 `anniversaryDisplay.ts` 的 `fireworksFirstLaunch`、`fireworksLaunchStep`、`fireworksFinaleTime`，CSS 动画的延迟由它们算出，不要在样式里另写固定秒数。
- 周年数字和年份来自数据（`anniversaryNo`、`debutDate`），不要写死“7th”或“2019”；条数也不要写死，新增按条数排版的地方要同时考虑 0 条、1 条和很多条。

## 11. 固定层级一览

以后新增固定定位的元素时，参照下表选择层级：

| 元素 | 层级 | 说明 |
| --- | --- | --- |
| 背景舞台 `SiteStage` | 无（DOM 顺序最前） | 位于所有内容之下 |
| 公告栏悬浮卡片 / 胶囊 | 35 | 在内容之上、Jean 之下 |
| 周年页礼炮纸屑 `AnniversaryConfetti` | 35 | 只在照片烟花播放时存在，不接收点击，在 Jean 之下 |
| Jean（`mountPetHost`） | 40 | `fixed inset-0` 整层，不接收点击，只有角色本身可以点 |
| 页眉、语言切换、回到顶部 | 50 | |
| 公告栏页眉按钮 | 51 | 叠在页眉上 |
| 手机面板遮罩 / 面板 | 60 / 61 | 最上层 |

## 12. 验证方式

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

首页（`/zh`、`/ja`）检查：

| 视口 / 条件 | 检查点 |
| --- | --- |
| 1440×900 / 1920×1080 / 2560×1440 / 1024×768 | 首屏仍是一屏高，“全部 10 首 · TRACKLIST ↓”在首屏内可见，点击滚到曲目单 |
| 390 / 320 | 书脊隐藏，A / B 面上下排列；条码单独一行，宽 266px 不缩放；无横向滚动 |
| 刚打开时 | 没有任何 `/api/` 请求；On Air 显示“正在读取…”，页脚是默认官方入口 |
| 滚到 On Air / 页脚 | 请求时间线、新闻和 homedata 各一次；日程、新闻、“今天 / N 天后”出现；官方入口换成接口文字 |
| 构建产物 | `dist/client/{zh,ja}/index.html` 含四段内容，周年链接是 `/{lang}/milet/anniversary`，条码有 73 个 `<rect>` |
| 条码 | 截图用 ZXing 等工具解码，结果是 `https://miles-dml.org` |
| 页脚切换语言 | 地址、`<html lang>`、全部文案和链接切换，不重复请求 |
| 从 /milet 站内进入首页 | 官方入口直接是接口文字，不再请求 homedata |

周年纪念页（`/zh/milet/anniversary/2026`、`/ja/...`）检查：

| 视口 / 条件 | 检查点 |
| --- | --- |
| 1024×768 / 1280×720 / 1366×768 / 1440×900 / 1920×1080 / 2560×1440 | 舞台布局；翻章时 `data-time` 依次为 dawn → day → dusk → night，太阳位置与天空跟着变；无横向滚动 |
| 日文 1280×720 | 选中第 2 首作品后整章仍在一屏内，说明在内部滚动；滚轮停在说明上不会翻章 |
| 390 / 320 | 紧凑布局，四段渐变首尾相接；照片区进入视口后开始烟花，结束后照片停在三列网格；无横向滚动 |
| 第 4 章 | 烟花播放约 11 秒后类名变为 `is-static`；悬停或轻点照片显示文字；重播按钮可用 |
| 减弱动效 | 没有纸屑和烟花，照片直接显示，没有重播按钮 |
| 播放中切换标签页 | 烟花暂停，回来后从原处继续 |
| 条数变化（测试数据） | 12 张照片 / 5 个作品 / 10 条回顾 / 第 10 周年、各 1 条、全部为空：1280×720 仍是舞台布局，曲目单在栏内滚动，时间轴标签不重叠，终章数字完整 |

公告栏交互检查：展开 / 收起与刷新后保持、拖动与超出边界时的限制、方向键移动、复位、Esc、焦点去向、切换页面时海报文字更新、手机面板的滚动锁定与解除。各尺寸下控制台不应出现 hydration 警告。

## 13. 跨工程影响

| 工程 | 是否需要修改 | 原因 |
| --- | --- | --- |
| echoes-of-milet | 已修改 | 本文全部内容 |
| data-admin | 新增律动数据工具；文章样式需同步 | 「特殊操作」页新增“首屏律动数据”面板（分支 `feature/hero-visual-clip`），用来生成第 8.4 节的 JSON，只新增文件，不改接口和权限。菜单、背景、公告栏只属于公开端的布局；首页曲目单的一句话说明写在公开端的菜单数据里，不经过管理端。首屏沿用 `homeV2` 的 hero、highlights、timeline 字段，结构未改；只是 `hero.sublead` 不再显示（目前线上 hero 为空，使用默认文案）。`article-magazine.css` 的字体 token 化（c10f6ac）需要同步到管理端的文章预览，作为后续工作 |
| 周年纪念页（第 10 节） | 只在公开端修改 | 接口、字段和数量要求都没变，data-admin 与 milet-worker-ts 不需要改。建议在管理端把照片的 `caption` 从文件名改成真实的一句话（目前部分 2026 照片是 `2025-08-30-2.jpg` 这样的值，页面会退回显示 `alt`） |
| milet-worker-ts | 不需要 | 公告栏和首页 On Air 复用现有的时间线、新闻公开接口，首页页脚复用 /milet 的 homedata 接口，没有新增接口、参数或缓存 key；首屏的片段可视化数据是 Pages 静态文件，不经过 Worker；BFF 白名单 `api-proxy.config.json` 也无需改动 |

## 14. 后续工作

- 确定 TRACK 00 和各选曲用哪段音乐，用管理端生成真实片段数据并提交（第 8.4 节）。
- 真实数据就位后，考虑让静态 SVG 环使用 TRACK 00 的平均形状。
- 公告栏服务端聚合接口：一次返回最近日程和最新新闻，替代现在最多 3 页的时间线翻页。
- Jean 快捷菜单（PetQuickMenu）改用曲目色 token。
- 皮肤切换功能，以及剩余写死色值的第二轮迁移（见《design-tokens-and-skins.md》第 5 节）。
- 模块页头的背景渐变（Timeline、News、Live Archive、Discography、/milet 首屏）目前在各页模板里各写一遍，皮肤切换时收成公共 token。
- `article-magazine.css` 同步到 data-admin。
- 320px 宽度下 logo 与公告按钮之间只剩约 2px，必要时缩小 logo。
- `defaultMiletHomeV2.official` 的日文默认文字是 “milet official site” 和 “miles”，与接口里的“公式サイト / 公式FC”不一致，首页页脚在数据到达前、以及 /milet 读取失败时会显示这组默认值。可以把默认值改成和接口一致。
- 首页页脚为了 4 个官方入口请求整份 homedata，有聚合接口时可以改成只取官方入口。
- 背景音频律动可视化：方案讨论中，未实现。
- 周年页：在管理端把照片 `caption` 填成真实文字。
- 周年页档案页：可以把每一年做成并排的 CD 盒，与“特典碟”的说法呼应。
- 周年页照片：需要看大图时，可以接入现有的 Fancyapps 灯箱（只在客户端加载）。
