<template>
  <!-- 在新标签页打开，做到一半的壁纸留在原处 -->
  <p>
    {{ copy.lead
    }}<RouterLink
      :to="feedbackLink"
      target="_blank"
      :title="copy.newTab"
      class="font-bold text-echo-teal-deep underline underline-offset-4"
      >{{ copy.form }}</RouterLink
    >{{ copy.end }}
  </p>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { useWallpaperText } from '@/composables/lang/wallpaper'
import { withLangParam } from '@/composables/useLangRoute'

const route = useRoute()
const text = useWallpaperText()
const copy = computed(() => text.value.feedback)
const feedbackLink = computed(() =>
  withLangParam(
    { name: 'aboutMe', hash: '#about-feedback' },
    route.params.lang === 'ja' ? 'ja' : 'zh',
  ),
)
</script>
