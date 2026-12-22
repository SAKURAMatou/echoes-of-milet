<template>
  <article class="px-4 py-6 text-echo-text sm:px-6 lg:px-8 lg:py-9">
    <header class="mb-5 max-lg:mb-4">
      <div class="text-[0.76rem] font-bold uppercase tracking-[0.16em] text-echo-teal">
        {{ text.eyebrow }}
      </div>
      <h1
        class="mt-1.5 font-serif text-[clamp(1.9rem,5vw,2.9rem)] leading-tight text-echo-text-strong"
      >
        {{ text.title }}
      </h1>
      <p class="mt-2 max-w-[640px] text-[0.92rem] leading-[1.8] text-echo-muted">{{ text.lead }}</p>
    </header>

    <p v-if="unsupported" class="rounded-control bg-echo-paper p-4 text-sm">
      {{ text.errors.webgl }}
    </p>

    <div v-else class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:gap-7">
      <!-- 画面：手机上吸顶，调参数时始终能看到结果 -->
      <section
        ref="stageSectionRef"
        class="z-10 max-lg:sticky max-lg:top-16 max-lg:-mx-4 max-lg:border-b max-lg:border-echo-line-soft max-lg:bg-white max-lg:px-4 max-lg:py-2 lg:sticky lg:top-4 lg:self-start"
      >
        <div
          ref="stageBoxRef"
          class="flex items-center justify-center"
          :class="device === 'phone' ? 'h-[44dvh] lg:h-[min(68dvh,760px)]' : 'max-h-[60dvh]'"
          :style="device === 'pc' ? { aspectRatio: `${size.width} / ${size.height}` } : undefined"
        >
          <div
            class="relative overflow-hidden shadow-[0_18px_50px_-24px_rgba(15,23,42,0.6)]"
            :class="device === 'phone' ? 'rounded-[18px]' : 'rounded-[6px]'"
            :style="{ width: `${stage.width}px`, height: `${stage.height}px` }"
          >
            <canvas
              ref="stageRef"
              class="block h-full w-full"
              :class="photos.length ? 'cursor-grab touch-none active:cursor-grabbing' : ''"
              role="img"
              :aria-label="text.title"
              @pointerdown="onPointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerEnd"
              @pointercancel="onPointerEnd"
              @wheel="onWheel"
            ></canvas>
            <svg
              v-if="activeOutline && !screenPreview && !activeSticker"
              class="pointer-events-none absolute inset-0 h-full w-full"
              :viewBox="`0 0 ${size.width} ${size.height}`"
              fill="none"
              aria-hidden="true"
            >
              <path
                class="stroke-echo-navy/45"
                stroke-width="4"
                vector-effect="non-scaling-stroke"
                :d="activeOutline"
              />
              <path
                class="stroke-echo-sky"
                stroke-width="2"
                vector-effect="non-scaling-stroke"
                :d="activeOutline"
              />
            </svg>
            <WallpaperStageOverlay
              v-if="photos.length && !screenPreview"
              :width="stage.width"
              :height="stage.height"
              :margin="settings.margin"
              v-model:selected="activeDividerId"
              :layout="layout"
              :show-dividers="!activeSticker"
              :sticker="activeSticker"
              @layout="layout = $event"
              @open="openDividerPanel"
              @sticker="transformSticker"
              @dragging="overlayDragging = $event"
            />
            <p
              v-if="!photos.length"
              class="pointer-events-none absolute inset-0 grid place-items-center p-4 text-center text-sm text-echo-muted"
            >
              {{ text.emptyStage }}
            </p>
            <div
              v-if="screenPreview"
              class="pointer-events-none absolute inset-0 text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.5)]"
              aria-hidden="true"
            >
              <template v-if="device === 'phone'">
                <div class="absolute inset-x-0 top-[9%] text-center">
                  <div :style="{ fontSize: `${stage.width * 0.055}px` }">{{ today }}</div>
                  <div
                    class="font-semibold leading-none"
                    :style="{ fontSize: `${stage.width * 0.25}px` }"
                  >
                    9:41
                  </div>
                </div>
                <div class="absolute inset-x-[12%] bottom-[5%] flex justify-between">
                  <span
                    v-for="item in 2"
                    :key="item"
                    class="aspect-square w-[15%] rounded-full bg-black/35"
                  ></span>
                </div>
              </template>
              <template v-else>
                <div class="absolute left-[1.5%] top-[3%] grid gap-[1.2vmin]">
                  <span
                    v-for="item in 4"
                    :key="item"
                    class="block rounded-[3px] bg-white/70"
                    :style="{ width: `${stage.width * 0.03}px`, height: `${stage.width * 0.03}px` }"
                  ></span>
                </div>
                <div class="absolute inset-x-0 bottom-0 h-[4.5%] bg-black/45"></div>
              </template>
            </div>
          </div>
        </div>
        <div class="mt-2 flex items-center justify-between gap-3 lg:mt-4">
          <label class="flex min-h-11 cursor-pointer items-center gap-2 text-[0.84rem]">
            <input v-model="screenPreview" type="checkbox" class="h-4 w-4 accent-echo-teal" />
            {{ text.screenPreview }}
          </label>
          <div class="flex items-center gap-1.5">
            <button
              v-for="item in ['undo', 'redo'] as const"
              :key="item"
              type="button"
              class="grid h-11 w-9 cursor-pointer place-items-center rounded-control text-xl text-echo-navy hover:bg-echo-mist disabled:cursor-default disabled:opacity-30"
              :disabled="item === 'undo' ? !canUndo : !canRedo"
              :aria-label="text[item]"
              :title="text[item]"
              @click="travel(item)"
            >
              <svg
                class="h-5 w-5"
                :class="item === 'redo' ? '-scale-x-100' : ''"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4" />
              </svg>
            </button>
            <EchoButton track="sky" :disabled="!photos.length || exporting" @click="save">
              {{ exporting ? text.saving : text.save }}
            </EchoButton>
          </div>
        </div>
        <p
          v-if="lowResolution.length"
          class="mt-1 text-[0.78rem] text-echo-gold-deep"
          role="status"
        >
          {{ fillText(text.lowResolution, { list: lowResolution.join('、') }) }}
        </p>
      </section>

      <section class="min-w-0">
        <div
          class="mb-5 grid grid-cols-6 border-b border-echo-line-soft"
          role="tablist"
          :aria-label="text.title"
        >
          <button
            v-for="tab in TABS"
            :id="`wallpaper-tab-${tab}`"
            :key="tab"
            type="button"
            role="tab"
            class="-mb-px min-h-11 cursor-pointer border-b-2 text-[0.88rem] font-bold"
            :class="
              activeTab === tab
                ? 'border-echo-teal text-echo-teal-deep'
                : 'border-transparent text-echo-muted hover:text-echo-text'
            "
            :aria-selected="activeTab === tab"
            aria-controls="wallpaper-panel"
            @click="activeTab = tab"
          >
            {{ text.tabs[tab] }}
          </button>
        </div>

        <p
          v-for="message in messages"
          :key="message"
          class="mb-3 rounded-control bg-echo-rose/10 px-3 py-2 text-[0.84rem] text-echo-rose"
          role="alert"
        >
          {{ message }}
        </p>

        <div
          id="wallpaper-panel"
          class="grid gap-5"
          role="tabpanel"
          :aria-labelledby="`wallpaper-tab-${activeTab}`"
        >
          <!-- 当前照片：除“版式”外的标签页都要知道正在改哪一张 -->
          <div v-if="photos.length" class="flex items-center gap-2.5">
            <button
              v-for="(photo, index) in photos"
              :key="photo.id"
              type="button"
              class="relative h-16 w-14 cursor-pointer overflow-hidden rounded-control"
              :class="
                index === activeIndex ? 'ring-3 ring-echo-teal' : 'opacity-75 hover:opacity-100'
              "
              :aria-label="`${index + 1}. ${photo.name}`"
              :aria-pressed="index === activeIndex"
              @click="activeIndex = index"
            >
              <WallpaperThumb :source="photo.preview" />
              <span
                v-if="photo.maskStatus === 'loading'"
                class="absolute inset-0 animate-pulse bg-white/60"
              ></span>
            </button>
          </div>

          <template v-if="activeTab === 'photos'">
            <div class="flex flex-wrap items-center gap-2.5">
              <EchoButton
                variant="outline"
                :disabled="loadingPhotos || photos.length >= MAX_PHOTOS"
                @click="pickerOpen = true"
              >
                {{ text.addAlbum }}
              </EchoButton>
              <EchoButton
                variant="outline"
                :disabled="loadingPhotos || photos.length >= MAX_PHOTOS"
                @click="fileInputRef?.click()"
              >
                {{ text.addLocal }}
              </EchoButton>
              <input
                ref="fileInputRef"
                type="file"
                class="hidden"
                multiple
                accept="image/jpeg,image/png,image/webp"
                @change="onFiles"
              />
              <span class="font-accent text-[0.78rem] text-echo-muted">
                {{ fillText(text.photoCount, { count: photos.length, max: MAX_PHOTOS }) }}
              </span>
            </div>
            <template v-if="active">
              <WallpaperSlider
                v-model="activeZoom"
                :label="text.zoom"
                :min="1"
                :max="4"
                :step="0.01"
                suffix="×"
              />
              <p class="text-[0.82rem] text-echo-muted">{{ text.gestureHint }}</p>
              <WallpaperSlider
                v-model="active.placement.tilt"
                :label="text.tilt"
                :min="-45"
                :max="45"
                :step="0.5"
                suffix="°"
              />
              <div class="flex flex-wrap gap-2">
                <button :class="chipClass()" @click="rotateActive">{{ text.rotate }}</button>
                <button
                  :class="chipClass(active.placement.flip)"
                  :aria-pressed="active.placement.flip"
                  @click="active.placement.flip = !active.placement.flip"
                >
                  {{ text.flip }}
                </button>
                <button :class="chipClass()" :disabled="activeIndex === 0" @click="move(-1)">
                  {{ text.moveEarlier }}
                </button>
                <button
                  :class="chipClass()"
                  :disabled="activeIndex === photos.length - 1"
                  @click="move(1)"
                >
                  {{ text.moveLater }}
                </button>
                <button :class="chipClass()" @click="recenter">{{ text.recenter }}</button>
                <button :class="chipClass()" @click="removeActive">{{ text.remove }}</button>
              </div>
            </template>
            <p class="text-[0.78rem] leading-relaxed text-echo-muted">{{ text.personalUse }}</p>
          </template>

          <p
            v-else-if="!photos.length && activeTab !== 'layout'"
            class="py-6 text-center text-sm text-echo-muted"
          >
            {{ text.needPhoto }}
          </p>

          <template v-else-if="activeTab === 'style'">
            <div class="grid grid-cols-2 gap-2.5">
              <button
                v-for="preset in WALLPAPER_PRESETS"
                :key="preset.id"
                type="button"
                class="min-h-[76px] cursor-pointer rounded-control border p-3 text-left"
                :class="
                  activePreset === preset.id
                    ? 'border-echo-teal bg-echo-teal/8'
                    : 'border-echo-line-soft bg-white hover:border-echo-teal/50'
                "
                :aria-pressed="activePreset === preset.id"
                @click="choosePreset(preset.id)"
              >
                <strong class="block text-[0.94rem]">{{ text.presets[preset.id][0] }}</strong>
                <span class="mt-1 block text-[0.78rem] leading-snug text-echo-muted">
                  {{ text.presets[preset.id][1] }}
                </span>
              </button>
            </div>
            <p class="text-[0.82rem] text-echo-muted">{{ text.presetNote }}</p>
          </template>

          <template v-else-if="activeTab === 'subject' && active">
            <fieldset>
              <legend class="mb-2 text-[0.86rem]">{{ text.background }}</legend>
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="item in BACKGROUNDS"
                  :key="item"
                  type="button"
                  :class="chipClass(active.effect.background === item)"
                  :aria-pressed="active.effect.background === item"
                  @click="chooseBackground(item)"
                >
                  {{ text.backgrounds[item] }}
                </button>
              </div>
            </fieldset>
            <WallpaperSlider
              v-if="active.effect.background === 'blur'"
              v-model="active.effect.blur"
              :label="text.blur"
            />
            <WallpaperSlider
              v-if="['blur', 'mono', 'dim'].includes(active.effect.background)"
              v-model="active.effect.dim"
              :label="text.dim"
            />
            <div
              v-if="active.effect.background === 'color' || active.effect.background === 'gradient'"
              class="flex gap-5"
            >
              <label class="flex items-center gap-2 text-[0.86rem]">
                {{ text.color }}
                <input
                  v-model="active.effect.color"
                  type="color"
                  class="h-11 w-14 cursor-pointer"
                />
              </label>
              <label
                v-if="active.effect.background === 'gradient'"
                class="flex items-center gap-2 text-[0.86rem]"
              >
                {{ text.gradientTo }}
                <input
                  v-model="active.effect.color2"
                  type="color"
                  class="h-11 w-14 cursor-pointer"
                />
              </label>
            </div>
            <div>
              <label
                class="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.92rem] font-bold"
              >
                <input
                  v-model="active.effect.popOut"
                  type="checkbox"
                  class="h-5 w-5 accent-echo-teal"
                />
                {{ text.popOut }}
              </label>
              <p class="text-[0.8rem] text-echo-muted">{{ text.popOutNote }}</p>
            </div>
            <WallpaperSlider
              v-if="active.effect.popOut"
              v-model="active.effect.subjectScale"
              :label="text.subjectScale"
              :min="100"
              :max="160"
              suffix="%"
            />
            <template v-if="needsMask(active.effect)">
              <p
                v-if="maskMessage"
                class="text-[0.84rem]"
                :class="active.maskStatus === 'error' ? 'text-echo-rose' : 'text-echo-teal-deep'"
                role="status"
              >
                {{ maskMessage }}
              </p>
              <WallpaperSlider v-model="active.effect.feather" :label="text.feather" />
              <div class="flex flex-wrap gap-2">
                <EchoButton
                  variant="outline"
                  :disabled="active.maskStatus === 'loading'"
                  @click="maskEditorOpen = true"
                >
                  {{ text.editMask }}
                </EchoButton>
                <EchoButton
                  variant="link"
                  :disabled="active.maskStatus === 'loading'"
                  @click="extract(active, true)"
                >
                  {{ text.retryMask }}
                </EchoButton>
              </div>
            </template>
          </template>

          <WallpaperStickerPanel
            v-else-if="activeTab === 'sticker'"
            v-model:sticker="activeSticker"
            :full="stickers.length >= MAX_STICKERS"
            :busy="addingSticker"
            :has-photo="Boolean(active)"
            @add-subject="addSubjectSticker"
            @add-image="addImageSticker"
            @add-text="addTextSticker"
            @front="bringStickerToFront"
            @remove="removeSticker"
          />

          <template v-else-if="activeTab === 'tone' && active">
            <WallpaperSlider
              v-for="item in TONES"
              :key="item"
              v-model="active.effect[item]"
              :label="text[item]"
              :min="-100"
            />
            <div class="flex flex-wrap gap-2">
              <button :class="chipClass()" :disabled="photos.length < 2" @click="applyToneToAll">
                {{ text.applyAll }}
              </button>
              <button :class="chipClass()" @click="resetTone">{{ text.resetTone }}</button>
            </div>
            <div class="grid gap-4 border-t border-echo-line-soft pt-4">
              <div>
                <WallpaperSlider v-model="settings.unify" :label="text.unify" />
                <p class="text-[0.8rem] text-echo-muted">{{ text.unifyNote }}</p>
              </div>
              <WallpaperSlider v-model="settings.vignette" :label="text.vignette" />
              <WallpaperSlider v-model="settings.grain" :label="text.grain" />
            </div>
          </template>

          <template v-else-if="activeTab === 'layout'">
            <WallpaperDividerPanel
              ref="dividerPanelRef"
              v-if="activeDividerId"
              v-model:selected="activeDividerId"
              v-model:layout="layout"
            />
            <div class="grid grid-cols-2 gap-2">
              <button
                v-for="item in ['phone', 'pc'] as const"
                :key="item"
                type="button"
                :class="chipClass(device === item)"
                :aria-pressed="device === item"
                @click="chooseDevice(item)"
              >
                {{ text[item] }}
              </button>
            </div>
            <label class="grid gap-1.5 text-[0.86rem]">
              {{ text.size }}
              <select
                v-model="sizeId"
                class="h-11 rounded-control border border-echo-line bg-white px-3 text-base"
              >
                <option v-for="size in sizes" :key="size.id" :value="size.id">
                  {{ size.label }}
                </option>
              </select>
            </label>
            <fieldset>
              <legend class="mb-2 text-[0.86rem]">{{ text.layouts }}</legend>
              <div class="flex flex-wrap gap-3">
                <button
                  v-for="(paths, index) in layoutThumbs"
                  :key="index"
                  type="button"
                  class="cursor-pointer rounded-control border-2 bg-white p-px"
                  :class="layoutIndex === index ? 'border-echo-teal' : 'border-echo-line-soft'"
                  :aria-label="`${text.layouts} ${index + 1}`"
                  :aria-pressed="layoutIndex === index"
                  @click="chooseLayout(index)"
                >
                  <svg
                    class="block fill-echo-sky/60"
                    :width="thumbSize.width"
                    :height="thumbSize.height"
                    aria-hidden="true"
                  >
                    <path v-for="path in paths" :key="path" :d="path" />
                  </svg>
                </button>
              </div>
              <p class="mt-2.5 text-[0.8rem] text-echo-muted">{{ text.dividerHint }}</p>
            </fieldset>
            <WallpaperSlider
              v-model="settings.gap"
              :label="text.gap"
              :max="8"
              :step="0.1"
              suffix="%"
            />
            <WallpaperSlider
              v-model="settings.margin"
              :label="text.margin"
              :max="12"
              :step="0.1"
              suffix="%"
            />
            <WallpaperSlider
              v-model="settings.radius"
              :label="text.radius"
              :max="12"
              :step="0.1"
              suffix="%"
            />
            <fieldset class="grid gap-3">
              <legend class="mb-2 text-[0.86rem]">{{ text.backdrop }}</legend>
              <div class="flex flex-wrap items-center gap-2">
                <button
                  v-for="item in ['color', 'photo'] as const"
                  :key="item"
                  type="button"
                  :class="chipClass(settings.backdropMode === item)"
                  :aria-pressed="settings.backdropMode === item"
                  @click="settings.backdropMode = item"
                >
                  {{ text.backdropModes[item] }}
                </button>
                <input
                  v-if="settings.backdropMode === 'color'"
                  v-model="settings.backdrop"
                  type="color"
                  class="h-11 w-14 cursor-pointer"
                  :aria-label="text.color"
                />
              </div>
              <template v-if="settings.backdropMode === 'photo'">
                <WallpaperSlider
                  v-model="settings.backdropBlur"
                  :label="text.backdropBlur"
                  :min="15"
                />
                <WallpaperSlider v-model="settings.backdropDim" :label="text.backdropDim" />
                <button
                  v-if="photos.length > 1 && active"
                  type="button"
                  :class="chipClass()"
                  :disabled="backdropPhotoOf(photos, settings)?.id === active.id"
                  @click="settings.backdropPhoto = active.id"
                >
                  {{ text.backdropSource }}
                </button>
              </template>
              <p class="text-[0.8rem] text-echo-muted">{{ text.backdropNote }}</p>
            </fieldset>
            <fieldset>
              <legend class="mb-2 text-[0.86rem]">{{ text.format }}</legend>
              <div class="flex gap-2">
                <button
                  v-for="item in ['image/jpeg', 'image/png'] as const"
                  :key="item"
                  type="button"
                  :class="chipClass(format === item)"
                  :aria-pressed="format === item"
                  @click="format = item"
                >
                  {{ item === 'image/png' ? 'PNG' : 'JPEG' }}
                </button>
              </div>
            </fieldset>
          </template>
        </div>
      </section>
    </div>

    <WallpaperAlbumPicker
      v-if="pickerOpen"
      :remaining="MAX_PHOTOS - photos.length"
      @close="pickerOpen = false"
      @pick="onAlbumPick"
    />
    <WallpaperMaskEditor
      v-if="maskEditorOpen && active"
      :photo="active"
      @close="maskEditorOpen = false"
      @save="onMaskSaved"
    />
    <WallpaperDialog
      v-if="result"
      :title="text.savedTitle"
      :close-label="text.close"
      @close="closeResult"
    >
      <div class="grid min-h-0 flex-1 place-items-center overflow-auto bg-echo-mist p-4">
        <img
          :src="result.url"
          :alt="text.savedTitle"
          class="max-h-full max-w-full object-contain shadow-lg [-webkit-touch-callout:default]"
        />
      </div>
      <footer
        class="flex shrink-0 flex-wrap items-center gap-3 border-t border-echo-line-soft px-4 py-3 sm:px-5"
      >
        <EchoButton v-if="canShare" @click="shareResult">{{ text.share }}</EchoButton>
        <a
          :href="result.url"
          :download="result.file.name"
          class="echo-btn echo-btn--outline echo-btn--md"
        >
          {{ text.download }}
        </a>
        <span class="font-accent text-[0.76rem] text-echo-muted">
          {{ size.width }} × {{ size.height }} · {{ (result.file.size / 1048576).toFixed(1) }} MB
        </span>
        <span class="w-full text-[0.8rem] text-echo-muted">{{ text.savedHint }}</span>
      </footer>
    </WallpaperDialog>
  </article>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  defineComponent,
  h,
  markRaw,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
  toRaw,
  watch,
} from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperAlbumPicker, {
  type AlbumImage,
} from '@/components/milet/wallpaper/WallpaperAlbumPicker.vue'
import WallpaperDialog from '@/components/milet/wallpaper/WallpaperDialog.vue'
import WallpaperMaskEditor from '@/components/milet/wallpaper/WallpaperMaskEditor.vue'
import WallpaperDividerPanel from '@/components/milet/wallpaper/WallpaperDividerPanel.vue'
import WallpaperStageOverlay from '@/components/milet/wallpaper/WallpaperStageOverlay.vue'
import WallpaperStickerPanel from '@/components/milet/wallpaper/WallpaperStickerPanel.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import { usePetOverlay } from '@/composables/pet'
import {
  backdropPhotoOf,
  composeWallpaper,
  exportWallpaper,
  type WallpaperFormat,
} from '@/composables/wallpaper/composeWallpaper'
import { insideCell, resolveCells } from '@/composables/wallpaper/dividers'
import { createHistory } from '@/composables/wallpaper/history'
import {
  framePhoto,
  layoutsFor,
  MAX_PHOTOS,
  panPhoto,
  placePhoto,
  WALLPAPER_SIZES,
  zoomPhoto,
} from '@/composables/wallpaper/layouts'
import {
  averageTone,
  PhotoEffectRenderer,
  type PhotoLayers,
} from '@/composables/wallpaper/photoEffects'
import {
  createPhoto,
  createPhotoFromFile,
  PhotoError,
  releasePhoto,
} from '@/composables/wallpaper/photoSource'
import {
  applyPreset,
  WALLPAPER_PRESETS,
  type WallpaperPresetId,
} from '@/composables/wallpaper/presets'
import {
  createImageSticker,
  createSubjectSticker,
  createTextSticker,
  hitSticker,
  MAX_STICKERS,
  normalizeRotation,
} from '@/composables/wallpaper/stickers'
import {
  createPlacement,
  createSettings,
  needsMask,
  type WallpaperBackground,
  type WallpaperDevice,
  type WallpaperLayout,
  type WallpaperPhoto,
  type WallpaperSize,
  type WallpaperSticker,
} from '@/composables/wallpaper/types'

