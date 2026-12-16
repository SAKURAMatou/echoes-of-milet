<template>
  <component
    :is="to ? RouterLink : 'button'"
    ref="rootRef"
    v-echo-press
    class="echo-btn"
    :class="[`echo-btn--${variant}`, `echo-btn--${size}`]"
    :style="colorVars"
    v-bind="to ? { to } : { type, disabled }"
  >
    <span v-if="icon === 'play'" class="echo-btn__play" aria-hidden="true">▶</span>
    <slot />
    <span v-if="icon === 'arrow'" class="echo-btn__arrow" aria-hidden="true">→</span>
  </component>
</template>

<script setup lang="ts">
/**
 * 站内主要 / 次要操作按钮。规格见 docs/public-ui-rebuild-two.md 第 11 节。
 *
 * - variant：primary 实心 + 左侧曲目色竖条；outline 描边；link 文字 + 曲目色下划线（入口区的次要操作）
 * - size：lg 48px（首页首屏、听歌挑战开始等页面里最主要的一个动作），md 44px（其余）
 * - track：竖条 / 下划线 / 聚焦环的颜色，取目标页在菜单里的曲目色
 * - color：主按钮底色。默认 navy，可选 teal、lavender；也可以传对象自定义（底色可以是颜色或渐变）
 *
 * 颜色最终都是按钮上的 CSS 变量（--btn-fill 等），页面自己的样式表也可以直接给按钮设置这些变量，
 * 例如周年页用 --anniv-ink 让描边按钮跟随章节时段变色。传了 color 时以 color 为准。
 * 调用处只传布局类（mt-*、w-full 等），不要再写颜色、圆角、字号、内边距。
 * 样式在 src/assets/main.css 的 @layer components 里（.echo-btn），原因见那里的注释。
 */
import { computed, ref, type ComponentPublicInstance } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

import type { MenuTrackColor } from '@/composables/SideMenueData'

type EchoButtonPreset = 'navy' | 'teal' | 'lavender'

interface EchoButtonColor {
  /** 主按钮底色，可以是颜色或渐变 */
  fill?: string
  /** 主按钮悬停底色；不填时悬停保持 fill */
  hover?: string
  /** 主按钮文字色，默认白色。用白字时底色与白字的对比度要 ≥ 4.5:1 */
  text?: string
  /** 主按钮投影色（只能是颜色），默认 navy */
  shadow?: string
  /** 竖条颜色，优先于 track */
  obi?: string
  /** 描边按钮、文字链接的文字和线条颜色，默认 navy */
  ink?: string
  /** 描边按钮底色，默认半透明白 */
  outlineFill?: string
  /** 描边按钮悬停底色，默认白色 */
  outlineHover?: string
  /** 键盘聚焦环颜色，默认用竖条颜色 */
  focus?: string
}

const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'outline' | 'link'
    size?: 'md' | 'lg'
    track?: MenuTrackColor
    color?: EchoButtonPreset | EchoButtonColor
    icon?: 'arrow' | 'play'
    /** 有 to 时渲染成 RouterLink，否则是 button */
    to?: RouteLocationRaw
    type?: 'button' | 'submit' | 'reset'
    disabled?: boolean
  }>(),
  { variant: 'primary', size: 'md', type: 'button', disabled: false },
)

/** 可选底色：白字对比度 teal-deep 5.9:1、lavender-button 5.9:1；悬停色同样 ≥ 4.5:1 */
const PRESETS: Record<EchoButtonPreset, EchoButtonColor> = {
  navy: {},
  teal: {
    fill: 'var(--color-echo-teal-deep)',
    hover: 'var(--color-echo-teal)',
    shadow: 'var(--color-echo-teal-deep)',
  },
  lavender: {
    fill: 'var(--color-echo-lavender-button)',
    hover: 'var(--color-echo-lavender-deep)',
    shadow: 'var(--color-echo-lavender-button)',
  },
}

const colorVars = computed(() => {
  const color = typeof props.color === 'string' ? PRESETS[props.color] : (props.color ?? {})
  const vars: Record<string, string> = {}
  const set = (name: string, value?: string) => {
    if (value) vars[name] = value
  }

  set(
    '--obi-track',
    color.obi ?? (props.track ? `var(--color-echo-track-${props.track})` : undefined),
  )
  set('--btn-fill', color.fill)
  set('--btn-fill-hover', color.hover ?? color.fill)
  set('--btn-fg', color.text)
  set('--btn-shadow', color.shadow)
  set('--btn-ink', color.ink)
  // 自定义了文字色时，文字链接悬停不再换成默认的深湖蓝，只加粗下划线
  set('--btn-ink-hover', color.ink)
  set('--btn-outline-fill', color.outlineFill)
  set('--btn-outline-fill-hover', color.outlineHover)
  set('--btn-focus', color.focus)
  return vars
})

const rootRef = ref<HTMLElement | ComponentPublicInstance | null>(null)

/** 供表单、弹窗在关闭后把焦点还给按钮 */
function focus(options?: FocusOptions) {
  const target = rootRef.value
  // 渲染成 RouterLink 时拿到的是组件实例，真正的 <a> 在 $el 上
  const element = (target && '$el' in target ? target.$el : target) as HTMLElement | null
  element?.focus(options)
}

defineExpose({ focus })
</script>
