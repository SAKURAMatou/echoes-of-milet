<template>
  <section
    id="tracklist"
    class="scroll-mt-24 pt-16 md:pt-[88px]"
    aria-labelledby="site-home-tracklist-title"
  >
    <div class="mx-auto max-w-[1180px] px-5 sm:px-7 md:px-10 lg:px-8">
      <SiteHomeSectionHead
        part="PART 1 · BACK COVER"
        title="Tracklist"
        :subtitle="copy.tracklist.title"
        :lede="copy.tracklist.lede"
        heading-id="site-home-tracklist-title"
      />

      <!-- CD 背封：左右两条书脊夹着 A / B 两面曲目 -->
      <div class="tl-cover">
        <div class="tl-spine" aria-hidden="true">
          <span>ECHOES OF MILET</span>
          <b
            ><i v-for="tick in spineTicks" :key="tick.key" :style="{ background: tick.color }"></i
          ></b>
          <span>EOM-0001</span>
        </div>

        <div class="tl-body">
          <div class="tl-sides">
            <div v-for="group in groups" :key="group.side">
              <!-- A / B 面标题只是装饰，对读屏隐藏，曲目列表本身保持连续 -->
              <p class="tl-side-title" aria-hidden="true">
                <span>SIDE {{ group.side }}</span>
                <i></i>
                <em>{{ group.caption }}</em>
              </p>
              <ol class="tl-list">
                <li
                  v-for="track in group.tracks"
                  :key="track.key"
                  :style="{ '--track': `var(--color-echo-track-${track.color})` }"
                >
                  <router-link
                    :to="track.to"
                    class="tl-row"
                    :class="{ 'is-now': track.now }"
                    :aria-current="track.now ? 'page' : undefined"
                  >
                    <span class="tl-no" aria-hidden="true">
                      <span v-if="track.now" class="tl-eq"><i></i><i></i><i></i></span>
                      <template v-else>{{ track.number }}</template>
                    </span>
                    <span class="tl-name">
                      {{ track.label }}
                      <em v-if="track.tag" class="tl-tag">{{ track.tag }}</em>
                      <span class="tl-sub">{{ track.sub }}</span>
                    </span>
                    <span class="tl-arrow" aria-hidden="true">
                      <span v-if="track.now" class="tl-now">{{ copy.tracklist.nowPlaying }}</span>
                      <template v-else>→</template>
                    </span>
                    <span v-if="track.description" class="tl-desc">{{ track.description }}</span>
                  </router-link>
                </li>
              </ol>
            </div>
          </div>

          <!-- 背封底部：编号、曲目数和条码，都是装饰。条码是真实的 Code 128，内容就是下方的网址 -->
          <div class="tl-foot" aria-hidden="true">
            <span class="whitespace-nowrap">EOM-0001 · ℗ miles-dml</span>
            <span class="tl-foot-count">{{ tracks.length }} tracks · Total ∞</span>
            <span class="tl-barcode">
              <svg
                :viewBox="`0 0 ${barcode.width} ${BARCODE_HEIGHT}`"
                :width="barcode.width"
                :height="BARCODE_HEIGHT"
                shape-rendering="crispEdges"
                fill="currentColor"
              >
                <rect
                  v-for="bar in barcode.bars"
                  :key="bar.x"
                  :x="bar.x"
                  y="0"
                  :width="bar.width"
                  :height="BARCODE_HEIGHT"
                />
              </svg>
              <span class="tl-barcode-text">{{ barcodeText }}</span>
            </span>
          </div>
        </div>

        <div class="tl-spine tl-spine--end" aria-hidden="true">
          <span>ECHOES OF MILET</span>
          <b
            ><i v-for="tick in spineTicks" :key="tick.key" :style="{ background: tick.color }"></i
          ></b>
          <span>EOM-0001</span>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import SiteHomeSectionHead from './SiteHomeSectionHead.vue'
import { encodeCode128B } from '@/composables/code128'
import { getMenuTracks, type MenuTrackSide } from '@/composables/SideMenueData'
import { withLangParam } from '@/composables/useLangRoute'
import type { MiletLang } from '@/components/milet/home/types'
import { getSiteOrigin } from '@/config/api'
import { siteHomeCopy } from '@/config/siteHome'

