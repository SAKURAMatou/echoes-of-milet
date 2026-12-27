# 壁纸制作

最后更新：2026-12-23

Echo Room 里的壁纸制作工具：用户选几张照片，拼成手机或电脑壁纸并下载。本文说明功能范围、实现方式、数据格式、接口和部署，供后续维护使用。面向用户的操作说明在页面的“使用说明”里（`src/composables/lang/wallpaperGuide.ts`）。

| 项目       | 内容                                                                                   |
| ---------- | -------------------------------------------------------------------------------------- |
| 公开端页面 | `/:lang/milet/interactive/wallpaper`，CSR 渲染；入口在 Echo Room，排在猜歌前面         |
| 管理端页面 | `/wallpaper-designs`（内容管理 → 壁纸设计参考）                                        |
| 相关仓库   | `echoes-of-milet`（公开端）、`milet-worker-ts`（接口和数据库）、`data-admin`（管理端） |

**照片始终留在用户的浏览器里。** 抠图、调色和导出都在本机完成。唯一会上传的是“设计参考”的结构化数据，而且要用户点击同意（见第 6 节）。

## 1. 功能范围

| 功能                                             | 电脑                      | 手机                     |
| ------------------------------------------------ | ------------------------- | ------------------------ |
| 格子拼接：版式、斜线 / 弧线 / 波浪分割、自由切分 | 最多 9 张                 | 触屏设备最多 4 张        |
| 自由图层：任意叠放、边缘渐隐、混合模式、一键构图 | 最多 12 张照片、24 个图层 | 不提供                   |
| 贴图（格子拼接里）                               | 最多 8 个                 | 最多 8 个                |
| 快速抠图、修补抠图、换背景、调色、一键风格       | 有                        | 有                       |
| 精细抠图                                         | 有                        | 不提供                   |
| 背景：纯色、渐变、照片模糊、纹理叠加             | 有                        | 有                       |
| 多图铺底（自由图层里）                           | 最多 60 张小图            | 不提供                   |
| 设计参考、草稿、撤销（40 步）                    | 有                        | 有，只列出格子拼接的设计 |

功能以电脑为主，手机页面会提示用电脑打开。自由图层和精细抠图按窗口宽度 1024px 区分；格子上限按 `pointer: coarse` 区分，因为触屏设备内存小。

## 2. 代码结构

页面 `src/views/milet/interactive/WallpaperStudioView.vue` 负责组织状态和交互，组件在 `src/components/milet/wallpaper/`，不依赖界面的逻辑在 `src/composables/wallpaper/`：

| 文件                                                                | 作用                                                                |
| ------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `types.ts`                                                          | 所有数据类型和默认值                                                |
| `layouts.ts`、`cells.ts`、`dividers.ts`                             | 预设版式、切分与合并格子、分割线和格子轮廓的几何计算                |
| `photoSource.ts`                                                    | 读取照片，缩小成导出用（长边 3072）和预览用（长边 960）两份         |
| `photoEffects.ts`、`layerImage.ts`                                  | WebGL2 效果：虚化、换背景、调色、图层渐隐与描边                     |
| `textures.ts`、`textureShader.ts`、`tiles.ts`                       | 程序生成的 7 种纹理、自定义纹理图、多图铺底                         |
| `composeWallpaper.ts`                                               | 合成画面和导出文件，预览与导出共用                                  |
| `watermark.ts`                                                      | 成品角落的站点标记                                                  |
| `subjectMask.ts`、`fineMask.ts`、`maskShapes.ts`                    | 快速抠图、精细抠图、遮罩清理                                        |
| `useWallpaperLayers.ts`、`stickers.ts`、`stickerText.ts`、`snap.ts` | 图层的增删改、文字图层、对齐                                        |
| `presets.ts`、`compositions.ts`                                     | 一键风格（格子拼接）、一键构图（自由图层），位置计算在 `arrange.ts` |
| `history.ts`、`draft.ts`                                            | 撤销、草稿                                                          |
| `design.ts`、`designStore.ts`、`designShare.ts`、`placeholder.ts`   | 设计的提取与解析、本地保存、上传与读取、未填图时的占位              |

页面标题下方和“使用说明”末尾有反馈入口（`WallpaperFeedback.vue`）：在新标签页打开 About Me 的反馈栏。联系邮箱只写在 About Me，那里可以寄带截图的邮件。