const TABS = ['photos', 'style', 'subject', 'sticker', 'tone', 'layout'] as const
const BACKGROUNDS: WallpaperBackground[] = ['original', 'blur', 'mono', 'dim', 'color', 'gradient']
const TONES = ['brightness', 'contrast', 'saturation', 'warmth'] as const
/** 预览按屏幕像素绘制即可，单张照片不需要更大 */
const PREVIEW_EDGE = 960
/** 照片实际放大超过这个倍数时提示可能模糊 */
const UPSCALE_WARNING = 1.7

const WallpaperThumb = defineComponent({
  props: { source: { type: Object as () => HTMLCanvasElement, required: true } },
  setup(props) {
    const draw = (element: unknown) => {
      if (!(element instanceof HTMLCanvasElement)) return
      const { source } = props
      const scale = Math.max(112 / source.width, 128 / source.height)
      element.width = 112
      element.height = 128
      element
        .getContext('2d')
        ?.drawImage(
          source,
          (112 - source.width * scale) / 2,
          (128 - source.height * scale) / 2,
          source.width * scale,
          source.height * scale,
        )
    }
    return () => h('canvas', { ref: draw, class: 'h-full w-full' })
  },
})

const text = useWallpaperText()
const today = `${new Date().getMonth() + 1} / ${new Date().getDate()}`
const photos = ref<WallpaperPhoto[]>([])
const activeIndex = ref(0)
const settings = reactive(createSettings())
const device = ref<WallpaperDevice>('phone')
const sizeId = ref(WALLPAPER_SIZES.phone[0].id)
const deviceSize = shallowRef<{ device: WallpaperDevice; width: number; height: number } | null>(
  null,
)
const layoutIndex = ref(0)
/** 当前版式，拖动分割线后会偏离模板 */
const layout = shallowRef<WallpaperLayout>(layoutsFor('phone', 1)[0])
const activeDividerId = ref<string | null>(null)
const stickers = ref<WallpaperSticker[]>([])
const activeStickerId = ref<string | null>(null)
const addingSticker = ref(false)
const overlayDragging = ref(false)
const format = ref<WallpaperFormat>('image/jpeg')
const activeTab = ref<(typeof TABS)[number]>('photos')
const activePreset = ref<WallpaperPresetId | null>('plain')
const screenPreview = ref(false)
const pickerOpen = ref(false)
const maskEditorOpen = ref(false)
const loadingPhotos = ref(false)
const exporting = ref(false)
const unsupported = ref(false)
const messages = ref<string[]>([])
const result = shallowRef<{ url: string; file: File } | null>(null)
const canShare = ref(false)
const unsaved = ref(false)
const stageSectionRef = ref<HTMLElement | null>(null)
const dividerPanelRef = ref<{ $el: HTMLElement } | null>(null)
const stageRef = ref<HTMLCanvasElement | null>(null)
const stageBoxRef = ref<HTMLElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const stageBox = reactive({ width: 300, height: 400 })