const props = defineProps<{ lang: MiletLang }>()

const SIDE_CAPTIONS: Record<MenuTrackSide, string> = {
  A: 'the milet archive',
  B: 'with miles',
}
const BARCODE_HEIGHT = 30

// 条码内容取自站点地址：构建产物里是正式域名，本地开发时是 localhost。
// 两侧的静区不画进 SVG，由 .tl-barcode 的留白和白色卡片提供，手机上才能按 1 模块 = 1px 放下
const barcodeText = getSiteOrigin()
const barcode = encodeCode128B(barcodeText, 0)

const copy = computed(() => siteHomeCopy[props.lang])

const tracks = computed(() =>
  getMenuTracks(props.lang).map((track) => {
    const { item } = track
    // 周年那一首在纪念月会指向当年的页面；首页是 SSG，构建日和访问日可能不在同一个月，固定指向档案页
    const to =
      item.key === 'anniversary'
        ? { name: 'miletAnniversary' }
        : { name: item.routerName, params: item.routeParams || {} }

    return {
      key: item.key,
      side: item.side,
      color: item.color,
      label: item.label,
      tag: item.tag,
      sub: item.sub,
      number: track.number,
      description: track.description,
      now: item.key === 'home',
      to: withLangParam(to, props.lang),
    }
  }),
)

const groups = computed(() =>
  (['A', 'B'] as const).map((side) => ({
    side,
    caption: SIDE_CAPTIONS[side],
    tracks: tracks.value.filter((track) => track.side === side),
  })),
)

const spineTicks = computed(() =>
  tracks.value.map((track) => ({
    key: track.key,
    color: `var(--color-echo-track-${track.color})`,
  })),
)
</script>

<style scoped>
.tl-cover {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) 40px;
  margin-top: 30px;
  background: white;
  border: 1px solid var(--color-echo-line-soft);
  border-radius: 4px;
  box-shadow: 0 40px 70px -56px color-mix(in srgb, var(--color-echo-navy) 60%, transparent);
}

/* ---------- 书脊 ---------- */
.tl-spine {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 0;
  background: linear-gradient(
    90deg,
    color-mix(in srgb, var(--color-echo-sky) 12%, white),
    var(--color-echo-mist)
  );
  border-right: 1px solid var(--color-echo-line-soft);
}

.tl-spine span {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  font: 600 10px/1 var(--font-accent);
  letter-spacing: 0.34em;
  color: var(--color-echo-muted);
}

.tl-spine b {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.tl-spine i {
  display: block;
  width: 10px;
  height: 3px;
  border-radius: 1px;
  opacity: 0.85;
}

.tl-spine--end {
  border-right: 0;
  border-left: 1px solid var(--color-echo-line-soft);
  background: linear-gradient(
    270deg,
    color-mix(in srgb, var(--color-echo-sky) 12%, white),
    var(--color-echo-mist)
  );
}

.tl-spine--end span {
  transform: none;
}

/* ---------- 曲目 ---------- */
.tl-body {
  min-width: 0;
  padding: 30px 44px 0;
}

.tl-sides {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 56px;
}

.tl-side-title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 6px;
  font: 600 11px/1 var(--font-accent);
  letter-spacing: 0.3em;
  color: var(--color-echo-blue-deep);
}

.tl-side-title i {
  flex: 1;
  height: 1px;
  background: var(--color-echo-line-soft);
}

.tl-side-title em {
  font-family: var(--font-display);
  font-size: 15px;
  font-style: italic;
  letter-spacing: 0.02em;
  color: var(--color-echo-muted);
}

.tl-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.tl-list li + li .tl-row {
  border-top: 1px dashed var(--color-echo-line-soft);
}

.tl-row {
  /* 小字使用的曲目色：与海军蓝调和，保证对比度，和侧栏曲目单一致 */
  --track-text: color-mix(in srgb, var(--track) 55%, var(--color-echo-navy));
  position: relative;
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  column-gap: 12px;
  align-items: baseline;
  padding: 15px 0 16px;
  color: inherit;
}

