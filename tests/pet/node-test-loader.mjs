import { existsSync, statSync } from 'node:fs'
import { dirname, join, resolve as resolvePath } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repoRoot = fileURLToPath(new URL('../../', import.meta.url))

function resolveFileOrDirectory(requested) {
  for (const candidate of [requested, `${requested}.ts`, `${requested}.js`]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) {
      return pathToFileURL(candidate)
    }
  }
  if (existsSync(requested) && statSync(requested).isDirectory()) {
    for (const candidate of [
      join(requested, 'index.ts'),
      join(requested, 'index.js'),
      join(requested, 'index.mjs'),
    ]) {
      if (existsSync(candidate) && statSync(candidate).isFile()) {
        return pathToFileURL(candidate)
      }
    }
  }
  return null
}

export async function resolve(specifier, context, nextResolve) {
  // 这个包没有写 exports，Node 会取到 CommonJS 版本；和 Vite 一样改用 ESM 版本
  if (specifier === 'gifenc') {
    const file = join(repoRoot, 'node_modules/gifenc/dist/gifenc.esm.js')
    return { shortCircuit: true, format: 'module', url: pathToFileURL(file).href }
  }
  // 字体、图片等用 ?url 引入的资源，和 Vite 一样只给出地址
  if (specifier.endsWith('?url')) {
    const source = `export default ${JSON.stringify(specifier.slice(0, -'?url'.length))}`
    const url = `data:text/javascript,${encodeURIComponent(source)}`
    return { shortCircuit: true, format: 'module', url }
  }
  if (specifier.startsWith('@/')) {
    const requested = resolvePath(join(repoRoot, 'src'), specifier.slice(2))
    const resolved = resolveFileOrDirectory(requested)
    if (resolved) return { shortCircuit: true, url: resolved.href }
  }
  if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    context.parentURL?.startsWith('file:')
  ) {
    const requested = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier)
    if (existsSync(requested) && statSync(requested).isFile()) {
      return { shortCircuit: true, url: pathToFileURL(requested).href }
    }
    const resolved = resolveFileOrDirectory(requested)
    if (resolved) return { shortCircuit: true, url: resolved.href }
  }
  return nextResolve(specifier, context)
}
