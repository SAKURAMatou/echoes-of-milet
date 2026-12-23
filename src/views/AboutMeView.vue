<template>
  <div class="ln">
    <div class="ln-wrap">
      <!-- 抬头：目录号、标题、导语、署名与本页目录；右侧竖排侧标像日本 CD 的帯 -->
      <header id="about-intro" class="ln-head">
        <div class="ln-obi" aria-hidden="true">
          <span>EOM-0001</span>
          <b>{{ copy.header.obi }}</b>
          <span>LINER NOTES</span>
        </div>
        <p class="ln-catalog">{{ copy.header.catalog }}</p>
        <h1 class="ln-title">{{ copy.header.title }}</h1>
        <p class="ln-sub">{{ copy.header.sub }}</p>
        <p class="ln-tagline">{{ copy.header.tagline }}</p>
        <p class="ln-lead">{{ copy.header.lead }}</p>
        <p class="ln-byline">
          <span>{{ copy.header.byline }}</span>
          <i aria-hidden="true"></i>
          <span>{{ copy.header.revised }}</span>
        </p>
        <nav :aria-label="copy.header.indexLabel">
          <ol class="ln-index">
            <li v-for="(section, index) in sections" :key="section.id">
              <a :href="`#${section.id}`" @click="onIndexClick($event, section.id)">
                <span aria-hidden="true">{{ ROMAN[index] }}</span>
                {{ section.head.index || section.head.title }}
              </a>
            </li>
          </ol>
        </nav>
      </header>

      <!-- i. 写在前面：贴着胶带的横线信纸 -->
      <section id="about-letter" class="ln-sec" aria-labelledby="about-letter-title">
        <SectionHead id="about-letter-title" :no="ROMAN[0]" :head="copy.sections.letter" />
        <div class="ln-letter">
          <span class="ln-tape" aria-hidden="true"></span>
          <div class="ln-letter-body">
            <p v-for="paragraph in copy.letter.paragraphs" :key="paragraph">{{ paragraph }}</p>
            <p class="ln-ps"><b>P.S.</b>{{ copy.letter.ps }}</p>
            <p class="ln-sign">{{ copy.letter.sign }}</p>
          </div>
        </div>
      </section>

      <!-- ii.「echoes」的由来：保留原文分行的歌词页，中间是《Rewrite》的一句 -->
      <section id="about-name" class="ln-sec" aria-labelledby="about-name-title">
        <SectionHead id="about-name-title" :no="ROMAN[1]" :head="copy.sections.name" />
        <div class="ln-lyric">
          <p v-for="(stanza, index) in copy.name.stanzas" :key="index" class="ln-stanza">
            <span v-for="line in stanza" :key="line">{{ line }}</span>
          </p>
          <figure class="ln-pull">
            <blockquote>
              {{ copy.name.lyric.line }}<span>{{ copy.name.lyric.echo }}</span>
            </blockquote>
            <figcaption>{{ copy.name.lyric.source }}</figcaption>
          </figure>
          <p class="ln-stanza">
            <span v-for="line in copy.name.after" :key="line">{{ line }}</span>
          </p>
        </div>
      </section>

      <!-- iii. 制作名单：CD 内页 credits 的排法 -->
      <section id="about-credits" class="ln-sec" aria-labelledby="about-credits-title">
        <SectionHead id="about-credits-title" :no="ROMAN[2]" :head="copy.sections.credits" />
        <dl class="ln-credits">
          <div v-for="credit in copy.credits" :key="credit.role" class="ln-credit">
            <dt class="ln-role">
              {{ credit.role }}<small>{{ credit.label }}</small>
            </dt>
            <span class="ln-leader" aria-hidden="true"></span>
            <dd class="ln-val">
              <a v-if="credit.href" :href="credit.href" target="_blank" rel="noopener noreferrer">
                {{ credit.value }}
              </a>
              <template v-else>{{ credit.value }}</template>
              <small v-if="credit.note">{{ credit.note }}</small>
            </dd>
          </div>
        </dl>
      </section>

      <!-- iv. 回函：反馈表单做成明信片 -->
      <section id="about-feedback" class="ln-sec" aria-labelledby="about-feedback-title">
        <SectionHead id="about-feedback-title" :no="ROMAN[3]" :head="copy.sections.reply" />
        <p class="ln-reply-desc">
          {{ copy.reply.desc }}<br />
          {{ copy.reply.mail }}<a :href="`mailto:${CONTACT_EMAIL}`">{{ CONTACT_EMAIL }}</a>
        </p>

        <form novalidate @submit.prevent="openConfirm">
          <div class="ln-card">
            <div class="ln-card-head">
              <div>
                <p class="ln-pc">{{ copy.reply.postcard }}</p>
                <p class="ln-pc-sub">{{ copy.reply.postcardSub }}</p>
                <div class="ln-zip" aria-hidden="true">
                  <span v-for="(char, index) in ZIP" :key="index" :class="{ gap: char === ' ' }">
                    {{ char === ' ' ? '' : char }}
                  </span>
                </div>
              </div>
              <div class="ln-stamp-wrap" aria-hidden="true">
                <span class="ln-postmark">ECHOES<br />OF<br />MILET</span>
                <span class="ln-stamp">
                  <span><i></i><b>MILES</b></span>
                </span>
              </div>
            </div>

            <div class="ln-addr">
              <div class="ln-to">
                <p class="ln-label">
                  <b
                    >{{ copy.reply.to.en }}<small>{{ copy.reply.to.label }}</small></b
                  >
                </p>
                <p class="ln-to-name">
                  {{ copy.reply.to.name }}<span>{{ copy.reply.to.site }}</span>
                </p>
              </div>

              <div class="ln-field">
                <label class="ln-label" for="about-email">
                  <b
                    >{{ copy.reply.from.en }}<small>{{ copy.reply.from.label }}</small></b
                  >
                </label>
                <input
                  id="about-email"
                  v-model.trim="form.email"
                  class="ln-input"
                  :class="{ 'is-invalid': errors.email }"
                  type="email"
                  autocomplete="email"
                  :placeholder="copy.reply.from.placeholder"
                  :aria-invalid="Boolean(errors.email)"
                  :aria-describedby="errors.email ? 'about-email-error' : undefined"
                  @blur="validateField('email')"
                />
                <p v-if="errors.email" id="about-email-error" class="ln-error">
                  {{ errors.email }}
                </p>
              </div>

              <div class="ln-field">
                <label class="ln-label" for="about-title">
                  <b
                    >{{ copy.reply.re.en }}<small>{{ copy.reply.re.label }}</small></b
                  >
                  <em>{{ form.title.length }}/{{ TITLE_MAX }}</em>
                </label>
                <input
                  id="about-title"
                  ref="titleInputRef"
                  v-model.trim="form.title"
                  class="ln-input"
                  :class="{ 'is-invalid': errors.title }"
                  type="text"
                  :maxlength="TITLE_MAX"
                  autocomplete="off"
                  :placeholder="copy.reply.re.placeholder"
                  :aria-invalid="Boolean(errors.title)"
                  :aria-describedby="errors.title ? 'about-title-error' : undefined"
                  @blur="validateField('title')"
                />
                <div class="ln-chips" role="group" :aria-label="copy.reply.chipsLabel">
                  <button
                    v-for="chip in copy.reply.chips"
                    :key="chip"
                    type="button"
                    class="ln-chip"
                    :aria-pressed="activeChip === chip"
                    @click="applyChip(chip)"
                  >
                    {{ chip }}
                  </button>
                </div>
                <p v-if="errors.title" id="about-title-error" class="ln-error">
                  {{ errors.title }}
                </p>
              </div>
            </div>

            <div class="ln-msg">
              <label class="ln-label" for="about-content">
                <b
                  >{{ copy.reply.message.en }}<small>{{ copy.reply.message.label }}</small></b
                >
                <em>{{ form.content.length }}/{{ CONTENT_MAX }}</em>
              </label>
              <textarea
                id="about-content"
                v-model.trim="form.content"
                class="ln-textarea"
                :class="{ 'is-invalid': errors.content }"
                :maxlength="CONTENT_MAX"
                :placeholder="copy.reply.message.placeholder"
                :aria-invalid="Boolean(errors.content)"
                :aria-describedby="errors.content ? 'about-content-error' : undefined"
                @blur="validateField('content')"
              ></textarea>
              <p v-if="errors.content" id="about-content-error" class="ln-error">
                {{ errors.content }}
              </p>
            </div>

            <div class="hidden" aria-hidden="true">
              <label for="about-website">{{ copy.reply.honeypotLabel }}</label>
              <input
                id="about-website"
                v-model.trim="form.website"
                type="text"
                autocomplete="off"
                tabindex="-1"
              />
            </div>
          </div>

          <div class="ln-send">
            <!-- 有站点 key 时才渲染。SSG 阶段先输出中性的“加载中”占位，挂载后由 Turnstile 渲染进容器 -->
            <div v-if="turnstileEnabled" class="ln-turnstile-wrap">
              <div class="ln-turnstile" :class="`is-${turnstileStatus}`">
                <div ref="turnstileRef" class="ln-turnstile-widget"></div>
                <p v-if="turnstileStatus !== 'ready'" class="ln-turnstile-note">
                  <i v-if="turnstileStatus === 'loading'" aria-hidden="true"></i>
                  {{
                    turnstileStatus === 'failed'
                      ? copy.reply.turnstileFailed
                      : copy.reply.turnstileLoading
                  }}
                </p>
              </div>
              <p v-if="errors.turnstile" class="ln-error">{{ errors.turnstile }}</p>
            </div>
            <p v-else-if="errors.turnstile" class="ln-error">{{ errors.turnstile }}</p>

            <div class="ln-send-right">
              <p>{{ copy.reply.hint }}</p>
              <EchoButton
                ref="submitTriggerRef"
                type="submit"
                track="sage"
                :icon="isSubmitting ? undefined : 'arrow'"
                :disabled="isSubmitting"
                class="ln-submit"
              >
                {{ isSubmitting ? copy.reply.submitting : copy.reply.submit }}
              </EchoButton>
            </div>
          </div>
        </form>
      </section>

      <!-- 页脚：非官方声明与版权说明 -->
      <footer class="ln-fine">
        <div>
          <p v-for="item in copy.fine.items" :key="item.key">
            <b>{{ item.key }}</b
            >{{ item.body }}
          </p>
        </div>
        <p class="ln-fine-mark">
          <strong>{{ copy.fine.mark[0] }}</strong>
          <span v-for="line in copy.fine.mark.slice(1)" :key="line">{{ line }}</span>
        </p>
      </footer>
    </div>

    <teleport v-if="isClientReady" to="body">
      <transition name="ln-fade">
        <div v-if="showConfirm" class="ln-overlay" @click.self="closeConfirm()">
          <div
            ref="confirmDialogRef"
            class="ln-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-confirm-title"
            @keydown="handleConfirmKeydown"
          >
            <p class="ln-pc-sub">{{ copy.confirm.eyebrow }}</p>
            <h2 id="about-confirm-title">{{ copy.confirm.title }}</h2>
            <p class="ln-dialog-desc">{{ copy.confirm.desc }}</p>
            <dl class="ln-dl">
              <div>
                <dt>{{ copy.reply.to.en }}</dt>
                <dd>{{ copy.reply.to.name }} · {{ copy.reply.to.site }}</dd>
              </div>
              <div>
                <dt>{{ copy.reply.from.en }}</dt>
                <dd class="break-all">{{ form.email }}</dd>
              </div>
              <div>
                <dt>{{ copy.reply.re.en }}</dt>
                <dd>{{ form.title }}</dd>
              </div>
              <div>
                <dt>{{ copy.reply.message.en }}</dt>
                <dd class="is-hand">{{ form.content }}</dd>
              </div>
            </dl>
            <div class="ln-actions">
              <EchoButton
                ref="confirmBackRef"
                variant="outline"
                :disabled="isSubmitting"
                @click="closeConfirm()"
              >
                {{ copy.confirm.back }}
              </EchoButton>
              <EchoButton track="sage" :disabled="isSubmitting" @click="submitForm">
                {{ isSubmitting ? copy.reply.submitting : copy.confirm.submit }}
              </EchoButton>
            </div>
          </div>
        </div>
      </transition>
    </teleport>

    <teleport v-if="isClientReady" to="body">
      <transition name="ln-toast">
        <div v-if="toast.visible" class="ln-toast" :class="`is-${toast.tone}`" role="status">
          <p>{{ toast.tone === 'error' ? copy.toast.failedTitle : copy.toast.title }}</p>
          <p>{{ toast.message }}</p>
        </div>
      </transition>
    </teleport>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  defineComponent,
  getCurrentInstance,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
  type PropType,
} from 'vue'

