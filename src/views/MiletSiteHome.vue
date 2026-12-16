<template>
  <Header :showHanbor="false" />
  <main
    id="main-content"
    class="site-home-page min-h-screen overflow-x-hidden bg-echo-mist pb-20 font-accent text-[#20314a] md:pb-28"
  >
    <!-- 首屏：桌面端固定一屏高，下面是可以继续滚动的曲目单、Liner Notes 和 On Air -->
    <div
      class="site-home-first md:flex md:h-[100svh] md:min-h-[760px] md:flex-col [@media(min-width:768px)_and_(max-height:760px)]:h-auto [@media(min-width:768px)_and_(max-height:760px)]:min-h-[100svh]"
    >
      <section
        class="site-home-hero relative isolate min-h-[92svh] overflow-hidden pt-20 md:min-h-0 md:flex-1 md:pt-0 [@media(min-width:768px)_and_(max-height:760px)]:min-h-[auto] [@media(min-width:768px)_and_(max-height:760px)]:flex-none [@media(min-width:768px)_and_(max-height:760px)]:overflow-visible"
      >
        <img
          src="/echoes-of-milet-OG.webp"
          alt=""
          aria-hidden="true"
          class="absolute inset-0 -z-30 h-full w-full object-cover object-[71%_50%] md:origin-right md:scale-[1.18] md:object-[78%_58%]"
        />
        <div
          class="absolute inset-0 -z-20 bg-[linear-gradient(180deg,rgba(248,252,255,0.52)_0%,rgba(248,252,255,0.18)_34%,rgba(248,252,255,0.96)_78%,var(--color-echo-mist)_100%)] md:bg-[linear-gradient(90deg,var(--color-echo-mist)_0%,color-mix(in_srgb,var(--color-echo-mist)_98%,transparent)_30%,color-mix(in_srgb,var(--color-echo-mist)_88%,transparent)_46%,color-mix(in_srgb,var(--color-echo-mist)_24%,transparent)_70%,color-mix(in_srgb,var(--color-echo-mist)_0%,transparent)_100%)]"
        ></div>
        <div
          class="absolute inset-x-0 bottom-0 -z-10 h-44 bg-gradient-to-t from-echo-mist via-echo-mist/82 to-transparent"
        ></div>

        <div
          class="hero-content-frame mx-auto flex min-h-[calc(92svh-5rem)] w-full max-w-[1180px] items-start px-3 pb-8 pt-[20vh] sm:px-7 md:h-full md:min-h-0 md:items-center md:px-10 md:pb-0 md:pt-20 lg:px-8 [@media(min-width:768px)_and_(max-height:760px)]:h-auto [@media(min-width:768px)_and_(max-height:760px)]:min-h-0 [@media(min-width:768px)_and_(max-height:760px)]:items-start [@media(min-width:768px)_and_(max-height:760px)]:pb-12 [@media(min-width:768px)_and_(max-height:760px)]:pt-[8.5rem]"
        >
          <div class="hero-copy-wash hero-arrival relative isolate w-full max-w-[640px]">
            <p
              class="mb-4 text-xs font-semibold uppercase tracking-[0.32em] text-[#5a8eb1] md:text-sm"
            >
              {{ homeCopy.eyebrow }}
            </p>
            <h1
              class="hero-title font-display text-[clamp(3.1rem,7.8vw,6.4rem)] leading-[0.94] text-echo-navy md:max-w-[720px]"
            >
              Where echoes
              <span class="block italic text-echo-blue">remain</span>
            </h1>
            <div
              class="hero-paragraphs mt-6 max-w-[590px] space-y-4 font-hand text-base leading-7 text-[#344b63] md:mt-5 md:space-y-3 md:text-[1.0625rem] md:leading-8"
            >
              <p
                v-for="(paragraph, index) in homeCopy.paragraphs"
                :key="paragraph"
                :class="index > 0 ? 'hidden md:block' : ''"
              >
                {{ paragraph }}
              </p>
            </div>

            <div data-pet-avoid class="hero-actions mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 md:mt-6">
              <router-link
                v-echo-press
                :to="miletLink"
                class="echo-obi inline-flex min-h-12 items-center justify-center gap-2.5 rounded-control bg-echo-navy px-7 text-sm font-semibold uppercase tracking-[0.18em] text-white shadow-[0_18px_40px_-22px_color-mix(in_srgb,var(--color-echo-navy)_95%,transparent)] transition duration-300 [--obi-track:var(--color-echo-track-rose)] hover:-translate-y-0.5 hover:bg-echo-blue-strong focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-echo-blue-strong"
              >
                {{ homeCopy.primaryCta }}
                <span class="echo-cta-arrow" aria-hidden="true">→</span>
              </router-link>
              <router-link
                v-echo-press
                :to="aboutLink"
                class="echo-text-link inline-flex min-h-12 items-center gap-2.5 text-sm font-semibold uppercase tracking-[0.18em] text-[#1e4569] [--obi-track:var(--color-echo-track-sage)] hover:text-echo-blue-strong focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-echo-blue"
              >
                {{ homeCopy.secondaryCta }}
                <span class="echo-cta-arrow" aria-hidden="true">→</span>
              </router-link>
            </div>
          </div>
        </div>
      </section>

      <section
        class="site-home-recommend relative isolate z-[1] bg-echo-mist px-5 pb-14 sm:px-7 md:px-10 md:pb-8 lg:px-8 [@media(min-width:768px)_and_(max-height:760px)]:pt-0"
      >
        <div
          class="site-home-recommend-grid relative z-[1] mx-auto grid max-w-[1180px] gap-5 border-t border-[#c8e5f2] bg-echo-mist pt-7 md:grid-cols-4 md:gap-0 md:pt-5"
        >
          <router-link
            v-echo-press
            v-for="item in homeCopy.highlights"
            :key="item.title"
            :to="item.to"
            class="group border-t border-[#d7edf6] pt-5 first:border-t-0 first:pt-0 md:border-l md:border-t-0 md:px-7 md:pt-0 md:first:border-l-0 md:first:px-0 md:last:pr-0"
          >
            <span class="text-xs font-semibold uppercase tracking-[0.26em] text-[#6d99b4]">
              {{ item.label }}
            </span>
            <span
              class="mt-2 block font-serif text-2xl leading-tight text-echo-navy transition-colors duration-300 group-hover:text-echo-blue-strong"
            >
              {{ item.title }}
            </span>
            <span class="mt-2 block text-sm leading-6 text-[#64758a]">
              {{ item.description }}
            </span>
          </router-link>
        </div>
        <a
          href="#tracklist"
          class="relative z-[1] mx-auto mt-[18px] block w-max px-0.5 py-1 font-accent text-[11px] font-semibold leading-none tracking-[0.28em] text-echo-blue-deep transition-colors duration-300 hover:text-echo-navy md:mt-3.5"
          @click.prevent="scrollToTracklist"
        >
          {{ siteCopy.cue(trackCount) }} · TRACKLIST
          <span class="ml-0.5 inline-block text-echo-blue" aria-hidden="true">↓</span>
        </a>
      </section>
    </div>

    <SiteHomeTracklist :lang="siteLang" />
    <SiteHomeLinerNotes :lang="siteLang" />
    <SiteHomeOnAir :lang="siteLang" />
  </main>
  <SiteHomeFooter :lang="siteLang" />