文案在 `src/composables/lang/wallpaper.ts` 和 `wallpaperGuide.ts`，中日文各一份，改文案时两边一起改。

## 3. 渲染与导出

1. 每张照片先由 `PhotoEffectRenderer`（全页面共用一个 WebGL2 上下文）处理效果，结果缓存，拖动时不重算。
2. `composeWallpaper` 用 2D 画布按顺序合成：底色 → 模糊照片或铺底 → 只叠背景的纹理 → 格子 → 出框人物 → 图层 → 叠整张的纹理 → 暗角 → 颗粒 → 站点标记。
3. 导出走同一个函数，只是换成成品尺寸和原图，逐层生成并立即释放，避免十几张大图同时占内存。

维护时注意：

- 尺寸类参数都存成画面短边的百分比，不存像素，这样预览和成品一致。新增参数也要遵守。
- 一键构图会用上全部照片（最多 12 张），由 `arrange.ts` 按张数算出行数和位置。生成后没改动过时，增减照片或调换顺序会自动重排。
- 格子里照片的位置（`placement.x/y`）在 -1 到 1 之间时一定铺满格子，超出的部分以半个格子为单位，照片会移出边缘；`zoom` 小于 1 时四周会空出来。空出的地方由 `composeWallpaper.ts` 的 `spareOf` 补上，`spare` 为 `backdrop` 时不补。位置和缩放不进公开的设计参考，Worker 不用改。
- 胶片的随机效果在 `filmLook.ts`：“柔光胶片”和“旧胶片”都由编号决定结果，设计、草稿和撤销只记编号。小于 1000 的编号来自旧设计，固定用原来的样子；调整随机范围会改变已保存设计还原后的效果。
- 一键构图用到的虚影、淡化、光边、融入定义在 `layerEffects.ts`，选中图层后也能单独套用。它们只是图层属性的组合，不增加设计数据的字段，Worker 不用改。
- 操作区不能出现横向滚动：里面的网格要写明 `grid-cols-*`，否则长文件名会把整列撑宽。
- 模糊固定在 512px 上计算，否则预览和成品的虚化程度会不同。
- 浏览器不支持 WebGL2 时，页面显示不支持的提示。

### 站点标记

成品会带上 “Echoes of milet / made at miles-dml.org” 两行小字。竖版在左下角，位于锁屏手电筒按钮的下方；横版在右上角，因为左下角会被 Windows 任务栏挡住。文字颜色按所在位置的明暗选白色或深蓝色。编辑时不显示，打开“锁屏 / 桌面预览”可以看到。用户不能关闭它。

## 4. 抠图

|          | 快速抠图                                              | 精细抠图                                                 |
| -------- | ----------------------------------------------------- | -------------------------------------------------------- |
| 模型     | MediaPipe Selfie Segmenter（约 250 KB）               | ormbg 量化版（约 44 MB）                                 |
| 运行位置 | 主线程，WASM                                          | Web Worker，onnxruntime-web（WASM）                      |
| 何时下载 | 第一次用到人物功能时                                  | 用户第一次使用精细抠图时                                 |
| 速度     | 很快                                                  | 每张约 10 秒                                             |
| 文件位置 | `public/wallpaper/selfie_segmenter.tflite`，在 git 里 | `public/wallpaper/matting/`，**不在 git 里**，构建时下载 |

精细抠图的模型由 `scripts/fetch-matting-model.mjs` 准备，`npm run dev` 和构建命令会自动先运行它：

- 版本、大小和校验值固定在 `src/composables/wallpaper/matting-model.json`。
- 先从 huggingface.co 下载，失败再试 hf-mirror.com；可用环境变量 `HF_ENDPOINT` 指定来源。
- Cloudflare Pages 单个文件不能超过 25 MB，所以拆成两份，浏览器里再拼回去。
- **下载失败不会中断构建**，只在日志里提示，线上使用精细抠图时会提示失败，还没抠过的照片改用快速抠图。部署后如果发现精细抠图不可用，先查构建日志里的 `[精细抠图]`。

使用时，模型加载在 Worker 的内存里，空闲 2 分钟后关闭 Worker 释放内存。