import axiosInstance from '@/AxiosUtil'
import EchoButton from '@/components/interaction/EchoButton.vue'
import { ABOUT_COPY, type AboutLang, type AboutSectionHead } from '@/composables/lang/AboutMedata'
import { apiRoutes } from '@/config/api'
import { useSiteInteraction } from '@/composables/site-interaction'
import { usePageScroll } from '@/composables/page-scroll'
import { usePageAnchorScroll } from '@/composables/usePageAnchorScroll'
import { usePetOverlay } from '@/composables/pet'
import { CONTACT_EMAIL } from '@/config/contact'

type FieldName = 'email' | 'title' | 'content' | 'turnstile'
type TurnstileStatus = 'loading' | 'ready' | 'failed'

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string
  reset: (widgetId?: string) => void
}

const ROMAN = ['i.', 'ii.', 'iii.', 'iv.']
/** 明信片左上角的“邮编”格子，空格是两组之间的间隔 */
const ZIP = 'EOM 0001'.split('')
const TITLE_MAX = 120
const CONTENT_MAX = 2000
const CHIP_SEPARATOR = '：'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const turnstileApi = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile

/** 段落小标题：罗马数字 + 标题 + 英文小字，右侧一条细线 */
const SectionHead = defineComponent({
  props: {
    id: { type: String, required: true },
    no: { type: String, required: true },
    head: { type: Object as PropType<AboutSectionHead>, required: true },
  },
  setup(props) {
    return () =>
      h('header', { class: 'ln-sec-head' }, [
        h('span', { class: 'ln-no', 'aria-hidden': 'true' }, props.no),
        h('h2', { id: props.id, class: 'ln-sec-title' }, props.head.title),
        h('span', { class: 'ln-sec-en' }, props.head.en),
      ])
  },
})

