<template>
  <dialog
    ref="dialogRef"
    class="m-auto w-[min(460px,92vw)] rounded-lg bg-white p-0 text-echo-text shadow-xl backdrop:bg-black/45"
    :aria-label="words.title"
    @cancel.prevent="close"
  >
    <div class="grid gap-4 p-5">
      <template v-if="state === 'done'">
        <p class="py-4 text-center text-[1rem] font-bold" role="status">{{ words.done }}</p>
        <EchoButton class="justify-self-center" @click="close">{{ text.close }}</EchoButton>
      </template>
      <template v-else>
        <h2 class="font-serif text-xl text-echo-text-strong">{{ words.title }}</h2>
        <p class="text-[0.88rem] leading-[1.8]">{{ words.lead }}</p>
        <dl
          class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-control bg-echo-mist p-3 text-[0.84rem] leading-relaxed"
        >
          <dt class="font-bold text-echo-teal-deep">{{ words.sent }}</dt>
          <dd>{{ words.sentItems }}</dd>
          <dt class="font-bold text-echo-teal-deep">{{ words.kept }}</dt>
          <dd>{{ words.keptItems }}</dd>
        </dl>
        <p class="text-[0.8rem] text-echo-muted">{{ words.review }}</p>
        <div v-if="verifying" class="grid gap-2">
          <p class="text-[0.84rem]">{{ words.verifying }}</p>
          <SubmissionVerification
            ref="verification"
            :site-key="siteKey"
            :ja="route.params.lang === 'ja'"
            action="wallpaper_design"
            @token="onToken"
          />
        </div>
        <p v-if="error" class="text-[0.84rem] text-echo-rose" role="alert">{{ error }}</p>
        <div class="flex flex-wrap items-center gap-2">
          <EchoButton v-if="!verifying" :disabled="state === 'sending'" @click="start">
            {{ state === 'sending' ? words.submitting : words.submit }}
          </EchoButton>
          <span v-else-if="state === 'sending'" class="text-[0.84rem]" role="status">
            {{ words.submitting }}
          </span>
          <EchoButton variant="outline" @click="close">{{ words.skip }}</EchoButton>
          <label
            v-if="!sharePromptOff()"
            class="ml-auto flex min-h-11 cursor-pointer items-center gap-2 text-[0.8rem] text-echo-muted"
          >
            <input v-model="never" type="checkbox" class="h-4 w-4 accent-echo-teal" />
            {{ words.never }}
          </label>
        </div>
      </template>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'

import EchoButton from '@/components/interaction/EchoButton.vue'
import SubmissionVerification from '@/components/milet/pilgrimage/submission/SubmissionVerification.vue'
import { useWallpaperText } from '@/composables/lang/wallpaper'
import type { WallpaperDesign } from '@/composables/wallpaper/design'
import {
  sharePromptOff,
  turnOffSharePrompt,
  uploadDesign,
} from '@/composables/wallpaper/designShare'

/** 下载壁纸后询问是否上传设计；点了“上传”才会加载真人验证 */
const props = defineProps<{ design: WallpaperDesign }>()
const emit = defineEmits<{ close: []; shared: [] }>()

const route = useRoute()
const text = useWallpaperText()
const words = computed(() => text.value.shareDesign)
const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''
const dialogRef = ref<HTMLDialogElement | null>(null)
const verification = ref<InstanceType<typeof SubmissionVerification> | null>(null)
const state = ref<'asking' | 'sending' | 'done'>('asking')
const verifying = ref(false)
const never = ref(false)
const error = ref('')

function start() {
  error.value = ''
  if (siteKey) verifying.value = true
  else void send('')
}

function onToken(token: string) {
  if (token && state.value === 'asking') void send(token)
}

async function send(token: string) {
  state.value = 'sending'
  error.value = ''
  try {
    await uploadDesign(props.design, token)
    state.value = 'done'
    emit('shared')
  } catch (cause) {
    const code = cause instanceof Error ? cause.message : ''
    state.value = 'asking'
    error.value =
      { RATE_LIMITED: words.value.limited, VERIFICATION_FAILED: words.value.verifyFailed }[code] ??
      words.value.failed
    // 验证结果只能用一次；收起后由用户再点一次上传，不会自动反复提交
    verifying.value = false
  }
}

function close() {
  if (never.value) turnOffSharePrompt()
  emit('close')
}

onMounted(() => dialogRef.value?.showModal())
onBeforeUnmount(() => dialogRef.value?.close())
</script>
