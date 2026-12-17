<template>
  <div
    data-page-layout-root
    class="min-h-screen w-full max-w-[100vw] overflow-x-clip md:h-dvh md:min-h-0 md:overflow-hidden"
  >
    <Header
      :showHanbor="true"
      :menuOpen="menuOpen"
      ref="headerRef"
      @openMenu="menuOpen = true"
      @closeMenu="menuOpen = false"
    />
    <!-- 桌面端背景：墙面 + 右侧人物照片 + 当前曲目的竖排海报（手机端不渲染） -->
    <SiteStage :wide="isWidePage" :avoid-rect="bulletinRect" />
    <LanguageSelect data-menu-inert class="max-lg:hidden" />
    <div data-menu-inert class="relative w-full max-w-[100vw] overflow-x-clip md:h-full md:overflow-x-hidden">
      <!-- 整体容器：页面居中布局 -->
      <div
        class="flex w-full max-w-full overflow-x-clip pt-16 md:h-full md:box-border md:pt-[4.5rem] md:overflow-x-hidden md:gap-6 lg:gap-8 xl:gap-10"
      >
        <!-- 左侧菜单栏 -->
        <SideMenuLeft :menuOpen="menuOpen" @closeMenu="menuClick" />

        <!-- 右侧内容区域：占据剩余区域，保证滚动条在页面最右侧 -->
        <div
          ref="scrollContainerRef"
          data-page-scroll-container
          class="min-w-0 flex-1 scroll-pt-6 overflow-x-clip overscroll-y-contain [scrollbar-gutter:stable] md:min-h-0 md:scroll-pt-12 md:overflow-x-hidden md:overflow-y-auto"
        >
          <!--
            普通页面在显示背景人物（≥1280px）时内容靠左、右侧留给人物；更窄时没有人物，内容在剩余区域居中。
            宽页面的内容本身占满宽度，右侧空白留给公告栏和海报边栏，只在菜单收起（<1024px）时左右留白对称。
          -->
          <div
            class="mx-auto flex w-full max-w-[1500px]"
            :class="
              isWidePage
                ? 'justify-start md:px-6 lg:pl-6 lg:pr-12 xl:pl-8 xl:pr-16 2xl:max-w-[calc(clamp(1200px,60vw,1560px)_+_300px)] 2xl:pl-10 2xl:pr-24'
                : 'justify-center md:px-6 lg:px-8 xl:justify-start xl:pl-14 xl:pr-6 2xl:max-w-[calc(clamp(900px,47vw,1200px)_+_600px)]'
            "
          >
            <main
              id="main-content"
              ref="contentMetricsRef"
              class="w-full max-w-full rounded-lg border border-white/70 bg-white/78 shadow-[18px_24px_70px_-52px_rgba(31,41,55,0.55)]"
              :class="
                isWidePage
                  ? 'lg:max-w-[calc(100vw-380px)] xl:max-w-[1120px] 2xl:max-w-[clamp(1200px,60vw,1560px)]'
                  : 'md:max-w-[700px] lg:max-w-[760px] xl:max-w-[820px] 2xl:max-w-[clamp(900px,47vw,1200px)]'
              "
            >
              <router-view />
            </main>
          </div>
        </div>
      </div>
    </div>
    <!-- 公告栏：milet 动态（最近日程 + 最新新闻），只在浏览器端渲染 -->
    <SiteBulletin @rect="bulletinRect = $event" />
    <div class="fixed bottom-4 right-4 z-50">
      <TWUpToTop />
    </div>
  </div>
</template>

<script setup lang="ts">
import Header from '@/components/TWHeader.vue'
import TWUpToTop from '@/components//TWUpToTop.vue'
import SideMenuLeft from '@/components/menu/SideMenuLeft.vue'

import LanguageSelect from '@/components/LanguageSelect.vue'
import SiteBulletin from '@/components/bulletin/SiteBulletin.vue'
import SiteStage from '@/components/stage/SiteStage.vue'
import type { StageAvoidRect } from '@/components/stage/types'

import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { usePageScroll } from '@/composables/page-scroll'

const menuOpen = ref(false)
const headerRef = ref<{ closeMenu(): void; focusMenuButton(): void } | null>(null)
const route = useRoute()
const isWidePage = computed(() => route.meta.widePage === true)
const bulletinRect = ref<StageAvoidRect | null>(null)
const scrollContainerRef = ref<HTMLElement | null>(null)
const contentMetricsRef = ref<HTMLElement | null>(null)
const pageScroll = usePageScroll()

let unregisterScrollContainer: (() => void) | null = null
let unregisterContentMetrics: (() => void) | null = null

onMounted(async () => {
  await nextTick()
  if (scrollContainerRef.value) {
    unregisterScrollContainer = pageScroll.registerElementTarget(scrollContainerRef.value)
  }
  if (contentMetricsRef.value) {
    unregisterContentMetrics = pageScroll.registerContentMetricsElement(contentMetricsRef.value)
  }
})

onBeforeUnmount(() => {
  unregisterContentMetrics?.()
  unregisterScrollContainer?.()
})

const menuClick = () => {
  menuOpen.value = false
  headerRef.value?.focusMenuButton()
}
</script>
