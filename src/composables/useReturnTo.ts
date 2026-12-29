import { useRouter, type RouteLocationRaw } from 'vue-router'

/**
 * “返回上级页面”的点击处理。
 * 上一页正好就是目标页（语言也相同）时用浏览器回退：能回到原来的滚动位置，也不会多出一条历史记录。
 * 直接打开网址、从别处进来或中途切换过语言时，正常跳转过去。
 */
export function useReturnTo() {
  const router = useRouter()

  return (event: MouseEvent, to: RouteLocationRaw) => {
    // 新标签页打开等操作交给浏览器
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return
    }
    event.preventDefault()

    const target = router.resolve(to)
    const previous = router.options.history.state.back
    if (typeof previous === 'string') {
      const { name, params } = router.resolve(previous)
      if (name === target.name && String(params.lang) === String(target.params.lang)) {
        router.back()
        return
      }
    }
    void router.push(to)
  }
}
