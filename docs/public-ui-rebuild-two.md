# 公开端界面重构记录（第二轮）

最后更新：2026-12-16

分支：`feature/rebuild-two`

本文记录这一轮公开端（echoes-of-milet）界面优化中已经落地的内容：问题修复、字体与颜色 token、“曲目单”侧栏菜单、背景“舞台”布局、海报边栏、公告栏，/milet 首屏的“专辑封面”，首页向下滚动的曲目单、Liner Notes、On Air 和页脚，周年纪念页，全站操作按钮的形状，About 页，以及这一轮发现的全站问题（页面样式、接口失败时的 hydration、标题字体）。字体和颜色的使用规则写在《design-tokens-and-skins.md》，本文只记录改了什么、为什么这样改、代码在哪里，以及以后修改时要注意的地方。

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
  - 站点标题：思源宋体（中文）/ しっぽり明朝（日文）。最初中文用站酷小薇，因字形问题已换掉，见第 13.4 节。
  - 手写体：霞鹜文楷（中文）/ Klee One（日文），用于首页独白、/milet 首屏导语、why 卡片、Jean 气泡和文章正文。
  - 文章标题与导语：思源宋体 / しっぽり明朝。
- 中日文字体单独打包为 `cjk-fonts.css`，由 SSR 在 `<head>` 中非阻塞加载，全局 CSS 体积不变。构建时去掉 woff 回退，并禁止字体内联。
- `src/assets/article-magazine.css` 的字体部分改用了 token。管理端预览复用这套文章样式，**需要同步到 data-admin**（见第 16 节）。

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

Jean 的快捷菜单（`PetQuickMenu.vue`）也改用曲目色，四个入口和侧栏同一栏目同色：时间线 amber、音乐作品 lavender、演出记录 sky、巡礼 teal（原来巡礼是 amber，和时间线重复）。配置 `PET_QUICK_MENU_ROUTES` 的 `color` 改为 `MenuTrackColor` 类型；组件把它设成 `--track`，边框、编号底色、当前项和键盘焦点环都由它算出，小字同样用 `--track-text`。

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

### 4.6 手机面板的逐条滑入

手机菜单面板每次打开时，曲目从左侧 28px 处逐条滑入，像歌单一条一条印出来；桌面侧栏不播入场动画。

| | 手机菜单面板 | 桌面侧栏 |
| --- | --- | --- |
| 入场 | 每首间隔 45ms，10 首全部依次进入；翻到 B 面前多停 80ms；每首 280ms（`--echo-duration-route`）。最后一首约 0.77 秒停稳 | 无。侧栏是服务端直接输出的首屏内容，原来水合时会先隐藏再滑入，网速慢时出现“出现—消失—再滑入”的闪烁 |
| 动画中点击 | 可以，行在半透明时也能点 | — |
| 减弱动效 | 直接显示 | — |

- 原来的间隔是 26ms，只算到第 7 首，后 4 首同时出现；现在按 `track.index` 计算，不封顶。
- 上一版是间隔 34ms、位移 12px、每首 200ms，同一时间约有 6 行在动，看起来像整块淡入。现在位移大于曲目号那一列，间隔和时长也加长，能看出一首一首进来。
- 开关是 `SideMenuItems` 的 `animateEntrance` 属性，只有 `SideMenuLeft.vue` 里的手机面板传入。间隔和停顿是组件里的 `STAGGER_STEP_MS`、`SIDE_B_PAUSE_MS`。
- 桌面切换页面时，当前曲目下展开或收起“乐章”会让下面的行移动，这时仍有 `menu-stagger-move` 位移过渡，这是原有行为。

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
| 首屏 | 桌面端至少一屏高（最小高度设在外层 `.site-home-first`）；屏幕较矮时标题和间距收紧，仍放不下时首屏整体变高（见第 13.6 节）。推荐入口下方加一行“全部 10 首 · TRACKLIST ↓”，点击平滑滚到曲目单 | SSG | 原有文案 |
| ① Tracklist | CD 背封：左右两条书脊，A / B 两面各 5 首，每首有编号、名称、副标题和一句说明；HOME 显示 NOW PLAYING。底部是编号、曲目数和条码 | SSG | 菜单数据 `getMenuTracks` |
| ② Liner Notes | 横线纸面，左侧引言与两个按钮（读读 Liner Notes → About、反馈 / 资料勘误 → About 的反馈表单），右侧三条说明：非官方、来自公开信息、由 miles 维护 | SSG | `src/config/siteHome.ts`，说法与 About 页一致 |
| ③ On Air | 两张卡片：NEXT 显示最近一条未来日程（大号日期、标题、今天 / N 天后）和之后的两条；NEWS 显示最新 3 条新闻 | 客户端区块 | 与公告栏共用 `useMiletBulletin` |
| ④ 页脚 | 非官方声明、官方入口（官网、FC、Instagram、X）、本站链接（曲目单、关于本站、反馈、切换语言） | SSG，官方入口滚动到附近时更新 | 官方入口与 /milet 同一份 `homeV2` 数据 |


### 9.2 曲目单

