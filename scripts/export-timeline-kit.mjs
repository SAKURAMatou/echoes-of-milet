// 把时间线的场景画法和取色算法打包给管理端 data-admin 使用。
// 用法：npm run export:timeline-kit [-- <data-admin 所在目录>]，默认是同级目录
import { copyFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('..', import.meta.url))
const admin = resolve(process.argv[2] ?? join(root, '../data-admin'))
if (!existsSync(join(admin, 'src/lib'))) {
  console.error(`找不到管理端：${admin}`)
  process.exit(1)
}

const output = join(admin, 'src/lib/timeline-kit')
await mkdir(output, { recursive: true })
await build({
  absWorkingDir: root,
  entryPoints: ['src/composables/timeline/adminKit.ts'],
  outfile: join(output, 'index.js'),
  bundle: true,
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  alias: { '@': join(root, 'src') },
  banner: { js: '// 由 echoes-of-milet 的 npm run export:timeline-kit 生成，不要在这里修改' },
  logLevel: 'error',
})
await copyFile(join(root, 'scripts/timeline-kit.d.ts'), join(output, 'index.d.ts'))
console.log(`已写入 ${output}`)
