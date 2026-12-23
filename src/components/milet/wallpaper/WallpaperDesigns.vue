<template>
  <WallpaperDialog :title="text.designs.title" :close-label="text.close" @close="$emit('close')">
    <div class="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
      <div class="flex gap-1 border-b border-echo-line-soft" role="tablist">
        <button
          v-for="item in TABS"
          :key="item"
          type="button"
          role="tab"
          class="-mb-px min-h-11 cursor-pointer border-b-2 px-4 text-[0.92rem] font-bold"
          :class="
            tab === item
              ? 'border-echo-teal-deep text-echo-teal-deep'
              : 'border-transparent text-echo-muted hover:text-echo-text'
          "
          :aria-selected="tab === item"
          @click="tab = item"
        >
          {{ text.designs.tabs[item] }}
        </button>
      </div>
      <p class="mt-4 text-[0.88rem] leading-[1.8] text-echo-muted">
        {{ tab === 'mine' ? text.designs.note : text.designs.referenceNote }}
      </p>
      <p
        v-if="message"
        class="mt-3 rounded-control bg-echo-paper px-3 py-2 text-[0.84rem]"
        role="status"
      >
        {{ message }}
      </p>
      <WallpaperReferences v-if="tab === 'reference'" @use="$emit('use', $event)" />
      <p v-else-if="!designs.length" class="py-16 text-center text-[0.92rem] text-echo-muted">
        {{ text.designs.empty }}
      </p>
      <ul v-else class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <WallpaperDesignCard
          v-for="design in designs"
          :key="design.id"
          :design="design"
          @use="$emit('use', design)"
        >
          <template #default="{ summary }">
            <input
              type="text"
              maxlength="40"
              class="h-9 w-full rounded-control border border-transparent px-1.5 text-[0.92rem] font-bold placeholder:font-bold placeholder:text-echo-text hover:border-echo-line focus:border-echo-teal max-lg:text-base"
              :value="design.name"
              :placeholder="summary"
              :aria-label="text.designs.name"
              @change="$emit('rename', design.id, ($event.target as HTMLInputElement).value)"
              @keydown.enter="($event.target as HTMLInputElement).blur()"
            />
            <p class="px-1.5 text-[0.76rem] leading-relaxed text-echo-muted">
              <template v-if="design.name">{{ summary }}<br /></template>
              {{ design.width }} × {{ design.height }} · {{ formatTime(design.savedAt) }}
            </p>
          </template>
          <template #actions>
            <button
              type="button"
              class="grid h-11 w-10 cursor-pointer place-items-center rounded-control text-echo-teal-deep hover:bg-echo-mist"
              :aria-label="text.designs.download"
              :title="text.designs.download"
              @click="$emit('download', design)"
            >
              <WallpaperIcon name="download" class="h-5 w-5" />
            </button>
            <button
              type="button"
              class="grid h-11 min-w-10 cursor-pointer place-items-center rounded-control text-[0.8rem] font-bold"
              :class="
                removing === design.id
                  ? 'bg-echo-rose px-2.5 text-white'
                  : 'text-echo-muted hover:bg-echo-mist'
              "
              :aria-label="removing === design.id ? text.designs.confirm : text.designs.remove"
              :title="text.designs.remove"
              @click="remove(design.id)"
              @blur="removing = ''"
            >
              <template v-if="removing === design.id">{{ text.designs.confirm }}</template>
              <WallpaperIcon v-else name="remove" class="h-5 w-5" />
            </button>
          </template>
        </WallpaperDesignCard>
      </ul>
    </div>
    <footer
      v-if="tab === 'mine'"
      class="flex shrink-0 flex-wrap items-center gap-2 border-t border-echo-line-soft px-4 py-3 sm:px-5"
    >
      <WallpaperToolButton
        row
        class="px-3.5"
        icon="plus"
        :label="text.designs.keep"
        :disabled="!canKeep"
        @click="$emit('keep')"
      />
      <WallpaperToolButton
        row
        class="px-3.5"
        icon="image"
        :label="text.designs.import"
        @click="fileRef?.click()"
      />
      <span class="text-[0.76rem] text-echo-muted max-sm:w-full">
        {{ fillText(text.designs.limit, { count: designs.length, max: MAX_DESIGNS }) }}
      </span>
      <input
        ref="fileRef"
        type="file"
        class="hidden"
        accept="application/json,.json"
        @change="onFile"
      />
    </footer>
  </WallpaperDialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import type { WallpaperDesign } from '@/composables/wallpaper/design'
import { MAX_DESIGNS } from '@/composables/wallpaper/designStore'
import WallpaperDesignCard from './WallpaperDesignCard.vue'
import WallpaperDialog from './WallpaperDialog.vue'
import WallpaperIcon from './WallpaperIcon.vue'
import WallpaperReferences from './WallpaperReferences.vue'
import WallpaperToolButton from './WallpaperToolButton.vue'

defineProps<{
  designs: WallpaperDesign[]
  canKeep: boolean
  message: string
  formatTime: (time: number) => string
}>()
const emit = defineEmits<{
  close: []
  keep: []
  use: [design: WallpaperDesign]
  download: [design: WallpaperDesign]
  rename: [id: string, name: string]
  remove: [id: string]
  import: [file: File]
}>()

export type DesignTab = 'reference' | 'mine'
const TABS: DesignTab[] = ['reference', 'mine']
const tab = defineModel<DesignTab>('tab', { required: true })
const text = useWallpaperText()
const fileRef = ref<HTMLInputElement | null>(null)
/** 删除不能撤销，点两次才执行 */
const removing = ref('')

function remove(id: string) {
  if (removing.value === id) {
    removing.value = ''
    emit('remove', id)
  } else removing.value = id
}

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) emit('import', file)
}
</script>
