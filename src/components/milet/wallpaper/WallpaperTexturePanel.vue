<template>
  <fieldset class="grid gap-3">
    <legend class="mb-2 text-[0.86rem]">{{ text.texture.title }}</legend>
    <div class="grid grid-cols-3 gap-2 sm:grid-cols-5">
      <button
        v-for="item in ITEMS"
        :key="item"
        type="button"
        class="grid cursor-pointer gap-1 rounded-control border p-1 text-center text-[0.76rem] font-bold"
        :class="
          settings.texture === item
            ? 'border-echo-teal bg-echo-teal/8'
            : 'border-echo-line-soft bg-white hover:border-echo-teal/50'
        "
        :aria-pressed="settings.texture === item"
        @click="choose(item)"
      >
        <span class="grid h-11 place-items-center overflow-hidden rounded bg-echo-line-soft/60">
          <WallpaperThumb v-if="thumbs[item]" :source="thumbs[item]" />
          <span v-else class="text-lg text-echo-muted" aria-hidden="true">
            {{ item === 'image' ? '＋' : '∅' }}
          </span>
        </span>
        {{ text.texture.kinds[item] }}
      </button>
      <input
        ref="fileInputRef"
        type="file"
        class="hidden"
        accept="image/jpeg,image/png,image/webp"
        @change="onFile"
      />
    </div>
    <template v-if="settings.texture !== 'none'">
      <div class="flex flex-wrap gap-2">
        <button
          v-for="item in ['backdrop', 'all'] as const"
          :key="item"
          type="button"
          :class="chip(settings.textureScope === item)"
          :aria-pressed="settings.textureScope === item"
          @click="settings.textureScope = item"
        >
          {{ text.texture.scopes[item] }}
        </button>
        <button
          v-if="settings.texture === 'image'"
          type="button"
          :class="chip()"
          @click="fileInputRef?.click()"
        >
          {{ text.texture.replace }}
        </button>
        <button v-else type="button" :class="chip()" @click="shuffle">
          {{ settings.texture === 'film' ? text.texture.shuffleFilm : text.texture.shuffle }}
        </button>
      </div>
      <p v-if="settings.textureScope === 'backdrop'" class="text-[0.8rem] text-echo-muted">
        {{ text.texture.backdropNote }}
      </p>
      <div class="grid grid-cols-2 gap-x-5 gap-y-2">
        <WallpaperSlider v-model="settings.textureStrength" :label="text.texture.strength" />
        <WallpaperSlider
          v-model="settings.textureScale"
          :label="text.texture.scale"
          :min="settings.texture === 'image' ? 100 : 40"
          :max="300"
          suffix="%"
        />
      </div>
      <div class="flex flex-wrap gap-2" role="group" :aria-label="text.layer.blend">
        <button
          v-for="item in BLENDS"
          :key="item"
          type="button"
          :class="chip(settings.textureBlend === item)"
          :aria-pressed="settings.textureBlend === item"
          @click="settings.textureBlend = item"
        >
          {{ text.texture.blends[item] }}
        </button>
      </div>
    </template>
  </fieldset>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import { nextFilmSeed } from '@/composables/wallpaper/filmLook'
import { textureLook, TEXTURES } from '@/composables/wallpaper/textures'
import type {
  WallpaperSettings,
  WallpaperTextureBlend,
  WallpaperTextureKind,
  WallpaperTile,
} from '@/composables/wallpaper/types'
import WallpaperSlider from './WallpaperSlider.vue'
import WallpaperThumb from './WallpaperThumb.vue'

const ITEMS = ['none', ...TEXTURES, 'image'] as const
const BLENDS: WallpaperTextureBlend[] = ['hard-light', 'soft-light', 'multiply', 'screen']

const props = defineProps<{
  image: WallpaperTile | null
  grid: boolean
  /** 生成一张内置纹理的小样 */
  sample: (kind: WallpaperTextureKind) => HTMLCanvasElement | null
}>()
const emit = defineEmits<{ upload: [file: File] }>()
/** 与主页面共用同一份设置，直接修改 */
const settings = defineModel<WallpaperSettings>('settings', { required: true })
const text = useWallpaperText()
const fileInputRef = ref<HTMLInputElement | null>(null)
const samples = shallowRef<Record<string, HTMLCanvasElement | null>>({})
const thumbs = computed(() => ({ ...samples.value, image: props.image?.source ?? null }))

function choose(item: (typeof ITEMS)[number]) {
  if (item === 'image' && !props.image) {
    fileInputRef.value?.click()
    return
  }
  if (item === settings.value.texture) {
    // 再点一次已选的纹理就换一种；自己上传的图由“换一张图”处理
    if (item !== 'none' && item !== 'image') shuffle()
    return
  }
  settings.value.texture = item
  if (item === 'film') shuffle()
  if (item !== 'none' && item !== 'image') {
    Object.assign(settings.value, textureLook(item, props.grid))
  }
}

function shuffle() {
  settings.value.textureSeed = nextFilmSeed(settings.value.textureSeed)
}

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) emit('upload', file)
}

function chip(selected = false) {
  return [
    'min-h-11 cursor-pointer rounded-full border px-4 text-[0.86rem] font-bold',
    selected
      ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
      : 'border-echo-line bg-white hover:border-echo-teal',
  ]
}

onMounted(() => {
  samples.value = Object.fromEntries(TEXTURES.map((kind) => [kind, props.sample(kind)]))
})
</script>
