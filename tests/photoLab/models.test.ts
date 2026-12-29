import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import test from 'node:test'

import {
  canScale,
  fitSize,
  MODEL_SPECS,
  planSteps,
  runtimeFiles,
  weightFiles,
} from '../../src/composables/photoLab/models'

const base = { denoise: 'normal', denoiseFirst: true, scale: 2 } as const

test('每种修复方式对应的步骤', () => {
  assert.deepEqual(planSteps({ ...base, method: 'general' }), [
    { model: 'general', variant: 'normal', scale: 2 },
  ])
  assert.deepEqual(planSteps({ ...base, method: 'swin2sr' }), [
    { model: 'swin2sr', variant: 'normal', scale: 2 },
  ])
  // 去拖影不放大，要先降噪时降噪也不放大
  assert.deepEqual(planSteps({ ...base, method: 'nafnet' }), [
    { model: 'general', variant: 'normal', scale: 1 },
    { model: 'nafnet', variant: 'normal', scale: 1 },
  ])
  assert.equal(planSteps({ ...base, method: 'nafnet', denoiseFirst: false }).length, 1)
})

test('方块大小符合模型的要求', () => {
  assert.equal(MODEL_SPECS.nafnet.tile % 16, 0)
  assert.equal(MODEL_SPECS.swin2sr.tile % 8, 0)
  for (const { tile, overlap } of Object.values(MODEL_SPECS)) assert.ok(overlap * 2 < tile)
})

test('处理尺寸只缩小不放大，结果太大时不允许', () => {
  assert.deepEqual(fitSize(4000, 3000, 1600), { width: 1600, height: 1200 })
  assert.deepEqual(fitSize(800, 600, 1600), { width: 800, height: 600 })
  assert.ok(canScale(1600, 1200, 4))
  assert.ok(!canScale(2560, 1920, 4))
  assert.ok(canScale(4096, 3072, 1))
})

test('运行库的版本和大小与安装的一致，否则页面会拼出坏文件', () => {
  const root = new URL('../../node_modules/onnxruntime-web/', import.meta.url)
  const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
  const { size } = statSync(new URL('dist/ort-wasm-simd-threaded.asyncify.wasm', root))
  const files = runtimeFiles()
  assert.equal(files.size, size)
  assert.ok(files.urls[0].includes(`ort-${version}-0.wasm`))
})

test('页面要的模型文件名和下载脚本写出的一致', (context) => {
  const folder = new URL('../../public', import.meta.url).pathname
  if (!existsSync(`${folder}/photo-lab`)) return context.skip('模型还没有下载')
  for (const [model, variant] of [
    ['general', 'strong'],
    ['general', 'normal'],
    ['general', 'soft'],
    ['nafnet', 'normal'],
    ['swin2sr', 'normal'],
  ] as const) {
    const { size, urls } = weightFiles(model, variant)
    const sizes = urls.map((url) => statSync(folder + url).size)
    assert.equal(
      sizes.reduce((sum, value) => sum + value, 0),
      size,
    )
    // Cloudflare Pages 单个文件的上限
    assert.ok(Math.max(...sizes) < 25 * 1024 * 1024)
  }
})