const instance = getCurrentInstance()
const global = instance!.appContext.config.globalProperties
const interaction = useSiteInteraction()
const pageScroll = usePageScroll()
const { scrollToPageAnchor } = usePageAnchorScroll()

const activeLang = computed<AboutLang>(() => (global.$lang?.lang === 'jp' ? 'jp' : 'zh'))
const copy = computed(() => ABOUT_COPY[activeLang.value])
const sections = computed(() => [
  { id: 'about-letter', head: copy.value.sections.letter },
  { id: 'about-name', head: copy.value.sections.name },
  { id: 'about-credits', head: copy.value.sections.credits },
  { id: 'about-feedback', head: copy.value.sections.reply },
])

const form = reactive({
  email: '',
  title: '',
  content: '',
  website: '',
})

const errors = reactive<Record<FieldName, string>>({
  email: '',
  title: '',
  content: '',
  turnstile: '',
})

const toast = reactive({
  visible: false,
  message: '',
  tone: 'success' as 'success' | 'error',
})

const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''
const feedbackApiUrl = apiRoutes.aboutFeedback
const turnstileEnabled = Boolean(turnstileSiteKey)

const showConfirm = ref(false)
usePetOverlay(() => showConfirm.value, 'about-confirm')
const isSubmitting = ref(false)
const isClientReady = ref(false)
const turnstileRef = ref<HTMLElement | null>(null)
const turnstileStatus = ref<TurnstileStatus>('loading')
const turnstileToken = ref('')
const widgetId = ref<string | null>(null)
const titleInputRef = ref<HTMLInputElement | null>(null)
const submitTriggerRef = ref<InstanceType<typeof EchoButton> | null>(null)
const confirmDialogRef = ref<HTMLElement | null>(null)
const confirmBackRef = ref<InstanceType<typeof EchoButton> | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | null = null
let releaseConfirmLock: (() => void) | null = null

function onIndexClick(event: MouseEvent, id: string) {
  event.preventDefault()
  void scrollToPageAnchor(`#${id}`, { history: 'replace' })
}

function chipPrefix(chip: string) {
  return `${chip}${CHIP_SEPARATOR}`
}

/** 标题以哪个快捷标签开头，就把那个标签显示为选中 */
const activeChip = computed(
  () => copy.value.reply.chips.find((chip) => form.title.startsWith(chipPrefix(chip))) || '',
)

/** 快捷标签只是给标题加上前缀：再点一次同一个标签会去掉前缀，点别的标签会替换前缀 */
function applyChip(chip: string) {
  const current = activeChip.value
  const rest = current ? form.title.slice(chipPrefix(current).length) : form.title
  form.title = (current === chip ? rest : `${chipPrefix(chip)}${rest}`).slice(0, TITLE_MAX)
  if (errors.title) validateField('title')
  void nextTick(() => {
    const input = titleInputRef.value
    if (!input) return
    input.focus({ preventScroll: true })
    input.setSelectionRange(input.value.length, input.value.length)
  })
}

function validateField(field: FieldName) {
  const validation = copy.value.validation

  if (field === 'email') {
    errors.email = !form.email
      ? validation.emailRequired
      : !EMAIL_PATTERN.test(form.email)
        ? validation.emailInvalid
        : ''
    return !errors.email
  }

  if (field === 'title') {
    errors.title = !form.title
      ? validation.titleRequired
      : form.title.length > TITLE_MAX
        ? validation.titleTooLong
        : ''
    return !errors.title
  }

  if (field === 'content') {
    errors.content = !form.content
      ? validation.contentRequired
      : form.content.length > CONTENT_MAX
        ? validation.contentTooLong
        : ''
    return !errors.content
  }

  errors.turnstile = turnstileEnabled && !turnstileToken.value ? validation.turnstileRequired : ''
  return !errors.turnstile
}