- 曲目、颜色、A / B 面、标签直接来自侧栏菜单数据，菜单增删曲目时首页跟着变，首屏提示里的曲目数和背封上的 `10 tracks` 也一样。
- 每首的一句话说明是菜单数据新增的可选属性 `description: [中文, 日文]`（`SideMenueData.ts`）。`getMenuTracks` 会按当前语言取出放在 `MenuTrack.description`，侧栏不使用它。隐藏的曲目（相册等）没有说明。
- 周年一项在纪念月会指向当年的页面（路由带 `year`）。首页是 SSG，构建日和访问日可能不在同一个月，所以首页固定指向档案页 `miletAnniversary`，侧栏仍按当天判断。
- 编号、标签、NOW PLAYING 等小字用 `--track-text`（曲目色与海军蓝调和），和侧栏一致；色条、均衡器等图形用原曲目色。
- 小字和接口文字使用 `--font-accent` / `--font-sans`，`--font-serif` 只用于副标题和说明标题。（最初的站酷小薇在小字号下“本”像“朩”，现在中文已改用思源宋体，见第 13.4 节。）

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
- 首屏在桌面端只设最小高度（`min-h-[100svh]`），不要改回固定高度：文字放不下时，固定高度会让四栏入口压住按钮。改首屏的文字、字号或推荐区高度后，在 1366×768、1440×800、1024×768 的中日文下确认按钮与四栏之间有间距、正文不在页眉下面，并在 1440×900 确认提示仍在一屏内。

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

每张照片是一朵烟花：礼花弹从海平线升起，炸开后照片出现在自己的位置；最后一张之后是终章，金色冠菊（长拖尾慢慢垂下的金雨）配薰衣草色的芯，夜空中用点阵画出周年数字和“HAPPY 7th ANNIVERSARY · milet · 2019 — 2026”，同时屏幕左下和右下各打出一门礼炮纸屑（右侧的位置避开 Jean）。

烟花用两张画布绘制（`fireworksCanvas.ts`），按真实烟花的样子做：

| 效果 | 做法 |
| --- | --- |
| 升空 | 礼花弹从海平线升起，越接近最高点越慢，到顶炸开；途中洒落火星，左右有一点摆动 |
| 球形炸开 | 星点在球面上均匀分布（黄金角螺旋）再投影到屏幕，边缘密、中间疏，不再是一圈等角度的线 |
| 运动 | 每颗星点按“空气阻力 + 重力”的解析式运动：先快速散开、逐渐减速，再慢慢下垂，带一点风 |
| 亮度 | 刚炸开时白热，之后显出颜色；后半段闪烁、渐暗熄灭；颗粒之间叠加发光 |
| 四种照片烟花 | 按顺序轮换：菊（带拖尾、后半段闪烁）、牡丹（亮点、中途变色）、芯入菊（内圈一层不同颜色的芯）、千轮（熄灭处噼啪闪出碎星） |
| 终章 | 冠菊：宽屏 150 颗（手机 100 颗）金色星点、长拖尾，拖尾上闪着碎金，约 3.5 秒垂落；内圈薰衣草色的芯；后半段四处噼啪闪光 |
| 环境 | 炸开瞬间的闪光、照亮附近天空的余光、慢慢散开的淡烟、海面上碎成一串横向光纹的倒影；舞台布局的天空里还有几朵更暗的远处烟花，终章前后各补一发 |

- 两张画布：背景画布在 `.fw-backdrop` 里（照片之下），画远处烟花、天空余光、烟和倒影；前景画布在舞台里（照片之上、终章数字之下），画照片烟花和终章。两张都和整个章节一样大，炸开的星点不会被舞台边缘裁掉。
- 颜色从 `--color-echo-spark-*` 读取，以后换皮肤时跟着变。
- 时钟：画布直接读结束标记 `.fw-end-marker` 的 CSS 动画时间，暂停时和照片显影、终章数字一起停，回来后不会错位。星点位置由时间直接算出，帧率高低不影响形状。
- 像素：前景画布最多 2 倍像素，整张超过约 420 万像素时降低倍率；背景画布 1 倍。

- 状态：`static`（服务端输出、减弱动效、播放结束后）→ `armed`（照片先隐藏，等待开始）→ `playing` → 播完回到 `static`。
- 开始条件：第 4 章是当前章节、内容可见、页面可见、没有减弱动效、不在翻章过程中、至少有一张照片；紧凑布局下还要求照片区进入视口 35% 以上。
- 播放中切到其他标签页、翻走章节或照片区滚出视口时暂停（`animation-play-state`），回来后继续；舞台和紧凑布局互相切换时直接结束。
- 时间：第一发 0.4 秒，每张间隔 0.5 秒，终章在最后一发后 1.4 秒（11 张约 6.8 秒），再过 4.4 秒结束。按钮“✦ 再放一次烟花”随时可以从头重播（减弱动效时不显示）；“是否播放过”记在页面状态里，返回这一页时不会自动再放。
- 星点在开始播放时按实际尺寸生成，随机数全部来自固定种子（mulberry32），每次重播都一样；服务端输出里没有画布和随机内容。
- 照片位置：舞台使用数据里的 `final.x/y/w/r`；紧凑布局自动排成 3 列（超过 12 张时 4 列），分成上下两半，中间留给终章数字。
- 播放结束后，鼠标悬停、键盘聚焦或手指轻点照片，会显示那一天的文字：优先 `caption`；`caption` 是文件名（`.jpg` 等）时改用 `alt`；都没有时显示“这一天还没有留下文字。”。Esc 或点空白处关闭。
- 礼炮纸屑 `AnniversaryConfetti` 是固定定位层，放在 View 里、横向轨道之外（轨道有 transform，固定定位放在里面会失效），层级 35，不接收点击。

### 10.5 档案页：并排的特典碟

不带年份的 `/:lang/milet/anniversary` 是档案页。每一年是一张“特典碟”：CD 盒并排立在一条玻璃层板上，碟片从盒子侧面露出一半，与页头的 `EOM-0001 · BONUS DISC · ARCHIVE` 呼应。