// 编辑时整页都要拖动和涂抹，桌宠先休息
usePetOverlay(() => true, 'wallpaper-studio')

const active = computed<WallpaperPhoto | undefined>(() => photos.value[activeIndex.value])
const sizes = computed<WallpaperSize[]>(() => {
  const own = deviceSize.value
  const list = WALLPAPER_SIZES[device.value]
  if (own?.device !== device.value) return list
  return [
    { id: 'device', label: `${text.value.thisDevice} ${own.width} × ${own.height}`, ...own },
    ...list,
  ]
})
const size = computed(() => sizes.value.find((item) => item.id === sizeId.value) || sizes.value[0])
const thumbSize = computed(() =>
  device.value === 'phone' ? { width: 42, height: 86 } : { width: 86, height: 50 },
)
const layoutThumbs = computed(() => {
  const { width, height } = thumbSize.value
  return layoutsFor(device.value, photos.value.length).map((item) =>
    resolveCells(item, width, height, { gap: 4, margin: 0, radius: 0 }).map(({ path }) => path),
  )
})
const activeSticker = computed({
  get: () => stickers.value.find((item) => item.id === activeStickerId.value) || null,
  set: (value) => {
    activeStickerId.value = value?.id ?? null
  },
})
const stage = computed(() => {
  const scale = Math.min(stageBox.width / size.value.width, stageBox.height / size.value.height)
  return { width: size.value.width * scale, height: size.value.height * scale, scale }
})
/** 以成品像素为坐标的格子，拖动、缩放、清晰度都按它计算 */
const rects = computed(() =>
  resolveCells(layout.value, size.value.width, size.value.height, settings),
)