function validateForm() {
  // 逐项校验，让所有错误一次性显示出来
  const results = (['email', 'title', 'content', 'turnstile'] as FieldName[]).map(validateField)

  if (form.website) {
    errors.turnstile = copy.value.validation.honeypotBlocked
    return false
  }

  return results.every(Boolean)
}

function openConfirm() {
  if (!validateForm()) {
    const firstInvalid = (['email', 'title', 'content'] as const).find((field) => errors[field])
    if (firstInvalid) {
      document.getElementById(`about-${firstInvalid}`)?.focus({ preventScroll: false })
    }
    interaction.announce(copy.value.validation.checkForm)
    return
  }
  showConfirm.value = true
}

function closeConfirm(restoreFocus = true) {
  showConfirm.value = false
  if (restoreFocus) submitTriggerRef.value?.focus({ preventScroll: true })
}

function handleConfirmKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && !isSubmitting.value) {
    event.preventDefault()
    closeConfirm()
    return
  }
  if (event.key !== 'Tab' || !confirmDialogRef.value) return
  const controls = Array.from(
    confirmDialogRef.value.querySelectorAll<HTMLElement>('button:not([disabled])'),
  )
  if (!controls.length) return
  const first = controls[0]
  const last = controls[controls.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function resetForm() {
  form.email = ''
  form.title = ''
  form.content = ''
  form.website = ''
  errors.email = ''
  errors.title = ''
  errors.content = ''
  errors.turnstile = ''
  turnstileToken.value = ''
  showConfirm.value = false
  resetTurnstile()
}

function showToast(message: string, tone: 'success' | 'error' = 'success') {
  toast.message = message
  toast.tone = tone
  toast.visible = true
  interaction.announce(message)

  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.visible = false
  }, 3200)
}

async function submitForm() {
  if (!validateForm()) {
    showConfirm.value = false
    return
  }

  isSubmitting.value = true

  const payload = {
    email: form.email,
    title: form.title,
    content: form.content,
    locale: activeLang.value,
    source: 'about-me',
    turnstileToken: turnstileToken.value || null,
    honeypot: form.website || '',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    submittedAt: new Date().toISOString(),
  }

  try {
    if (feedbackApiUrl) {
      await axiosInstance.post(feedbackApiUrl, payload)
    } else {
      await new Promise((resolve) => setTimeout(resolve, 700))
    }

    resetForm()
    showToast(copy.value.toast.message)
  } catch (error) {
    console.error('about feedback submit failed', error)
    showConfirm.value = false
    showToast(copy.value.validation.submitFailed, 'error')
  } finally {
    isSubmitting.value = false
  }
}

function resetTurnstile() {
  if (!turnstileEnabled || widgetId.value === null) return
  turnstileApi()?.reset(widgetId.value)
}

