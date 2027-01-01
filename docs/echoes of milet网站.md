# Echoes of milet 网站功能文档

最后更新：2026-12-16

## 1. 项目概要

Echoes of milet 是围绕 milet 内容整理、展示和互动体验构建的网站系统。系统基于 Cloudflare 平台运行，主要使用 Cloudflare Pages、Pages Functions、Workers、D1、R2、KV、Workers AI、Workflows、Email Routing/Send Email 等能力。

系统分为三部分：

- 公开端：面向访问用户的数据展示、内容浏览、互动小游戏和 SEO 页面。
- 管理端：面向管理员的数据录入、内容维护、资源上传、缓存清理和系统配置。
- 服务端：Cloudflare Worker API，负责路由、鉴权、来源校验、业务 API、缓存、数据库、文件上传、静态资源代理、异步任务和自动备份。

数据库结构单独维护在《echoes of milet数据库.md》中，本文只记录业务功能、模块边界和系统流程。

## 2. 项目仓库与职责

当前系统由三个主要工程组成：

| 工程 | 路径 | 主要职责 |
| --- | --- | --- |
| 公开端 | `D:\CODE\front\tailwindCSS\echoes of milet` | Vue 公开站点、SSR/SSG/CSR、Pages Functions BFF、SEO、公开页面交互 |
| 管理端 | `D:\CODE\front\tailwindCSS\data-admin` | Vue 管理后台、数据维护、资源上传、富文本编辑、系统配置 |
| 服务端 | `D:\CODE\node\worker\milet-worker-ts` | Worker API、D1/R2/KV/AI/Workflows、权限、安全、缓存、静态资源 |

## 3. 总体架构

```mermaid
flowchart TD
  U["Browser"] --> P["Cloudflare Pages: miles-dml.org"]
  P --> A["Static Assets"]
  P --> R["SSG / SSR Page Rendering"]
  P --> B["Pages Functions BFF"]
  B --> W["Cloudflare Worker API: api.miles-dml.org"]
  W --> D1["D1 Database"]
  W --> KV["KV Cache / Config / Rate Limit"]
  W --> R2M["R2: milet-img"]
  W --> R2B["R2: my-blog"]
  W --> AI["Workers AI"]
  W --> WF["Workflows"]
  W --> EMAIL["Send Email"]
  Admin["Admin Frontend"] --> W
```

公开端优先由 Pages 提供静态资源和页面渲染。公开端浏览器的 `/api/*` 请求不直接访问 Worker，而是先进入 Pages Functions BFF。BFF 只允许转发配置中声明过的 API 路径，并注入 `X-Milet-Source-Token` 之类的来源校验 header。Worker 再执行 CORS、来源校验、管理员鉴权、模块权限和业务处理。

## 4. 公开端

### 4.1 技术栈与渲染模式

公开端使用 Vue 3、Vue Router、Vite、Tailwind CSS。当前采用混合渲染：

| 路由 | 渲染模式 | 说明 |
| --- | --- | --- |
| `/:lang` | SSG | 首页，语言前缀为 `zh` / `ja`；下方“最近更新”为浏览器端区块 |
| `/:lang/milet` | SSR | milet 综合信息页，首屏数据服务端注入 |
| `/:lang/milet/about` | SSG | 关于本站与反馈页面 |
| `/:lang/milet/anniversary` | SSR | 周年入口和归档，依赖当前月份和最新发布数据 |
| `/:lang/milet/pilgrimage` | SSR | 圣地巡礼地图入口，首屏需要 SEO 与地区概要 |
| 其他内容页 | SSR | 时间线、新闻、发布物、相册、Live、文章，首屏数据服务端注入 |
| 互动页与文章预览 | CSR | `/:lang/milet/interactive` 下的页面和文章预览链接 |

渲染入口由 Pages Function 接管。处理顺序为：

1. 静态资源请求直接交给 Pages Assets。
2. `/` 按 Cookie 或 `Accept-Language` 重定向到 `/zh` 或 `/ja`。
3. 短链接和旧无语言前缀路径重定向到标准语言路径。
4. `/api/*` 和 `/other/*` 进入 BFF 白名单转发。
5. SSG 路由优先读取预构建 HTML。
6. 其他页面动态导入 `dist/server/entry-server.js` 进行 SSR。

### 4.2 语言与 URL

公开端 URL 固定使用语言前缀：

- 中文：`/zh/...`
- 日文：`/ja/...`

站内语言选择会影响菜单、文案、SEO 和业务数据展示。旧路径会根据用户语言偏好重定向到带语言前缀的新路径。短链接由 `shortLinks` 配置统一转发，避免散落在页面逻辑中。

### 4.3 页面布局

桌面端基础布局（从左到右：菜单 → 内容 → 背景人物，内容区是视觉中心）：

- 顶部 Header：站点标题、语言切换、公告栏按钮（右侧空间不够放悬浮公告栏时显示）。
- 左侧菜单：“曲目单”风格的模块导航，分 A 面（milet 内容）/ B 面（互动与站点信息），当前页显示播放进度和页内锚点“乐章”。
- 中间主内容：页面业务内容。主面板宽度按断点递增，≥1536px 时随屏宽继续加宽（普通页面最宽 1200px，宽页面最宽 1560px）。
- 右侧背景“舞台”：CSS 渐变墙面 + 只保留右侧人物的裁切照片，人物贴视口右边缘、靠内容一侧渐隐，≥1280px 才加载照片。人物右侧的墙面竖排当前页曲目（海报边栏）。
- 公告栏：右上角悬浮显示站务公告、最近 3 条日程和 30 天内的新闻，有未读公告时入口上有提示点，收起状态下遇到新公告会自动展开一次、10 秒后收起，可展开收起、拖动，状态保存在本机；只在浏览器端渲染。

移动端布局：

- 顶部标题居中。
- 右侧汉堡菜单打开导航，左侧公告栏按钮打开底部弹出面板。
- 语言切换移动到展开菜单中。
- 不显示背景照片。

宽页面模块可设置 `widePage`（目前是 Live Archive、Release、圣地巡礼地图），主面板更宽，背景人物只在超宽屏上显示。

菜单、背景舞台、海报边栏、公告栏、/milet 首屏和首页下方内容的实现细节见《public-ui-rebuild-two.md》；字体与颜色 token 见《design-tokens-and-skins.md》。

### 4.4 首页 `/:lang`

首页是公开站点入口，表达网站的主旨，并提供各模块的直接入口。首屏之下可以继续滚动，整页按“一张专辑”编排：

- 首屏：站点主旨、进入 /milet 与 About 的按钮、4 个推荐入口，以及滚到曲目单的提示。桌面端至少一屏高，屏幕较矮、放不下时首屏整体变高，不会重叠。
- Tracklist（背封）：全部 10 个栏目，分 A / B 两面，每首附一句说明（写在菜单数据 `SideMenueData.ts` 的 `description`）。背封底部是可扫描的 Code 128 条码，内容为站点地址。
- Liner Notes（小册子）：本站的定位，以及非官方、来自公开信息、由 miles 维护三条说明，链接 About 和反馈表单。
- On Air：最近的未来日程（按演出场次和时间线）和最新 3 条新闻，与公告栏共用数据。
- 页脚：非官方声明、官方入口（与 /milet 同一份 `homeV2.official` 数据）、本站链接和语言切换。
- SEO 标题、描述、Open Graph 信息。

首页为 SSG，构建时不请求接口，优先保证加载速度和搜索收录稳定性。需要新鲜数据的 On Air 和官方入口在浏览器端、滚动到附近时才请求（见第 12.14 节）。设计与细节见《public-ui-rebuild-two.md》第 9 节。

### 4.5 MILET 综合页 `/:lang/milet`

MILET 页面是公开端核心介绍页，当前使用 SSR。页面内容包括：

- 首屏“专辑封面”：把网站当成一张 CD，在网站主题曲 TRACK 00 与 highlight 选曲之间轮播，唱片旋转，封面环形律动由片段数据驱动。片段数据在管理端「特殊操作 → 首屏律动数据」中由本地音频生成，下载后放进 `src/assets/visual/hero/` 提交（设计与动效见《public-ui-rebuild-two.md》第 8 节，实现链路见本文第 12.13 节）。
- Why milet 文案区。
- 官方 SNS / 官方站点链接。
- 精选时间线预览。
- Highlight 推荐内容。
- 精选 Gallery。
- Echo Room / CTA 等首页重构后的模块。