const activeOutline = computed(() =>
  active.value && photos.value.length > 1 ? rects.value[activeIndex.value]?.path : undefined,
)

const lowResolution = computed(() =>
  photos.value
    .map((photo, index) => {
      const rect = rects.value[index]
      return rect && placePhoto(photo, rect).width / photo.source.width > UPSCALE_WARNING
        ? index + 1
        : 0
    })
    .filter(Boolean),
)

const maskMessage = computed(() => {
  if (active.value?.maskStatus === 'loading') return text.value.maskLoading
  if (active.value?.maskStatus === 'empty') return text.value.maskEmpty
  if (active.value?.maskStatus === 'error') return text.value.maskError
  return ''
})

const activeZoom = computed({
  get: () => active.value?.placement.zoom ?? 1,
  set: (value) => {
    const rect = rects.value[activeIndex.value]
    if (active.value && rect) zoomPhoto(active.value, rect, value / active.value.placement.zoom)
  },
})

function chipClass(selected = false) {
  return [
    'min-h-11 cursor-pointer rounded-full border px-4 text-[0.86rem] font-bold disabled:cursor-not-allowed disabled:opacity-40',
    selected
      ? 'border-echo-teal-deep bg-echo-teal-deep text-white'
      : 'border-echo-line bg-white hover:border-echo-teal',
  ]
}