function ensureTurnstileScript() {
  return new Promise<TurnstileApi | null>((resolve, reject) => {
    if (turnstileApi()) {
      resolve(turnstileApi() ?? null)
      return
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile="true"]')
    if (existing) {
      existing.addEventListener('load', () => resolve(turnstileApi() ?? null), { once: true })
      existing.addEventListener('error', reject, { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.defer = true
    script.dataset.turnstile = 'true'
    script.onload = () => resolve(turnstileApi() ?? null)
    script.onerror = reject
    document.head.appendChild(script)
  })
}

async function renderTurnstile() {
  if (!turnstileEnabled || !turnstileRef.value || widgetId.value !== null) return

  try {
    const api = await ensureTurnstileScript()
    if (!api || !turnstileRef.value) throw new Error('turnstile api unavailable')

    widgetId.value = api.render(turnstileRef.value, {
      sitekey: turnstileSiteKey,
      theme: 'light',
      callback(token: string) {
        turnstileToken.value = token
        errors.turnstile = ''
      },
      'expired-callback'() {
        turnstileToken.value = ''
      },
      'error-callback'() {
        turnstileToken.value = ''
      },
    })
    turnstileStatus.value = 'ready'
  } catch (error) {
    console.error('turnstile load failed', error)
    turnstileStatus.value = 'failed'
  }
}

onMounted(() => {
  isClientReady.value = true
  if (!turnstileEnabled && import.meta.env.DEV) {
    console.warn('[about] 未配置 VITE_TURNSTILE_SITE_KEY，回函不会显示安全验证。')
  }
  void renderTurnstile()
})

watch(showConfirm, async (open) => {
  releaseConfirmLock?.()
  releaseConfirmLock = null
  if (!open) return
  releaseConfirmLock = pageScroll.lockPageScroll('about-confirm')
  await nextTick()
  confirmBackRef.value?.focus({ preventScroll: true })
})

onBeforeUnmount(() => {
  if (toastTimer) clearTimeout(toastTimer)
  releaseConfirmLock?.()
  releaseConfirmLock = null
})
</script>

<style scoped>
/*
 * About = Liner Notes：CD 内页说明书的版式。
 * 配色、字体全部来自 tokens.css；只在这里写 Tailwind 不好表达的纸张横线、侧标、邮票等细节。
 */
/* 确认框和提示 Teleport 到 body，不在 .ln 里面，共用的变量要一起声明 */
.ln,
.ln-overlay,
.ln-toast {
  --ln-rule: color-mix(in srgb, var(--color-echo-gold-deep) 16%, transparent);
  --ln-line: color-mix(in srgb, var(--color-echo-navy) 14%, transparent);
  --ln-sage-ink: color-mix(in srgb, var(--color-echo-track-sage) 70%, var(--color-echo-navy));
}

.ln {
  padding: 52px 48px 64px;
  color: var(--color-echo-body);
  font-family: var(--font-sans);
}

.ln-wrap {
  max-width: 724px;
  margin: 0 auto;
}

/* ---------- 抬头 ---------- */
.ln-head {
  position: relative;
  padding: 4px 76px 40px 0;
  border-bottom: 1px solid var(--color-echo-line-soft);
}

.ln-catalog {
  font: 600 11px/1 var(--font-accent);
  letter-spacing: 0.3em;
  color: var(--color-echo-gold-deep);
}

.ln-title {
  margin-top: 16px;
  font: 500 78px/0.95 var(--font-display);
  letter-spacing: -0.01em;
  color: var(--color-echo-navy);
}

.ln-sub {
  margin-top: 12px;
  font: 600 20px/1.4 var(--font-serif);
  color: var(--color-echo-ink);
}

.ln-tagline {
  margin-top: 24px;
  font: italic 400 22px/1.4 var(--font-display);
  color: var(--color-echo-blue-deep);
}

.ln-lead {
  margin-top: 10px;
  max-width: 36em;
  font-size: 15.5px;
  line-height: 1.95;
  color: var(--color-echo-muted);
}

.ln-byline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin-top: 22px;
  font: 600 10.5px/1.4 var(--font-accent);
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--color-echo-muted);
}

.ln-byline i {
  width: 28px;
  height: 1px;
  background: var(--color-echo-gold);
}

.ln-index {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 26px;
  margin-top: 26px;
}

.ln-index a {
  font-size: 13.5px;
  color: var(--color-echo-ink);
  text-decoration: none;
  border-radius: 2px;
  transition: color var(--echo-duration-micro) ease;
}

.ln-index a span {
  margin-right: 6px;
  font: italic 400 16px/1 var(--font-display);
  color: var(--color-echo-gold-deep);
}

/* 侧标：抬头右侧的竖条，像日本 CD 的帯 */
.ln-obi {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 40px;
  width: 42px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 0;
  border-radius: 2px;
  background: color-mix(in srgb, var(--color-echo-track-sage) 86%, var(--color-echo-navy));
  color: #fff;
  writing-mode: vertical-rl;
  font: 600 9.5px/1 var(--font-accent);
  letter-spacing: 0.32em;
}

.ln-obi b {
  font: 600 14px/1 var(--font-serif);
  letter-spacing: 0.4em;
}

/* ---------- 段落小标题 ---------- */
.ln-sec {
  margin-top: 64px;
}

.ln :deep(.ln-sec-head) {
  display: flex;
  align-items: baseline;
  gap: 14px;
  margin-bottom: 24px;
}

.ln :deep(.ln-sec-head)::after {
  content: '';
  flex: 1;
  align-self: center;
  height: 1px;
  background: var(--color-echo-line-soft);
}

.ln :deep(.ln-no) {
  font: italic 400 27px/1 var(--font-display);
  color: var(--color-echo-gold-deep);
}

.ln :deep(.ln-sec-title) {
  font: 600 22px/1.3 var(--font-serif);
  color: var(--color-echo-navy);
}

.ln :deep(.ln-sec-en) {
  font: 600 10px/1 var(--font-accent);
  letter-spacing: 0.28em;
  color: color-mix(in srgb, var(--color-echo-gold-deep) 70%, var(--color-echo-muted));
}

/* ---------- i. 信纸 ---------- */
.ln-letter {
  position: relative;
  padding: 46px 52px 34px;
  background-color: var(--color-echo-cream);
  border: 1px solid var(--color-echo-paper);
  border-radius: 4px;
  box-shadow: 0 40px 70px -58px color-mix(in srgb, var(--color-echo-gold-deep) 70%, transparent);
}

.ln-tape {
  position: absolute;
  top: -12px;
  left: 56px;
  width: 112px;
  height: 26px;
  rotate: -3deg;
  background: color-mix(in srgb, var(--color-echo-track-sage) 26%, rgb(255 255 255 / 0.55));
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.05);
}

.ln-letter-body {
  --lh: 36px;
  font: 400 17px / var(--lh) var(--font-hand);
  color: var(--color-echo-body);
  background: repeating-linear-gradient(
    180deg,
    transparent 0 calc(var(--lh) - 1px),
    var(--ln-rule) calc(var(--lh) - 1px) var(--lh)
  );
}

.ln-letter-body p {
  margin-bottom: var(--lh);
  text-indent: 2em;
}

.ln-letter-body:lang(ja) p {
  text-indent: 1em;
}

.ln-letter-body p.ln-ps {
  text-indent: 0;
  color: color-mix(in srgb, var(--color-echo-body) 78%, white);
}

.ln-ps b {
  margin-right: 0.5em;
  font: italic 600 19px/1 var(--font-display);
  color: var(--color-echo-gold-deep);
}

.ln-letter-body p.ln-sign {
  margin: 0;
  text-indent: 0;
  text-align: right;
  font: italic 400 21px / var(--lh) var(--font-display);
  color: var(--color-echo-muted);
}

/* ---------- ii. 歌词页 ---------- */
.ln-lyric {
  position: relative;
  overflow: hidden;
  padding: 50px 48px 46px;
  background: #fff;
  border: 1px solid var(--color-echo-line-soft);
  border-radius: 4px;
  text-align: center;
}

/* 以引用句为圆心扩散的回声圆环 */
.ln-lyric::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 58%;
  width: 640px;
  height: 640px;
  translate: -50% -50%;
  background: repeating-radial-gradient(
    circle,
    transparent 0 38px,
    color-mix(in srgb, var(--color-echo-sky) 34%, transparent) 38px 39px
  );
  mask-image: radial-gradient(circle, #000 0 18%, transparent 62%);
  pointer-events: none;
}

.ln-stanza {
  position: relative;
  margin-bottom: 28px;
  font: 400 16px/2.1 var(--font-serif);
  color: var(--color-echo-text-strong);
}

.ln-stanza span {
  display: block;
  text-wrap: balance;
}

.ln-pull {
  position: relative;
  max-width: 30em;
  margin: 34px auto 30px;
  padding: 26px 0 22px;
  border-block: 1px solid var(--color-echo-line-soft);
}