SSR 阶段会请求首页数据并注入 initial state，客户端 hydrate 后避免首屏重复请求。

### 4.6 Timeline `/:lang/milet/timeline`

时间线展示 milet 相关事件，支持：

- 分页获取时间线数据。
- 按时间排序展示事件卡片。
- 多语言标题和正文。
- 事件链接跳转，区分站内链接和外部链接。
- 滚动监听当前画面中心 item。

页面使用 SSR：

- 第一页（每种语言 10 条）由服务端取好，两种语言一起写入 initial state，浏览器接手后不再重复请求；后续页滚动到底部时再加载。
- 服务端输出的记录直接可见，不必等脚本运行；浏览器接手后，还在屏幕下方的记录才恢复为滚动到时淡入。
- 页头年份按日本时间计算，避免跨年前后服务端和访客浏览器算出不同的年份。
- 第一页取数失败时显示错误提示并返回 503，浏览器接手后自动重新请求。

管理端维护时间线基础事件和多语言内容，公开端读取公开 API。

### 4.7 Release `/:lang/milet/release`

发布物页面展示专辑、EP、单曲、BD/Live 等音乐发布信息。功能包括：

- 按发行类型分类展示。
- 一个 Release 下包含多个 Edition。
- 一个 Edition 下包含多张 Disc。
- Disc 内展示收录 Track。
- 点击歌曲打开详情弹窗。
- 歌曲详情弹窗展示歌词、歌曲元信息和试听链接。
- 试听链接支持多平台来源，后台可解析、校验和维护。

音乐模型区分 `work`、`track`、`release`、`edition`、`disc`、`disc track`、`lyric`，数据库细节见数据库文档。

### 4.8 Gallery `/:lang/milet/galleryList`

相册页面展示公开图片系列，功能包括：

- 置顶相册和普通相册。
- 第一个置顶入口可作为全部照片入口。
- 相册卡片展示标题、描述、封面、照片数量。
- 相册详情页 `/:lang/milet/galleryDetail/:galleryId` 展示图片列表。
- 图片列表使用懒加载和无限滚动。
- 图片大图查看使用 `@fancyapps/ui`。
- 相册支持公开/非公开区分，非公开相册可被巡礼地点等内部业务复用。
- 相册详情页在标题下显示相册简介（与标题相同时不显示），列表和详情之间都是真正的链接，搜索引擎可以顺着访问。
- 相册列表翻页后，列表和已加载页数一起存在 `miletGalleryListData`；返回列表时直接接着用，不重新请求，也恢复到原来的位置。
- 简介和照片之间是图片来源说明（`MiletAlbumViewer` 的 `showTip`）：淡金色小便签，用 `echo-gold` 系列颜色，文案在 `src/composables/lang/miletPic.ts`，链接到关于页的反馈区。文章里嵌入的相册默认不显示。
- 图片说明取自图片的 `comment`。上传时原文件名会写进这个字段，显示规则在 `src/utils/galleryImageCaption.ts`，相册、图片搜索、壁纸选图和巡礼照片共用，不修改数据库：
  - 有意义的文件名保留场次、城市等文字，前面加相册名或地点名；只有日期的显示日期；平台编号、相机编号、截图时间戳显示为“相册名 · 照片 1”。
  - 手写说明可以写成 `中文;日文;日期`，页面只显示当前语言；`出处待确认`、`series-03.9` 这类整理标记不显示。
  - 改规则后运行 `npm run test:gallery`，用例都取自线上真实的说明。

图片文件存储在 R2，元信息存储在 D1。公开端通过 `/static/milet/img/*` 访问。

### 4.9 News `/:lang/milet/news`

新闻收藏页面展示管理端录入并标记公开的新闻链接：

- 分页获取新闻。
- 按 topic 主题分类。
- 展示标题、摘要、封面、来源站点、发布时间。
- 只展示 `is_public = 1` 且未软删除的数据。

后台支持通过新闻 URL 解析标题、摘要、封面和发布时间，也允许人工修正。

### 4.10 Anniversary `/:lang/milet/anniversary`

周年模块用于按年份生成和展示 milet 出道周年庆祝页面。

入口规则：

- 周年月份时，菜单可直接指向最新年份记录。
- 非周年月份时，进入 Anniversary Archive，用户选择有记录的年份。
- 显式年份路径：`/:lang/milet/anniversary/:year`。

页面内容结构：

- Greeting：周年祝福和页面引导（清晨）。
- Year Notes：本年度重要活动或时间线（白天）。
- Songs：本年度发布作品（黄昏）。
- Photos：精选 milet の日 照片（建议 12 张），在夜空中逐张以烟花形式出现，最后是周年数字和礼炮纸屑（夜晚）。
- Archive：可用年份列表。

四个章节的配色从清晨走到夜晚。版式、烟花播放规则和布局切换见《public-ui-rebuild-two.md》第 10 节。

数据由管理端选择素材后调用 Workers AI 生成 draft，再经人工编辑后发布到 KV。公开端接口：

- `GET /api/milet/anniversary`
- `GET /api/milet/anniversary/:year`

### 4.11 Interactive / Echo Room

互动模块目前有壁纸制作、表情包制作、立体卡与立牌、猜歌四个功能。

入口页的 hero 与 Timeline、Live Archive 等页同一套写法，背景图是 `public/background/echo-room-hero-bg.webp`（1983×793，左侧约 40% 留白）：水彩和灯光取自 `timeline-hero-bg.webp`，图案对应四个功能（手机、气泡、画框与 Jean 立牌、声波）。增减功能时图案不必跟着改；换图时保持尺寸和左侧留白即可。各工具页只用简洁标题，不加背景图。

壁纸制作（`/:lang/milet/interactive/wallpaper`）：用自己的照片或站内相册拼接手机、电脑壁纸，图片处理都在浏览器里完成。用户可以上传不含照片和文字的“设计”，由管理端选出后公开展示。详见《wallpaper-studio.md》。

表情包制作（`/:lang/milet/interactive/sticker`）：用 Jean 的动作、自己的图片或一小段视频生成 GIF、PNG 表情，可以换掉图里的字、把台词拼成长图，全部在浏览器里处理，没有后端接口。详见《sticker-maker.md》。

立体卡与立牌（`/:lang/milet/interactive/pop-card`）：把照片装进画框，人物从里面探出来，可以转动和翻面；也可以做成亚克力立牌预览。花纹由照片、名字和日期决定，可以保存成 GIF、PNG，没有后端接口。详见《pop-card.md》。

猜歌小游戏：

- 入口：`/:lang/milet/interactive/song-guess`
- 游戏页：`/:lang/milet/interactive/song-guess/play/:challengeId`
- 结果页：`/:lang/milet/interactive/song-guess/result/:challengeId`

功能包括：

- 获取游戏配置。
- 创建 challenge。
- 获取题目和音频片段。
- 提交答案。
- 计算并展示结果。
- 管理端维护题库、题目、音频资源和题库生成。

音频文件通过通用资源文件表和 R2 文件体系管理。

### 4.12 Pilgrimage `/:lang/milet/pilgrimage`

圣地巡礼模块用于地图化展示地点和路线。当前使用 Leaflet + Stadia/OpenMapTiles 兼容瓦片服务。

公开端能力：

- 按城市和区划组织地点。
- 加载地区树、区划点位、地点详情。
- 地图 marker 展示地点。
- 支持 marker 个性化皮肤。
- 支持封面气泡、拥挤避让和高 zoom 展示策略。
- 支持底部装饰贴图。
- 支持路线选择、polyline 绘制和路线人物动画。
- 点击地点后显示详情面板，包含照片、描述、地址、标签、外部链接和导航入口。
- 地点照片复用现有相册体系，一个 spot 关联一个 `img_series`。
- 公开端接口返回中文/日文双语整体结构，前端按当前语言选择并做缺失回退。

公开接口：

- `GET /api/milet/pilgrimage/region-tree`
- `GET /api/milet/pilgrimage/districts/:districtId/spots`
- `GET /api/milet/pilgrimage/spots/:spotId`

缓存 key：

- `pilgrimage:region-tree`
- `pilgrimage:spots:{district_id}`
- `pilgrimage:spot:{spot_id}`

### 4.13 About `/:lang/milet/about`

关于本站页面为 SSG，版式是 CD 内页的说明书（Liner Notes），包含：