/* ---------- 绘制 ---------- */

let renderer: PhotoEffectRenderer | null = null
let frame = 0
let disposed = false
const layerCache = new Map<string, { key: string; layers: PhotoLayers }>()

function getRenderer() {
  if (!renderer || renderer.lost) {
    renderer = new PhotoEffectRenderer()
    layerCache.clear()
  }
  return renderer
}

let backdropCache: { key: string; canvas: HTMLCanvasElement } | null = null
function cachedBackdrop(effects: PhotoEffectRenderer, photo: WallpaperPhoto) {
  const key = `${photo.id}/${settings.backdropBlur}`
  if (backdropCache?.key !== key) {
    backdropCache = { key, canvas: effects.blurredBackdrop(photo, settings.backdropBlur) }
  }
  return backdropCache.canvas
}

function draw() {
  frame = 0
  const canvas = stageRef.value
  if (!canvas || disposed) return
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  const target = averageTone(photos.value)
  const targetKey = settings.unify ? JSON.stringify([settings.unify, target]) : ''
  try {
    const effects = getRenderer()
    const backdropPhoto = backdropPhotoOf(photos.value, settings)
    composeWallpaper(canvas, {
      stickers: stickers.value,
      backdrop: backdropPhoto ? cachedBackdrop(effects, backdropPhoto) : null,
      width: Math.max(1, Math.round(stage.value.width * ratio)),
      height: Math.max(1, Math.round(stage.value.height * ratio)),
      layout: layout.value,
      photos: photos.value,
      settings,
      layersOf: (photo) => {
        // 拖动和换版式不会改变单张照片的效果，命中缓存就不用重算
        const key = JSON.stringify([photo.effect, photo.maskVersion, targetKey])
        const cached = layerCache.get(photo.id)
        if (cached?.key === key) return cached.layers
        const layers = effects.render(photo, photo.preview, target, settings.unify, PREVIEW_EDGE)
        layerCache.set(photo.id, { key, layers })
        return layers
      },
    })
  } catch (error) {
    console.error('wallpaper render failed', error)
    unsupported.value = true
  }
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(draw)
}

watch([photos, stickers, settings, stage, layout], schedule, { deep: true })

/* ---------- 撤销 ---------- */

interface StudioSnapshot {
  photos: Pick<
    WallpaperPhoto,
    'placement' | 'effect' | 'mask' | 'maskEdits' | 'maskStatus' | 'subject'
  >[]
  sources: WallpaperPhoto[]
  stickers: WallpaperSticker[]
  settings: typeof settings
  layout: WallpaperLayout
  layoutIndex: number
  device: WallpaperDevice
  sizeId: string
  preset: WallpaperPresetId | null
}