- 封面：从清晨到夜晚的四段天色（对应周年页四章），左上 `BONUS DISC`、右上年份，中间是周年数字和序数后缀，底部 `milet`、`ANNIVERSARY`、`EOM-0001`。盒子左侧是铰链，表面一层塑料反光。
- 碟片：和唱片盒里的碟片共用 `--anniv-disc-sheen`，标签用同一套四段天色。悬停或键盘聚焦时盒子上浮、碟片再滑出一点并转动；减弱动效时直接切到结束状态，没有过渡。
- 最新一年的盒子贴一张金色圆贴纸 `NEW`。
- 每张碟的周年数字：当年记录用记录里的 `anniversaryNo`；其他年份用 `年份 − debutDate 的年份`；没有 `debutDate` 时按最新记录倒推。算出来不大于 0 时封面上不显示数字。
- 排列：每格是“盒子 + 露出的碟片”，格子之间不留缝，层板连成一条；宽屏每格 13.5–17rem 自动换行，手机固定两列。盒子很小（宽度 ≤ 10rem）时封面底部只留 `ANNIVERSARY`。
- 盒子上的文字都是装饰（`aria-hidden`），链接的名称来自下面的“2026 周年记录 / 进入当年的周年页面”。
- 字号用容器查询单位（`cqw`）随盒子大小缩放，旧浏览器退回固定字号。日文标题按词组换行（`word-break: auto-phrase`）。

### 10.6 条数与周年数字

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

### 10.7 SSR、性能与无障碍

- 首屏 HTML 是确定的：没有 `Date.now()`、随机数、时区格式化或视口分支；纸屑、星星、海面反光都用固定种子生成。
- 天空只在舞台布局、内容就绪后挂载；烟花画布和礼炮只在客户端播放时生成，播完即移除。
- 页面隐藏时暂停全部动画；减弱动效时关闭天空过渡、纸屑、光盘转入、唱片转动和烟花，照片直接以最终布局显示。
- 年度回顾的自动轮播有暂停按钮，鼠标停留或键盘聚焦在票根、时间轴上时也会暂停。
- 翻章时焦点移到新章节标题（键盘与按钮翻章）；不可见的章节设为 `inert`。

### 10.8 代码位置

| 文件 | 内容 |
| --- | --- |
| `src/views/milet/MiletAnniversaryView.vue` | 布局切换与放不下时的退回、翻章、烟花状态机、语义变量、共享样式（`.anniv-eyebrow`、`.anniv-heading`、`.anniv-primary`、`.anniv-eq` 等） |
| `src/components/milet/anniversary/anniversaryDisplay.ts` | 章节与时间的对应、标题拆分、日期格式、类别配色、固定种子随机数、星星与反光生成、烟花时间常量 |
| `src/components/milet/anniversary/fireworksCanvas.ts` | 照片烟花的画布绘制：升空、五种烟花、闪光、天空余光、烟、水面倒影 |
| `AnniversarySky.vue` | 舞台布局的共享天空 |
| `AnniversaryIntroSection.vue` / `AnniversaryYearReviewSection.vue` / `AnniversaryReleaseSection.vue` / `AnniversaryPhotoSection.vue` | 四个章节 |
| `AnniversaryConfetti.vue` | 礼炮纸屑 |
| `AnniversaryChapterHeading.vue` / `AnniversaryChapterNav.vue` / `AnniversaryChapterControls.vue` | 标题、曲目单式导航、左右翻页按钮 |
| `AnniversaryArchiveIndex.vue` | 档案页：并排的特典碟（第 10.5 节） |

原来的 `AnniversaryEchoRibbon.vue`（章节之间的回声丝带）已删除，它的作用由天空和导航上的日程线代替。

### 10.9 修改时注意

- 新增章节或调整顺序时，`phaseOfChapter()` 决定章节对应的时间；四种时间以外的章节会沿用夜晚。
- 舞台里新增会变高的内容时，要给它一个上限（像票根和歌曲说明那样），否则只在部分内容下溢出，自动退回也测不到。
- 烟花的时间点集中在 `anniversaryDisplay.ts` 的 `fireworksFirstLaunch`、`fireworksLaunchStep`、`fireworksFinaleTime`，CSS 动画的延迟和画布上每发烟花的时间都由它们算出，不要在样式或画布里另写固定秒数。
- 调整烟花效果改 `fireworksCanvas.ts` 里各种烟花的参数（阻力 `k`、重力 `g`、寿命、拖尾长度），照片位置和发射顺序在 `AnniversaryPhotoSection.vue` 的 `buildShow()`。
- 周年数字和年份来自数据（`anniversaryNo`、`debutDate`），不要写死“7th”或“2019”；条数也不要写死，新增按条数排版的地方要同时考虑 0 条、1 条和很多条。

## 11. 操作按钮：EchoButton

原来站内几乎所有按钮都是全圆角胶囊，主按钮、次按钮、标签、筛选项、Jean 的菜单、logo 都一样，分不出主次；也和后来“专辑”方向的曲目单、CD 盒、票根这些小圆角方形不协调。现在按用途分成几种形状：