`@mediapipe/tasks-vision` 固定在 0.10.21：更新的版本会向 Google 上报使用统计，升级前要先处理用户同意。两个模型都是 Apache-2.0 许可，说明见 `public/wallpaper/NOTICE.txt`。

## 5. 保存在浏览器里的数据

| 位置         | 名称                       | 内容                                                     |
| ------------ | -------------------------- | -------------------------------------------------------- |
| IndexedDB    | `echo-wallpaper`           | 一份草稿，含照片；超过 30 天自动清除，“重新开始”也会清除 |
| localStorage | `echo-wallpaper-designs`   | “我的”设计，最多 30 份；超出时先清最早的、没起过名字的   |
| localStorage | `echo-wallpaper-share-off` | 用户选择了“以后下载时不再询问”                           |

## 6. 设计参考

“设计”是一张壁纸的结构化数据：版式、效果、图层位置和背景，不含图片。选一个设计再填进照片，就能做出同样风格的壁纸。对话框分两页：

- **参考**：管理端选出来公开展示的设计，从 Worker 读取。
- **我的**：自己保存壁纸时自动记下的设计，只在本机，可以改名、删除、下载成 JSON 文件或导入。

### 6.1 流程

1. 用户点“保存壁纸”，生成图片，同时把设计记到“我的”。
2. 用户点“下载”，视为这张壁纸完成。图片照常下载，并询问是否上传设计。手机上用系统分享保存成功后也会询问。同一张壁纸只自动询问一次。
3. 用户点“上传设计”后才加载 Turnstile 验证，通过后自动提交。没有配置 `VITE_TURNSTILE_SITE_KEY` 时（本地开发）直接提交。
4. Worker 校验后写入数据库，**默认不展示**。
5. 站长在管理端打开“公开展示”，公开端的“参考”里就能看到。没有审核流程。

### 6.2 数据格式

类型定义在 `design.ts` 的 `WallpaperDesign`，`type` 固定为 `echo-wallpaper-design`，当前 `version` 为 1。

| 字段              | 说明                                                                      |
| ----------------- | ------------------------------------------------------------------------- |
| `mode` / `device` | `grid` 或 `layers` / `phone` 或 `pc`                                      |
| `width`、`height` | 成品像素尺寸                                                              |
| `settings`        | 间距、背景、纹理、暗角等整体设置                                          |
| `layout`          | 分割树：数字是格子编号，`null` 是留白，对象是一条分割线；自由图层时不使用 |
| `slots`           | 每个照片位置的效果，`required: false` 表示原来就是空格子                  |
| `layers`          | 图层，从下到上                                                            |
| `tiles`           | 需要重新添加的铺底小图数量                                                |

本地保存的设计还有 `print`（宽高比、明暗、平均颜色），用来认出用户填回的是不是原来那张照片，是的话按原位置还原。

### 6.3 上传时去掉什么

`anonymizeDesign` 在上传前去掉文字内容、设计名称、保存时间、编号、照片特征（`print`）和取景位置，每张照片只留一个大致颜色（`tone`）画示意图。Worker 会再处理一遍，不依赖前端：

- 只接受数字、开关、`#rrggbb` 颜色和小写选项名，其他字符串一律拒绝。
- `text` 和 `name` 强制清空；顶层的未知字段直接丢弃。
- 不保存 IP、浏览器等上传者信息。限流时用 IP 的哈希作为键，不写入数据库。

别人套用时，文字图层先显示 “milet”，再由用户改成自己的。

### 6.4 修改数据格式时

- **新增效果或选项**：在 `parseDesign` 里加上读取和默认值，旧设计才能继续打开。Worker 不用改，除非新值不是数字、开关、颜色或小写选项名。
- **不兼容的改动**：提高 `version`。旧页面读到更新的版本会直接跳过。
- **管理端的示意图**：`data-admin/src/lib/wallpaper-design.ts` 里有一份简化的几何计算，改了 `dividers.ts` 的分割线算法要同步过去。

## 7. 接口和数据库

公开端接口的路径登记在 `api-proxy.config.json` 的 `miletWallpaperDesigns`。