- 页头与目录。
- 写在前面、「echoes」的由来、制作名单。
- 回函明信片（内容反馈表单）。
- 版权和固定说明。

文案在 `src/composables/lang/AboutMedata.ts`，按页面分段。设计与交互见《public-ui-rebuild-two.md》第 12 节。

反馈表单安全措施：

- Cloudflare Turnstile。
- Honeypot 字段。
- 邮箱、标题、正文长度和格式校验。
- 简单机械内容/垃圾内容评分。
- 可疑内容标记。
- 非垃圾反馈通过 Cloudflare Email 发送通知。
- 后台可查看反馈列表和详情。

### 4.14 静态资源与 SEO

公开端维护：

- `robots.txt`
- `sitemap.xml`（由 Page Function 在请求时生成，见第 12.1 节）
- favicon
- Open Graph 图片
- 百度验证文件

Pages Function 对百度验证路径做特殊响应。静态资源请求优先级最高，避免 SSR 接管导致 CSS、JS、图片偶发加载失败。

## 5. 管理端

### 5.1 技术栈

管理端使用 Vue 3、Vue Router、Pinia、Tailwind CSS、shadcn-vue 风格组件、lucide 图标、Tiptap 富文本编辑器。UI 组件主要在 `src/components/ui` 下按 shadcn-vue 方式生成和维护。

管理端路由按模块拆分：

- `auth`：登录。
- `content`：内容管理。
- `system`：资源与系统配置。

后台统一使用 `AppShell` 布局、`PageHeader`、Toast、确认弹窗、帮助文档按钮和模块权限。

### 5.2 登录与会话

登录页路径：`/login`。

服务端返回：

```json
{
  "token": "access token",
  "expiresInSec": 0,
  "refreshToken": "refresh token",
  "refreshExpiresInSec": 0
}
```

管理端保存 token，并在 access token 失效后使用 refresh token 自动续期。服务端对登录和 refresh 做 IP 级限流。登录失败超过阈值会进入临时锁定。

### 5.3 模块权限

管理员用户和模块授权来自 `ADMIN_USERS_JSON` secret，未配置时回退读取 KV 的 `ADMIN_USERS`。access token 不直接保存模块列表，而是保存 `username` 和 `permissionHash`。每次受保护请求服务端重新读取用户配置并校验权限 hash。

支持模块 key：

- `card`
- `timeline`
- `music`
- `articles`
- `news`
- `anniversary`
- `pilgrimage`
- `gallery`
- `image-upload`
- `special`
- `system-config`
- `*`

共享图片选择 API 可被 `gallery`、`articles`、`card`、`music`、`pilgrimage` 使用。图片上传需要额外的 `image-upload` 权限。

### 5.4 Dashboard `/dashboard`

登录后的默认工作台，展示常用管理入口和模块导航。所有未知路由重定向到 Dashboard。

### 5.5 Card 内容 `/card`

用于维护首页和公开端卡片类内容：

- 多语言标题、正文和结构化 JSON。
- 封面/图片资源选择。
- Home 数据模块帮助说明。
- 保存后由公开端首页和 MILET 页面消费。

### 5.6 Timeline `/timeline`

用于维护时间线数据：

- 事件基础信息。
- 日期和事件类型。
- 中文/日文标题与正文。
- 可选跳转链接。
- 新增和修改。
- 缓存清理。

### 5.7 发布物 `/music`

发布物管理分为歌曲管理和发行物管理。

歌曲管理：

- `music_work`：歌曲作品层，维护标题、演唱者、作词、作曲、编曲、是否歌曲。
- `music_track`：录音版本层，维护录音室版、Live、Remix、Acoustic 等版本。
- `music_lyric`：歌词，可绑定 work，也可绑定具体 track 覆盖。
- 试听链接：维护 track 的 Spotify、Apple Music、页面解析来源等多平台试听链接。

发行物管理：

- `music_release`：发行物基础信息。
- `music_release_edition`：初回、通常、限定等形态。
- `music_edition_disc`：CD、DVD、BD、Streaming 等碟片。
- `music_disc_track`：碟片内曲目和展示名。
- 缓存重置。

### 5.8 文章管理 `/articles`

文章管理基于 Tiptap 3.22.5，当前公开端文章列表和详情页尚未完全接入，但管理端、API、数据库和 R2 发布产物已经预留。

功能：

- 文章列表：类型、状态、关键字筛选。
- 状态：draft、published、archived。
- 类型：note、blog、public_article。
- 默认语言：zh / ja。
- 可按需启用多语言。
- 封面图选择。
- 标题、摘要、正文编辑。
- 保存草稿。
- 保存并发布。
- 预览、归档、删除。

正文存储：

- D1 保存 Tiptap JSON 主数据。
- 发布时 Worker 生成 HTML 并写入 BLOG_BUCKET。
- 管理端预览优先读取 R2 HTML，缺失时由 JSON 临时渲染。

富文本能力：

- 标题、段落、加粗、斜体、删除线。
- 有序/无序/任务列表。
- 引用、分割线。
- 链接、行内代码、代码块。
- 表格。
- 图文混排组件。
- 双栏内容组件。

### 5.9 新闻链接 `/news`

用于收藏并维护新闻外链：

- 输入 URL 后服务端解析标题、摘要、发布时间、封面图、来源 host。
- 支持语言。
- 支持 topic 主题。
- 支持公开/不公开。
- 支持软删除。
- 公开端只展示公开且未删除的新闻。

#### 站务公告 `/site-notices`

维护公开端公告栏最上方的本站通知：

- 类型：功能更新（默认展示 14 天）、征集活动、维护通知（必须填结束时间）。
- 中文、日文标题至少填一种，没填的那种语言的页面不显示。
- 链接选填：可以直接粘贴本站页面地址，保存时去掉域名和语言前缀，访客打开时按当前语言补上；外部地址原样保存。
- 可以置顶、定时开始、到期自动消失；列表按草稿、待发布、展示中、已结束筛选。
- 删除是真删除；只想撤下时关闭“公开”。
- 演出日程不在这里填，来自演出档案的场次和时间线。

### 5.10 Anniversary `/anniversary`

周年管理包括完整的素材选择、AI 生成、人工编辑和发布流程：

1. 年份配置：年份、出道日期、周年序号、月份、标题、生成上下文。
2. 素材选择：从 timeline、release、photo 中选择年度素材。
3. 生成 Draft：选择 Workers AI 模型并启动异步任务。
4. 编辑 Draft：按语言和内容类型编辑 JSON。
5. 发布年份：组装最终 payload 写入 KV，清理周年缓存。

生成任务通过 Workflow 或后台任务方式执行，管理端轮询 job 状态。

### 5.11 圣地巡礼 `/pilgrimage`

圣地巡礼管理负责地区、地点、路线、marker 和缓存：

- 地区管理：城市、区划、中心点、默认 zoom、排序、状态、多语言名称。
- 地点管理：所属城市/区划、经纬度、坐标体系、导航坐标、地图来源、外部链接、相册、marker skin、状态、多语言标题/描述/地址/标签。
- 路线管理：区划下多条路线、路线颜色、多语言标题和说明、路线内 spot 顺序。
- Marker 管理：维护 marker skin 注册表，包括 id、label、图片 URL、显示尺寸、锚点、状态和排序。
- 地图链接解析：解析 Google Maps、高德、OSM 或纯经纬度文本。
- 批量导入：管理端粘贴 TSV，预览校验后导入 regions、spots、routes。
- 缓存清理：删除全部巡礼缓存或相关缓存。

首次批量录入建议使用 TSV 分段：

- `[regions]`
- `[spots]`
- `[routes]`

单条维护用于后续精修坐标、补充相册和发布状态。

### 5.12 图片资源 `/gallery`

图片资源管理负责图片、相册和图片选择流程：

- 图片系列/相册列表。
- 相册标题、描述、多语言信息。
- 相册类型和公开状态。
- 设置封面图。
- 相册内图片排序。
- 从图库选择图片。
- 批量上传图片。
- 管理端图片选择器支持按存储位置和图片类型筛选。

图片上传流程：

1. 前端计算图片基本信息、宽高和内容 hash。
2. 调用 `/admin/images/init` 获取上传计划和 R2 预签名 URL。
3. 如需 WebP 预览图，前端 Web Worker 转换后上传。
4. 上传原图或 WebP 文件。
5. 调用 `/admin/images/complete` 完成状态。

