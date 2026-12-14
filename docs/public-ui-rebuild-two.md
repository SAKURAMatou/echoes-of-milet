# 公开端界面重构记录（第二轮）

最后更新：2026-12-14

分支：`feature/rebuild-two`

本文记录这一轮公开端（echoes-of-milet）界面优化中已经落地的内容：问题修复、字体与颜色 token、“曲目单”侧栏菜单、背景“舞台”布局、海报边栏和公告栏。字体和颜色的使用规则写在《design-tokens-and-skins.md》，本文只记录改了什么、为什么这样改、代码在哪里，以及以后修改时要注意的地方。

“背景音频律动可视化”还在讨论阶段，没有实现，不在本文范围。

## 1. 提交一览

| 提交 | 内容 |
| --- | --- |
| `9f3868c` | 修复公开端已发现的显示与 SSR 问题 |
| `a3d99ce` | 统一字体与颜色 token，为皮肤切换打基础 |
| `c10f6ac` | 字体混合方案：网站用手记风格，文章用书页风格 + 手写体正文 |
| `31bc613` | 侧栏菜单改为“曲目单”风格，并重新设计菜单配色 |
| `863db0a` | 背景改为“舞台”布局，新增海报边栏与公告栏 |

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
- `src/assets/article-magazine.css` 的字体部分改用了 token。管理端预览复用这套文章样式，**需要同步到 data-admin**（见第 10 节）。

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

## 8. 固定层级一览

以后新增固定定位的元素时，参照下表选择层级：

| 元素 | 层级 | 说明 |
| --- | --- | --- |
| 背景舞台 `SiteStage` | 无（DOM 顺序最前） | 位于所有内容之下 |
| 公告栏悬浮卡片 / 胶囊 | 35 | 在内容之上、Jean 之下 |
| Jean（`mountPetHost`） | 40 | `fixed inset-0` 整层，不接收点击，只有角色本身可以点 |
| 页眉、语言切换、回到顶部 | 50 | |
| 公告栏页眉按钮 | 51 | 叠在页眉上 |
| 手机面板遮罩 / 面板 | 60 / 61 | 最上层 |

## 9. 验证方式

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

交互检查：展开 / 收起与刷新后保持、拖动与超出边界时的限制、方向键移动、复位、Esc、焦点去向、切换页面时海报文字更新、手机面板的滚动锁定与解除。各尺寸下控制台不应出现 hydration 警告。

## 10. 跨工程影响

| 工程 | 是否需要修改 | 原因 |
| --- | --- | --- |
| echoes-of-milet | 已修改 | 本文全部内容 |
| data-admin | 暂不需要；文章样式需同步 | 菜单、背景、公告栏只属于公开端的布局。`article-magazine.css` 的字体 token 化（c10f6ac）需要同步到管理端的文章预览，作为后续工作 |
| milet-worker-ts | 不需要 | 公告栏复用现有的时间线、新闻公开接口，没有新增接口、参数或缓存 key；BFF 白名单 `api-proxy.config.json` 也无需改动 |

## 11. 后续工作

- 公告栏服务端聚合接口：一次返回最近日程和最新新闻，替代现在最多 3 页的时间线翻页。
- Jean 快捷菜单（PetQuickMenu）改用曲目色 token。
- 皮肤切换功能，以及剩余写死色值的第二轮迁移（见《design-tokens-and-skins.md》第 5 节）。
- `article-magazine.css` 同步到 data-admin。
- 320px 宽度下 logo 与公告按钮之间只剩约 2px，必要时缩小 logo。
- 背景音频律动可视化：方案讨论中，未实现。