.tl-row::before {
  content: '';
  position: absolute;
  top: 17px;
  bottom: 18px;
  left: -16px;
  width: 2px;
  border-radius: 2px;
  background: var(--track);
  opacity: 0;
  transition: opacity 0.2s;
}

.tl-row:hover::before,
.tl-row:focus-visible::before,
.tl-row.is-now::before {
  opacity: 1;
}

.tl-row:focus-visible {
  outline: 2px solid var(--track);
  outline-offset: 4px;
  border-radius: 2px;
}

.tl-no {
  font: 500 17px/1 var(--font-display);
  font-variant-numeric: tabular-nums;
  color: var(--track-text);
}

.tl-eq {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 12px;
}

.tl-eq i {
  width: 3px;
  border-radius: 1px;
  background: var(--track);
}

.tl-eq i:nth-child(1) {
  height: 7px;
}

.tl-eq i:nth-child(2) {
  height: 12px;
}

.tl-eq i:nth-child(3) {
  height: 5px;
}

.tl-name {
  font: 600 13px/1.3 var(--font-accent);
  letter-spacing: 0.2em;
  color: var(--color-echo-navy);
}

.tl-tag {
  display: inline-block;
  margin-left: 4px;
  padding: 2px 5px 1px;
  border: 1px solid color-mix(in srgb, var(--track) 45%, transparent);
  border-radius: 3px;
  font: 600 8.5px/1.3 var(--font-accent);
  font-style: normal;
  letter-spacing: 0.14em;
  vertical-align: 2px;
  color: var(--track-text);
}

.tl-sub {
  margin-left: 8px;
  font: 400 12px/1 var(--font-accent);
  letter-spacing: 0.06em;
  color: var(--color-echo-muted);
}

.tl-arrow {
  font-size: 13px;
  color: var(--color-echo-line);
  transition:
    transform 0.2s,
    color 0.2s;
}

.tl-row:hover .tl-arrow,
.tl-row:focus-visible .tl-arrow {
  color: var(--track);
  transform: translateX(3px);
}

.tl-now {
  font: 600 9px/1 var(--font-accent);
  letter-spacing: 0.2em;
  color: var(--track-text);
}

.tl-desc {
  grid-column: 2 / 4;
  margin-top: 7px;
  font: 400 13.5px/1.7 var(--font-sans);
  color: var(--color-echo-muted);
}

/* ---------- 背封底部 ---------- */
.tl-foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-top: 18px;
  padding: 14px 0 16px;
  border-top: 1px solid var(--color-echo-line-soft);
  font: 600 10px/1 var(--font-accent);
  letter-spacing: 0.26em;
  color: var(--color-echo-muted);
}

.tl-barcode {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  /* 左右各 10 模块的静区，扫码需要 */
  padding: 6px 10px 0;
  color: var(--color-echo-navy);
}

/* 条码按 1 模块 = 1px 绘制，比 320px 更窄的屏幕放不下时才等比缩小 */
.tl-barcode svg {
  display: block;
  max-width: 100%;
  height: auto;
}

.tl-barcode-text {
  font: 500 9.5px/1 var(--font-accent);
  letter-spacing: 0.14em;
  color: var(--color-echo-muted);
}

@media (max-width: 767px) {
  .tl-cover {
    grid-template-columns: minmax(0, 1fr);
  }

  .tl-spine {
    display: none;
  }

  .tl-body {
    padding: 18px 18px 0;
  }

  .tl-sides {
    grid-template-columns: minmax(0, 1fr);
    gap: 22px;
  }

  .tl-row {
    padding: 13px 0 14px;
  }

  .tl-row::before {
    left: -10px;
  }

  .tl-sub {
    display: block;
    margin: 6px 0 0;
  }

  .tl-foot {
    flex-wrap: wrap;
    letter-spacing: 0.14em;
  }

  .tl-foot-count {
    display: none;
  }

  /* 条码单独占一行，并伸进卡片内边距：320px 宽的屏幕也能不缩放地放下 */
  .tl-barcode {
    width: calc(100% + 36px);
    margin-inline: -18px;
    padding-inline: 0;
  }
}
</style>