</template>

<script setup lang="ts">
import { computed, getCurrentInstance } from 'vue'
import { useRoute } from 'vue-router'

import Header from '@/components/TWHeader.vue'
import SiteHomeFooter from '@/components/site-home/SiteHomeFooter.vue'
import SiteHomeLinerNotes from '@/components/site-home/SiteHomeLinerNotes.vue'
import SiteHomeOnAir from '@/components/site-home/SiteHomeOnAir.vue'
import SiteHomeTracklist from '@/components/site-home/SiteHomeTracklist.vue'
import { normalizeMiletLang } from '@/composables/miletHomeV2'
import { getMenuTracks } from '@/composables/SideMenueData'
import { withLangParam } from '@/composables/useLangRoute'
import { usePageAnchorScroll } from '@/composables/usePageAnchorScroll'
import { siteHomeCopy } from '@/config/siteHome'

const internalInstance = getCurrentInstance()
const global = internalInstance?.appContext.config.globalProperties
const route = useRoute()

const currentLang = computed(() => String(route.params.lang || global?.$lang?.lang || 'zh'))
/** 首屏以下各段的语言（zh / ja），文案在 src/config/siteHome.ts */
const siteLang = computed(() => normalizeMiletLang(currentLang.value))
const siteCopy = computed(() => siteHomeCopy[siteLang.value])
const trackCount = computed(() => getMenuTracks(siteLang.value).length)
const { scrollToPageAnchor } = usePageAnchorScroll()