.ln-pull blockquote {
  font: 500 38px/1.2 var(--font-display);
  color: var(--color-echo-navy);
}

.ln-pull blockquote span {
  display: block;
  margin-top: 6px;
  font-style: italic;
  color: var(--color-echo-blue-deep);
}

.ln-pull figcaption {
  margin-top: 14px;
  font: 600 10px/1.6 var(--font-accent);
  letter-spacing: 0.26em;
  color: var(--color-echo-muted);
}

/* ---------- iii. 制作名单 ---------- */
.ln-credits {
  border-top: 1px solid var(--color-echo-navy);
  padding-top: 4px;
}

.ln-credit {
  display: grid;
  grid-template-columns: auto minmax(24px, 1fr) auto;
  align-items: baseline;
  gap: 0 14px;
  padding: 15px 0 14px;
  border-bottom: 1px solid var(--color-echo-line-soft);
}

.ln-role {
  font: 600 10.5px/1.4 var(--font-accent);
  letter-spacing: 0.22em;
  color: var(--color-echo-navy);
}

.ln-role small {
  margin-left: 10px;
  font: 400 12.5px/1 var(--font-sans);
  letter-spacing: 0.04em;
  color: var(--color-echo-muted);
}

.ln-leader {
  height: 1px;
  border-bottom: 1px dotted color-mix(in srgb, var(--color-echo-muted) 55%, transparent);
  translate: 0 -4px;
}

.ln-val {
  text-align: right;
  font: 500 15.5px/1.5 var(--font-serif);
  color: var(--color-echo-text-strong);
}

.ln-val a {
  color: inherit;
  text-decoration: none;
  background: linear-gradient(var(--color-echo-track-sage), var(--color-echo-track-sage)) 0 100% /
    100% 1px no-repeat;
  transition: background-size var(--echo-duration-micro) ease;
}

.ln-val a::after {
  content: ' ↗';
  font-size: 0.8em;
  color: var(--color-echo-track-sage);
}

.ln-val small {
  display: block;
  margin-top: 2px;
  font: 400 12px/1.6 var(--font-sans);
  color: var(--color-echo-muted);
}

/* ---------- iv. 回函明信片 ---------- */
.ln-reply-desc {
  max-width: 38em;
  margin-bottom: 24px;
  font-size: 15px;
  line-height: 1.9;
  color: var(--color-echo-muted);
}

.ln-reply-desc a {
  font-weight: 700;
  color: var(--color-echo-teal-deep);
  text-decoration: underline;
  text-underline-offset: 4px;
  white-space: nowrap;
}

.ln-card {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
  padding: 24px 30px 30px;
  border: 1px solid var(--color-echo-paper);
  border-radius: 6px;
  background: var(--color-echo-cream);
  box-shadow: 0 34px 60px -46px color-mix(in srgb, var(--color-echo-navy) 55%, transparent);
}

.ln-card-head {
  grid-column: 1 / -1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--ln-rule);
}

.ln-pc {
  font: 600 14px/1 var(--font-accent);
  letter-spacing: 0.6em;
  color: var(--color-echo-navy);
}

.ln-pc-sub {
  margin-top: 8px;
  font: 600 10px/1.4 var(--font-accent);
  letter-spacing: 0.26em;
  color: var(--color-echo-gold-deep);
}

.ln-zip {
  display: flex;
  gap: 4px;
  margin-top: 14px;
}

.ln-zip span {
  display: grid;
  place-items: center;
  width: 20px;
  height: 26px;
  border: 1.5px solid color-mix(in srgb, var(--color-echo-track-rose) 75%, transparent);
  font: 600 12px/1 var(--font-accent);
  color: var(--color-echo-track-rose);
}

.ln-zip span.gap {
  width: 8px;
  border: 0;
}

.ln-stamp-wrap {
  position: relative;
  flex: none;
  width: 116px;
  height: 86px;
}

.ln-stamp {
  position: absolute;
  top: 0;
  right: 0;
  width: 66px;
  height: 80px;
  padding: 5px;
  background: #fff;
  border: 2px dotted color-mix(in srgb, var(--color-echo-track-sage) 60%, transparent);
}

.ln-stamp > span {
  display: grid;
  place-items: center;
  height: 100%;
  border: 1px solid color-mix(in srgb, var(--color-echo-track-sage) 40%, transparent);
  background: color-mix(in srgb, var(--color-echo-track-sage) 12%, white);
}

/* 邮票图案：一张小唱片 */
.ln-stamp i {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background:
    repeating-radial-gradient(circle, var(--color-echo-navy) 0 1px, transparent 1px 3px),
    radial-gradient(circle, var(--color-echo-gold) 0 5px, var(--color-echo-navy) 5px);
}

.ln-stamp b {
  font: 600 8px/1 var(--font-accent);
  letter-spacing: 0.18em;
  color: var(--color-echo-track-sage);
}

.ln-postmark {
  position: absolute;
  top: 12px;
  left: 0;
  display: grid;
  place-items: center;
  width: 62px;
  height: 62px;
  border: 1.5px solid color-mix(in srgb, var(--color-echo-navy) 32%, transparent);
  border-radius: 50%;
  rotate: -14deg;
  font: 600 8px/1.5 var(--font-accent);
  letter-spacing: 0.16em;
  text-align: center;
  color: color-mix(in srgb, var(--color-echo-navy) 45%, transparent);
}

/* 桌面：左边写正文，右边写地址；手机按地址 → 正文的顺序排成一列 */
.ln-addr {
  grid-column: 2;
  grid-row: 2;
  padding: 20px 0 0 28px;
  border-left: 1px solid var(--ln-rule);
}

.ln-msg {
  grid-column: 1;
  grid-row: 2;
  padding: 20px 28px 0 0;
}

.ln-label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.ln-label b {
  font: 600 10px/1.4 var(--font-accent);
  letter-spacing: 0.26em;
  color: var(--color-echo-navy);
}

.ln-label b small {
  margin-left: 8px;
  font: 400 12.5px/1 var(--font-sans);
  letter-spacing: 0.04em;
  color: var(--color-echo-muted);
}

