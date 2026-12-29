import assert from 'node:assert/strict'
import test from 'node:test'

import { createSSRApp } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

import { createLangPlugin } from '../../src/plugins/LangPlugin'

const component = { render: () => null }

async function createSite(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/:lang(zh|ja)/list', name: 'list', component },
      { path: '/:lang(zh|ja)/detail', name: 'detail', component },
      { path: '/plain', name: 'plain', component },
    ],
  })
  const state = { lang: 'zh' as SupportedLang }
  const app = createSSRApp(component)
  app.use(router)
  app.use(createLangPlugin({ state, router, currentPath: path }))
  await router.push(path)
  const current = () => {
    const { lang } = app.config.globalProperties.$lang
    assert.equal(state.lang, lang)
    return lang
  }
  /** 内存历史的前进后退是异步的，等导航完成 */
  const go = (delta: number) =>
    new Promise<void>((resolve) => {
      const stop = router.afterEach(() => {
        stop()
        resolve()
      })
      router.go(delta)
    })
  return { router, current, go }
}

test('首次打开时按网址决定语言', async () => {
  assert.equal((await createSite('/zh/list')).current(), 'zh')
  assert.equal((await createSite('/ja/list')).current(), 'jp')
})

test('在第二页切换语言后，前进后退时语言始终和网址一致', async () => {
  const { router, current, go } = await createSite('/zh/list')
  await router.push('/zh/detail')
  await router.replace({ name: 'detail', params: { lang: 'ja' } })
  assert.equal(current(), 'jp')

  await go(-1)
  assert.equal(router.currentRoute.value.fullPath, '/zh/list')
  assert.equal(current(), 'zh')

  await go(1)
  assert.equal(router.currentRoute.value.fullPath, '/ja/detail')
  assert.equal(current(), 'jp')
})

test('导航被拦下时语言不变；网址里没有语言时保持原样', async () => {
  const { router, current } = await createSite('/zh/list')
  const stop = router.beforeEach((to) => to.params.lang !== 'ja')
  await router.push('/ja/detail')
  assert.equal(router.currentRoute.value.fullPath, '/zh/list')
  assert.equal(current(), 'zh')
  stop()

  await router.push('/ja/detail')
  await router.push('/plain')
  assert.equal(current(), 'jp')
})
