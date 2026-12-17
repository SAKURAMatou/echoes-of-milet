# /milet 首屏律动数据

这里放 /milet 首屏「专辑封面」环形律动的片段数据，一首曲目一个 JSON 文件。

- 生成：管理端（data-admin）「特殊操作 → 首屏律动数据」，选择本地音频、截取片段后下载。
- 文件名就是 id：TRACK 00（网站主题曲）为 `site-theme.json`，选曲为对应 highlight 的 id，例如 `us-inside-you.json`。
- 放进来后提交并部署即可，构建时会自动收集，不需要改代码；同名文件直接替换。
- 没有数据文件的曲目使用占位律动。

格式与读取逻辑见 `src/config/miletHero.ts`、`src/composables/miletHeroVisual.ts`，说明见 `docs/public-ui-rebuild-two.md` 第 8.4 节。