.ln-label em {
  font: 400 11px/1 var(--font-accent);
  font-style: normal;
  color: var(--color-echo-muted);
}

.ln-to {
  margin-bottom: 20px;
}

.ln-to-name {
  font: 600 21px/1.3 var(--font-serif);
  color: var(--color-echo-navy);
}

.ln-to-name span {
  display: block;
  margin-top: 2px;
  font: italic 400 17px/1.3 var(--font-display);
  color: var(--color-echo-muted);
}

.ln-field + .ln-field {
  margin-top: 18px;
}

.ln-input {
  width: 100%;
  height: 44px;
  padding: 0 2px;
  border: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--color-echo-navy) 30%, transparent);
  border-radius: 0;
  background: transparent;
  outline: none;
  font: 400 15px/1 var(--font-sans);
  color: var(--color-echo-text-strong);
}

/* 正文框画成信纸横线，滚动时横线跟着内容走 */
.ln-textarea {
  --lh: 34px;
  display: block;
  width: 100%;
  min-height: calc(var(--lh) * 7 + 2px);
  resize: vertical;
  padding: 0 2px;
  border: 0;
  outline: none;
  font: 400 15px / var(--lh) var(--font-sans);
  color: var(--color-echo-text-strong);
  background: repeating-linear-gradient(
      180deg,
      transparent 0 calc(var(--lh) - 1px),
      var(--ln-line) calc(var(--lh) - 1px) var(--lh)
    )
    local;
}

.ln-input::placeholder,
.ln-textarea::placeholder {
  color: color-mix(in srgb, var(--color-echo-muted) 70%, transparent);
}

.ln-input:focus,
.ln-textarea:focus {
  outline: 2px solid var(--color-echo-track-sage);
  outline-offset: 3px;
  border-radius: 2px;
  background-color: #fff;
}

.ln-input.is-invalid {
  border-bottom-color: var(--color-echo-rose);
}

.ln-textarea.is-invalid {
  box-shadow: inset 0 -1px 0 var(--color-echo-rose);
}

.ln-error {
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--color-echo-rose);
}

.ln-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.ln-chip {
  min-height: 30px;
  padding: 4px 11px;
  border: 1px solid color-mix(in srgb, var(--color-echo-navy) 18%, transparent);
  border-radius: 999px;
  background: rgb(255 255 255 / 0.7);
  font-size: 12px;
  line-height: 1.4;
  color: var(--color-echo-ink);
  cursor: pointer;
  transition:
    border-color var(--echo-duration-micro) ease,
    background-color var(--echo-duration-micro) ease;
}

.ln-chip[aria-pressed='true'] {
  border-color: var(--color-echo-track-sage);
  background: color-mix(in srgb, var(--color-echo-track-sage) 12%, white);
  color: var(--ln-sage-ink);
}

.ln-chip:focus-visible,
.ln-index a:focus-visible,
.ln-val a:focus-visible,
.ln-reply-desc a:focus-visible {
  outline: 2px solid var(--color-echo-track-sage);
  outline-offset: 3px;
}

.ln-send {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
  margin-top: 22px;
}

.ln-send-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 18px;
  margin-left: auto;
}

.ln-send-right p {
  font-size: 13px;
  color: var(--color-echo-muted);
}

/* Turnstile：组件固定 300×65，加载前后占同样的位置 */
.ln-turnstile {
  position: relative;
  width: 300px;
  max-width: 100%;
  min-height: 65px;
}

.ln-turnstile.is-loading,
.ln-turnstile.is-failed {
  border: 1px dashed var(--color-echo-line);
  border-radius: 4px;
  background: rgb(255 255 255 / 0.7);
}

.ln-turnstile-note {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 16px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-echo-muted);
}

.ln-turnstile.is-failed .ln-turnstile-note {
  color: var(--color-echo-rose);
}

.ln-turnstile-note i {
  flex: none;
  width: 18px;
  height: 18px;
  border: 2px solid var(--color-echo-line-soft);
  border-top-color: var(--color-echo-track-sage);
  border-radius: 50%;
  animation: ln-spin 900ms linear infinite;
}

/* ---------- 页脚说明 ---------- */
.ln-fine {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 28px;
  margin-top: 72px;
  padding-top: 20px;
  border-top: 1px solid var(--color-echo-line-soft);
  font-size: 12px;
  line-height: 1.85;
  color: var(--color-echo-muted);
}

.ln-fine p + p {
  margin-top: 8px;
}

.ln-fine p b {
  margin-right: 8px;
  font: 600 9.5px/1 var(--font-accent);
  letter-spacing: 0.24em;
  color: var(--color-echo-navy);
}

.ln-fine .ln-fine-mark {
  margin: 0;
  text-align: right;
  font: 600 9.5px/1.9 var(--font-accent);
  letter-spacing: 0.22em;
  color: color-mix(in srgb, var(--color-echo-navy) 55%, transparent);
}

.ln-fine-mark strong {
  display: block;
  font: 500 22px/1.2 var(--font-display);
  letter-spacing: 0;
  color: var(--color-echo-navy);
}

.ln-fine-mark span {
  display: block;
}

/* ---------- 寄出前确认 / 提示（Teleport 到 body；scoped 样式照样生效） ---------- */
.ln-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgb(15 23 42 / 0.35);
  backdrop-filter: blur(4px);
}

.ln-dialog {
  width: min(640px, 100%);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  padding: 30px 32px 28px;
  border: 1px solid var(--color-echo-paper);
  border-radius: 8px;
  background: var(--color-echo-cream);
  box-shadow: 0 32px 100px rgb(15 23 42 / 0.28);
}

.ln-dialog h2 {
  margin: 10px 0 6px;
  font: 600 24px/1.3 var(--font-serif);
  color: var(--color-echo-navy);
}

.ln-dialog-desc {
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--color-echo-muted);
}

.ln-dl {
  margin-top: 20px;
  border-top: 1px solid var(--ln-rule);
}

.ln-dl > div {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--ln-rule);
}