const history = createHistory<StudioSnapshot>()
const { canUndo, canRedo } = history
/** 移除的照片可能被撤销找回，等所有记录都不再引用时才释放 */
const loadedPhotos = new Map<string, WallpaperPhoto>()
let maskVersion = 0
let commitTimer = 0

function takeSnapshot(): StudioSnapshot {
  return {
    photos: photos.value.map((photo) => ({
      placement: { ...photo.placement },
      effect: { ...photo.effect },
      mask: photo.mask,
      maskEdits: photo.maskEdits,
      maskStatus: photo.maskStatus,
      subject: photo.subject,
    })),
    sources: photos.value.map((photo) => toRaw(photo)),
    stickers: stickers.value.map((sticker) => ({ ...toRaw(sticker) })),
    settings: { ...settings },
    layout: layout.value,
    layoutIndex: layoutIndex.value,
    device: device.value,
    sizeId: sizeId.value,
    preset: activePreset.value,
  }
}

/** 自动识别和自动构图带来的变化不算用户操作，不写进 key */
function snapshotKey(snapshot: StudioSnapshot) {
  return JSON.stringify([
    snapshot.photos.map(({ placement, effect, maskEdits }, index) => [
      snapshot.sources[index].id,
      placement.touched ? placement : { ...placement, x: 0, y: 0 },
      effect,
      maskEdits,
    ]),
    snapshot.stickers.map((sticker) => ({ ...sticker, source: null })),
    snapshot.settings,
    snapshot.layout,
    snapshot.device,
    snapshot.sizeId,
  ])
}

function commitHistory() {
  window.clearTimeout(commitTimer)
  commitTimer = 0
  if (disposed) return
  const snapshot = takeSnapshot()
  history.commit(snapshotKey(snapshot), snapshot)
  const kept = new Set(history.snapshots().flatMap((item) => item.sources.map(({ id }) => id)))
  for (const [id, photo] of loadedPhotos) {
    if (kept.has(id)) continue
    loadedPhotos.delete(id)
    releasePhoto(photo)
  }
}

/** 停手一小会儿才记一步，拖一次滑块不会产生几十步 */
function queueCommit() {
  window.clearTimeout(commitTimer)
  commitTimer = window.setTimeout(() => {
    if (pointers.size || overlayDragging.value) queueCommit()
    else commitHistory()
  }, 350)
}

function travel(direction: 'undo' | 'redo') {
  if (commitTimer) commitHistory()
  const snapshot = history[direction]()
  if (!snapshot) return
  photos.value = snapshot.sources.map((source, index) => {
    const photo = reactive(source) as WallpaperPhoto
    const state = snapshot.photos[index]
    photo.placement = { ...state.placement }
    photo.effect = { ...state.effect }
    if (photo.maskEdits !== state.maskEdits) {
      photo.mask = state.mask
      photo.maskEdits = state.maskEdits
      photo.maskStatus = state.mask ? state.maskStatus : 'none'
      photo.subject = state.subject
      photo.maskVersion = maskVersion += 1
    }
    return photo
  })
  stickers.value = snapshot.stickers.map((sticker) => ({ ...sticker }))
  Object.assign(settings, snapshot.settings)
  layout.value = snapshot.layout
  layoutIndex.value = snapshot.layoutIndex
  device.value = snapshot.device
  sizeId.value = snapshot.sizeId
  activePreset.value = snapshot.preset
  activeIndex.value = Math.max(0, Math.min(activeIndex.value, photos.value.length - 1))
}

function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  const typing = target.matches('textarea, input[type="search"], input[type="text"]')
  if (typing || pickerOpen.value || maskEditorOpen.value || result.value) return
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault()
    travel(event.shiftKey ? 'redo' : 'undo')
  }
}

watch(
  [photos, stickers, settings, layout, size],
  () => {
    if (photos.value.length) unsaved.value = true
    queueCommit()
  },
  { deep: true },
)

/* ---------- 照片 ---------- */

async function addPhotos(sources: { name: string; load: () => Promise<WallpaperPhoto> }[]) {
  loadingPhotos.value = true
  messages.value = []
  const preset = activePreset.value
  try {
    // 逐张解码，避免几张大图同时占用手机内存
    for (const source of sources.slice(0, MAX_PHOTOS - photos.value.length)) {
      try {
        const photo = await source.load()
        if (disposed) {
          releasePhoto(photo)
          return
        }
        loadedPhotos.set(photo.id, photo)
        photos.value.push(photo)
        chooseLayout(0)
        activeIndex.value = photos.value.length - 1
        if (preset && preset !== 'plain') applyPreset(preset, photos.value, settings)
      } catch (error) {
        const code = error instanceof PhotoError ? error.code : 'decode'
        messages.value.push(fillText(text.value.errors[code], { name: source.name }))
      }
    }
  } finally {
    loadingPhotos.value = false
  }
}

function onFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files || [])]
  input.value = ''
  void addPhotos(files.map((file) => ({ name: file.name, load: () => createPhotoFromFile(file) })))
}

function onAlbumPick(images: AlbumImage[]) {
  pickerOpen.value = false
  void addPhotos(
    images.map((image) => ({ name: image.name, load: () => createPhoto(image.url, image.name) })),
  )
}

function removeActive() {
  const [removed] = photos.value.splice(activeIndex.value, 1)
  if (!removed) return
  layerCache.delete(removed.id)
  chooseLayout(0)
  activeIndex.value = Math.max(0, Math.min(activeIndex.value, photos.value.length - 1))
  if (!photos.value.length) unsaved.value = false
}

function move(step: -1 | 1) {
  const from = activeIndex.value
  const to = from + step
  if (to < 0 || to >= photos.value.length) return
  const list = photos.value
  ;[list[from], list[to]] = [list[to], list[from]]
  activeIndex.value = to
}

function recenter() {
  if (!active.value) return
  active.value.placement = createPlacement()
  frameAt(activeIndex.value)
}

function rotateActive() {
  if (!active.value) return
  const { placement } = active.value
  placement.quarter = (placement.quarter + 90) % 360
  placement.x = 0
  placement.y = 0
}

function frameAt(index: number) {
  const photo = photos.value[index]
  const rect = rects.value[index]
  if (photo && rect) framePhoto(photo, rect)
}

