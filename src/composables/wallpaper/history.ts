import { computed, shallowRef } from 'vue'

interface Entry<T> {
  key: string
  snapshot: T
}

/** 按内容去重的撤销记录：key 没变就只更新当前这一步，不新增 */
export function createHistory<T>(limit = 40) {
  const entries = shallowRef<Entry<T>[]>([])
  const cursor = shallowRef(-1)

  function commit(key: string, snapshot: T) {
    const current = entries.value[cursor.value]
    if (current?.key === key) {
      current.snapshot = snapshot
      return
    }
    const kept = entries.value.slice(0, cursor.value + 1)
    entries.value = [...kept, { key, snapshot }].slice(-limit)
    cursor.value = entries.value.length - 1
  }

  function step(offset: -1 | 1) {
    const target = entries.value[cursor.value + offset]
    if (!target) return null
    cursor.value += offset
    return target.snapshot
  }

  /** 换成一份全新的内容，之前的步骤不再能撤销 */
  function reset() {
    entries.value = []
    cursor.value = -1
  }

  return {
    commit,
    reset,
    undo: () => step(-1),
    redo: () => step(1),
    snapshots: () => entries.value.map((entry) => entry.snapshot),
    canUndo: computed(() => cursor.value > 0),
    canRedo: computed(() => cursor.value < entries.value.length - 1),
  }
}