| 用途 | 形状 | 例子 |
| --- | --- | --- |
| 主要操作 | 小圆角（6px）+ 左侧一条 5px 曲目色竖条，像 CD 盒的侧标（obi）；跳转类末尾加 →，播放类在前面加 ▶ | 首页“进入”“读读 Liner Notes”、反馈表单提交与确认发送、听歌挑战开始 / 提交 / 分享、周年页主按钮与重新加载 |
| 次要操作（入口区） | 文字 + 曲目色细下划线 + → | 首页“关于本站”“反馈 / 资料勘误” |
| 次要操作（表单、游戏、周年页） | 小圆角描边按钮，需要明确的点击区域 | 确认框“返回修改”、听歌挑战“再来一次 / 回到首页”、周年页“返回周年归档 →”、通用加载失败的“重试” |
| 标签、筛选、切换 | 保持胶囊 | 演出类型标签、新闻话题、News 的“最新 / 按话题”切换、周年页暂停切换 |
| 只有图标的按钮 | 保持圆形 | 汉堡菜单、关闭 ×、回到顶部、/milet 首屏播放 |
| logo、公告栏胶囊、Jean 快捷菜单 | 不变 | |

前三种都用组件 `src/components/interaction/EchoButton.vue`，新增按钮时直接用组件，不再手写颜色和尺寸。

竖条颜色取目标页在菜单里的曲目色：进入 milet 用 rose，关于本站 / 反馈用 sage，听歌挑战用 sky。周年页的按钮本身是藤紫渐变，同色系看不出来，竖条改用周年的金色（`--color-echo-gold`）。

没有换成组件的：Live Archive 的搜索 / 清除 / 加载更多、图库搜索框旁的搜索按钮本来就是小圆角，和输入框保持一致；图库搜索面板的退出、重试和翻页是工具面板里的控件，还带琥珀色的警示状态，仍是手写的 `rounded-control` 描边按钮。

### 11.1 用法

```vue
<EchoButton size="lg" track="rose" icon="arrow" :to="miletLink">进入</EchoButton>
<EchoButton variant="link" size="lg" track="sage" icon="arrow" :to="aboutLink">关于本站</EchoButton>
<EchoButton variant="outline" @click="closeConfirm">返回修改</EchoButton>
<EchoButton type="submit" track="sage" :disabled="isSubmitting" class="w-full sm:w-auto">发送</EchoButton>
```

| 属性 | 取值 | 说明 |
| --- | --- | --- |
| `variant` | `primary`（默认）/ `outline` / `link` | 主按钮 / 描边按钮 / 文字链接 |
| `size` | `md`（默认）/ `lg` | `lg` 高 48px、左右 28px、字号 14px，只给页面里最主要的那个动作：首页首屏、听歌挑战“开始挑战”。`md` 高 44px、左右 22px、字号 13px |
| `track` | 菜单曲目色 `sky` / `rose` / `amber` / `lavender` / `sage` / `teal` | 竖条、文字链接下划线和聚焦环的颜色；不传时为 sky |
| `color` | `navy`（默认）/ `teal` / `lavender`，或对象 | 主按钮底色，见 11.2 |
| `icon` | `arrow` / `play` | `arrow` 在文字后，`play` 在文字前，对读屏隐藏。提交中等状态不想显示时传 `undefined` |
| `to` | 路由 | 有 `to` 时渲染成 RouterLink，否则是 `<button>` |
| `type` | `button`（默认）/ `submit` / `reset` | 只对 `<button>` 有效 |
| `disabled` | 布尔 | 半透明，不能点，悬停不再变化 |

共同规格：圆角 `--radius-control`；字体 `--font-accent`，粗细 600，字距 0.12em；有指针的设备上悬停时，主按钮底色变为 `--color-echo-blue-deep` 并上移 2px，描边按钮边框加深、底色变白并上移 2px，文字链接下划线变为 2px、文字变深湖蓝，箭头前移 3px；键盘聚焦时是 2px 实线、偏移 3px 的聚焦环。

组件对外提供 `focus()`，反馈表单用它在确认框打开、关闭时移动焦点（`ref` 拿到的是组件，不是 `<button>`）。按下时的水波（`v-echo-press`）已经在组件里，调用处不用再加。

### 11.2 底色与自定义颜色

| `color` | 底色 | 悬停 | 白字对比度 |
| --- | --- | --- | --- |
| `navy`（默认） | `--color-echo-navy` | `--color-echo-blue-deep` | 14:1 / 5.4:1 |
| `teal` | `--color-echo-teal-deep` | `--color-echo-teal` | 5.9:1 / 4.6:1 |
| `lavender` | `--color-echo-lavender-button` | `--color-echo-lavender-deep` | 5.9:1 / 6.9:1 |

原来主按钮悬停用的 `--color-echo-blue-strong` 与白字只有 3.6:1，达不到 4.5:1，统一时改成了深湖蓝。

也可以传对象自定义，每一项对应按钮上的一个 CSS 变量：

| 对象字段 | CSS 变量 | 默认 | 说明 |
| --- | --- | --- | --- |
| `fill` | `--btn-fill` | navy | 主按钮底色，可以是颜色或渐变 |
| `hover` | `--btn-fill-hover` | 同 `fill`（不传对象时为深湖蓝） | 主按钮悬停底色 |
| `text` | `--btn-fg` | 白色 | 主按钮文字色 |
| `shadow` | `--btn-shadow` | navy | 主按钮投影色，只能是颜色 |
| `obi` | `--obi-track` | 由 `track` 决定 | 竖条颜色，优先于 `track` |
| `ink` | `--btn-ink` | navy | 描边按钮和文字链接的文字、线条颜色；传了以后文字链接悬停不再变色 |
| `outlineFill` | `--btn-outline-fill` | 72% 白 | 描边按钮底色 |
| `outlineHover` | `--btn-outline-fill-hover` | 白色 | 描边按钮悬停底色 |
| `focus` | `--btn-focus` | 同竖条 | 聚焦环颜色 |

