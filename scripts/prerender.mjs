import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import renderConfig from '../render.config.json' with { type: 'json' }

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const clientDist = path.join(root, 'dist', 'client')
const serverEntryUrl = pathToFileURL(path.join(root, 'dist', 'server', 'entry-server.js')).href

const routes = renderConfig.ssgRoutes
const localizedLangs = ['zh', 'ja']
let template = await readFile(path.join(clientDist, 'index.html'), 'utf-8')
const { render, injectHtml } = await import(serverEntryUrl)

await mkdir(clientDist, { recursive: true })
await writeFile(path.join(clientDist, 'ssr-template.html'), template)

for (const route of routes) {
  for (const lang of localizedLangs) {
    const localizedRoute = `/${lang}${route === '/' ? '' : route}`
    const rendered = await render(localizedRoute)
    const filePath =
      localizedRoute === `/${lang}`
        ? path.join(clientDist, lang, 'index.html')
        : path.join(clientDist, localizedRoute.replace(/^\//, ''), 'index.html')

    await mkdir(path.dirname(filePath), { recursive: true })
    await writeFile(filePath, injectHtml(template, rendered))
  }
}