// 换版式或尺寸后，没有手动调过位置的照片重新对准人物
watch([rects, () => photos.value.map((photo) => photo.id).join()], () => {
  photos.value.forEach((_, index) => frameAt(index))
})

/* ---------- 人物 ---------- */

async function extract(photo: WallpaperPhoto, force = false) {
  if (photo.maskStatus === 'loading' || (photo.mask && !force)) return
  photo.maskStatus = 'loading'
  // 让“正在提取”先显示出来，再开始占用主线程
  await new Promise((resolve) => setTimeout(resolve, 30))
  try {
    const { extractSubject } = await import('@/composables/wallpaper/subjectMask')
    const { mask, subject } = await extractSubject(photo.preview)
    if (disposed || !photos.value.includes(photo)) return
    photo.mask = markRaw(mask)
    photo.maskVersion = maskVersion += 1
    photo.subject = subject
    photo.maskStatus = subject ? 'ready' : 'empty'
    frameAt(photos.value.indexOf(photo))
  } catch (error) {
    console.error('subject extraction failed', error)
    photo.maskStatus = 'error'
  }
}

/** 逐张提取：分割会占用主线程，并行没有好处 */
let extracting = false
async function extractPending() {
  if (extracting) return
  extracting = true
  try {
    for (;;) {
      const next = photos.value.find(
        (photo) => needsMask(photo.effect) && !photo.mask && photo.maskStatus === 'none',
      )
      if (!next || disposed) return
      await extract(next)
    }
  } finally {
    extracting = false
  }
}

watch(
  () =>
    photos.value.map((photo) => `${photo.id}${needsMask(photo.effect)}${photo.maskStatus}`).join(),
  () => void extractPending(),
)

async function onMaskSaved(mask: HTMLCanvasElement) {
  maskEditorOpen.value = false
  if (!active.value) return
  const { measureSubject } = await import('@/composables/wallpaper/subjectMask')
  active.value.mask = markRaw(mask)
  active.value.maskVersion = maskVersion += 1
  active.value.maskEdits += 1
  active.value.subject = measureSubject(mask)
  active.value.maskStatus = active.value.subject ? 'ready' : 'empty'
}

function chooseBackground(background: WallpaperBackground) {
  if (!active.value) return
  active.value.effect.background = background
  active.value.effect.dim = background === 'dim' ? 55 : 0
}

function choosePreset(id: WallpaperPresetId) {
  activePreset.value = id
  applyPreset(id, photos.value, settings)
}

function applyToneToAll() {
  if (!active.value) return
  for (const photo of photos.value) {
    for (const key of TONES) photo.effect[key] = active.value.effect[key]
  }
}

function resetTone() {
  if (!active.value) return
  for (const key of TONES) active.value.effect[key] = 0
}

/* ---------- 版式 ---------- */

function chooseLayout(index: number) {
  layoutIndex.value = index
  layout.value = layoutsFor(device.value, photos.value.length)[index]
  activeDividerId.value = null
}

/** 手机上画面吸顶，设置面板可能在屏幕外或被画面挡住，滚到画面正下方 */
async function openDividerPanel() {
  activeTab.value = 'layout'
  await nextTick()
  const panel = dividerPanelRef.value?.$el.getBoundingClientRect()
  const stageBox = stageSectionRef.value?.getBoundingClientRect()
  if (!panel || !stageBox || stageBox.right <= panel.left) return
  // 画面还没吸顶时，滚动后会停在 64px 的页头下方
  const stageBottom = Math.min(stageBox.top, 64) + stageBox.height
  if (panel.top >= stageBottom && panel.bottom <= window.innerHeight) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollBy({ top: panel.top - stageBottom - 12, behavior: reduced ? 'auto' : 'smooth' })
}

function chooseDevice(value: WallpaperDevice) {
  device.value = value
  chooseLayout(0)
  sizeId.value = deviceSize.value?.device === value ? 'device' : WALLPAPER_SIZES[value][0].id
}

/* ---------- 贴图 ---------- */

function placeSticker(sticker: WallpaperSticker) {
  stickers.value.push(sticker)
  activeStickerId.value = sticker.id
}

async function withStickerBusy(action: () => Promise<void>) {
  if (addingSticker.value) return
  addingSticker.value = true
  messages.value = []
  try {
    await action()
  } finally {
    addingSticker.value = false
  }
}

const addSubjectSticker = () =>
  withStickerBusy(async () => {
    const photo = active.value
    if (!photo) return
    if (!photo.mask) await extract(photo)
    while (photo.maskStatus === 'loading') await new Promise((done) => setTimeout(done, 80))
    if (disposed) return
    if (photo.maskStatus === 'error') messages.value = [text.value.maskError]
    else if (!photo.subject) messages.value = [text.value.sticker.noSubject]
    else placeSticker(createSubjectSticker(getRenderer(), photo))
  })

const addImageSticker = (file: File) =>
  withStickerBusy(async () => {
    try {
      const sticker = await createImageSticker(file)
      if (!disposed) placeSticker(sticker)
    } catch (error) {
      const code = error instanceof PhotoError ? error.code : 'decode'
      messages.value = [fillText(text.value.errors[code], { name: file.name })]
    }
  })

const addTextSticker = () =>
  withStickerBusy(async () => {
    const sticker = await createTextSticker(text.value.sticker.defaultText)
    if (!disposed) placeSticker(sticker)
  })

function transformSticker(nextSize: number, rotation: number) {
  if (!activeSticker.value) return
  activeSticker.value.size = nextSize
  activeSticker.value.rotation = rotation
}

function bringStickerToFront() {
  const index = stickers.value.findIndex((item) => item.id === activeStickerId.value)
  if (index >= 0) stickers.value.push(...stickers.value.splice(index, 1))
}

function removeSticker() {
  stickers.value = stickers.value.filter((item) => item.id !== activeStickerId.value)
  activeStickerId.value = null
}

/* ---------- 手势 ---------- */

const pointers = new Map<number, { x: number; y: number }>()
/** 双指旋转贴图时未吸附的原始角度，避免一直卡在吸附位置 */
let twist = 0

function stagePoint(event: MouseEvent) {
  const box = stageRef.value!.getBoundingClientRect()
  return {
    x: ((event.clientX - box.left) / box.width) * size.value.width,
    y: ((event.clientY - box.top) / box.height) * size.value.height,
  }
}

function cellAt(point: { x: number; y: number }) {
  return rects.value.findIndex((cell) => insideCell(cell, point.x, point.y))
}

