# 时间线的阶段与配色

`/:lang/milet/timeline` 按阶段分段，滚动到不同阶段时整页底色随之变化；走到出道之后，用“终点回望”把整条线从出道到今天正着点亮一次。

## 1. 配色从哪里来

1. 接口 `GET /timelinedata/1` 返回了 `stages`：使用服务端的阶段。
2. 没有返回，或没有一条有效：使用内置阶段 `src/config/timelineStages.ts`。

两者不合并，服务端一旦配置就要配全。阶段随第一页一起返回，所以 SSR 首屏就有正确的颜色，也不多一次请求。

公开端会校验服务端的值（`normalizeTimelineStages`）：

- 颜色只接受 `#rrggbb`，避免任意内容写进 `style`；
- `id`、日期或标题无效的阶段会被丢弃；配色无效的阶段保留，改用默认配色；
- 日期、标题与底色的对比度低于 4.5，或轴线低于 3 时，换成深色 / 白色。配置写错也不会让文字消失。

## 2. 数据格式

```json
{
  "id": "made-of-glass",
  "start": "2026-08-19",
  "title": { "zh": "Made of Glass", "jp": "Made of Glass" },
  "theme": {
    "mode": "light",
    "bg": ["#e6e8e3", "#d5dad7", "#bcc5c2"],
    "axis": "#4f6860",
    "date": "#354f46",
    "title": "#252d2c"
  }
}
```

- `start` 是阶段的第一天。结束日期就是下一个阶段的 `start`，不单独保存。
- `bg` 是从上到下的三段底色；`date`、`title` 直接压在底色上；`axis` 用于轴线和节点。
- 保存的是最终颜色，不是图片。以后调整取色算法，不会改变已经确认的阶段。

## 3. Worker 需要的改动（尚未合入）

沿用 `system_config`，不需要新表、迁移或管理端页面：`code` 为 `milet_timeline_stages`，每个阶段一行，`ckey` 是阶段 `id`，`cvalue` 是上面除 `id` 以外的 JSON。

`MiletAPIHandler.ts` 的 `miletTimelineData`，示意：

```ts
async function loadTimelineStages(env: Env) {
  const rows = await getCachedSystemConfigsByCode(env, 'milet_timeline_stages')
  return rows.flatMap(({ ckey, cvalue }) => {
    try {
      return [{ ...JSON.parse(cvalue), id: ckey }]
    } catch {
      return []
    }
  })
}

const stages = page === 1 ? await loadTimelineStages(env) : []
// data: { data, hasMore, ...(stages.length ? { stages } : {}) }
```

同时把 `milet_timeline_stages` 加进 `SystemConfigData.ts` 的 `JSON_CONFIG_CODES`，保存时就会检查 JSON 格式。

配置走现有的缓存：保存后在管理端清除这个分类的缓存立即生效，不清除最长 1 小时后生效。

## 4. 从主视觉图取色

取色工具只在本地开发时可用。要在构建产物里使用，设置 `VITE_TIMELINE_STAGE_LAB=1` 再构建；默认构建不包含它的代码。

1. 打开时间线，点左下角“阶段取色”，选择阶段。
2. 拖入主视觉图。图片只在浏览器里读取，不会上传。
3. 在“清透、浓郁、深色”三组候选里选一组，整页立即换成这组颜色。底色或强调色取得不对时，点图片的色块或用拾色器更换。
4. 点“复制配置”，得到的就是 `cvalue` 的内容。

没有主视觉的阶段（例如休止）可以不放图，直接用拾色器指定底色和强调色。

规则在 `src/composables/timeline/stagePalette.ts`：

- 图片只决定色相和鲜艳程度，明暗由规则决定，所以任何图片生成的文字都看得清；
- 底色取占比最大的颜色，不取平均色（米色墙加蓝衣服的平均色是图里没有的灰绿）；大面积留白不当作底色；
- 与相邻阶段的底色太接近时，工具会提示。

## 5. 路标

2019-03 到 2024-07 时间线没有记录，用站内已有的作品和演出补成路标（`TIMELINE_MILESTONES`），否则 eyes、visions 两段是空的。它们是写在公开端的固定数据；补录了时间线记录后，删掉对应的路标。

## 6. 滚动与动效

- 当前记录、当前阶段和轴线由 `useTimelineJourney` 计算。位置只在列表尺寸变化时测量并缓存，滚动时每帧只读一次列表位置。
- 轴线按“走过多少像素”计算，与总高度无关，加载下一页不会倒退。
- 视口中线越过阶段标题时，底色用 700ms 交叉淡入。没有做成跟着滚动逐步混色：那样会停在两种底色中间，日期和轴线在中间色上看不清。
- 桌面端的墙面（`SiteStage`）通过 `--echo-stage-tint` 一起变色，离开页面时清除。
- `prefers-reduced-motion` 下直接切换，不做过渡。

## 7. 测试

```sh
npm run test:timeline
```

`npm run test:seo` 覆盖了内置阶段和服务端阶段两种情况的 SSR 输出。