上传并发通过前端 pool 控制，避免同时打开过多上传链接。

### 5.13 特殊操作 `/special`

特殊操作用于一次性维护或风险操作入口，例如：

- 旧数据图片 hash 补齐。
- 特定缓存重建。
- 历史数据修复。

此类能力应限制权限，只给 owner 或明确授权管理员。

页面内还有“首屏律动数据”工具：在浏览器里选择本地音频，截取片段后计算公开端 /milet 首屏环形律动的帧数据，下载 JSON 后手动提交到公开端 `src/assets/visual/hero/`。它只在本地计算，不调用服务端接口，也不上传音频。

### 5.14 系统配置 `/system-config`

系统配置按 `code` + `ckey` 管理配置项：

- 列表查看。
- 新增配置。
- 修改配置。
- 排序。
- 描述。

周年 AI 模型、周年年份配置等都复用 `system_config`。

### 5.15 帮助文档体系

管理端支持页面级和模块级帮助文档：

- 页面级：`src/help/page/{routeName}.json`
- 模块级：`src/help/module/{routeName}/{moduleKey}.json`

使用统一 JSON schema，由 `PageHeader` 和 `HelpButton` 渲染为帮助弹窗。

## 6. 服务端 Worker

### 6.1 技术栈与绑定资源

服务端为 Cloudflare Worker TypeScript 工程，使用自研 TrieRouter 和中间件组合。绑定资源包括：

- D1：`DB`
- R2：`MILET_IMG_BUCKET`、`BLOG_BUCKET`
- KV：`MILET_KV`、`BLOG_KV`
- Assets：`SQL_FILES`
- Workers AI：`AI`
- Workflows：`D1_BACKUP_WORKFLOW`、`ANNIVERSARY_GENERATION_WORKFLOW`
- Send Email：`ABOUT_FEEDBACK_EMAIL_SENDER`

生产环境 API 域名为 `https://api.miles-dml.org`，公开站点为 `https://miles-dml.org`。

### 6.2 路由结构

顶层路由：

- `/static`：静态图片资源。
- `/api/milet`：公开端 milet API。
- `/api/articles`：公开文章 API。
- `/admin`：管理端 API。

路由器支持：

- HTTP method 匹配。
- 路径参数。
- `*` 通配路径。
- 参数正则校验。

### 6.3 中间件

请求处理顺序：

1. CORS。
2. Error boundary。
3. Source guard。
4. Admin auth。
5. Admin permission。
6. 业务 handler。

#### CORS

根据 `ALLOWED_ORIGINS` 校验来源。生产环境允许站点、API、管理端等域名。静态图片路径可配置为不需要 CORS。

#### Source Guard

除公开放行路径外，Worker 要求请求带有来源校验 header：

- header 名称：默认 `X-Milet-Source-Token`
- token 来源：Worker secret
- Pages Functions BFF 转发时注入

这样可以避免浏览器或第三方直接滥用公开 API。

#### Admin Auth

`/admin` 下除 `/admin/login` 和 `/admin/refresh` 外都需要管理员 token。access token 过期后使用 refresh token 换新。

#### Admin Permission

对管理端 API 进行模块级权限判断，防止已登录用户访问未授权模块。

### 6.4 公开端 API

`/api/milet` 当前公开 API：

- `POST /homedata`
- `GET /piclist/current/:current/:galleryId`
- `POST /piclist/current/:current`
- `GET /timelinedata/:page`
- `GET /bulletin`：公告栏的站务公告、日程和新闻，直接读 D1，不进 KV
- `GET /news`
- `GET /news/topics`
- `GET /release/type/:type`
- `GET /release/worker/detail/:id`
- `GET /interactive/song-guess/config`
- `POST /interactive/song-guess/challenges`
- `GET /interactive/song-guess/challenges/:challengeId`
- `POST /interactive/song-guess/challenges/:challengeId/answers`
- `GET /interactive/song-guess/challenges/:challengeId/result`
- `GET /interactive/song-guess/challenges/:challengeId/questions/:questionId/audio`
- `GET /gallery/:istop/:page`
- `GET /anniversary`
- `GET /anniversary/:year`
- `GET /pilgrimage/region-tree`
- `GET /pilgrimage/districts/:districtId/spots`
- `GET /pilgrimage/spots/:spotId`
- `POST /feedback`

`/api/articles` 当前公开 API：

- `GET /api/articles/:lang/:slug`

### 6.5 管理端 API

`/admin` 当前管理端 API 覆盖：

- 登录、刷新 token、当前用户。
- 文章列表、详情、保存、删除、发布、归档。
- 音乐 work、track、lyric、release、edition、disc、disc track。
- 试听链接获取、修改、删除、解析、校验。
- 周年状态、配置、素材选择、生成、生成任务查询、draft 更新、发布、缓存清理。
- 圣地巡礼状态、marker skin、region、spot、route、导入、地图链接解析、缓存删除。
- 相册列表、保存、图片列表、缓存重置。
- 图片上传初始化、完成、列表。
- 猜歌音频上传、题目导入、题库生成。
- 时间线新增、修改、详情。
- Card 列表。
- 旧数据 hash 修复。
- 新闻解析、列表、保存、删除。
- 站务公告列表、新增、修改、删除（`/admin/notices`）。
- 反馈邮件列表和详情。
- 系统配置列表、新增、修改。

### 6.6 静态资源 API

静态资源入口：

- `GET /static/milet/img/*`
- `GET /static/blog/img/*`

`milet` 图片来自 `MILET_IMG_BUCKET`，文章图片和文章 HTML 来自 `BLOG_BUCKET`。图片响应头包含内容类型、缓存、nosniff、frame deny、referrer policy 等安全和缓存设置。

### 6.7 数据访问层

服务端封装了 D1 访问：

- `DBClient`：单例 DB client，支持单条查询、列表查询、执行 SQL、批量执行。
- `BaseRepository`：提供单表新增、更新、删除、简单查询、分页和排序。
- `SQLLoader`：从绑定的静态 assets 读取 `.sql` 文件，并按 `-- name:` 片段解析和缓存 SQL。

复杂查询优先写入 SQL 文件，避免业务代码中散落长 SQL。

### 6.8 缓存

缓存主要使用 KV：

- 公开端列表类数据缓存。
- milet 时间线、card、图片分页、新闻主题等缓存。
- 巡礼地区树、区划点位、地点详情缓存。
- 周年发布数据和接口缓存。
- 管理端登录限流和失败锁定状态。

缓存原则：

- 公开端高频读、低频写的数据缓存。
- 管理端保存/发布/删除后主动清理相关缓存。
- 缓存 key 要稳定、可定向删除。
- 兜底 TTL 可长一些，但正常一致性依赖主动删除。

### 6.9 文件上传

图片和音频上传通过 Worker 生成预签名 URL：

- 前端先提交文件元信息和 hash。
- 服务端判断重复和目标存储位置。
- 服务端生成 R2 上传 URL。
- 前端直传 R2。
- 完成后服务端更新 D1 状态。

图片类型示例：

- `M`：milet 公开图库。
- `B`：文章图片，默认 WebP，存入 blog bucket。
- `spot`：圣地巡礼照片，可通过相册关联到 spot。

### 6.10 反馈处理

About 反馈流程：

1. 公开端提交反馈。
2. Worker 校验字段、Turnstile、honeypot。
3. 写入 `about_feedback_email`。
4. 使用 `ctx.waitUntil` 异步执行内容评分和邮件发送。
5. 管理端可查看反馈列表和详情。

垃圾内容根据重复字符、重复模式、低字符多样性、过多 URL、垃圾关键词等规则评分。

### 6.11 Workflows 与定时任务

Worker 配置每周一 03:00 触发 D1 备份：

- cron 触发 `scheduled`。
- `triggerD1BackupWorkflow` 启动 `D1_BACKUP_WORKFLOW`。
- 通过 Cloudflare D1 API 导出或备份。
- 备份文件保存到 R2，前缀由 `D1_BACKUP_PREFIX` 控制。

周年 AI 生成使用 `ANNIVERSARY_GENERATION_WORKFLOW`，避免 AI 调用时间过长导致管理端请求超时。

### 6.12 Worker 异步注意事项

Worker 中函数返回后，未等待的异步任务可能被终止。需要在响应后继续处理的任务必须通过 `ctx.waitUntil()` 提交，例如：

- 反馈邮件发送。
- 缓存写入。
- 后台导入。
- Workflow 触发。