页面自己的样式表也可以直接给按钮设置这些变量。周年页就是这样做的：`MiletAnniversaryView.vue` 里 `.anniv-primary` 设置藤紫渐变、金色竖条，`.anniv-secondary` 把 `--btn-ink` 设为章节时段的 `--anniv-ink`，两者的聚焦环也用 `--anniv-ink`，所以在清晨的浅色和夜晚的深色背景上都看得清。同时传了 `color` 时以 `color` 为准（它写在按钮的行内样式里）。

### 11.3 样式放在哪里

按钮的样式在 `main.css` 的 `@layer components` 里（`.echo-btn`、`.echo-btn--primary` 等），组件文件只有模板和脚本。按钮几乎每个页面都用，放在全局 `index.css` 里，和其他全局样式一起到达，也不受各页面样式表先后的影响。

最初这样放还有一个原因：当时服务端渲染的 HTML 只引用 `index.css`，组件 `<style>` 要等页面的 JS 才加载。第 13.1 节修复后，页面用到的组件样式也会写进 HTML，但按钮的样式仍然留在 `main.css`。

样式里的颜色都写成 `var(--btn-fill, 默认值)` 这样的回退，组件自己只声明内部用的 `--btn-fill-now`，所以页面样式表设置的变量不用和组件比先后。

### 11.4 修改时注意

- 调用处只传布局类（`mt-*`、`w-full`、`max-md:w-full`、`shrink-0` 等）。不要在调用处写颜色、圆角、字号、内边距和边框：Tailwind 工具类在 components 层之后，会盖掉组件的样式，例如 `border` 类会把主按钮左侧的竖条盖掉。
- 自定义白字的底色时，底色与白字的对比度要 ≥ 4.5:1，组件没法检查。
- 在样式表里设置 `--btn-fill` 时，同时设置 `--btn-fill-hover`，否则悬停会变成默认的深湖蓝。
- 周年页第 1 章的按钮外面包了一层 `.anniversary-actions`：翻章时的淡入淡出写在这层上，按钮自己的 `transition` 只管悬停，两者不能写在同一个元素上。
- 次要文字链接和主按钮之间的距离由父容器的 `gap-x-5` 提供，不给链接加外边距，否则手机上换行后会和主按钮左边不齐。
- 新增按钮先按上表判断用途；标签、切换和只有图标的按钮不用这个组件，也不用 `rounded-control`。

### 11.5 统一后看得出的变化

| 位置 | 原来 | 现在 |
| --- | --- | --- |
| 听歌挑战主按钮 | 近黑色（`--color-echo-text`），“开始挑战”高 46px | navy，开始挑战 48px，其余 44px |
| 反馈表单 | slate-800，确认框按钮高 42px | navy，44px |
| 周年页按钮 | 14px，正文字体，聚焦环为淡藤紫 | 13px，强调字体，聚焦环用 `--anniv-ink` |
| Liner Notes 按钮 | 12.5px | 13px |
| 描边按钮 | 边框各处不同（天蓝、灰等） | 统一为 navy 26% 透明度，文字 navy |
| 首页首屏按钮 | 大写、字距 0.18em | 不转大写、字距 0.12em（中日文本来不受大写影响） |
| 主按钮悬停 | 亮蓝 `blue-strong`（3.6:1） | 深湖蓝 `blue-deep`（5.4:1） |

## 12. About 页：Liner Notes 与回函明信片

### 12.1 结构

About 做成 CD 内页的说明书（Liner Notes），反馈表单做成随 CD 附带的回函明信片。页面仍是 SSG。

| 部分 | 锚点 | 内容 |
| --- | --- | --- |
| 页头 | `#about-intro` | 腰封侧标（EOM-0001）、标题 Liner Notes、副标题、导语、署名与修订日期、四节目录 |
| i. 写在前面 | `#about-letter` | 贴着胶带的信纸：几段正文、P.S.、署名 |
| ii. 「echoes」的由来 | `#about-name` | 歌词本样式的分节文字，中间一句放大引用 |
| iii. 制作名单 | `#about-credits` | 职务、虚线引导、名字；外链在新窗口打开 |
| iv. 回函 | `#about-feedback` | 明信片：邮编格、邮票与邮戳，TO / FROM / RE / MESSAGE 四栏，安全验证与提交 |
| 页脚 | — | 版权与固定说明、所用字体 |

目录链接用 `scrollToPageAnchor` 滚动，并替换地址栏的 hash。侧栏菜单的子项和首页“写回函”的链接仍指向 `#about-intro` / `#about-feedback`，这两个锚点保留，不用改。

### 12.2 文案数据

`AboutMedata.ts` 按页面分段重写，中日文各一份（`ABOUT_COPY.zh` / `ABOUT_COPY.jp`）：

| 字段 | 对应 |
| --- | --- |
| `header` | 页头：腰封、编号、标题、导语、署名、目录标题 |
| `sections` | 四节的英文标签和标题 |
| `letter` / `name` / `credits` | 第 i–iii 节的正文 |
| `reply` | 明信片的各栏、快捷主题、安全验证状态、提示和按钮 |
| `confirm` / `toast` | 确认框与寄出后的提示 |
| `fine` | 页脚说明 |
| `validation` | 表单校验提示 |

这些只是页面文案，不经过接口。首页的 About 入口文案在 `src/config/siteHome.ts`，改 About 的标题或说法时一起改。

### 12.3 回函表单