.ln-dl dt {
  font: 600 10px/1.9 var(--font-accent);
  letter-spacing: 0.24em;
  color: var(--color-echo-navy);
}

.ln-dl dd {
  font-size: 14.5px;
  line-height: 1.8;
  color: var(--color-echo-text-strong);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.ln-dl dd.is-hand {
  font-family: var(--font-hand);
  font-size: 16px;
}

.ln-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
}

.ln-toast {
  position: fixed;
  top: 82px;
  right: 18px;
  z-index: 140;
  width: min(92vw, 340px);
  padding: 14px 18px 14px 16px;
  border-left: 5px solid var(--color-echo-track-sage);
  border-radius: 6px;
  background: #fff;
  box-shadow: 0 20px 60px -20px rgb(15 23 42 / 0.35);
}

.ln-toast.is-error {
  border-left-color: var(--color-echo-rose);
}

.ln-toast p {
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--color-echo-muted);
}

.ln-toast p:first-child {
  font-weight: 700;
  color: var(--ln-sage-ink);
}

.ln-toast.is-error p:first-child {
  color: var(--color-echo-rose);
}

.ln-fade-enter-active,
.ln-fade-leave-active {
  transition: opacity var(--echo-duration-route) ease;
}

.ln-fade-enter-active .ln-dialog,
.ln-fade-leave-active .ln-dialog {
  transition: translate var(--echo-duration-route) var(--echo-ease-out);
}

.ln-fade-enter-from,
.ln-fade-leave-to {
  opacity: 0;
}

.ln-fade-enter-from .ln-dialog,
.ln-fade-leave-to .ln-dialog {
  translate: 0 8px;
}

.ln-toast-enter-active,
.ln-toast-leave-active {
  transition:
    opacity var(--echo-duration-route) ease,
    translate var(--echo-duration-route) ease;
}

.ln-toast-enter-from,
.ln-toast-leave-to {
  opacity: 0;
  translate: 0 -8px;
}

@keyframes ln-spin {
  to {
    rotate: 360deg;
  }
}

@media (hover: hover) {
  .ln-index a:hover {
    color: var(--color-echo-teal-deep);
  }

  .ln-val a:hover {
    background-size: 100% 2px;
  }

  .ln-chip:hover {
    border-color: color-mix(in srgb, var(--color-echo-track-sage) 70%, transparent);
    background: #fff;
  }
}

/* ---------- 手机 ---------- */
@media (max-width: 767px) {
  .ln {
    padding: 30px 18px 48px;
  }

  .ln-head {
    padding: 0 0 30px;
  }

  .ln-obi {
    position: static;
    width: auto;
    height: 34px;
    margin-bottom: 18px;
    padding: 0 12px;
    writing-mode: horizontal-tb;
    white-space: nowrap;
    letter-spacing: 0.2em;
  }

  .ln-obi b {
    letter-spacing: 0.24em;
  }

  .ln :deep(.ln-sec-head) {
    flex-wrap: wrap;
    row-gap: 4px;
  }

  .ln :deep(.ln-sec-en) {
    white-space: nowrap;
  }

  .ln-title {
    font-size: 54px;
  }

  .ln-sub {
    font-size: 17px;
  }

  .ln-tagline {
    font-size: 19px;
  }

  .ln-lead {
    font-size: 15px;
  }

  .ln-sec {
    margin-top: 48px;
  }

  .ln-letter {
    padding: 34px 20px 24px;
  }

  .ln-tape {
    left: 26px;
  }

  .ln-letter-body {
    --lh: 34px;
    font-size: 16px;
  }

  .ln-lyric {
    padding: 34px 18px 28px;
  }

  .ln-stanza {
    font-size: 15px;
    line-height: 2;
  }

  .ln-pull blockquote {
    font-size: 29px;
  }

  .ln-credit {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }

  .ln-leader {
    display: none;
  }

  .ln-val {
    text-align: left;
  }

  .ln-card {
    grid-template-columns: minmax(0, 1fr);
    padding: 20px 18px 22px;
  }

  .ln-addr,
  .ln-msg {
    grid-column: auto;
    grid-row: auto;
  }

  .ln-addr {
    padding: 18px 0 0;
    border-left: 0;
  }

  .ln-msg {
    margin-top: 20px;
    padding: 20px 0 0;
    border-top: 1px solid var(--ln-rule);
  }

  .ln-stamp-wrap {
    width: 98px;
    height: 80px;
  }

  .ln-postmark {
    width: 54px;
    height: 54px;
  }

  .ln-send,
  .ln-send-right {
    flex-direction: column;
    align-items: stretch;
  }

  .ln-send-right {
    margin-left: 0;
  }

  .ln-turnstile {
    width: 100%;
  }

  .ln-send-right :deep(.ln-submit) {
    width: 100%;
  }

  .ln-fine {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    margin-top: 52px;
  }

  .ln-fine .ln-fine-mark {
    text-align: left;
  }
}

/* 320–400 宽：明信片抬头放不下完整的邮戳和邮票，邮戳压到邮票上（真实的“盖销”也是这样） */
@media (max-width: 400px) {
  .ln-pc {
    letter-spacing: 0.42em;
  }

  .ln-pc-sub {
    letter-spacing: 0.16em;
  }

  .ln-zip {
    gap: 3px;
  }

  .ln-zip span {
    width: 17px;
    height: 23px;
    font-size: 11px;
  }

  .ln-zip span.gap {
    width: 6px;
  }

  .ln-stamp-wrap {
    width: 84px;
  }

  .ln-postmark {
    z-index: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ln-turnstile-note i {
    animation: none;
  }

  .ln-fade-enter-active .ln-dialog,
  .ln-fade-leave-active .ln-dialog,
  .ln-toast-enter-active,
  .ln-toast-leave-active {
    transition: opacity var(--echo-duration-micro) ease;
  }

  .ln-fade-enter-from .ln-dialog,
  .ln-fade-leave-to .ln-dialog,
  .ln-toast-enter-from,
  .ln-toast-leave-to {
    translate: none;
  }
}
</style>