## 7. Pages Functions BFF

公开端 Pages Function 负责：

- 静态资源优先返回。
- 根路径和旧路径语言重定向。
- 短链接重定向。
- 百度验证文件特殊响应。
- SSG HTML 优先读取。
- SSR 动态渲染。
- `/api/*` API 白名单代理。
- `/other/*` 特殊资源代理，例如猜歌二维码。

API 白名单来自 `api-proxy.config.json`，生产环境 upstream 为 `https://api.miles-dml.org`。BFF 会：

- 校验请求路径是否在允许列表中。
- 注入来源 header。
- 设置 `origin`、`referer`、`x-forwarded-*`。
- 去掉不适合代理透传的响应头。

## 8. 数据与存储边界

详细表结构见《echoes of milet数据库.md》。

简要边界：

- D1：业务结构化数据、元信息、配置、文章 JSON、反馈、异步 job。
- R2 `milet-img`：milet 图片、图库图片、巡礼 marker 和相关图片。
- R2 `my-blog`：文章图片、文章发布 HTML。
- KV `MILET_KV`：milet 公开数据缓存、系统临时状态、限流、发布型数据。
- KV `BLOG_KV`：博客/文章相关缓存。
- Worker Assets `SQL_FILES`：内部 SQL 文件，不作为公开静态资源。

## 9. 安全设计

当前安全措施：

- 管理端 access token + refresh token。
- 登录和 refresh IP 限流。
- 登录失败锁定。
- 管理端模块权限。
- Source Guard 防止绕过 Pages BFF 直接调用 Worker。
- CORS origin 白名单。
- 图片和 JSON 安全响应头。
- Turnstile + honeypot + 内容评分防止反馈刷垃圾。
- 后台特殊操作独立模块权限。
- 公开 API 路径在 Pages BFF 层做白名单。

需要继续注意：

- secret 不写入仓库。
- 管理端用户配置优先放 secret。
- 特殊操作必须保持最小权限。
- R2 预签名 URL 只用于指定对象和短时有效。
- AI 生成内容发布前必须人工审核。

## 10. 当前已完成事项

- about me 反馈入库、邮件通知和反垃圾处理。
- timeline card 链接跳转和滚动监听修复。
- D1 自动备份 Workflow。
- 登录相关 IP 次数限制。
- 图片静态资源响应头优化。
- 公开页面转混合 SSR/SSG/CSR。
- URL 语言前缀和 SEO 路由优化。
- BFF 层 API 安全校验和来源 header。
- 周年庆祝模块。
- 新闻公开展示和 topic 分类。
- 猜歌互动模块。
- 壁纸制作：格子拼接、自由图层、抠图、设计参考。
- 表情包制作：Jean 动作、图片、视频截取、抠图、换字、多段文字和文字动效、台词拼图，导出 GIF / PNG / 长图。
- 立体卡与立牌：画框立体卡、亚克力立牌预览、随内容变化的花纹，导出 GIF / PNG。
- 圣地巡礼地图、路线、marker 个性化、批量导入和缓存。
- 文章管理数据结构、编辑器、发布 HTML 和公开 API 预留。
- 公开端字体与颜色 token 统一（`tokens.css`），中日文字体混合方案，为皮肤切换打基础。
- 侧栏菜单改为“曲目单”风格，新增 6 个曲目色 token。
- 背景改为“舞台”布局（裁切人物照片 + 渐变墙面），宽屏内容区随屏宽加宽，新增海报边栏。
- 公告栏：站务公告、按场次的日程和近期新闻由一个接口返回，桌面悬浮卡片 / 页眉按钮，手机底部弹出面板；公告在管理端「站务公告」维护。
- 演出主视觉图未公开时显示占位图（中日文各一张），还没演的场次可以不填时间。
- 首页向下延伸：曲目单（含真实条码）、Liner Notes、On Air 与页脚；On Air 和官方入口滚动到附近时才请求。
- /milet 首屏改为“专辑封面”：网站主题曲与选曲轮播、唱片旋转、封面环形律动，支持暂停与减弱动效；律动数据由管理端「特殊操作 → 首屏律动数据」生成（真实片段提交前使用占位数据）。

## 11. 后续待完善

- 公开端文章列表和文章详情页正式接入。
- 文章公开端复用管理端 `.article-content` 与 mixed-media 样式。
- 巡礼模块根据访问量评估瓦片服务配额和商业授权。
- 巡礼点位重复检测、坐标质量评分和更完善的导入进度。
- Marker skin 图片上传和锚点可视化编辑。
- 管理端特殊操作进一步收口和审计。
- 缓存 key 与清理策略继续文档化，避免新增模块产生不可控缓存。
- 公开端皮肤切换，以及剩余写死色值的第二轮 token 迁移。
- `article-magazine.css` 的字体 token 化同步到管理端文章预览。
- 选定 /milet 首屏 TRACK 00 与各选曲的音乐片段，用管理端生成真实律动数据并提交。
- `homeV2.official` 的日文默认文字与接口不一致（“milet official site” / “miles”），首页页脚数据到达前会显示默认值。

## 12. 重要功能点技术概要

本节记录当前系统中最容易遗忘实现细节的功能链路。代码片段是说明性摘录，完整实现以对应仓库源码为准。

### 12.1 Pages Functions 请求接管顺序

公开端部署在 Cloudflare Pages 上，`functions/[[path]].ts` 会接管所有非静态请求。这里最重要的是优先级：静态资源必须最先返回，API 代理必须在 SSR 之前处理，SSG 路由应优先读取预构建 HTML。

```ts
export const onRequest = async (context: FunctionContext) => {
  const { request, env } = context
  const url = new URL(request.url)
  const pathname = normalizeUrl(url.pathname)

  if (pathname === '/sitemap.xml') return createSitemapResponse(request, env) // 按已发布内容生成

  if (isAssetRequest(pathname)) {
    return fetchAsset(request, env) // 缺失的文件返回 404.html + no-store
  }

  if (pathname === '/') {
    return createRedirectResponse(`/${resolvePreferredLang(request)}${url.search}`, 302)
  }

  const shortLinkRedirect = buildShortLinkRedirect(pathname, request)
  if (shortLinkRedirect) return createRedirectResponse(`${shortLinkRedirect}${url.search}`, 302)

  const barePathRedirect = buildBarePathRedirect(pathname, request)
  if (barePathRedirect) return createLangPrefixRedirect(`${barePathRedirect}${url.search}`) // 301 + no-store

  if (pathname.startsWith('/api/')) return proxyApiRequest(request, env)
  if (pathname.startsWith('/other/')) return proxyOtherRequest(request, env)

  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } })
  }

  if (isSsgRoute(pathname)) {
    const staticAssetResponse = await env.ASSETS.fetch(createStaticAssetRequest(request, pathname))
    if (staticAssetResponse.ok) return staticAssetResponse
  }

  const { render } = await import('../dist/server/entry-server.js')
  const rendered = await render(`${pathname}${url.search}`, {
    headers: Object.fromEntries(request.headers.entries()),
    apiFetch: createSsrApiFetch(env),
  })
  const template = await getTemplate(request, env)
  return new Response(injectHtml(template, rendered), {
    status: rendered.status || 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  })
}
```

注意点：