- RE 栏下方有三个快捷主题（资料勘误 / 页面建议 / 打个招呼）：点一下在标题前加上“主题：”，再点一次取消，点另一个则替换前缀。按钮有 `aria-pressed`，点完焦点回到标题输入框。
- 点“寄出前确认”时一次显示所有错误，焦点移到第一个有错的输入框，并通过读屏提示读出。
- 确认框（`role="dialog"`）列出 TO / FROM / RE / MESSAGE。打开时焦点在“返回修改”，Tab 在框内循环，Esc 关闭并把焦点还给提交按钮；打开期间锁定页面滚动，Jean 让位（`usePetOverlay`）。
- 寄出成功后清空表单并显示“已寄出”；失败时关闭确认框、保留已填内容，显示红色提示。
- Turnstile：配置了站点 key 时显示验证区域，状态为加载中、就绪或失败；失败时提示刷新页面，提交会被拦下。没有 key 时（本地开发）不显示验证区域，只在开发环境的控制台提示。
- 隐藏的 honeypot 字段 `#about-website` 被填写时，按验证未通过处理。
- 表单字段、接口地址和提交的数据结构都没有变。

### 12.4 SSG 与布局

- 首屏不依赖当前时间、随机数、视口和本机存储。确认框和提示用 Teleport 渲染，只在客户端挂载后出现。
- Teleport 出去的确认框和提示不在 `.ln` 里面，所以用到的局部变量（`--ln-rule` 等）在 `.ln-overlay`、`.ln-toast` 上再声明一次。
- 宽屏时明信片分两栏：左边是 MESSAGE 横线信纸，右边是地址栏。767px 以下上下排列，顺序为地址栏、正文、验证、提交；腰封侧标改为一行横条，小节标题放不下时英文标签换到下一行。400px 以下缩小邮编格，邮戳压到邮票上，320px 宽时不横向滚动。
- 标题用 `--font-serif`，手写的部分用 `--font-hand`；颜色全部来自 token，错误提示用 `--color-echo-rose`。
- 悬停效果写在 `@media (hover: hover)` 里；减弱动效时去掉过渡和加载旋转。

### 12.5 代码位置

| 文件 | 内容 |
| --- | --- |
| `src/views/AboutMeView.vue` | 页面模板、表单逻辑和样式 |
| `src/composables/lang/AboutMedata.ts` | 中日文文案 |
| `src/config/siteHome.ts` | 首页的 About 入口文案（需同步） |

### 12.6 修改时注意

- 新增一节时，在 `sections` 和页头目录里一起加，锚点用 `about-` 前缀；不要删 `#about-intro` 和 `#about-feedback`。
- 修改表单字段时，要和 Worker 的反馈接口、管理端的反馈列表一起改。
- 不要在 SSG 输出里放与构建配置有关的提示文字（例如“未配置站点 key”），这类提示只写到开发环境的控制台。

## 13. 全站修复：页面样式、接口失败时的 hydration、标题字体、首页首屏

### 13.1 服务端渲染的 HTML 缺少页面样式

现象：SSR / SSG 输出的 HTML 只引用入口的 `index.css`。页面和组件的 `<style>` 被拆成单独的 CSS 文件（如 `AboutMeView-*.css`、`TWHeader-*.css`），要等 JS 加载路由后才插入。关闭 JS 或 JS 较慢时，页眉、菜单和正文先以无样式出现，随后跳动。

处理：

- 客户端构建时，`vite.config.js` 里的插件 `route-styles-manifest` 从 `ssr-manifest.json` 中取出每个 `.vue` 文件对应的 CSS，写成 `dist/route-styles.json`（约 6 KB，不在 `dist/client` 下，不会被发布）。
- `src/server/render.ts` 构建时把这份文件内联进服务端代码。`renderToString` 会收集本次渲染用到的组件，`renderRouteStyleTags` 据此输出 `<link rel="stylesheet">`，放在 `RenderResult.styleTags`。
- 四处 `injectHtml`（`functions/[[path]].ts`、`src/server/runtime.ts`、`scripts/prerender.mjs`、`scripts/verify-ssr-local.mjs`）把 `styleTags` 插在 `</head>` 前，排在 `index.css` 之后，层叠顺序和客户端一致。
- 开发模式和 type-check 时没有这份文件，`styleTags` 为空，行为和以前一样。
- 没有直接内联完整的 `ssr-manifest.json`：它约 6 MB，会让服务端代码从 170 KB 涨到 5.5 MB。

### 13.2 接口失败时的 hydration 不一致

现象：服务端取数据失败时，SSR 输出的是错误提示；客户端 hydrate 时 `error` 初始为空，渲染的是加载中，两边结构不一致，控制台出现 hydration mismatch 和 `insertBefore` / `nextSibling` 错误（Live 列表等）。相册列表还会把失败缓存成空列表，客户端一直显示“暂无相册数据”。

处理：

- `AppState` 新增 `ssrLoadErrors`，按缓存 key 记录服务端的加载错误，随 initial state 传到客户端。
- Live 列表、Live 详情、Live 预览和相册列表的 `error` 从这里初始化，客户端第一次渲染与服务端一致；重新请求开始时删除对应的记录。
- 相册列表失败时不再缓存空列表，显示错误提示和重试。
- 这是公开端客户端的内部状态，接口和数据结构没有变。

### 13.3 未处理的请求错误（“ne”）

现象：Live 详情等页面请求失败时，出现 pageerror `ne`（压缩后的 AxiosError）。

原因：`AxiosUtil.ts` 为合并重复请求创建的 deferred promise，在没有重复请求等待时也会被 reject，成为未处理的 Promise 拒绝。

处理：在 `createDeferredResponse` 里给这个 promise 加一个空的 `catch`。等待它的重复请求仍然拿到同一个错误。拦截器原有的 `console.error` 保持不变。