| 方法 | 路径                                               | 说明                                          |
| ---- | -------------------------------------------------- | --------------------------------------------- |
| GET  | `/api/milet/wallpaper/designs?page=&device=&mode=` | 已公开的设计，每页 12 条，新的在前            |
| POST | `/api/milet/wallpaper/designs`                     | 上传，请求体 `{ design, turnstileToken }`     |
| GET  | `/admin/wallpaper/designs?page=&visible=&device=`  | 全部设计，每页 20 条；`visible` 为 `1` 或 `0` |
| POST | `/admin/wallpaper/designs/:id/visibility`          | 请求体 `{ visible: true }`，切换是否展示      |
| POST | `/admin/wallpaper/designs/:id/delete`              | 直接删除记录，不能恢复                        |

上传接口的错误码：

| 状态 | `errorCode`                                           | 原因                                    |
| ---- | ----------------------------------------------------- | --------------------------------------- |
| 400  | `INVALID_DESIGN` / `EMPTY_DESIGN`                     | 数据不合规 / 没有任何照片位置           |
| 403  | `VERIFICATION_FAILED`                                 | Turnstile 没通过，或 action、域名不匹配 |
| 413  | `DESIGN_TOO_LARGE` / `BODY_TOO_LARGE`                 | 设计超过 32 KB / 请求体超过 64 KB       |
| 429  | `RATE_LIMITED`                                        | 同一 IP 每分钟超过 5 次                 |
| 503  | `RATE_LIMIT_UNAVAILABLE` / `VERIFICATION_UNAVAILABLE` | 生产环境缺少限流绑定或 Turnstile 密钥   |

数据表 `wallpaper_designs` 由迁移 `0042_wallpaper_designs.sql` 创建。`content_hash` 是设计内容的 SHA-256 并设为唯一，同一份设计重复上传只留一条，也不会改变它的展示状态。`is_public` 默认为 0。

Worker 里的代码按现有分层放在 `src/component/{db,shared,public,admin}/wallpaper-design/`，校验规则在 `shared` 下的 `WallpaperDesignValidation.ts`。

## 8. 管理端

列表显示示意图、尺寸、照片数和图层数，并标出“几个格子没放照片”，方便找半成品。可以按展示状态和设备筛选，切换“公开展示”，或逐条删除。

权限主体是 `wallpaperDesign`，操作有 `view`、`update`（切换展示）和 `delete`。超级管理员直接可用，其他账号需要授权。

## 9. 部署

按顺序进行，否则公开端的“参考”会提示读取失败，上传也会失败（制作和下载壁纸不受影响）：

1. **Worker**：在 `milet-worker-ts` 执行下面的命令。它会应用两个数据库所有未执行的迁移，然后部署。

   ```bash
   npm run deploy-migrations
   ```

2. **管理端**：部署后给需要的账号授权。
3. **公开端**：部署后留意构建日志里的 `[精细抠图]`，确认模型下载成功。

需要的配置：

| 配置                              | 位置                    | 说明                             |
| --------------------------------- | ----------------------- | -------------------------------- |
| `VITE_TURNSTILE_SITE_KEY`         | 公开端构建环境          | 与留言、巡礼投稿共用             |
| `ABOUT_FEEDBACK_TURNSTILE_SECRET` | Worker secret           | 与留言、巡礼投稿共用             |
| `ALLOWED_ORIGINS`                 | Worker 变量             | 已有配置，Turnstile 用它核对域名 |
| `WALLPAPER_DESIGN_RATE_LIMITER`   | Worker `wrangler.jsonc` | 已随代码提交                     |

## 10. 测试

公开端：

```bash
npm run test:wallpaper
```

Worker（用例在 `test/wallpaper-designs.spec.ts`）：

```bash
npx vitest --run -c vitest.unit.config.mts test/wallpaper-designs.spec.ts
```

管理端（用例在 `tests/wallpaper-design.test.mjs`）：

```bash
npm test
```

已在 Chromium 里用桌面和模拟手机走通过制作、导出、上传、管理端展示、套用和删除的完整流程，其中 Turnstile 是模拟的。**尚未验证**：Safari、Firefox、真机，以及线上环境的 Turnstile 和限流。

## 11. 已知限制

- 抠图模型针对人像训练，多人重叠、手持乐器或背景杂乱时可能要手动修补。
- 用画笔修补过的抠图不会记进设计，套用后需要重新修。
- “我的”设计和草稿只在当前浏览器，清除浏览器数据后会丢失。
- 用户上传设计后不能自己撤回，需要站长在管理端隐藏或删除。
- 管理端只能逐条删除，没有批量操作。