- 静态资源判断依赖路径扩展名，不能让 CSS/JS/图片进入 SSR。
- `/api/*` 只能代理白名单路径，不能做全量透明代理。
- SSR 模板必须包含 `<!--app-html-->`、`<!--app-head-->`、`<!--app-state-->` 等占位。
- `rendered.assetTags` 是本次渲染用到的页面组件样式（`<link rel="stylesheet">`）和页面脚本的预加载标签（`<link rel="modulepreload">`），`injectHtml` 把它插在 `</head>` 前。没有它，关闭 JS 或 JS 较慢时页面会先以无样式出现（见《public-ui-rebuild-two.md》第 13.1 节）。
- 渲染抛错时，生产域名返回状态码 500 和没有正文的模板，由浏览器完成渲染，访客仍能看到页面；preview host 直接返回错误堆栈。连模板都读不到时才返回 `Internal Server Error`。
- 渲染结果统一由 `src/server/runtime.ts` 的 `injectHtml` 填进模板，Pages Function 和 `prerender.mjs` 共用。不要改回 `.replace('<!--app-html-->', html)`：内容里的 `$` 会被当成替换符号，打乱整页。
- 访客语言统一由 `src/composables/useLangRoute.ts` 的 `resolvePreferredUrlLang` 判断：先看 `lang` cookie，再按权重读 `Accept-Language`，都没有时用中文。
- 语言前缀下没有匹配的地址由 `notFound` 路由显示 `NotFoundView.vue`，状态码 404。短链接路由只匹配 `shortLinks` 里的名称。
- 页面脚本原本要等入口脚本执行后才开始下载，预加载能少等一个网络来回。只收服务端实际渲染出来的组件和它们静态依赖的分包（见 `scripts/route-assets.mjs`）；曲目弹窗这类打开时才渲染的异步组件不收。CSR 页面没有服务端渲染，不输出这些标签。
- `public/_headers` 让 `/assets/*` 在浏览器里缓存一年，`public/_routes.json` 让它们不经过 Page Function。只有文件名带内容哈希的文件才能这样缓存；`public/` 里的图片、壁纸模型等文件名不变，不要加进去，否则更新后访客仍会看到旧文件。
- 缺失的文件（路径带扩展名）由 `public/404.html` 应答。这个文件不能删：没有它时 Cloudflare Pages 会用首页模板应答并返回 200，浏览器和搜索引擎都会把它当成真实文件。
- 发版后，没刷新的旧标签页切换页面时会找不到旧脚本，`src/router/reloadOnMissingChunk.ts` 会改为完整打开目标页。弹窗等组件加载失败时不刷新，以免丢掉访客正在填写的内容。
- 相册、Live、文章、周年年份的详情页在接口返回 404（或参数格式错误的 400 / 411）时，页面状态码也是 404，页面仍显示原来的错误提示。判断在 `src/server/page-seo.ts` 的 `pageContentMissing`。
- 取数的其他失败（403、429、5xx、超时）返回 503：Live 列表和详情、文章列表和详情、相册列表和详情、新闻、时间线、作品，以及没有本地记录的周年年份。判断在 `pageDataUnavailable`。搜索引擎会忽略 503 页面的内容并稍后重试，不会把错误提示收录进去。相册接口查询失败时也可能返回 200 和空列表，所以普通相册第一页为空也按失败处理。
- 有本地内容可以显示的页面不算失败，仍返回 200：周年首页、2026 年周年页、`/milet` 首页和巡礼页。
- hreflang 的 `x-default` 指向 `/zh/...`，只有首页指向 `/`。不带语言的地址只做 301 跳转，不写进页面标签和 `sitemap.xml`，否则 Google 会选它作为规范网址。
- `sitemap.xml` 由 `src/server/sitemap.ts` 在请求时生成，后台发布内容后不用重新部署，`public/` 里不再放静态文件：
  - 固定页面取自路由表里有 `seoKey`、没有路径参数、且不是 CSR 的路由，新增页面不用另外登记。
  - 详情页取自相册、Live、文章和周年的列表接口。新增一类有详情页的内容时，要在这里补上对应的列表。
  - 文章只收录真正有内容的语言。没有译文时另一种语言的地址会显示默认语言，规范网址也指向默认语言，所以不收录。
  - 任何一类内容取不到就返回 503，不输出残缺的列表。

#### SSR 取数通道

浏览器的 `/api/*` 请求由 BFF 转发。SSR 时数据由 Page Function 自己请求，不经过浏览器，也不再从公网重新请求本站：

| 场景 | SSR 取数方式 |
| --- | --- |
| 线上 Pages Function | Service Binding `API_WORKER`，指向 `api-worker-production` |
| `npm run verify:ssr:local(:watch)` | 运行同一份 Page Function，`API_WORKER` 换成直接请求正式 Worker 地址；加 `-- --local-worker` 改为 `http://localhost:8787` |
| SSG 预渲染，或线上没有配置 `API_WORKER` | 请求公开端域名的 `/api/*` |

原来 SSR 会请求 `https://miles-dml.org/api/*`。2026-12 用 Search Console 实时测试时，搜索引擎触发的这类请求得到 403，相册和作品页因此返回 503，Live 页则返回了内容是错误提示的 200。

- 调用方通过 `render(url, { apiFetch })` 传入请求方式，由 `src/server/worker-api.ts` 的 `createWorkerApiFetch` 生成。它负责路径白名单和来源 token，因为这条通道不经过 BFF 代理。
- `apiFetch` 由同一运行环境里的所有渲染共用，不要在里面放单个访客的信息。
- Service Binding 在 Cloudflare Pages 项目设置里添加，变量名必须是 `API_WORKER`；Production 和 Preview 分别配置，添加后要重新部署才生效。

### 12.2 BFF 白名单代理与来源校验

公开端浏览器请求 `/api/*` 时，先进入 Pages Function，再由 BFF 转发到 Worker。BFF 的职责是限制路径和注入来源校验 token。

```ts
const allowedApiPrefixes = Object.values(apiProxyConfig.routes) as string[]
const upstreamOrigin = apiProxyConfig.origins.production.backend

function isPathUnder(pathname: string, prefix: string) {
  return prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix || pathname.startsWith(`${prefix}/`)
}

function isAllowedApiPath(pathname: string) {
  return allowedApiPrefixes.some((prefix) => isPathUnder(pathname, prefix))
}

function buildProxyHeaders(request: Request, env?: PagesFunctionEnv | null) {
  const requestOrigin = getRequestOrigin(request)
  const headers = new Headers(request.headers)
  headers.set('origin', requestOrigin)
  headers.set('referer', headers.get('referer') || `${requestOrigin}/`)
  headers.set('accept-encoding', 'identity')
  headers.set('x-forwarded-host', new URL(request.url).host)
  headers.set('x-forwarded-proto', new URL(request.url).protocol.replace(':', ''))
  headers.set('x-forwarded-origin', requestOrigin)

  if (env?.MILET_SOURCE_GUARD_TOKEN) {
    headers.set('X-Milet-Source-Token', env.MILET_SOURCE_GUARD_TOKEN)
  }
  return headers
}

async function proxyApiRequest(request: Request, env: PagesFunctionEnv) {
  const url = new URL(request.url)
  if (!isAllowedApiPath(url.pathname)) {
    return new Response('Forbidden', { status: 403 })
  }
  const targetUrl = new URL(url.pathname + url.search, upstreamOrigin)
  const response = await fetch(targetUrl.toString(), {
    method: request.method,
    headers: buildProxyHeaders(request, env),
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
  })
  return new Response(response.body, {
    status: response.status,
    headers: stripProxyResponseHeaders(response.headers),
  })
}
```

Worker 侧再通过 source guard 校验 header：

```ts
export const sourceGuardMiddleware: Middleware = async ({ request, env }, next) => {
  const pathname = new URL(request.url).pathname
  if (matchesPath(pathname, env.SOURCE_GUARD_PUBLIC_PATHS || ['/static'])) {
    return next()
  }

  const headerName = env.SOURCE_GUARD_HEADER || 'X-Milet-Source-Token'
  if (!env.SOURCE_GUARD_TOKEN || request.headers.get(headerName) !== env.SOURCE_GUARD_TOKEN) {
    return new Response(JSON.stringify({ code: 'FORBIDDEN_SOURCE' }), { status: 403 })
  }

  return next()
}
```

### 12.3 Worker 路由与中间件组合

Worker 入口只做两件事：把请求交给中间件链，然后交给 TrieRouter。

```ts
const router = createRouter()

async function afterCorsCheck(request: Request, env: Env, ctx: ExecutionContext) {
  return router.router(request, env, ctx)
}

export default {
  async fetch(request, env, ctx) {
    return handleCors({ request, env, ctx, callBack: afterCorsCheck })
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(triggerD1BackupWorkflow(controller, env))
  },
}
```

路由注册集中在 `src/routes/index.ts`：

```ts
export function createRouter(): TrieRouter {
  const router = new TrieRouter()
  router.route('/static', createStaticRoutes())
  router.route('/api/milet', createMiletRoutes())
  router.route('/api/articles', createArticleRoutes())
  router.route('/admin', createAdminRoutes())
  return router
}
```

中间件顺序：

```ts
const handler = composeMiddleware(
  [corsMiddleware, errorBoundaryMiddleware, sourceGuardMiddleware, adminAuthMiddleware, adminPermissionMiddleware],
  finalHandler,
)
```