function onPointerDown(event: PointerEvent) {
  if (!photos.value.length || event.button !== 0) return
  stageRef.value?.setPointerCapture(event.pointerId)
  const point = stagePoint(event)
  if (!pointers.size) {
    const { width, height } = size.value
    const sticker = [...stickers.value]
      .reverse()
      .find((item) => hitSticker(item, point, width, height))
    activeStickerId.value = sticker?.id ?? null
    activeDividerId.value = null
    if (sticker) {
      activeTab.value = 'sticker'
      twist = sticker.rotation
    }
    const index = sticker ? -1 : cellAt(point)
    if (index >= 0 && photos.value[index]) activeIndex.value = index
  }
  pointers.set(event.pointerId, point)
}

function moveSticker(
  sticker: WallpaperSticker,
  previous: { x: number; y: number },
  point: { x: number; y: number },
  other: { x: number; y: number } | null,
) {
  const share = other ? 0.5 : 1
  const clamp = (value: number) => Math.min(1.1, Math.max(-0.1, value))
  sticker.x = clamp(sticker.x + ((point.x - previous.x) * share) / size.value.width)
  sticker.y = clamp(sticker.y + ((point.y - previous.y) * share) / size.value.height)
  if (!other) return
  const before = Math.hypot(previous.x - other.x, previous.y - other.y)
  const after = Math.hypot(point.x - other.x, point.y - other.y)
  if (before > 0) sticker.size = Math.min(200, Math.max(6, (sticker.size * after) / before))
  const turned =
    Math.atan2(point.y - other.y, point.x - other.x) -
    Math.atan2(previous.y - other.y, previous.x - other.x)
  // 跨过 ±180° 时取较小的一侧，避免突然转一整圈
  twist += (Math.atan2(Math.sin(turned), Math.cos(turned)) * 180) / Math.PI
  sticker.rotation = normalizeRotation(twist)
}

function onPointerMove(event: PointerEvent) {
  const previous = pointers.get(event.pointerId)
  if (previous && activeSticker.value) {
    const point = stagePoint(event)
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1] || null
    moveSticker(activeSticker.value, previous, point, other)
    pointers.set(event.pointerId, point)
    return
  }
  const rect = rects.value[activeIndex.value]
  if (!previous || !active.value || !rect) return
  const point = stagePoint(event)
  const dx = point.x - previous.x
  const dy = point.y - previous.y
  if (pointers.size >= 2) {
    const other = [...pointers].find(([id]) => id !== event.pointerId)![1]
    const before = Math.hypot(previous.x - other.x, previous.y - other.y)
    const after = Math.hypot(point.x - other.x, point.y - other.y)
    panPhoto(active.value, rect, dx / 2, dy / 2)
    if (before > 0) {
      const focus = { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 }
      zoomPhoto(active.value, rect, after / before, focus.x, focus.y)
    }
  } else if (dx || dy) {
    panPhoto(active.value, rect, dx, dy)
  }
  pointers.set(event.pointerId, point)
}

function onPointerEnd(event: PointerEvent) {
  pointers.delete(event.pointerId)
}

function onWheel(event: WheelEvent) {
  const point = photos.value.length ? stagePoint(event) : null
  const sticker = activeSticker.value
  if (point && sticker && hitSticker(sticker, point, size.value.width, size.value.height)) {
    event.preventDefault()
    sticker.size = Math.min(200, Math.max(6, sticker.size * Math.exp(-event.deltaY * 0.0012)))
    return
  }
  const index = point ? cellAt(point) : -1
  const photo = photos.value[index]
  if (!point || !photo) return
  event.preventDefault()
  activeIndex.value = index
  zoomPhoto(photo, rects.value[index], Math.exp(-event.deltaY * 0.0012), point.x, point.y)
}

/* ---------- 导出 ---------- */

async function save() {
  if (!photos.value.length || exporting.value) return
  exporting.value = true
  messages.value = []
  await new Promise((resolve) => setTimeout(resolve, 30))
  try {
    const blob = await exportWallpaper(
      getRenderer(),
      {
        width: size.value.width,
        height: size.value.height,
        layout: layout.value,
        photos: photos.value,
        stickers: stickers.value,
        settings,
      },
      format.value,
    )
    const extension = format.value === 'image/png' ? 'png' : 'jpg'
    const name = `milet-wallpaper-${size.value.width}x${size.value.height}.${extension}`
    const file = new File([blob], name, {
      type: blob.type,
    })
    canShare.value =
      window.matchMedia('(pointer: coarse)').matches &&
      Boolean(navigator.canShare?.({ files: [file] }))
    result.value = { url: URL.createObjectURL(blob), file }
    unsaved.value = false
  } catch (error) {
    console.error('wallpaper export failed', error)
    messages.value = [text.value.errors.export]
  } finally {
    exporting.value = false
  }
}

async function shareResult() {
  if (!result.value) return
  try {
    await navigator.share({ files: [result.value.file] })
  } catch {
    // 用户取消分享，不需要提示
  }
}

function closeResult() {
  if (result.value) URL.revokeObjectURL(result.value.url)
  result.value = null
}

/* ---------- 生命周期 ---------- */

let resizeObserver: ResizeObserver | null = null

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (unsaved.value) event.preventDefault()
}

onBeforeRouteLeave(() => !unsaved.value || window.confirm(text.value.leave))

onMounted(() => {
  const ratio = window.devicePixelRatio || 1
  const width = Math.round(window.screen.width * ratio)
  const height = Math.round(window.screen.height * ratio)
  const own: WallpaperDevice = window.matchMedia('(pointer: coarse)').matches ? 'phone' : 'pc'
  // 手机横屏打开时宽高会对调；过大的屏幕限制在 4K 以内
  const [long, short] = [Math.max(width, height), Math.min(width, height)]
  const limit = Math.min(1, 3840 / long)
  deviceSize.value = {
    device: own,
    width: Math.round((own === 'phone' ? short : long) * limit),
    height: Math.round((own === 'phone' ? long : short) * limit),
  }
  chooseDevice(own)

  resizeObserver = new ResizeObserver(([entry]) => {
    stageBox.width = entry.contentRect.width
    stageBox.height = entry.contentRect.height
  })
  if (stageBoxRef.value) resizeObserver.observe(stageBoxRef.value)
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('keydown', onKeydown)
  commitHistory()
  schedule()
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  window.clearTimeout(commitTimer)
  window.removeEventListener('beforeunload', onBeforeUnload)
  window.removeEventListener('keydown', onKeydown)
  closeResult()
  loadedPhotos.forEach(releasePhoto)
  layerCache.clear()
  renderer?.dispose()
})
</script>
