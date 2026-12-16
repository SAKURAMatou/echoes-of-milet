<template>
  <div>
    <!-- 目录号一行只是装饰，对读屏隐藏 -->
    <p
      class="m-0 flex items-center gap-3.5 font-accent text-[11px] font-semibold uppercase leading-none tracking-[0.3em] text-echo-blue-deep"
      aria-hidden="true"
    >
      <span>{{ part }}</span>
      <i class="h-px flex-1 bg-gradient-to-r from-echo-line-soft to-transparent"></i>
      <span class="tracking-[0.24em] text-echo-muted">EOM-0001</span>
    </p>

    <div v-if="title" class="mt-[18px] flex flex-wrap items-end justify-between gap-x-10 gap-y-2.5">
      <h2
        :id="headingId"
        class="m-0 font-display text-[clamp(2.4rem,4.2vw,3.4rem)] font-normal leading-none text-echo-navy"
      >
        {{ title
        }}<span
          class="mt-2.5 block font-serif text-[17px] tracking-[0.16em] text-echo-muted md:ml-3.5 md:mt-0 md:inline-block md:align-[6px]"
          >{{ subtitle }}</span
        >
      </h2>
      <p v-if="lede" class="m-0 max-w-[470px] font-hand text-[15px] leading-[1.9] text-echo-muted">
        {{ lede }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  /** 如 PART 1 · BACK COVER */
  part: string
  title?: string
  subtitle?: string
  lede?: string
  headingId?: string
}>()
</script>