顺序不能随意调整。`errorBoundary` 应尽早包住后续逻辑；`sourceGuard` 在 admin auth 前面，避免绕过 Pages BFF 的请求进入鉴权逻辑；权限校验必须在 token 校验之后。

### 12.4 管理端鉴权和模块权限

登录返回 access token 与 refresh token。access token 用于普通请求，refresh token 用于无感续期。token 中不直接保存模块列表，只保存用户和权限 hash；每次请求重新读取 secret/KV 中的用户配置，避免权限变更后旧 token 长期保留旧权限。

权限文档中的用户配置格式：

```json
{
  "owner": {
    "password": "plain-password",
    "modules": ["*"]
  },
  "limited_news": {
    "password": "plain-password",
    "modules": ["news"]
  }
}
```

权限模块与管理端路由 `meta.module` 保持一致。新增管理页面时需要同步做三件事：

1. 管理端路由配置 `meta.module`。
2. Worker 权限映射中允许对应 API。
3. 文档中记录新模块 key。

### 12.5 KV 缓存装饰器

列表缓存通过高阶函数包装业务查询。缓存 key 由业务前缀、tag、page 拼接。

```ts
function WithCachePaga<T, TKey extends string | number | null>(
  env: KVNamespace,
  cacheKey: string,
  fn: (page: number, tag: TKey, ...args: any[]) => Promise<{ res: T; maxPage: number }>,
) {
  return async function (page: number, tag: TKey, ...args: any[]) {
    const keyTag = tag ?? 'ALL'
    const key = `${cacheKey}:tag&${keyTag}&page&${page}`
    const kvCache = await env.get<{ res: T; maxPage: number }>(key, { type: 'json' })
    if (kvCache) return kvCache

    const result = await fn(page, tag, ...args)
    await env.put(key, JSON.stringify(result))
    return result
  }
}
```

固定 key 缓存使用 `WithCacheKey`。注意写入类操作必须主动删除相关 key，否则公开端会继续命中旧数据。

### 12.6 图片和音频上传链路

上传采用“先登记、再直传 R2、最后完成”的三段式。这样可以做 hash 去重、上传中状态恢复、R2 object 校验。

通用文件上传管理器核心逻辑：

```ts
async initUpload(items: FileUploadInitItem[]): Promise<FileUploadInitResult[]> {
  for (const item of items) {
    const targetPrefix = item.r2Prefix || uploadDatePrefix()
    const existing = await new FileResource()
      .where({ file_hash: item.contentHash, r2_prefix: targetPrefix, uploading: 0 })
      .findOne(this.env.DB)

    if (existing && await this.env.MILET_IMG_BUCKET.get(joinR2Key(existing.r2_prefix, existing.r2_name))) {
      results.push({ alreadyExists: true, fileId: existing.file_id, objectKey: joinR2Key(existing.r2_prefix, existing.r2_name) })
      continue
    }

    const objectKey = joinR2Key(r2Prefix, r2Name)
    const putUrl = await generateR2PutUrl(this.env, objectKey, item.mime || 'application/octet-stream')
    // D1 中创建 uploading=1 的资源记录
  }
  return results
}

async completeUpload(items: FileUploadCompleteItem[]) {
  for (const item of items) {
    const object = await this.env.MILET_IMG_BUCKET.get(item.objectKey)
    if (!object) throw new Error(`FILE_OBJECT_NOT_FOUND:${item.objectKey}`)

    const existing = await new FileResource().where({ file_id: item.fileId }).findOne(this.env.DB)
    if (!existing) throw new Error(`FILE_RECORD_NOT_FOUND:${item.fileId}`)

    existing.uploading = 0
    await new FileResource().update(this.env.DB, [existing])
  }
}
```

前端批量上传必须限制并发：

```ts
export async function runPool<T>(items: T[], concurrency: number, handler: (item: T) => Promise<void>) {
  const q = items.slice()
  const n = Math.max(1, Math.min(concurrency, q.length))
  const runners = Array.from({ length: n }, async () => {
    while (q.length) await handler(q.shift()!)
  })
  await Promise.all(runners)
}
```

### 12.7 文章发布链路

文章正文以 Tiptap JSON 为主数据，HTML 是发布产物。这样可以保留可编辑能力，同时让公开端 SSR 读取 HTML 更快。

核心规则：

```text
D1 articles/article_i18n
  -> 保存文章元数据、语言、标题、摘要、Tiptap JSON

BLOG_BUCKET
  -> articles/{slug}/{lang}/content.html
  -> 保存发布时生成的 HTML

公开端读取
  -> 优先读取 R2 HTML
  -> HTML 缺失时用 D1 JSON 临时渲染兜底
```

管理端“保存”只要求 D1 JSON 成功；“保存并发布”必须校验默认语言标题和正文，并写入 R2 HTML。

### 12.8 周年 AI 生成与发布

周年模块把长耗时 AI 生成拆成异步任务，避免管理端请求超时。

```text
管理端保存年份配置和素材选择
  -> POST /admin/milet/anniversary/:year/generate
  -> Worker 创建 async_job_status
  -> Workflow / 后台任务调用 Workers AI
  -> 写入 anniversary_generated_content draft
  -> 管理端轮询 /generate-jobs/:jobId
  -> 管理员编辑 draft JSON
  -> publish 写入 KV 发布数据
  -> 清理周年缓存
```

发布后的公开接口不再临时查询 release、timeline、photo 详情，而是读取已经组装好的年度 payload，保证周年页结构稳定。

### 12.9 圣地巡礼地图缓存与异步竞态

巡礼公开端采用“地区树一次加载 + 区划点位按需加载”的结构。运行时必须记录当前 payload 属于哪个 district，不能只按 spot 数量判断缓存是否可用。

关键状态：

```ts
const regionTree = ref(null)
const spotPayloadCache = shallowReactive<Record<string, DistrictSpotPayload>>({})
const spotsPayload = ref<DistrictSpotPayload | null>(null)
const spotsPayloadDistrictId = ref<string>('')
let districtLoadToken = 0

function applyDistrictSpotPayload(districtId: string, payload: DistrictSpotPayload) {
  spotsPayload.value = payload
  spotsPayloadDistrictId.value = districtId
  spotPayloadCache[districtId] = payload
}
```

地区切换必须处理请求竞态：

```ts
async function loadDistrictSpots(districtId: string) {
  const token = ++districtLoadToken
  const payload = await fetchDistrictSpots(districtId)

  if (selectedDistrictId.value !== districtId || token !== districtLoadToken) {
    return
  }

  applyDistrictSpotPayload(districtId, payload)
}
```

服务端缓存 key 保持少量稳定：

```text
pilgrimage:region-tree
pilgrimage:spots:{district_id}
pilgrimage:spot:{spot_id}
```

新增或修改 spot 时至少删除 `pilgrimage:spot:{spot_id}` 和 `pilgrimage:spots:{district_id}`。修改地区结构时删除 `pilgrimage:region-tree`。

### 12.10 About 反馈异步处理

反馈提交不应等待邮件发送完成。请求内只做校验和入库，后续评分和邮件发送交给 `ctx.waitUntil()`。

```ts
export async function submitAboutFeedback(request: Request, env: Env, ctx: ExecutionContext) {
  const parsed = validateAboutFeedbackPayload(await request.json())
  if (!parsed.ok) return buildFeedbackFailureResponse(env, parsed.message)

  const feedbackId = await createAboutFeedback(env, parsed.data, request.headers.get('user-agent') || undefined)
  ctx.waitUntil(processFeedbackReview(env, feedbackId))

  return buildFeedbackSuccessResponse(env)
}
```

反垃圾评分目前偏轻量，主要识别机械重复、低字符多样性、过多 URL 和常见垃圾关键词。被判定为 spam 的内容不发送邮件，但仍保留记录，方便后台追踪。

### 12.11 D1 自动备份 Workflow

Worker 定时任务只负责创建 workflow instance，真正备份由 Workflow 分步执行。

```ts
async scheduled(controller, env, ctx) {
  ctx.waitUntil(triggerD1BackupWorkflow(controller, env))
}
```

Workflow 步骤：

```ts
const exportResult = await step.do('export-d1-database', async () => this.pollForExport())
const downloadedFile = await step.do('download-exported-sql-file', async () => this.downloadBackupFile(exportResult.signedUrl, backupKey))
const writeResult = await step.do('write-to-r2-and-delete-old-backups', async () => this.writeBackupAndCleanup(downloadedFile))
```