function scrollToTracklist() {
  scrollToPageAnchor('#tracklist', { behavior: 'smooth', history: 'none' })
}
const miletLink = computed(() => withLangParam({ name: 'milet' }, currentLang.value))
const releaseLink = computed(() => withLangParam({ name: 'miletRelease' }, currentLang.value))
const aboutLink = computed(() => withLangParam({ name: 'aboutMe' }, currentLang.value))
const pilgrimageLink = computed(() => withLangParam({ name: 'miletPilgrimage' }, currentLang.value))
const timelineLink = computed(() => withLangParam({ name: 'miletTimeLine' }, currentLang.value))
const liveArchiveLink = computed(() =>
  withLangParam({ name: 'miletLiveArchive' }, currentLang.value),
)

const copy = computed(() => ({
  zh: {
    eyebrow: 'UNOFFICIAL FAN ARCHIVE',
    paragraphs: [
      '这里，是一位 miles 留下的小小记录。关于音乐、现场，以及当下感受到的一切，被一点点拾起、整理。那些本该消散的声音，也许仍在某处回响。而这些余韵，被留在这里。',
      '这里记录的，不只是发生过的事情本身。也包括那些尚未成形的情绪，以及沿着时间延伸的声音。即使是微弱的回声，也会不断向前延续。而这个地方，只是那段流动中的一部分。',
    ],
    primaryCta: '进入',
    secondaryCta: '关于本站',
    highlights: [
      {
        label: 'MUSIC',
        title: '作品脉络',
        description: '整理专辑、单曲、版本与聆听入口，让回顾更轻松。',
        to: releaseLink.value,
      },
      {
        label: 'LIVE',
        title: '活动轨迹',
        description: '记录 live、活动与重要节点，保留每一次余韵。',
        to: timelineLink.value,
      },
      // {
      //   label: 'GALLERY',
      //   title: '影像收藏',
      //   description: '按主题整理公开图像资料，尽量避开受限素材。',
      //   // to: galleryLink.value,
      // },
      {
        label: 'LIVE ARCHIVE',
        title: 'Live Archive',
        description: '整理 live 日期、会场、setlist 与相关内容，保留每一次现场的余韵。',
        to: liveArchiveLink.value,
      },
      {
        label: 'PILGRIMAGE',
        title: '巡礼地图',
        description: '按城市整理 MV 拍摄地、街景 spot 和路线，进入地图查看照片、坐标与导航。',
        to: pilgrimageLink.value,
      },
    ],
  },
  jp: {
    eyebrow: 'UNOFFICIAL FAN ARCHIVE',
    paragraphs: [
      'ここは、ひとりのmilesが残していく小さな記録です。音楽やライブ、そのとき感じたものを、少しずつすくい上げています。消えたはずの音も、どこかでまだ響いている。そんな余韻を、ここに置いていきます。',
      '記録しているのは、出来事そのものだけではありません。言葉になりきらない感情や、時間の中を伝っていく響きも含まれています。かすかな声でも、途切れることなく続いていく。その流れの一部として、この場所があります。',
    ],
    primaryCta: '音のほうへ',
    secondaryCta: 'この場所について',
    highlights: [
      {
        label: 'MUSIC',
        title: '作品の流れ',
        description: 'アルバム、シングル、エディション、聴ける場所をまとめています。',
        to: releaseLink.value,
      },
      {
        label: 'LIVE',
        title: '活動の軌跡',
        description: 'ライブやイベント、大切な節目を記録しています。',
        to: timelineLink.value,
      },
      // {
      //   label: 'GALLERY',
      //   title: '写真の記録',
      //   description: '公開されている画像を中心に、テーマごとに整理しています。',
      //   // to: galleryLink.value,
      // },
      {
        label: 'LIVE ARCHIVE',
        title: 'ライブアーカイブ',
        description: '公演日、会場、setlist、関連コンテンツをまとめています。',
        to: liveArchiveLink.value,
      },
      {
        label: 'PILGRIMAGE',
        title: '巡礼マップ',
        description:
          '都市ごとに MV ロケ地、街並みの spot、ルートを整理し、写真、座標、ナビを確認できます。',
        to: pilgrimageLink.value,
      },
    ],
  },
}))