### 13.4 中文标题字体：站酷小薇改为思源宋体

现象：站酷小薇里“回”显示成实心方块，“本”少一笔（像“朩”）。About 页的“回函”和多处标题受影响。

处理：中文的 `--font-serif` / `--font-display` 改用思源宋体（500 / 700 字重，`cjk-fonts.css` 原本就为文章标题加载了它），移除 `@fontsource/zcool-xiaowei` 依赖。日文仍是しっぽり明朝，手写体不变。拉取这次改动后需要重新执行 `npm install`。

### 13.5 SSG 里的 Turnstile 开发提示

现象：没有配置站点 key 时，About 页 SSG 的 HTML 里会出现给开发者看的提示文字。

处理：没有 key 时不渲染验证区域，只在开发环境输出 `console.warn`。有 key 时，SSG 输出中性的“安全验证加载中…”，客户端加载成功或失败后再切换状态，不会造成 hydration 不一致。

### 13.6 首页首屏：矮屏时四栏入口压住按钮

现象：桌面端窗口高度约 761–850px 时（例如 1366×768、1440×800），首屏底部的四栏推荐入口压住上方的“进入”“关于本站”按钮，最多压住 33px，正文顶端也钻到页眉下面。

原因：首屏是固定的 `100svh` 高，只在高度 ≤760px 时改为自然排列。这一轮首屏正文换成手写体（17px，字更宽、行数更多），推荐区下方又加了 TRACKLIST 提示行，首屏内容实际需要约 880px（日文约 900px），761–880px 之间放不下，居中的正文被推荐区盖住。

处理（`MiletSiteHome.vue`）：

- `.site-home-first` 只设最小高度 `min-h-[100svh]`，首屏 `.site-home-hero` 按内容伸展（`flex-auto`），正文框在其中垂直居中。放得下时仍是一屏高，放不下时首屏整体变高、四栏往下排，任何高度都不会重叠。原来“≤760px 改为自然排列”的一组规则和推荐区上方的渐隐遮罩随之删除。
- 正文框的上下内边距改为 88px / 32px，正文顶端始终在页眉下方，按钮与推荐区之间留出间距。
- 高度 ≤860px 时：标题字号同时受屏幕高度限制（`min(7.8vw, 11.2svh)`），段落行高 28px，段落、按钮和推荐区的间距收紧。中文在 768px 高、日文在 1280 宽以上的 768px 高时，首屏仍完整在一屏内。
- 手机端（<768px）的样式没有改。

## 14. 固定层级一览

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

## 15. 验证方式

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
| 1440×900 / 1920×1080 / 2560×1440 | 首屏是一屏高，“全部 10 首 · TRACKLIST ↓”在首屏内可见，点击滚到曲目单 |
| 1366×768 / 1440×800 / 1280×700 / 1024×768，zh 与 ja | 按钮与四栏入口之间至少 24px，正文顶端在页眉下方；768 高时首屏仍在一屏内（1024 宽的日文只有提示行超出 16px），更矮时首屏变高、四栏往下排 |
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
| 第 4 章 | 烟花播放约 11 秒后类名变为 `is-static`，两张画布移除；悬停或轻点照片显示文字；重播按钮可用 |
| 烟花画布 | 1280×720 与 390 宽逐帧检查升空、四种照片烟花、终章冠菊和倒影；12 张照片 + 第 10 周年同样正常；放映中翻到第 3 章时画布时间停住，回来后继续 |
| 减弱动效 | 没有纸屑和烟花，照片直接显示，没有重播按钮 |
| 播放中切换标签页 | 烟花暂停，回来后从原处继续 |
| 条数变化（测试数据） | 12 张照片 / 5 个作品 / 10 条回顾 / 第 10 周年、各 1 条、全部为空：1280×720 仍是舞台布局，曲目单在栏内滚动，时间轴标签不重叠，终章数字完整 |

操作按钮与菜单检查：

| 视口 / 条件 | 检查点 |
| --- | --- |
| 1440 / 390 / 320，zh 与 ja | 首页主按钮 48px、rose 竖条和 →，“关于本站”是 sage 下划线链接；320 宽时链接换行后与主按钮左对齐；无横向滚动 |
| 关闭 JS 打开首页 | 首屏按钮已经有底色、竖条和下划线（样式在 `index.css` 中） |
| 悬停 / Tab 聚焦 | 主按钮底色变深湖蓝，竖条不变，箭头前移 3px；文字链接变深湖蓝、下划线变粗；聚焦环颜色同竖条 |
| 反馈表单、确认框 | 提交按钮 navy + sage 竖条；确认框打开时焦点在“返回修改”（描边），按 Esc 关闭后焦点回到提交按钮 |
| 听歌挑战、周年页第 1 / 4 章、不存在的年份 | ▶ 开始挑战 48px、sky 竖条；周年页按钮为金色竖条加藤紫渐变，“返回周年归档 →”在夜色里是浅色描边；聚焦环在第 1 章为 navy、第 4 章为浅色；重新加载按钮同样是金色竖条 |
| 接口失败时的“重试” | navy 描边按钮 |
| 手机菜单面板 | 10 首从左侧 28px 处依次滑入，B 面前有停顿，约 0.77 秒全部停稳；动画中点任意一行都能跳转；减弱动效时直接显示 |
| 桌面侧栏 | 水合时没有 `menu-stagger-*` 进场类名，刷新不闪 |

About 页（`/zh/milet/about`、`/ja/milet/about`）与全站修复检查：