备份文件写入 `BLOG_BUCKET`，key 形如：

```text
d1backup/my-db-2026-05-25T03-00-00-000Z.sql
```

当前实现会删除同前缀下旧备份，只保留本次备份。若未来需要保留多份，应调整 `deleteOldBackups` 策略。

### 12.12 新增公开模块的接入清单

新增公开模块时建议按以下顺序处理：

1. Worker 新增公开 API handler 和 route。
2. 如果 API 要从浏览器访问，加入 `api-proxy.config.json` 白名单。
3. 如果页面需要 SEO，给公开端 route 设置 `seoKey` 和合适的 `renderMode`（SSG 页面还要加进 `render.config.json` 的 `ssgRoutes`）；有详情页时，在 `src/server/sitemap.ts` 补上对应的列表。
4. 如果页面需要 SSR 初始数据，在页面或对应 composable 中用 `onServerPrefetch` 加载并写入 `AppState`；服务端取数失败时记到 `ssrLoadErrors`，页面会返回 503。
5. 若数据高频读取，设计 KV key 和管理端缓存清理入口。
6. 如果新增表，写 migration 并同步更新数据库文档。
7. 如果管理端要维护数据，新增路由、API、权限模块和帮助文档。

### 12.13 /milet 首屏专辑封面与律动数据

/milet 首屏是“服务端静态结构 + 客户端空闲后启动的播放逻辑”。服务端只输出 TRACK 00 的完整内容，旋转、律动和自动切换都在客户端补上；脚本没有加载时，首屏仍然完整可读。设计、动效规则和无障碍要求见《public-ui-rebuild-two.md》第 8 节，本节只记录实现链路。

数据链路：

```text
本地音频
  → 管理端「特殊操作 → 首屏律动数据」：浏览器内解码、FFT，下载 <id>.json
  → 手动放进公开端 src/assets/visual/hero/，提交并部署
  → 构建时 import.meta.glob 收集，输出 /assets/<id>-<hash>.json
  → 客户端空闲时 loadHeroClip(id) 读取；缺失或出错时退回占位数据
  → canvas 逐帧绘制环形律动
```

曲目组成：TRACK 00 固定为网站主题曲，文案在 `src/config/miletHero.ts`，数据 id 为 `site-theme`；TRACK 01 起是 `homeV2.highlights` 中 kind 为 `music` 或 `release` 的条目，按优先级排列，数据 id 就是 highlight 的 `id`。没有新增接口和数据字段。

数据文件按 id 自动收集，文件名去掉 `.json` 就是 id：

```ts
const heroClipFiles = import.meta.glob<string>('../assets/visual/hero/*.json', {
  query: '?url',
  import: 'default',
  eager: true,
})
```

不到 4KB 的文件（约 3 秒以内的片段）会被 Vite 内联成 data URL，打进页面脚本，不单独请求，读取方式不变。站点目前没有 CSP；以后加 CSP 时，`connect-src` 需要允许 `data:`。

SSR 一致性：首屏装饰不能用 `Math.random()` 或当前时间。静态环用固定种子生成（FNV-1a 哈希 + mulberry32），服务端和客户端结果相同：

```ts
const random = seededRandom(hashString('echoes of milet'))
```

客户端启动：放到浏览器空闲时，不和首屏内容抢资源。卸载时要分别取消两种句柄：

```ts
onMounted(() => {
  if ('requestIdleCallback' in window) {
    idleHandle = window.requestIdleCallback(start, { timeout: 1500 })
  } else {
    idleTimer = setTimeout(start, 300)
  }
})
```

`start()` 读取 `prefers-reduced-motion` 和手机断点，注册 `visibilitychange`、IntersectionObserver 和 ResizeObserver，然后一次读取所有曲目的数据。曲目列表变化时会重新读取，用 token 丢弃过期结果：

```ts
async function loadClips() {
  const token = (loadToken += 1)
  const loaded = await Promise.all(list.map((track) => loadHeroClip(track.clipKey, track.kind)))
  if (disposed || token !== loadToken) return
  clips = loaded
  // ...
}
```

主循环只在满足条件时运行，帧率上限为桌面 30fps、手机 20fps：

```ts
function canRun() {
  return live.value && inView && pageVisible && (current !== null || motion > 0 || !paused.value)
}
```

`motion` 是 0–1 的播放强度，暂停或继续时在 700ms 内平滑变化，同时控制唱片旋转速度（WAAPI `playbackRate`）和律动幅度。所以暂停是“减速停下、律动回落”，不是突然定格。减速完成后主循环停止，不再占用 rAF。

切换动画用 Web Animations，`fill: 'both'`，时长 1.3 秒：

1. 切换开始时给首屏加 `is-switching`，关掉唱片的 CSS transition（悬停时唱片会多滑出一点），避免和 WAAPI 同时作用。
2. 动画结束时才修改 `activeIndex`，等 `nextTick` 后 DOM 上的 `is-active` 已经换好，再撤掉动画。最后一帧和静态样式一致，不会闪。
3. 切换中又点了别的曲目时，先用 `finish()` 把上一次切换收尾，再开始新的切换。

组件和播放逻辑通过 `data-hero-*` 属性对接，修改模板时要保留：

| 属性 | 元素 | 用途 |
| --- | --- | --- |
| `data-hero-disc="序号"` | 唱片 | 切换时收回、滑出 |
| `data-hero-print` | 唱片印刷层 | 旋转（反光层不转） |
| `data-hero-panel="序号"` | 曲目信息 | 切换时淡出、淡入 |
| `data-hero-num="序号"` | 曲目编号 | 切换时换色 |
| `data-hero-sleeve` | 封套 | 唱片收回时轻轻一顿 |
| `data-hero-canvas` | 律动 canvas | 逐帧绘制 |

修改时注意：

- 时长、帧率和自动切换的最短播放时间集中在 `src/config/miletHero.ts`。切换动画各阶段的时间点在 `useMiletHeroPlayer.ts` 的 `buildSwitchAnimations`，改动后同步《public-ui-rebuild-two.md》第 8.3 节。
- 管理端 `src/lib/hero-visual/ring.ts` 有一份环形律动的绘制代码，用于生成数据时预览。修改 `drawHeroRing`、`heroRingLayout` 或曲目色时，两边一起改。
- 频段数固定为 48。读取时会把其他频段数重采样到 48；如果要改这个数，管理端的分析代码和公开端的 `HERO_BANDS` 要一起改。
- 首屏律动数据是 Pages 静态文件，不经过 BFF 白名单和 Worker，也没有 KV 缓存；更新数据只需要重新部署公开端。

### 12.14 首页 SSG 与浏览器端区块

首页是 SSG：`scripts/prerender.mjs` 在构建时把 `/zh`、`/ja` 渲染成 `dist/client/{lang}/index.html`，访问时由 Pages Function 直接返回。构建时不请求任何接口，原因是：数据只能在重新部署时更新；构建会依赖接口是否可用；构建环境还需要来源校验 token。

所以首页的内容分两类：

| 类型 | 做法 | 例子 |
| --- | --- | --- |
| 仓库里的静态内容 | 直接输出到 HTML | 首屏、曲目单、Liner Notes、页脚文字 |
| 需要新鲜的接口数据 | SSG 输出外框和不依赖数据的链接，浏览器端在滚动到附近时请求 | On Air 的日程与新闻、页脚的官方入口 |

浏览器端区块要保证水合时与 SSG 输出一致：

- 组件挂载前一律按“未加载”渲染。On Air 用 `mounted && status === 'ready'` 判断是否显示数据，即使站内跳转时 `useMiletBulletin` 已有缓存，首帧也和 SSG 相同。
- 页脚官方入口读取 `appState.miletHomeData`。首页不在服务端取数据，SSG 和水合时它都为空，输出 `defaultMiletHomeV2.official`；浏览器端取到数据后写回 `appState`，/milet 之后可以直接使用。
- 依赖访问日期的内容（“今天 / N 天后”、周年月份）不能进入 SSG 输出。曲目单的周年链接因此固定为档案页 `miletAnniversary`。
- 请求由 `IntersectionObserver`（`rootMargin: 300px`）触发一次；首次打开首页时没有 API 请求。

新增首页内容时按这个原则判断：能写进仓库的直接 SSG；需要接口数据的做成浏览器端区块，并给 SSG 输出留一个不依赖数据的外框和链接。所用接口都要在 `api-proxy.config.json` 白名单中。