const homeCopy = computed(() => (global?.$lang?.lang === 'jp' ? copy.value.jp : copy.value.zh))
</script>

<style>
@keyframes home-copy-arrival {
  from {
    opacity: 0.86;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.hero-arrival > p:first-child,
.hero-arrival > h1,
.hero-arrival > .hero-actions {
  animation: home-copy-arrival var(--echo-duration-hero) var(--echo-ease-out) both;
}
.hero-arrival > h1 {
  animation-delay: 45ms;
}
.hero-arrival > .hero-actions {
  animation-delay: 110ms;
}

@media (prefers-reduced-motion: reduce) {
  .hero-arrival > p:first-child,
  .hero-arrival > h1,
  .hero-arrival > .hero-actions {
    animation: none;
  }
}

@media (max-width: 767px) {
  .hero-copy-wash::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: -1.25rem -0.5rem -1.35rem -1rem;
    pointer-events: none;
    background:
      radial-gradient(
        ellipse at 30% 34%,
        color-mix(in srgb, var(--color-echo-mist) 98%, transparent) 0%,
        color-mix(in srgb, var(--color-echo-mist) 92%, transparent) 42%,
        color-mix(in srgb, var(--color-echo-mist) 62%, transparent) 66%,
        color-mix(in srgb, var(--color-echo-mist) 0%, transparent) 86%
      ),
      linear-gradient(
        90deg,
        color-mix(in srgb, var(--color-echo-mist) 94%, transparent) 0%,
        color-mix(in srgb, var(--color-echo-mist) 82%, transparent) 58%,
        color-mix(in srgb, var(--color-echo-mist) 28%, transparent) 78%,
        color-mix(in srgb, var(--color-echo-mist) 0%, transparent) 100%
      );
    backdrop-filter: blur(1px);
    mask-image: linear-gradient(90deg, #000 0%, #000 76%, transparent 100%);
    -webkit-mask-image: linear-gradient(90deg, #000 0%, #000 76%, transparent 100%);
  }
}

@media (max-width: 767px) and (max-height: 740px) {
  .hero-content-frame {
    padding-top: 16vh;
    padding-bottom: 1.75rem;
  }

  .hero-title {
    font-size: clamp(2.75rem, 13vw, 3.35rem);
  }

  .hero-paragraphs {
    margin-top: 1rem;
    font-size: 0.9rem;
    line-height: 1.65;
  }

  .hero-paragraphs > :not([hidden]) ~ :not([hidden]) {
    margin-top: 0.75rem;
  }

  .hero-actions {
    margin-top: 1.25rem;
  }
}

@media (max-width: 767px) and (max-height: 650px) {
  .hero-content-frame {
    padding-top: 12vh;
  }
}

@media (min-width: 768px) and (max-height: 760px) {
  .site-home-recommend::before {
    content: '';
    position: absolute;
    inset: -3.5rem 0 auto;
    z-index: 0;
    height: 3.5rem;
    background: linear-gradient(
      180deg,
      color-mix(in srgb, var(--color-echo-mist) 0%, transparent),
      var(--color-echo-mist) 76%
    );
  }
}

@media (min-width: 768px) {
  .hero-copy-wash::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: -2.75rem -4.5rem -2.5rem -3.25rem;
    pointer-events: none;
    background:
      radial-gradient(
        ellipse at 26% 42%,
        color-mix(in srgb, var(--color-echo-mist) 99%, transparent) 0%,
        color-mix(in srgb, var(--color-echo-mist) 96%, transparent) 36%,
        color-mix(in srgb, var(--color-echo-mist) 78%, transparent) 58%,
        color-mix(in srgb, var(--color-echo-mist) 42%, transparent) 72%,
        color-mix(in srgb, var(--color-echo-mist) 0%, transparent) 88%
      ),
      linear-gradient(
        90deg,
        color-mix(in srgb, var(--color-echo-mist) 78%, transparent) 0%,
        color-mix(in srgb, var(--color-echo-mist) 44%, transparent) 54%,
        color-mix(in srgb, var(--color-echo-mist) 0%, transparent) 100%
      );
    backdrop-filter: blur(1.5px);
  }
}
</style>