| 视口 / 条件 | 检查点 |
| --- | --- |
| 1440 / 1280 | 腰封侧标竖排在左；明信片两栏，MESSAGE 在左、地址栏在右 |
| 390 / 320 | 腰封为一行横条；小节标题过长时英文标签换行；明信片的邮票不超出卡片；无横向滚动 |
| 关闭 JS | 页眉、菜单和 About 页都已经有样式（第 13.1 节） |
| 构建产物 | `dist/client/{zh,ja}/milet/about/index.html` 在 `index.css` 之后引用 `AboutMeView-*.css` 等页面样式；不含与配置有关的提示文字 |
| 空提交 | 三条错误同时出现，焦点在邮箱 |
| 快捷主题 | 添加、替换、取消标题前缀，`aria-pressed` 跟着变 |
| 确认框 | 焦点在“返回修改”，Tab 在框内循环，Esc 关闭后焦点回到提交按钮；打开时页面不能滚动 |
| 寄出成功 / 失败 | 成功时提示并清空表单；失败时提示为红色，已填内容保留 |
| 配置站点 key 后 | SSG 显示“安全验证加载中…”；脚本被拦时变为失败并拦下提交；脚本正常时为就绪，提交带上 token；都没有 hydration 警告 |
| 接口失败时的 SSR（Live 列表、Live 详情、相册） | 没有 hydration 警告和 pageerror；相册显示错误提示和重试，而不是“暂无相册数据” |

公告栏交互检查：展开 / 收起与刷新后保持、拖动与超出边界时的限制、方向键移动、复位、Esc、焦点去向、切换页面时海报文字更新、手机面板的滚动锁定与解除。各尺寸下控制台不应出现 hydration 警告。

## 16. 跨工程影响

| 工程 | 是否需要修改 | 原因 |
| --- | --- | --- |
| echoes-of-milet | 已修改 | 本文全部内容 |
| data-admin | 新增律动数据工具；文章样式需同步 | 「特殊操作」页新增“首屏律动数据”面板（分支 `feature/hero-visual-clip`），用来生成第 8.4 节的 JSON，只新增文件，不改接口和权限。菜单、背景、公告栏只属于公开端的布局；首页曲目单的一句话说明写在公开端的菜单数据里，不经过管理端。首屏沿用 `homeV2` 的 hero、highlights、timeline 字段，结构未改；只是 `hero.sublead` 不再显示（目前线上 hero 为空，使用默认文案）。`article-magazine.css` 的字体 token 化（c10f6ac）需要同步到管理端的文章预览，作为后续工作 |
| 周年纪念页（第 10 节） | 只在公开端修改 | 接口、字段和数量要求都没变，data-admin 与 milet-worker-ts 不需要改。建议在管理端把照片的 `caption` 从文件名改成真实的一句话（目前部分 2026 照片是 `2025-08-30-2.jpg` 这样的值，页面会退回显示 `alt`） |
| 操作按钮与菜单滑入（第 4.6、11 节） | 只在公开端修改 | 新增的 `EchoButton` 和样式都在公开端，没有新增或修改接口、字段、配置；管理端有自己的界面和组件库，不使用这套按钮 |
| About 页与全站修复（第 12、13 节） | 只在公开端修改 | 反馈表单的字段、接口地址和提交的数据结构都没变，Worker 的反馈接口和管理端的反馈列表不受影响；`ssrLoadErrors` 是公开端客户端的内部状态；页面样式的注入只改了公开端的构建和 Pages Function 输出的 HTML（`functions/[[path]].ts` 多注入一段 `styleTags`），不经过 Worker；字体替换只在公开端，管理端没有使用站酷小薇 |
| milet-worker-ts | 不需要 | 公告栏和首页 On Air 复用现有的时间线、新闻公开接口，首页页脚复用 /milet 的 homedata 接口，没有新增接口、参数或缓存 key；首屏的片段可视化数据是 Pages 静态文件，不经过 Worker；BFF 白名单 `api-proxy.config.json` 也无需改动 |

## 17. 后续工作

- 确定 TRACK 00 和各选曲用哪段音乐，用管理端生成真实片段数据并提交（第 8.4 节）。
- 真实数据就位后，考虑让静态 SVG 环使用 TRACK 00 的平均形状。
- 公告栏服务端聚合接口：一次返回最近日程和最新新闻，替代现在最多 3 页的时间线翻页。
- 皮肤切换功能，以及剩余写死色值的第二轮迁移（见《design-tokens-and-skins.md》第 5 节）。
- 模块页头的背景渐变（Timeline、News、Live Archive、Discography、/milet 首屏）目前在各页模板里各写一遍，皮肤切换时收成公共 token。
- `article-magazine.css` 同步到 data-admin。
- 320px 宽度下 logo 与公告按钮之间只剩约 2px，必要时缩小 logo。
- `defaultMiletHomeV2.official` 的日文默认文字是 “milet official site” 和 “miles”，与接口里的“公式サイト / 公式FC”不一致，首页页脚在数据到达前、以及 /milet 读取失败时会显示这组默认值。可以把默认值改成和接口一致。
- 首页页脚为了 4 个官方入口请求整份 homedata，有聚合接口时可以改成只取官方入口。
- 背景音频律动可视化：方案讨论中，未实现。
- 周年页：在管理端把照片 `caption` 填成真实文字。
- 周年页照片：需要看大图时，可以接入现有的 Fancyapps 灯箱（只在客户端加载）。
- About 页回函：在 Pages 预览环境用真实的 Turnstile 站点 key 走一遍寄出流程（本地只用模拟脚本验证了加载中、就绪、失败三种状态）。
