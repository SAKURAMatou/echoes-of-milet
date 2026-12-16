<template>
  <LiveDetailShell :theme-preset="payload?.displayConfig?.themePreset">
    <div
      class="relative z-20 mx-auto max-w-7xl px-4 pt-4 sm:px-7"
    >
      <div class="rounded-lg border border-echo-gold/32 bg-echo-gold/10 px-4 py-3 text-sm text-echo-paper">
        {{ routeLang === 'ja' ? 'Live Archive preview' : 'Live Archive 预览' }}
      </div>
    </div>
    <LiveEventDetailContent
      :payload="payload"
      :loading="loading"
      :error="error"
      :lang="lang"
      :route-lang="routeLang"
    />
  </LiveDetailShell>
</template>

<script setup lang="ts">
import { computed, onMounted, onServerPrefetch, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import LiveDetailShell from '@/components/milet/live/LiveDetailShell.vue'
import LiveEventDetailContent from '@/components/milet/live/LiveEventDetailContent.vue'
import {
  fetchLiveEventPreview,
  livePreviewCacheKey,
  normalizeLiveLang,
  type LiveEventDetailPayload,
} from '@/composables/liveArchive'
import { useAppState } from '@/composables/useAppState'
import { useSiteInteraction } from '@/composables/site-interaction'

const route = useRoute()
const appState = useAppState()
const interaction = useSiteInteraction()
const routeLang = computed(() => (String(route.params.lang) === 'ja' ? 'ja' : 'zh'))
const lang = computed(() => normalizeLiveLang(routeLang.value))
const previewId = computed(() => String(route.params.previewId || '').trim())
const token = computed(() => String(route.query.token || '').trim())
const previewKey = computed(() => livePreviewCacheKey(previewId.value, token.value, lang.value))
const payload = ref<LiveEventDetailPayload | null>(
  appState.miletLivePreviewData?.key === previewKey.value
    ? appState.miletLivePreviewData.payload
    : null,
)
const loading = ref(false)
// 服务端取数失败时，用记录下来的错误还原同一个错误状态，避免水合时首屏结构不一致
const error = ref(appState.ssrLoadErrors[previewKey.value] ?? '')

async function loadPreview() {
  if (!previewId.value || !token.value) {
    error.value =
      routeLang.value === 'ja'
        ? 'Preview link is missing token. Please generate a new preview link in admin.'
        : '预览链接缺少 token，请在管理端重新生成预览链接。'
    if (import.meta.env.SSR) appState.ssrLoadErrors[previewKey.value] = error.value
    return
  }

  if (appState.miletLivePreviewData?.key === previewKey.value) {
    payload.value = appState.miletLivePreviewData.payload
    return
  }

  const requestedKey = previewKey.value
  loading.value = true
  error.value = ''
  delete appState.ssrLoadErrors[requestedKey]
  try {
    const nextPayload = await fetchLiveEventPreview(previewId.value, token.value, lang.value)
    payload.value = nextPayload
    appState.miletLivePreviewData = { key: previewKey.value, payload: nextPayload }
  } catch (err) {
    error.value =
      err instanceof Error
        ? err.message
        : routeLang.value === 'ja'
          ? 'Preview has expired. Please generate a new preview link.'
          : '预览已失效，请在管理端重新生成预览链接。'
    if (import.meta.env.SSR) appState.ssrLoadErrors[requestedKey] = error.value
    payload.value = null
  } finally {
    loading.value = false
  }
}



onServerPrefetch(loadPreview)

onMounted(() => {
  interaction.announce(routeLang.value === 'ja' ? 'Live Archive preview' : 'Live Archive 预览')
  if (!payload.value && appState.miletLivePreviewData?.key !== previewKey.value) {
    void loadPreview()
  }
})

watch([previewId, token, routeLang], () => {
  if (!import.meta.env.SSR) void loadPreview()
})

</script>
