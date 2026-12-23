<template>
  <div>
    <div
      class="mt-4 flex flex-wrap items-center gap-1.5"
      role="group"
      :aria-label="words.deviceFilter"
    >
      <button
        v-for="item in DEVICES"
        :key="item"
        type="button"
        class="min-h-9 cursor-pointer rounded-full px-3.5 text-[0.82rem] font-bold"
        :class="
          device === item
            ? 'bg-echo-teal-deep text-white'
            : 'bg-echo-mist text-echo-text hover:text-echo-teal-deep'
        "
        :aria-pressed="device === item"
        @click="choose(item)"
      >
        {{ words.devices[item || 'all'] }}
      </button>
    </div>
    <ul v-if="designs.length" class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <WallpaperDesignCard
        v-for="design in designs"
        :key="design.id"
        v-slot="{ summary }"
        :design="design"
        @use="$emit('use', design)"
      >
        <p class="px-1.5 text-[0.92rem] font-bold">{{ summary }}</p>
        <p class="px-1.5 text-[0.76rem] text-echo-muted">
          {{ words.devices[design.device] }} · {{ design.width }} × {{ design.height }}
        </p>
      </WallpaperDesignCard>
    </ul>
    <div class="grid justify-items-center gap-3 py-8 text-[0.9rem] text-echo-muted" role="status">
      <p v-if="loading" :class="{ 'py-10': !designs.length }">{{ words.loading }}</p>
      <template v-else-if="failed">
        <p>{{ words.referenceFailed }}</p>
        <EchoButton variant="outline" @click="load">{{ words.retry }}</EchoButton>
      </template>
      <EchoButton v-else-if="page < totalPages" variant="outline" @click="load">
        {{ words.more }}
      </EchoButton>
      <p v-else-if="!designs.length" class="py-10">{{ words.referenceEmpty }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'

import EchoButton from '@/components/interaction/EchoButton.vue'
import { useWallpaperText } from '@/composables/lang/wallpaper'
import type { WallpaperDesign } from '@/composables/wallpaper/design'
import { fetchReferences } from '@/composables/wallpaper/designShare'
import type { WallpaperDevice } from '@/composables/wallpaper/types'
import WallpaperDesignCard from './WallpaperDesignCard.vue'

defineEmits<{ use: [design: WallpaperDesign] }>()

const DEVICES: (WallpaperDevice | '')[] = ['', 'phone', 'pc']
const text = useWallpaperText()
const words = computed(() => text.value.designs)
const device = ref<WallpaperDevice | ''>('')
const designs = shallowRef<WallpaperDesign[]>([])
const page = ref(0)
const totalPages = ref(0)
const loading = ref(false)
const failed = ref(false)
let request: AbortController | null = null

/** 接着读下一页 */
async function load() {
  request?.abort()
  const current = new AbortController()
  request = current
  loading.value = true
  failed.value = false
  try {
    // 手机上用不了自由图层，不列出来
    const mode = window.matchMedia('(min-width: 1024px)').matches ? '' : 'grid'
    const next = await fetchReferences(
      page.value + 1,
      { device: device.value, mode },
      current.signal,
    )
    if (current.signal.aborted) return
    const known = new Set(designs.value.map(({ id }) => id))
    designs.value = [...designs.value, ...next.designs.filter(({ id }) => !known.has(id))]
    totalPages.value = next.totalPages
    page.value += 1
  } catch (error) {
    if (current.signal.aborted) return
    console.warn('wallpaper references unavailable', error)
    failed.value = true
  } finally {
    if (request === current) loading.value = false
  }
}

function choose(value: WallpaperDevice | '') {
  if (device.value === value) return
  device.value = value
  designs.value = []
  page.value = 0
  totalPages.value = 0
  void load()
}

onMounted(load)
onBeforeUnmount(() => request?.abort())
</script>
