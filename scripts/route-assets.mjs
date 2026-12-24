/**
 * 从 ssr-manifest 和构建产物里挑出「组件 → 渲染它需要提前加载的文件」。
 *
 * - 样式：组件所在分包的 CSS。
 * - 脚本：组件所在分包，连同它静态依赖的公共分包；入口脚本自己会加载的分包不收。
 *
 * 渲染时只按实际渲染出来的组件取用，它们在 hydration 时马上就要用到。没有渲染的异步组件
 * （如曲目弹窗）不会被取用，仍然等到打开时才下载。
 *
 * @param {Record<string, string[]>} manifest ssr-manifest.json 的内容
 * @param {Record<string, { type: string, isEntry?: boolean, imports?: string[] }>} bundle
 * @returns {Record<string, string[]>}
 */
export function collectRouteAssets(manifest, bundle) {
  const addChunk = (fileName, files) => {
    const chunk = bundle[fileName]
    if (chunk?.type !== 'chunk' || files.has(fileName)) return files
    files.add(fileName)
    chunk.imports.forEach((dependency) => addChunk(dependency, files))
    return files
  }

  const entryFiles = new Set()
  for (const [fileName, item] of Object.entries(bundle)) {
    if (item.type === 'chunk' && item.isEntry) addChunk(fileName, entryFiles)
  }

  const assets = {}
  for (const [id, files] of Object.entries(manifest)) {
    // SSR 渲染时只登记 .vue 组件自身的路径（不带 ?vue&type=... 查询），其他模块用不到
    if (!id.endsWith('.vue')) continue

    const styles = files.filter((file) => file.endsWith('.css'))
    const scripts = new Set()
    files
      .filter((file) => file.endsWith('.js'))
      .forEach((file) => addChunk(file.replace(/^\//, ''), scripts))

    const needed = [
      ...styles,
      ...[...scripts].filter((file) => !entryFiles.has(file)).map((file) => `/${file}`),
    ]
    if (needed.length) assets[id] = needed
  }
  return assets
}
