import { defineAsyncComponent, type Component } from 'vue'

/**
 * 服务端也要渲染的异步组件用它，不要直接写 defineAsyncComponent(() => import(...))。
 *
 * 线上的 Pages Function 由 wrangler（esbuild）打成单个文件，动态 import 得到的是普通对象，
 * 没有 __esModule 或 Module 标记。Vue 认不出它是模块，不会取 default，组件会渲染成空注释。
 * 预渲染直接在 Node 里运行，拿到的是真正的模块，看不出这个问题；verify:ssr:local 会同样打包，可以看出来。
 */
export function defineSsrAsyncComponent<T extends Component>(
  loader: () => Promise<{ default: T }>,
) {
  return defineAsyncComponent(() => loader().then((module) => module.default))
}
