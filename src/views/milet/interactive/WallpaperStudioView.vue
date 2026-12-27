<template>
  <!-- 左右分栏时整页固定在一屏内：画面不动，只有右侧选项滚动；窗口太矮时才恢复整页滚动 -->
  <article
    class="px-4 py-6 text-echo-text sm:px-6 lg:px-8 lg:py-9 xl:flex xl:h-[calc(100dvh-5.25rem)] xl:min-h-[36rem] xl:flex-col xl:pb-4 xl:pt-5"
  >
    <header
      class="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 max-lg:mb-4 xl:mb-4 xl:shrink-0 xl:flex-nowrap"
    >
      <div>
        <div class="text-[0.76rem] font-bold uppercase tracking-[0.16em] text-echo-teal">
          <RouterLink
            :to="{ name: 'miletEchoRoom', params: { lang: route.params.lang || 'zh' } }"
            class="hover:underline"
            >echo room</RouterLink
          >
          / wallpaper
        </div>
        <h1
          class="mt-1.5 font-serif text-[clamp(1.9rem,5vw,2.9rem)] leading-tight text-echo-text-strong xl:mt-0.5 xl:text-[2rem]"
        >
          {{ text.title }}
        </h1>
        <p
          class="mt-2 max-w-[640px] text-[0.92rem] leading-[1.8] text-echo-muted xl:mt-1 xl:max-w-none xl:text-[0.84rem] xl:leading-relaxed"
        >
          {{ text.lead }}
        </p>
        <p v-if="!unsupported" class="mt-1 text-[0.8rem] font-bold text-echo-teal-deep lg:hidden">
          {{ text.mode.phoneHint }}
        </p>
        <WallpaperFeedback
          class="mt-1.5 text-[0.8rem] leading-relaxed text-echo-muted xl:mt-0.5 xl:text-[0.78rem]"
        />
      </div>
      <div
        v-if="!unsupported"
        class="flex flex-wrap gap-2 xl:shrink-0 xl:flex-nowrap xl:whitespace-nowrap"
      >
        <WallpaperToolButton
          row
          class="px-3.5"
          icon="design"
          :label="text.designs.title"
          @click="openDesigns()"
        />
        <WallpaperToolButton
          row
          class="px-3.5"
          icon="help"
          :label="guide.open"
          @click="guideOpen = true"
        />
        <WallpaperToolButton
          row
          class="px-3.5"
          icon="restart"
          :label="text.restart"
          :title="text.restartNote"
          :disabled="!hasContent"
          @click="restart"
        />
      </div>
    </header>

    <p v-if="unsupported" class="rounded-control bg-echo-paper p-4 text-sm">
      {{ text.errors.webgl }}
    </p>

    <!-- 全窗口编辑时移到 body 下，避开侧栏和页头；画布和状态都保留 -->
    <Teleport v-if="!unsupported" to="body" :disabled="!expanded">
      <div
        :class="
          expanded
            ? 'fixed inset-0 z-[120] overflow-auto bg-white px-6 py-4 text-echo-text'
            : 'xl:min-h-0 xl:flex-1'
        "
      >
        <div
          class="grid gap-5 lg:gap-7"
          :class="
            expanded
              ? 'lg:h-full lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[minmax(0,1fr)]'
              : 'xl:h-full xl:grid-cols-[minmax(0,1fr)_380px] xl:grid-rows-[minmax(0,1fr)]'
          "
        >
          <!-- 画面：手机上吸顶，调参数时始终能看到结果 -->
          <section
            ref="stageSectionRef"
            class="z-10 max-lg:sticky max-lg:top-16 max-lg:-mx-4 max-lg:border-b max-lg:border-echo-line-soft max-lg:bg-white max-lg:px-4 max-lg:py-2"
            :class="
              expanded
                ? 'lg:flex lg:min-h-0 lg:flex-col'
                : 'lg:max-xl:sticky lg:max-xl:top-0 lg:max-xl:bg-white lg:max-xl:pb-2 lg:max-xl:pt-4 xl:flex xl:min-h-0 xl:flex-col'
            "
          >
            <div
              ref="stageBoxRef"
              class="flex items-center justify-center"
              :class="
                expanded
                  ? 'h-[60dvh] lg:h-auto lg:min-h-0 lg:flex-1'
                  : device === 'phone'
                    ? 'h-[44dvh] xl:h-auto xl:min-h-0 xl:flex-1'
                    : 'max-h-[60dvh] lg:max-xl:max-h-[44dvh] xl:max-h-none xl:min-h-0 xl:shrink'
              "
              :style="
                device === 'pc' && !expanded
                  ? { aspectRatio: `${size.width} / ${size.height}` }
                  : undefined
              "
            >
              <div
                class="relative overflow-hidden shadow-[0_18px_50px_-24px_rgba(15,23,42,0.6)]"
                :class="device === 'phone' ? 'rounded-[18px]' : 'rounded-[6px]'"
                :style="{ width: `${stage.width}px`, height: `${stage.height}px` }"
              >
                <canvas
                  ref="stageRef"
                  class="block h-full w-full"
                  :class="editable ? 'cursor-grab touch-none active:cursor-grabbing' : ''"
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
                <WallpaperCellOverlay
                  v-if="editable && mode === 'grid' && !screenPreview && !activeSticker"
                  :cells="rects"
                  :width="size.width"
                  :height="size.height"
                  :scale="stage.scale"
                  :photos="photos"
                  :handles="dividerHandles"
                  :active="activeCell"
                  @add="addToCell"
                  @swap="swapPhotos"
                  @dragging="overlayDragging = $event"
                />
                <WallpaperStageOverlay
                  v-if="editable && !screenPreview"
                  :width="stage.width"
                  :height="stage.height"
                  :margin="settings.margin"
                  v-model:selected="activeDividerId"
                  :layout="activeLayout"
                  :show-dividers="!activeSticker"
                  :sticker="activeSticker?.visible ? activeSticker : null"
                  @layout="customize"
                  @open="openDividerPanel"
                  @sticker="transformSticker"
                  @dragging="overlayDragging = $event"
                />
                <WallpaperSlotOverlay
                  v-if="!screenPreview"
                  :stickers="stickers"
                  :width="stage.width"
                  :height="stage.height"
                  :busy="addingSticker"
                  @fill="fillPlaceholder"
                />
                <span
                  v-for="line in guides"
                  :key="line.axis + line.at"
                  class="pointer-events-none absolute bg-echo-rose"
                  :class="line.axis === 'x' ? 'inset-y-0 w-px' : 'inset-x-0 h-px'"
                  :style="
                    line.axis === 'x'
                      ? { left: `min(${line.at * 100}%, 100% - 1px)` }
                      : { top: `min(${line.at * 100}%, 100% - 1px)` }
                  "
                  aria-hidden="true"
                ></span>
                <div
                  v-if="draft && !hasContent"
                  class="absolute inset-0 grid place-content-center justify-items-center gap-2 overflow-auto bg-white/85 p-3 text-center [text-wrap:balance]"
                >
                  <strong class="text-[0.92rem]">{{ text.draft.found }}</strong>
                  <span class="text-[0.76rem] text-echo-muted">
                    {{ fillText(text.draft.savedAt, { time: draft.time }) }}
                  </span>
                  <EchoButton :disabled="restoring" @click="resumeDraft">
                    {{ restoring ? text.draft.loading : text.draft.resume }}
                  </EchoButton>
                  <EchoButton variant="link" :disabled="restoring" @click="discardDraft">
                    {{ text.draft.discard }}
                  </EchoButton>
                  <span class="text-[0.74rem] text-echo-muted">{{ text.draft.replaceNote }}</span>
                </div>
                <div
                  v-else-if="mode === 'grid' ? !editable : !stickers.length && !backdropShown"
                  class="pointer-events-none absolute inset-0 grid place-content-center justify-items-center gap-2.5 p-4 text-center text-sm text-echo-muted [text-wrap:balance]"
                >
                  <p>
                    {{
                      mode === 'layers' && photos.length ? text.mode.emptyLayers : text.emptyStage
                    }}
                  </p>
                  <template v-if="!photos.length">
                    <EchoButton
                      class="pointer-events-auto whitespace-nowrap"
                      :disabled="loadingPhotos"
                      @click="fileInputRef?.click()"
                    >
                      {{ text.choosePhotos }}
                    </EchoButton>
                    <p class="text-[0.78rem] max-lg:hidden">{{ text.dropHint }}</p>
                    <EchoButton variant="link" class="pointer-events-auto" @click="openDesigns()">
                      {{ text.designs.title }}
                    </EchoButton>
                  </template>
                </div>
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
                        :style="{
                          width: `${stage.width * 0.03}px`,
                          height: `${stage.width * 0.03}px`,
                        }"
                      ></span>
                    </div>
                    <div class="absolute inset-x-0 bottom-0 h-[4.5%] bg-black/45"></div>
                  </template>
                </div>
              </div>
            </div>
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2 lg:mt-3">
              <div class="flex items-center">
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
                <label
                  class="ml-1.5 flex min-h-11 cursor-pointer items-center gap-2 text-[0.82rem] leading-tight lg:ml-3"
                >
                  <input v-model="screenPreview" type="checkbox" class="h-4 w-4 accent-echo-teal" />
                  {{ text.screenPreview }}
                </label>
              </div>
              <div class="flex items-center gap-2">
                <WallpaperToolButton
                  v-if="expanded"
                  row
                  icon="design"
                  :label="text.designs.title"
                  @click="openDesigns()"
                />
                <WallpaperToolButton
                  v-if="expanded"
                  row
                  icon="help"
                  :label="guide.open"
                  @click="guideOpen = true"
                />
                <WallpaperToolButton
                  row
                  class="px-3 max-lg:hidden"
                  icon="fill"
                  :label="expanded ? text.mode.collapse : text.mode.expand"
                  :aria-pressed="expanded"
                  @click="expanded = !expanded"
                />
                <EchoButton
                  class="whitespace-nowrap"
                  track="sky"
                  :disabled="!canSave || exporting"
                  @click="save"
                >
                  {{ exporting ? text.saving : text.save }}
                </EchoButton>
              </div>
            </div>
            <p
              v-if="lowResolution.length"
              class="mt-1 text-[0.78rem] text-echo-gold-deep"
              role="status"
            >
              {{
                fillText(mode === 'grid' ? text.lowResolution : text.layer.lowResolution, {
                  list: lowResolution.join('、'),
                })
              }}
            </p>
          </section>

          <section
            class="min-w-0"
            :class="expanded ? 'lg:flex lg:min-h-0 lg:flex-col' : 'xl:flex xl:min-h-0 xl:flex-col'"
          >
            <WallpaperSegmented
              class="mb-2.5 max-lg:hidden"
              :model-value="mode"
              :items="modes"
              :label="text.mode.label"
              @update:model-value="chooseMode"
            />
            <!-- 尺寸和格式决定成品，放在最上面，不随标签页切换 -->
            <div
              class="mb-3 grid grid-cols-2 items-center gap-2 lg:grid-cols-[auto_minmax(0,1fr)_auto]"
            >
              <WallpaperSegmented
                :model-value="device"
                :items="devices"
                :label="text.device"
                @update:model-value="chooseDevice"
              />
              <select
                v-model="chosenSize"
                class="h-11 min-w-0 rounded-control border border-echo-line bg-white px-1.5 text-[0.8rem] max-lg:order-last max-lg:col-span-2 max-lg:px-3 max-lg:text-base"
                :aria-label="text.size"
              >
                <option v-for="size in sizes" :key="size.id" :value="size.id">
                  {{ size.label }}
                </option>
              </select>
              <WallpaperSegmented v-model="format" :items="FORMATS" :label="text.format" />
            </div>
            <div
              class="mb-3 grid auto-cols-fr grid-flow-col border-b border-echo-line-soft"
              role="tablist"
              :aria-label="text.title"
            >
              <button
                v-for="tab in tabs"
                :id="`wallpaper-tab-${tab}`"
                :key="tab"
                type="button"
                role="tab"
                class="-mb-px min-h-11 cursor-pointer border-b-2 max-lg:scroll-mt-[calc(44dvh+10rem)] text-[0.88rem] font-bold"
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
              ref="panelRef"
              class="grid grid-cols-1 content-start gap-5 [&_fieldset]:min-w-0"
              :class="PANEL_SCROLL[expanded ? 'expanded' : 'page']"
              role="tabpanel"
              :aria-labelledby="`wallpaper-tab-${activeTab}`"
            >
              <WallpaperPendingCard
                v-if="missing && pending?.mode === mode"
                v-bind="missing"
                :loading="loadingPhotos"
                :can-choose="activeTab !== 'photos'"
                @choose="fileInputRef?.click()"
                @finish="finishDesign"
              />
              <!-- 当前照片：每个标签页都要知道正在改哪一张 -->
              <WallpaperPhotoStrip
                v-if="photos.length"
                :active="activeIndex"
                :photos="photos"
                :can-add="photos.length < maxPhotos && activeTab !== 'photos'"
                :loading="loadingPhotos"
                :note="mode === 'grid' ? text.photoOrder : text.layerOrder"
                @update:active="selectPhoto"
                @add="activeTab = 'photos'"
                @move="movePhoto"
                @dragging="onSort"
              />

              <template v-if="activeTab === 'photos'">
                <div class="grid gap-2">
                  <div class="grid grid-cols-2 gap-2">
                    <EchoButton
                      variant="outline"
                      :disabled="loadingPhotos || photos.length >= maxPhotos"
                      @click="fileInputRef?.click()"
                    >
                      {{ text.addLocal }}
                    </EchoButton>
                    <EchoButton
                      variant="outline"
                      :disabled="loadingPhotos || photos.length >= maxPhotos"
                      @click="openPicker('photos')"
                    >
                      {{ text.addAlbum }}
                    </EchoButton>
                  </div>
                  <p class="flex justify-between gap-3 text-[0.78rem] text-echo-muted">
                    <span class="font-accent">
                      {{ fillText(text.photoCount, { count: photos.length, max: maxPhotos }) }}
                    </span>
                    <span v-if="photos.length" class="max-lg:hidden">{{ text.dropHint }}</span>
                  </p>
                </div>
                <div v-if="mode === 'layers'" class="grid gap-3">
                  <p class="text-[0.82rem] leading-relaxed text-echo-muted">
                    {{ text.mode.photosNote }}
                  </p>
                  <div v-if="active" class="grid grid-cols-3 gap-1.5">
                    <WallpaperToolButton
                      row
                      icon="earlier"
                      :label="text.moveEarlier"
                      :disabled="activeIndex === 0"
                      @click="(movePhoto(activeIndex, activeIndex - 1), recomposeLayers())"
                    />
                    <WallpaperToolButton
                      row
                      icon="later"
                      :label="text.moveLater"
                      :disabled="activeIndex === photos.length - 1"
                      @click="(movePhoto(activeIndex, activeIndex + 1), recomposeLayers())"
                    />
                    <WallpaperToolButton
                      row
                      icon="remove"
                      :label="text.remove"
                      @click="removeActive"
                    />
                  </div>
                </div>
                <template v-else-if="active">
                  <p
                    v-if="photos.length > gridMax"
                    class="rounded-control bg-echo-paper px-3 py-2 text-[0.82rem]"
                  >
                    {{ fillText(text.mode.extraPhotos, { max: gridMax }) }}
                  </p>
                  <WallpaperSlider
                    v-model="activeZoom"
                    :label="text.zoom"
                    :min="MIN_ZOOM"
                    :max="MAX_ZOOM"
                    :step="0.01"
                    suffix="×"
                  />
                  <p class="text-[0.82rem] text-echo-muted">{{ text.gestureHint }}</p>
                  <div class="grid grid-cols-2 gap-1.5">
                    <WallpaperToolButton
                      row
                      icon="fill"
                      :label="text.fitCover"
                      @click="fitActive(false)"
                    />
                    <WallpaperToolButton
                      row
                      icon="photo"
                      :label="text.fitWhole"
                      @click="fitActive(true)"
                    />
                  </div>
                  <fieldset v-if="activeExposed">
                    <legend class="mb-2 text-[0.86rem]">{{ text.spare.title }}</legend>
                    <div class="flex flex-wrap gap-2">
                      <button
                        v-for="item in ['blur', 'backdrop'] as const"
                        :key="item"
                        type="button"
                        :class="chipClass((active.placement.spare ?? 'blur') === item)"
                        :aria-pressed="(active.placement.spare ?? 'blur') === item"
                        @click="active.placement.spare = item"
                      >
                        {{ text.spare[item] }}
                      </button>
                    </div>
                  </fieldset>
                  <WallpaperSlider
                    v-model="active.placement.tilt"
                    :label="text.tilt"
                    :min="-45"
                    :max="45"
                    :step="0.5"
                    suffix="°"
                  />
                  <div class="grid grid-cols-3 gap-1.5">
                    <WallpaperToolButton
                      row
                      icon="rotate"
                      :label="text.rotate"
                      @click="rotateActive"
                    />
                    <WallpaperToolButton
                      row
                      icon="flip"
                      :label="text.flip"
                      :active="active.placement.flip"
                      :aria-pressed="active.placement.flip"
                      @click="active.placement.flip = !active.placement.flip"
                    />
                    <WallpaperToolButton
                      row
                      icon="recenter"
                      :label="text.recenter"
                      @click="recenter"
                    />
                    <WallpaperToolButton
                      row
                      icon="earlier"
                      :label="text.moveEarlier"
                      :disabled="activeIndex === 0"
                      @click="movePhoto(activeIndex, activeIndex - 1)"
                    />
                    <WallpaperToolButton
                      row
                      icon="later"
                      :label="text.moveLater"
                      :disabled="activeIndex === photos.length - 1"
                      @click="movePhoto(activeIndex, activeIndex + 1)"
                    />
                    <WallpaperToolButton
                      row
                      icon="remove"
                      :label="text.remove"
                      @click="removeActive"
                    />
                  </div>
                </template>
                <p class="text-[0.78rem] leading-relaxed text-echo-muted">{{ text.personalUse }}</p>
              </template>

              <p
                v-else-if="
                  !photos.length && mode === 'grid' && !['layout', 'backdrop'].includes(activeTab)
                "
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
                  v-if="
                    active.effect.background === 'color' || active.effect.background === 'gradient'
                  "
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
                    :class="
                      active.maskStatus === 'error' ? 'text-echo-rose' : 'text-echo-teal-deep'
                    "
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
                      class="max-lg:hidden"
                      variant="outline"
                      :disabled="active.maskStatus === 'loading'"
                      @click="refineMask(active)"
                    >
                      {{ active.fineMask ? text.fine.redo : text.fine.action }}
                    </EchoButton>
                    <EchoButton
                      variant="link"
                      :disabled="active.maskStatus === 'loading'"
                      @click="extract(active, true, false)"
                    >
                      {{ text.retryMask }}
                    </EchoButton>
                  </div>
                  <p class="text-[0.8rem] text-echo-muted max-lg:hidden">{{ text.fine.note }}</p>
                </template>
              </template>

              <WallpaperStickerPanel
                v-else-if="activeTab === 'sticker'"
                v-model:sticker="activeSticker"
                :full="stickersFull"
                :busy="addingSticker"
                :has-photo="Boolean(active)"
                @add-subject="addSubjectSticker"
                @add-image="addImageSticker"
                @add-text="addText(text.sticker.defaultText)"
                @front="reorderSticker(Infinity)"
                @remove="removeSticker"
              />

              <WallpaperLayerPanel
                v-else-if="activeTab === 'layers'"
                v-model:active-id="activeStickerId"
                v-model:fine="fineMatting"
                :status="mattingMessage"
                :refined="Boolean(layerPhoto?.fineMask)"
                :layers="stickers"
                :full="stickersFull"
                :busy="addingSticker || Boolean(matting)"
                :has-photo="Boolean(active)"
                :photo-count="photos.length"
                @add-photo="addPhotoLayer"
                @add-subject="addSubjectSticker"
                @add-ghost="addGhost"
                @add-text="addText(text.sticker.defaultText)"
                @add-image="addImageSticker"
                @compose="composeLayers"
                @reorder="reorderSticker"
                @dragging="overlayDragging = $event"
                @fill="fillSticker"
                @center="centerSticker"
                @edit-mask="editLayerMask"
                @refine-mask="refineLayerMask"
                @duplicate="duplicateSticker"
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
                  <button
                    :class="chipClass()"
                    :disabled="photos.length < 2"
                    @click="applyToneToAll"
                  >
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
                  :layout="layout"
                  @update:layout="customize"
                />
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
                <WallpaperCellPanel
                  :layout="layout"
                  :active="activeCell"
                  :max="gridMax"
                  :ratio="size.width / size.height"
                  @layout="customize"
                  @random="randomizeLayout"
                  @remove="removeActiveCell"
                />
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
              </template>

              <template v-else-if="activeTab === 'backdrop'">
                <WallpaperBackdropPanel
                  v-model:tiles="tiles"
                  :settings="settings"
                  :photos="photos"
                  :active="active"
                  :allow-tiles="mode === 'layers' || settings.backdropMode === 'tiles'"
                  :loading="loadingTiles"
                  @add-files="addTileFiles"
                  @add-album="openPicker('tiles')"
                >
                  <p v-if="mode === 'grid'" class="text-[0.8rem] text-echo-muted">
                    {{ text.backdropNote }}
                  </p>
                </WallpaperBackdropPanel>
                <WallpaperTexturePanel
                  :settings="settings"
                  :image="textureImage"
                  :grid="mode === 'grid'"
                  :sample="textureSample"
                  @upload="addTexture"
                />
                <template v-if="mode === 'layers'">
                  <WallpaperSlider v-model="settings.vignette" :label="text.vignette" />
                  <WallpaperSlider v-model="settings.grain" :label="text.grain" />
                </template>
              </template>
            </div>
          </section>
        </div>
      </div>
    </Teleport>

    <!-- 空画面上的“选择照片”也用它，所以放在标签页外面 -->
    <input
      ref="fileInputRef"
      type="file"
      class="hidden"
      multiple
      accept="image/jpeg,image/png,image/webp"
      @change="onFiles"
      @cancel="slotPicked = false"
    />
    <input
      ref="imageInputRef"
      type="file"
      class="hidden"
      accept="image/jpeg,image/png,image/webp"
      @change="onSlotImage"
    />
    <div
      v-if="dropping"
      class="pointer-events-none fixed inset-0 z-[130] grid place-items-center border-4 border-dashed border-echo-teal bg-white/80 text-xl font-bold text-echo-teal-deep"
    >
      {{ text.dropHere }}
    </div>
    <WallpaperDesigns
      v-if="designsOpen"
      v-model:tab="designTab"
      :designs="designs"
      :can-keep="hasContent"
      :message="designMessage"
      :format-time="formatTime"
      @close="designsOpen = false"
      @keep="keepDesign"
      @use="applyDesign"
      @download="downloadDesign"
      @rename="renameDesign"
      @remove="removeDesign"
      @import="importDesign"
    />
    <WallpaperGuide v-if="guideOpen" @close="guideOpen = false" />
    <WallpaperAlbumPicker
      v-if="pickerOpen"
      :remaining="pickerTarget === 'tiles' ? MAX_TILES - tiles.length : maxPhotos - photos.length"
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
          @click="askShare"
        >
          {{ text.download }}
        </a>
        <span class="font-accent text-[0.76rem] text-echo-muted">
          {{ size.width }} × {{ size.height }} · {{ (result.file.size / 1048576).toFixed(1) }} MB
        </span>
        <span class="w-full text-[0.8rem] text-echo-muted">{{ text.savedHint }}</span>
        <p class="flex w-full flex-wrap items-center gap-x-3 text-[0.8rem] text-echo-muted">
          {{ result.stored ? text.designs.saved : text.designs.notStored }}
          <button
            type="button"
            class="min-h-9 cursor-pointer font-bold text-echo-teal-deep hover:underline"
            @click="downloadDesign(result.design)"
          >
            {{ text.designs.download }}
          </button>
          <span v-if="result.shared">{{ text.shareDesign.shared }}</span>
          <button
            v-else
            type="button"
            class="min-h-9 cursor-pointer font-bold text-echo-teal-deep hover:underline"
            @click="sharing = true"
          >
            {{ text.shareDesign.again }}
          </button>
        </p>
      </footer>
    </WallpaperDialog>
    <WallpaperSharePrompt
      v-if="result && sharing"
      :design="result.design"
      @close="sharing = false"
      @shared="onShared"
    />
  </article>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  markRaw,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  shallowRef,
  toRaw,
  watch,
} from 'vue'
import { onBeforeRouteLeave, RouterLink, useRoute } from 'vue-router'

import EchoButton from '@/components/interaction/EchoButton.vue'
import WallpaperAlbumPicker, {
  type AlbumImage,
} from '@/components/milet/wallpaper/WallpaperAlbumPicker.vue'
import WallpaperCellOverlay from '@/components/milet/wallpaper/WallpaperCellOverlay.vue'
import WallpaperCellPanel from '@/components/milet/wallpaper/WallpaperCellPanel.vue'
import WallpaperPendingCard from '@/components/milet/wallpaper/WallpaperPendingCard.vue'
import WallpaperPhotoStrip from '@/components/milet/wallpaper/WallpaperPhotoStrip.vue'
import WallpaperBackdropPanel from '@/components/milet/wallpaper/WallpaperBackdropPanel.vue'
import WallpaperDesigns, { type DesignTab } from '@/components/milet/wallpaper/WallpaperDesigns.vue'
import WallpaperDialog from '@/components/milet/wallpaper/WallpaperDialog.vue'
import WallpaperFeedback from '@/components/milet/wallpaper/WallpaperFeedback.vue'
import WallpaperGuide from '@/components/milet/wallpaper/WallpaperGuide.vue'
import WallpaperIcon from '@/components/milet/wallpaper/WallpaperIcon.vue'
import WallpaperLayerPanel from '@/components/milet/wallpaper/WallpaperLayerPanel.vue'
import WallpaperMaskEditor from '@/components/milet/wallpaper/WallpaperMaskEditor.vue'
import WallpaperDividerPanel from '@/components/milet/wallpaper/WallpaperDividerPanel.vue'
import WallpaperSharePrompt from '@/components/milet/wallpaper/WallpaperSharePrompt.vue'
import WallpaperSlotOverlay from '@/components/milet/wallpaper/WallpaperSlotOverlay.vue'
import WallpaperSegmented from '@/components/milet/wallpaper/WallpaperSegmented.vue'
import WallpaperStageOverlay from '@/components/milet/wallpaper/WallpaperStageOverlay.vue'
import WallpaperStickerPanel from '@/components/milet/wallpaper/WallpaperStickerPanel.vue'
import WallpaperTexturePanel from '@/components/milet/wallpaper/WallpaperTexturePanel.vue'
import WallpaperThumb from '@/components/milet/wallpaper/WallpaperThumb.vue'
import WallpaperSlider from '@/components/milet/wallpaper/WallpaperSlider.vue'
import WallpaperToolButton from '@/components/milet/wallpaper/WallpaperToolButton.vue'
import { fillText, useWallpaperText } from '@/composables/lang/wallpaper'
import { useWallpaperGuide } from '@/composables/lang/wallpaperGuide'
import { usePetOverlay } from '@/composables/pet'
import {
  backdropPhotoOf,
  composeWallpaper,
  exportWallpaper,
  type WallpaperFormat,
} from '@/composables/wallpaper/composeWallpaper'
import {
  countCells,
  growLayout,
  randomLayout,
  removeCell,
  swapCells,
  transposeLayout,
  type LineStyle,
} from '@/composables/wallpaper/cells'
import {
  dividerMiddles,
  insideCell,
  layoutArea,
  resolveCells,
} from '@/composables/wallpaper/dividers'
import {
  blankSlot,
  bringSlotForward,
  captureDesign,
  chooseSlot,
  isPhotoTile,
  isSamePhoto,
  printOf,
  requiredSlots,
  tileIdOf,
  type DesignSlot,
  type PendingDesign,
  type WallpaperDesign,
} from '@/composables/wallpaper/design'
import { downloadDesign, readDesignFile, useDesignStore } from '@/composables/wallpaper/designStore'
import { sharePromptOff } from '@/composables/wallpaper/designShare'
import { createDesignSticker } from '@/composables/wallpaper/placeholder'
import { fileLabel, shortName } from '@/composables/wallpaper/fileLabel'
import { nextFilmSeed } from '@/composables/wallpaper/filmLook'
import { createHistory } from '@/composables/wallpaper/history'
import {
  framePhoto,
  layoutsFor,
  MAX_PHOTOS,
  MAX_TOUCH_PHOTOS,
  panPhoto,
  placePhoto,
  WALLPAPER_SIZES,
  zoomPhoto,
  dragPhoto,
  fitPhoto,
  isExposed,
  MAX_ZOOM,
  MIN_ZOOM,
  startDrag,
  type PhotoDrag,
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
  context2d,
  createCanvas,
} from '@/composables/wallpaper/photoSource'
import {
  applyPreset,
  WALLPAPER_PRESETS,
  type WallpaperPresetId,
} from '@/composables/wallpaper/presets'
import { isLayerVisibleAt, LayerImageCache } from '@/composables/wallpaper/layerImage'
import {
  clampSize,
  hitSticker,
  MAX_LAYER_PHOTOS,
  normalizeRotation,
  stickerBox,
} from '@/composables/wallpaper/stickers'
import type { MattingProgress } from '@/composables/wallpaper/fineMask'
import {
  clearDraft,
  findDraft,
  loadDraft,
  saveDraft,
  type DraftContent,
} from '@/composables/wallpaper/draft'
import { createRefit } from '@/composables/wallpaper/refit'
import { snapPosition, type SnapGuide } from '@/composables/wallpaper/snap'
import {
  createTextureImage,
  hasTexture,
  renderTexture,
  textureKey,
} from '@/composables/wallpaper/textures'
import {
  createTile,
  createTileFromFile,
  createTileFromPhoto,
  MAX_TILES,
  renderTiles,
  tilesKey,
} from '@/composables/wallpaper/tiles'
import { useWallpaperLayers } from '@/composables/wallpaper/useWallpaperLayers'
import {
  createId,
  createPlacement,
  createSettings,
  featherFor,
  needsMask,
  type WallpaperBackground,
  type WallpaperDevice,
  type WallpaperLayout,
  type WallpaperMode,
  type WallpaperPhoto,
  type WallpaperSize,
  type WallpaperSticker,
  type WallpaperTextureKind,
  type WallpaperTile,
} from '@/composables/wallpaper/types'

const TABS = {
  grid: ['photos', 'style', 'subject', 'sticker', 'tone', 'layout', 'backdrop'],
  layers: ['photos', 'layers', 'backdrop'],
} as const
const BACKGROUNDS: WallpaperBackground[] = ['original', 'blur', 'mono', 'dim', 'color', 'gradient']
const FORMATS: { id: WallpaperFormat; label: string }[] = [
  { id: 'image/jpeg', label: 'JPEG' },
  { id: 'image/png', label: 'PNG' },
]
/** 左右分栏时选项区自己滚动；底部渐隐提示下面还有内容 */
const PANEL_SCROLL = {
  page: 'xl:-mx-2 xl:min-h-0 xl:flex-1 xl:overflow-x-hidden xl:overflow-y-auto xl:overscroll-contain xl:px-2 xl:pb-7 xl:pt-1 xl:[mask-image:linear-gradient(to_bottom,#000_calc(100%-24px),transparent)] xl:[scrollbar-color:rgba(49,127,141,0.36)_transparent] xl:[scrollbar-width:thin]',
  expanded:
    'lg:-mx-2 lg:min-h-0 lg:flex-1 lg:overflow-x-hidden lg:overflow-y-auto lg:overscroll-contain lg:px-2 lg:pb-7 lg:pt-1 lg:[mask-image:linear-gradient(to_bottom,#000_calc(100%-24px),transparent)] lg:[scrollbar-color:rgba(49,127,141,0.36)_transparent] lg:[scrollbar-width:thin]',
}
const TONES = ['brightness', 'contrast', 'saturation', 'warmth'] as const
/** 预览按屏幕像素绘制即可，单张照片不需要更大 */
const PREVIEW_EDGE = 960
/** 照片实际放大超过这个倍数时提示可能模糊 */
const UPSCALE_WARNING = 1.7
/** 拖动图层时的吸附距离，屏幕像素 */
const SNAP_REACH = 6

const route = useRoute()
const text = useWallpaperText()
const guide = useWallpaperGuide()
const today = `${new Date().getMonth() + 1} / ${new Date().getDate()}`
const photos = ref<WallpaperPhoto[]>([])
const activeIndex = ref(0)
const settings = reactive(createSettings())
const device = ref<WallpaperDevice>('phone')
const sizeId = ref(WALLPAPER_SIZES.phone[0].id)
const deviceSize = shallowRef<{ device: WallpaperDevice; width: number; height: number } | null>(
  null,
)
/** 选用的内置版式；-1 表示自己改过，加减照片时在原来的基础上调整 */
const layoutIndex = ref(0)
const layout = shallowRef<WallpaperLayout>(layoutsFor('phone', 1)[0])
const activeDividerId = ref<string | null>(null)
/** 点选了还没有照片的格子 */
const emptyCell = ref<number | null>(null)
const gridMax = ref(MAX_PHOTOS)
const mode = ref<WallpaperMode>('grid')
/** 占满整个窗口编辑，只在电脑上提供 */
const expanded = ref(false)
const overlayDragging = ref(false)
/** 正在拖动或双指缩放格子里的照片 */
const draggingPhoto = ref(false)
const format = ref<WallpaperFormat>('image/jpeg')
const activeTab = ref<(typeof TABS)[WallpaperMode][number]>('photos')
const activePreset = ref<WallpaperPresetId | null>('plain')
/** “柔光胶片”当前是哪一种；之后再加照片时沿用 */
const filmSeed = ref(1)
const screenPreview = ref(false)
const pickerOpen = ref(false)
const guideOpen = ref(false)
const designsOpen = ref(false)
const designMessage = ref('')
const designTab = ref<DesignTab>('reference')
const {
  designs,
  refresh: refreshDesigns,
  add: storeDesign,
  rename: renameDesign,
  remove: removeDesign,
} = useDesignStore()
/** 套用设计后还空着的位置；整体替换，不原地修改 */
const pending = shallowRef<PendingDesign | null>(null)
/** 点过某个位置的加号，下一张照片一定放在那里 */
const slotPicked = ref(false)
const pickerTarget = ref<'photos' | 'tiles'>('photos')
/** 铺底用的小图，整组替换，不会原地修改 */
const tiles = shallowRef<WallpaperTile[]>([])
const loadingTiles = ref(false)
/** 用户自己上传的纹理图 */
const textureImage = shallowRef<WallpaperTile | null>(null)
const maskEditorOpen = ref(false)
const fineMatting = ref(false)
const matting = shallowRef<MattingProgress | null>(null)
const loadingPhotos = ref(false)
const exporting = ref(false)
const unsupported = ref(false)
const messages = ref<string[]>([])
const result = shallowRef<{
  url: string
  file: File
  design: WallpaperDesign
  stored: boolean
  shared: boolean
} | null>(null)
/** 正在询问是否把设计上传到“设计参考” */
const sharing = ref(false)
const canShare = ref(false)
const unsaved = ref(false)
const panelRef = ref<HTMLElement | null>(null)
const stageSectionRef = ref<HTMLElement | null>(null)
const dividerPanelRef = ref<{ $el: HTMLElement } | null>(null)
const stageRef = ref<HTMLCanvasElement | null>(null)
const stageBoxRef = ref<HTMLElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const imageInputRef = ref<HTMLInputElement | null>(null)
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
/** 套用设计时，还没填的照片也要留出格子 */
const cellsWanted = computed(() => {
  const slots = pending.value?.mode === 'grid' ? requiredSlots(pending.value.slots) : 0
  return Math.min(gridMax.value, photos.value.length + slots)
})
const thumbSize = computed(() =>
  device.value === 'phone' ? { width: 42, height: 86 } : { width: 86, height: 50 },
)
const layoutThumbs = computed(() => {
  const { width, height } = thumbSize.value
  return layoutsFor(device.value, cellsWanted.value).map((item) =>
    resolveCells(item, width, height, { gap: 4, margin: 0, radius: 0 }).map(({ path }) => path),
  )
})
const tabs = computed(() => TABS[mode.value])
const modes = computed(() =>
  (['grid', 'layers'] as const).map((id) => ({ id, label: text.value.mode[id] })),
)
const devices = computed(() =>
  (['phone', 'pc'] as const).map((id) => ({ id, label: text.value[id] })),
)
const maxPhotos = computed(() => (mode.value === 'layers' ? MAX_LAYER_PHOTOS : gridMax.value))
const activeLayout = computed(() => (mode.value === 'grid' ? layout.value : null))

const {
  lists: stickerLists,
  stickers,
  activeId: activeStickerId,
  activeSticker,
  busy: addingSticker,
  full: stickersFull,
  addSubject: addSubjectSticker,
  addPhoto: addPhotoLayer,
  addGhost,
  addImage: addImageSticker,
  addText,
  compose: composeLayers,
  recompose: recomposeLayers,
  transform: transformSticker,
  fill: fillSticker,
  center: centerSticker,
  reorder: reorderSticker,
  duplicate: duplicateSticker,
  remove: removeSticker,
  refreshSubject,
  fillSlot,
  fillImage,
} = useWallpaperLayers({
  mode,
  photos,
  active,
  size,
  tiles,
  settings,
  renderer: getRenderer,
  extract,
  disposed: () => disposed,
  report: (issue) => {
    if (!issue) messages.value = []
    else if ('name' in issue)
      messages.value = [fillText(text.value.errors[issue.code], { name: shortName(issue.name) })]
    else if (issue.code === 'mask') messages.value = [text.value.maskError]
    else messages.value = [text.value.sticker.noSubject]
  },
})
/** 自由图层里只放文字也可以保存 */
const tilesShown = computed(() => settings.backdropMode === 'tiles' && tiles.value.length > 0)
/** 自由图层里只有铺底或纹理也算一张完整的壁纸 */
const backdropShown = computed(
  () => tilesShown.value || (mode.value === 'layers' && hasTexture(settings, textureImage.value)),
)
/** 占位图层不会出现在成品里 */
const filledStickers = computed(() => stickers.value.filter((sticker) => !sticker.slot))
const canSave = computed(
  () => photos.value.length > 0 || filledStickers.value.length > 0 || backdropShown.value,
)
const hasContent = computed(
  () => canSave.value || stickers.value.length > 0 || pending.value !== null,
)
/** 还没有照片时也可以先切好格子 */
const editable = computed(
  () => hasContent.value || (mode.value === 'grid' && countCells(layout.value) > 1),
)
const stage = computed(() => {
  const scale = Math.min(stageBox.width / size.value.width, stageBox.height / size.value.height)
  return { width: size.value.width * scale, height: size.value.height * scale, scale }
})
/** 以成品像素为坐标的格子，拖动、缩放、清晰度都按它计算 */
const rects = computed(() =>
  resolveCells(activeLayout.value, size.value.width, size.value.height, settings),
)

const dividerHandles = computed(() =>
  dividerMiddles(
    activeLayout.value,
    layoutArea(size.value.width, size.value.height, settings.margin),
  ),
)
const activeCell = computed(() => {
  const empty = emptyCell.value
  const valid = empty !== null && empty >= photos.value.length && empty < rects.value.length
  return valid ? empty : activeIndex.value
})
const activeOutline = computed(() =>
  rects.value.length > 1 ? rects.value[activeCell.value]?.path : undefined,
)

const lowResolution = computed<(number | string)[]>(() => {
  if (mode.value === 'layers') {
    const { width, height } = size.value
    return stickers.value
      .filter(({ kind, visible, slot }) => visible && !slot && kind !== 'text')
      .filter((sticker) => stickerBox(sticker, width, height).scale > UPSCALE_WARNING)
      .map(({ name }) => fileLabel(name))
  }
  return photos.value
    .map((photo, index) => {
      const rect = rects.value[index]
      return rect && placePhoto(photo, rect).width / photo.source.width > UPSCALE_WARNING
        ? index + 1
        : 0
    })
    .filter(Boolean)
})

const mattingMessage = computed(() => {
  if (!matting.value) return ''
  if (matting.value.phase === 'running') return text.value.fine.running
  return fillText(text.value.fine.download, { percent: matting.value.percent })
})

/** 选中的人物图层来自哪张照片；照片已移除时为空 */
const layerPhoto = computed(() =>
  photos.value.find((photo) => photo.id === activeSticker.value?.photoId),
)

const maskMessage = computed(() => {
  if (active.value?.maskStatus === 'loading') return mattingMessage.value || text.value.maskLoading
  if (active.value?.maskStatus === 'empty') return text.value.maskEmpty
  if (active.value?.maskStatus === 'error') return text.value.maskError
  return ''
})

const activeZoom = computed({
  get: () => active.value?.placement.zoom ?? 1,
  set: (value) => {
    const rect = rects.value[activeIndex.value]
    // 滑到 1 附近时停在刚好铺满的位置
    const zoom = Math.abs(value - 1) < 0.04 ? 1 : value
    if (active.value && rect) zoomPhoto(active.value, rect, zoom / active.value.placement.zoom)
  },
})
const activeExposed = computed(() => {
  const rect = rects.value[activeIndex.value]
  return Boolean(active.value && rect && isExposed(placePhoto(active.value, rect)))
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
let backdropCache: { key: string; canvas: HTMLCanvasElement } | null = null
let textureCache: { key: string; canvas: HTMLCanvasElement } | null = null
let frame = 0
let disposed = false
const layerCache = new Map<string, { key: string; layers: PhotoLayers }>()
const stickerCache = new LayerImageCache()
/** 跟着处理好的照片走，照片重新处理后自动失效 */
let softCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()

function getRenderer() {
  if (!renderer || renderer.lost) {
    renderer = new PhotoEffectRenderer()
    layerCache.clear()
    softCache = new WeakMap()
    stickerCache.clear()
    backdropCache = null
    textureCache = null
  }
  return renderer
}

function cachedBackdrop(effects: PhotoEffectRenderer, width: number, height: number) {
  const photo = backdropPhotoOf(photos.value, settings)
  if (!photo && !tilesShown.value) return null
  const key = photo
    ? `${photo.id}/${settings.backdropBlur}`
    : `${width}x${height}/${size.value.width}x${size.value.height}/${tilesKey(tiles.value, settings)}`
  if (backdropCache?.key !== key) {
    const ratio = size.value.width / size.value.height
    const canvas = photo
      ? effects.blurredBackdrop(photo, settings.backdropBlur)
      : renderTiles(effects, tiles.value, settings, width, height, ratio)
    backdropCache = { key, canvas }
  }
  return backdropCache.canvas
}

/** 预览按不低于 1280 的尺寸生成再缩小，细纹和导出的观感更接近 */
function cachedTexture(effects: PhotoEffectRenderer, width: number, height: number) {
  if (!hasTexture(settings, textureImage.value)) return null
  const scale = Math.max(1, 1280 / Math.max(width, height))
  const [w, h] = [Math.round(width * scale), Math.round(height * scale)]
  const key = `${w}x${h}/${textureKey(settings, textureImage.value)}`
  if (textureCache?.key !== key) {
    const canvas = renderTexture(effects, settings, textureImage.value, w, h)
    textureCache = canvas && { key, canvas }
  }
  return textureCache?.canvas ?? null
}

function textureSample(kind: WallpaperTextureKind) {
  try {
    const sample = { texture: kind, textureScale: kind === 'leak' ? 100 : 260, textureSeed: 1 }
    const texture = renderTexture(getRenderer(), sample, null, 224, 256)
    if (!texture || kind === 'leak') return texture
    // 叠在浅灰底上，小样才接近实际效果
    const canvas = createCanvas(224, 256)
    const context = context2d(canvas)
    context.fillStyle = '#c9ced3'
    context.fillRect(0, 0, 224, 256)
    context.globalCompositeOperation = 'hard-light'
    context.drawImage(texture, 0, 0)
    return canvas
  } catch {
    return null
  }
}

async function addTexture(file: File) {
  messages.value = []
  try {
    const { image, blend } = await createTextureImage(file)
    if (disposed) return
    textureImage.value = image
    Object.assign(settings, {
      texture: 'image',
      textureBlend: blend,
      textureStrength: 70,
      textureScale: 100,
      textureScope: mode.value === 'grid' ? 'all' : 'backdrop',
    })
  } catch (error) {
    const code = error instanceof PhotoError ? error.code : 'decode'
    messages.value.push(fillText(text.value.errors[code], { name: shortName(file.name) }))
  }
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
    const width = Math.max(1, Math.round(stage.value.width * ratio))
    const height = Math.max(1, Math.round(stage.value.height * ratio))
    composeWallpaper(canvas, {
      stickers: screenPreview.value ? filledStickers.value : stickers.value,
      backdrop: cachedBackdrop(effects, width, height),
      texture: cachedTexture(effects, width, height),
      width,
      height,
      layout: activeLayout.value,
      photos: photos.value,
      settings,
      placeholder: !editable.value,
      watermark: screenPreview.value && editable.value,
      dragging: draggingPhoto.value ? active.value : null,
      imageOf: (sticker, drawnEdge) => stickerCache.get(effects, sticker, drawnEdge),
      blur: (source) => effects.blurImage(source, 100),
      softOf: (base) => {
        const soft = softCache.get(base) ?? effects.soften(base)
        softCache.set(base, soft)
        return soft
      },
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
    stickerCache.prune(stickers.value)
  } catch (error) {
    console.error('wallpaper render failed', error)
    unsupported.value = true
  }
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(draw)
}

watch(
  [
    photos,
    stickers,
    tiles,
    textureImage,
    settings,
    stage,
    activeLayout,
    screenPreview,
    draggingPhoto,
  ],
  schedule,
  { deep: true },
)

/* ---------- 撤销 ---------- */

interface StudioSnapshot {
  photos: Pick<
    WallpaperPhoto,
    'placement' | 'effect' | 'mask' | 'maskEdits' | 'maskStatus' | 'fineMask' | 'subject'
  >[]
  sources: WallpaperPhoto[]
  mode: WallpaperMode
  stickers: Record<WallpaperMode, WallpaperSticker[]>
  tiles: WallpaperTile[]
  textureImage: WallpaperTile | null
  settings: typeof settings
  layout: WallpaperLayout
  layoutIndex: number
  device: WallpaperDevice
  sizeId: string
  preset: WallpaperPresetId | null
  filmSeed: number
  pending: PendingDesign | null
}

const history = createHistory<StudioSnapshot>()
const { canUndo, canRedo } = history
/** 移除的照片可能被撤销找回，等所有记录都不再引用时才释放 */
const loadedPhotos = new Map<string, WallpaperPhoto>()
let maskVersion = 0
let commitTimer = 0

const copyStickers = (list: WallpaperSticker[]) => list.map((item) => ({ ...toRaw(item) }))

function takeSnapshot(): StudioSnapshot {
  return {
    photos: photos.value.map((photo) => ({
      placement: { ...photo.placement },
      effect: { ...photo.effect },
      mask: photo.mask,
      maskEdits: photo.maskEdits,
      maskStatus: photo.maskStatus,
      fineMask: photo.fineMask,
      subject: photo.subject,
    })),
    sources: photos.value.map((photo) => toRaw(photo)),
    mode: mode.value,
    stickers: {
      grid: copyStickers(stickerLists.grid),
      layers: copyStickers(stickerLists.layers),
    },
    tiles: tiles.value,
    textureImage: textureImage.value,
    settings: { ...settings },
    layout: layout.value,
    layoutIndex: layoutIndex.value,
    device: device.value,
    sizeId: sizeId.value,
    preset: activePreset.value,
    filmSeed: filmSeed.value,
    pending: pending.value,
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
    snapshot.mode,
    [...snapshot.stickers.grid, ...snapshot.stickers.layers].map((sticker) => ({
      ...sticker,
      source: null,
    })),
    snapshot.tiles.map(({ id }) => id),
    snapshot.textureImage?.id,
    snapshot.settings,
    snapshot.layout,
    snapshot.device,
    snapshot.sizeId,
    snapshot.pending?.slots.map(({ id }) => id),
  ])
}

function commitHistory() {
  window.clearTimeout(commitTimer)
  commitTimer = 0
  if (disposed) return
  const snapshot = takeSnapshot()
  history.commit(snapshotKey(snapshot), snapshot)
  // 图层直接使用照片的画布，照片从素材里移除后，只要图层还在就不能释放
  const kept = new Set(
    history
      .snapshots()
      .flatMap((item) => [
        ...item.sources.map(({ id }) => id),
        ...item.stickers.grid.map(({ photoId }) => photoId),
        ...item.stickers.layers.map(({ photoId }) => photoId),
      ]),
  )
  for (const [id, photo] of loadedPhotos) {
    if (kept.has(id)) continue
    loadedPhotos.delete(id)
    releasePhoto(photo)
  }
  queueDraft()
}

/** 手还按着，画面处在拖动的中间状态 */
const handling = () => pointers.size > 0 || overlayDragging.value

/** 停手一小会儿才记一步，拖一次滑块不会产生几十步 */
function queueCommit() {
  window.clearTimeout(commitTimer)
  commitTimer = window.setTimeout(() => {
    if (handling()) queueCommit()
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
      photo.fineMask = state.fineMask
      photo.subject = state.subject
      photo.maskVersion = maskVersion += 1
    }
    return photo
  })
  mode.value = snapshot.mode
  stickerLists.grid = copyStickers(snapshot.stickers.grid)
  stickerLists.layers = copyStickers(snapshot.stickers.layers)
  if (!tabs.value.some((tab) => tab === activeTab.value)) activeTab.value = 'photos'
  tiles.value = snapshot.tiles
  textureImage.value = snapshot.textureImage
  Object.assign(settings, snapshot.settings)
  layout.value = snapshot.layout
  layoutIndex.value = snapshot.layoutIndex
  device.value = snapshot.device
  sizeId.value = snapshot.sizeId
  activePreset.value = snapshot.preset
  filmSeed.value = snapshot.filmSeed
  pending.value = snapshot.pending
  slotPicked.value = false
  activeIndex.value = Math.max(0, Math.min(activeIndex.value, photos.value.length - 1))
}

/** 电脑上的图层快捷键：方向键移动、[ ] 调整顺序、Delete 删除 */
function onLayerKey(event: KeyboardEvent) {
  const sticker = activeSticker.value
  if (!sticker) return false
  const step = event.shiftKey ? 0.02 : 0.002
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  }
  const offset = moves[event.key]
  if (offset) {
    if (sticker.locked) return false
    sticker.x += offset[0]
    sticker.y += offset[1]
  } else if (event.key === '[' || event.key === ']') reorderSticker(event.key === ']' ? 1 : -1)
  else if (event.key === 'Delete' || event.key === 'Backspace') removeSticker()
  else return false
  return true
}

function onKeydown(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  const typing = target.matches('textarea, input[type="search"], input[type="text"]')
  if (typing || dialogOpen.value) return
  if (event.metaKey || event.ctrlKey) {
    if (event.key.toLowerCase() !== 'z') return
    event.preventDefault()
    travel(event.shiftKey ? 'redo' : 'undo')
  } else if (event.key === 'Escape') {
    if (activeSticker.value) activeStickerId.value = null
    else expanded.value = false
  } else if (!target.closest('input, select, button, a') && onLayerKey(event)) {
    event.preventDefault()
  }
}

watch(
  [photos, stickerLists, tiles, textureImage, mode, settings, layout, size, pending],
  () => {
    if (hasContent.value || draftStored) unsaved.value = true
    queueCommit()
  },
  { deep: true },
)

/* ---------- 草稿 ---------- */

/** 上次留下、还没决定要不要接着做的草稿 */
const draft = shallowRef<{ time: string } | null>(null)
const restoring = ref(false)
let draftTimer = 0
/** 浏览器里已经有这次编辑的草稿，清空画面时要一起删掉 */
let draftStored = false
let draftSaving = false
/** 存储依次进行，不会让旧内容盖掉新内容 */
let draftQueue: Promise<boolean> = Promise.resolve(true)

function queueDraft() {
  window.clearTimeout(draftTimer)
  if (!unsaved.value || restoring.value) return
  // 存草稿会先记一步撤销，拖动途中先不存
  draftTimer = window.setTimeout(() => (handling() ? queueDraft() : void flushDraft()), 1200)
}

/** 立即存一次，返回是否已经安全存下 */
function flushDraft() {
  window.clearTimeout(draftTimer)
  if (commitTimer) commitHistory()
  window.clearTimeout(draftTimer)
  draftQueue = draftQueue.then(async () => {
    if (!unsaved.value || disposed) return true
    // 存的过程中又有改动时会重新标记，下一轮再存
    unsaved.value = false
    draftSaving = true
    try {
      if (hasContent.value) {
        const { photos: states, sources, ...rest } = takeSnapshot()
        await saveDraft({
          ...rest,
          photos: sources.map((source, index) => ({ ...source, ...states[index] })),
        })
        draftStored = true
        draft.value = null
      } else {
        await clearDraft()
        draftStored = false
      }
      return true
    } catch (error) {
      // 无痕模式或空间不足时存不了，离开页面前会照常提醒
      console.warn('wallpaper draft not saved', error)
      unsaved.value = hasContent.value
      return false
    } finally {
      draftSaving = false
    }
  })
  return draftQueue
}

function applyContent(content: DraftContent) {
  // 遮罩编号接着往后数，避免和恢复出来的重复而用到旧缓存
  maskVersion = Math.max(maskVersion, ...content.photos.map((photo) => photo.maskVersion))
  photos.value = content.photos
  for (const photo of content.photos) loadedPhotos.set(photo.id, photo)
  mode.value = content.mode
  stickerLists.grid = content.stickers.grid
  stickerLists.layers = content.stickers.layers
  activeStickerId.value = null
  activeDividerId.value = null
  activeIndex.value = 0
  tiles.value = content.tiles
  textureImage.value = content.textureImage
  Object.assign(settings, content.settings)
  device.value = content.device
  sizeId.value = content.sizeId
  layoutIndex.value = content.layoutIndex
  layout.value = content.layout
  activePreset.value = content.preset as WallpaperPresetId | null
  filmSeed.value = content.filmSeed ?? 1
  pending.value = content.pending
  activeTab.value = content.mode === 'layers' ? 'layers' : 'photos'
}

async function resumeDraft() {
  restoring.value = true
  messages.value = []
  try {
    const content = await loadDraft()
    if (disposed) return
    applyContent(content)
    draftStored = true
    draft.value = null
    await nextTick()
    // 恢复是新的起点，不能撤销回空白页
    history.reset()
    commitHistory()
    unsaved.value = false
  } catch (error) {
    console.error('wallpaper draft restore failed', error)
    messages.value = [text.value.draft.failed]
    discardDraft()
  } finally {
    restoring.value = false
  }
}

function discardDraft() {
  draft.value = null
  clearDraft().catch((error) => console.warn('wallpaper draft not cleared', error))
}

/** 清空画面，可以撤销；尺寸和模式保留 */
function restart() {
  photos.value = []
  stickerLists.grid = []
  stickerLists.layers = []
  activeStickerId.value = null
  tiles.value = []
  textureImage.value = null
  messages.value = []
  Object.assign(settings, createSettings())
  activePreset.value = 'plain'
  activeIndex.value = 0
  activeTab.value = 'photos'
  layerCache.clear()
  pending.value = null
  chooseLayout(0)
}

/* ---------- 照片 ---------- */

async function addPhotos(sources: { name: string; load: () => Promise<WallpaperPhoto> }[]) {
  if (loadingPhotos.value || !sources.length) return
  loadingPhotos.value = true
  messages.value = []
  const room = maxPhotos.value - photos.value.length
  if (sources.length > room)
    messages.value.push(fillText(text.value.tooMany, { max: maxPhotos.value }))
  const preset = activePreset.value
  try {
    // 逐张解码，避免几张大图同时占用手机内存
    for (const source of sources.slice(0, Math.max(0, room))) {
      try {
        const photo = await source.load()
        if (disposed) {
          releasePhoto(photo)
          return
        }
        loadedPhotos.set(photo.id, photo)
        admitPhoto(photo)
        activeIndex.value = photos.value.length - 1
        if (mode.value === 'grid' && preset && preset !== 'plain')
          applyPreset(preset, photos.value, settings, filmSeed.value)
      } catch (error) {
        const code = error instanceof PhotoError ? error.code : 'decode'
        messages.value.push(fillText(text.value.errors[code], { name: shortName(source.name) }))
      }
    }
    // 有了素材，下一步就是把它放到画面上
    if (mode.value === 'layers' && photos.value.length) {
      activeTab.value = 'layers'
      recomposeLayers()
    }
  } finally {
    loadingPhotos.value = false
  }
}

const addPhotoFiles = (files: File[]) =>
  addPhotos(files.map((file) => ({ name: file.name, load: () => createPhotoFromFile(file) })))

function onFiles(event: Event) {
  const input = event.target as HTMLInputElement
  const files = [...(input.files || [])]
  input.value = ''
  void addPhotoFiles(files)
}

/* ---------- 拖入和粘贴照片 ---------- */

const dropping = ref(false)
const dialogOpen = computed(
  () =>
    guideOpen.value ||
    designsOpen.value ||
    pickerOpen.value ||
    maskEditorOpen.value ||
    Boolean(result.value),
)
const carriesFiles = (event: DragEvent) =>
  !unsupported.value && !dialogOpen.value && event.dataTransfer?.types.includes('Files') === true

function onDragOver(event: DragEvent) {
  if (!carriesFiles(event)) return
  event.preventDefault()
  dropping.value = true
}

function onDragLeave(event: DragEvent) {
  // 在页面内的元素之间移动也会触发，只有真正离开窗口才收起提示
  if (!event.relatedTarget) dropping.value = false
}

function onDrop(event: DragEvent) {
  dropping.value = false
  if (!carriesFiles(event)) return
  event.preventDefault()
  // 直接拖到某个空格子上，就放进那一格
  const cell =
    mode.value === 'grid' && event.target === stageRef.value ? cellAt(stagePoint(event)) : -1
  if (cell >= photos.value.length) reserveCell(cell)
  const files = [...event.dataTransfer!.files]
  const design = files.find(({ name }) => /\.json$/i.test(name))
  if (design) {
    openDesigns('mine')
    void importDesign(design)
  } else void addPhotoFiles(files)
}

function onPaste(event: ClipboardEvent) {
  const files = [...(event.clipboardData?.files || [])].filter(({ type }) =>
    type.startsWith('image/'),
  )
  if (!files.length || unsupported.value || dialogOpen.value) return
  event.preventDefault()
  void addPhotoFiles(files)
}

function openPicker(target: 'photos' | 'tiles') {
  pickerTarget.value = target
  pickerOpen.value = true
}

function onAlbumPick(images: AlbumImage[]) {
  pickerOpen.value = false
  if (pickerTarget.value === 'tiles') {
    void addTiles(
      images.map((image) => ({ name: image.name, load: () => createTile(image.url, image.name) })),
    )
    return
  }
  void addPhotos(
    images.map((image) => ({ name: image.name, load: () => createPhoto(image.url, image.name) })),
  )
}

const addTileFiles = (files: File[]) =>
  addTiles(files.map((file) => ({ name: file.name, load: () => createTileFromFile(file) })))

async function addTiles(sources: { name: string; load: () => Promise<WallpaperTile> }[]) {
  loadingTiles.value = true
  messages.value = []
  try {
    for (const source of sources.slice(0, MAX_TILES - tiles.value.length)) {
      try {
        const tile = await source.load()
        if (disposed) return
        tiles.value = [...tiles.value, tile]
      } catch (error) {
        const code = error instanceof PhotoError ? error.code : 'decode'
        messages.value.push(fillText(text.value.errors[code], { name: shortName(source.name) }))
      }
    }
  } finally {
    loadingTiles.value = false
  }
}

function selectPhoto(index: number) {
  activeIndex.value = index
  emptyCell.value = null
}

function removeActive() {
  const index = activeIndex.value
  const [removed] = photos.value.splice(index, 1)
  if (!removed) return
  layerCache.delete(removed.id)
  if (layoutIndex.value >= 0) chooseLayout(0)
  // 自己改过的版式只收掉这一格，其余保持不变
  else if (index < countCells(layout.value)) customize(removeCell(layout.value, index))
  selectPhoto(Math.max(0, Math.min(index, photos.value.length - 1)))
  // 用这张照片却没抠出人物的占位图层，退回去等下一张
  for (const item of stickers.value) {
    if (!item.slot || item.photoId !== removed.id) continue
    item.photoId = null
    requeueSlot(item.slot)
  }
  if (mode.value === 'layers') recomposeLayers()
}

function movePhoto(from: number, to: number) {
  const list = photos.value
  if (!list[from] || !list[to]) return
  const chosen = active.value
  list.splice(to, 0, ...list.splice(from, 1))
  selectPhoto(Math.max(0, chosen ? list.indexOf(chosen) : 0))
}

/** 拖动缩略图的途中不记撤销；松手后，刚生成的一键构图按新顺序重排 */
function onSort(value: boolean) {
  overlayDragging.value = value
  if (!value) recomposeLayers()
}

function recenter() {
  if (!active.value) return
  active.value.placement = createPlacement()
  frameAt(activeIndex.value)
}

function fitActive(whole: boolean) {
  const rect = rects.value[activeIndex.value]
  if (active.value && rect) fitPhoto(active.value, rect, whole)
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

async function extract(photo: WallpaperPhoto, force = false, fine = fineMatting.value) {
  if (photo.maskStatus === 'loading') return false
  // 勾选精细抠图后，之前快速抠过的照片自动升级；手动修补过的不覆盖
  const upgradable = fine && !photo.fineMask && !photo.maskEdits
  if (photo.mask && !force && !upgradable) return false
  const previous = photo.maskStatus
  photo.maskStatus = 'loading'
  // 让“正在提取”先显示出来，再开始占用主线程
  await new Promise((resolve) => setTimeout(resolve, 30))
  try {
    const result = (fine && (await extractFine(photo))) || (await extractFast(photo, fine))
    if (disposed || !photos.value.includes(photo)) return false
    if (!result) {
      photo.maskStatus = previous
      return false
    }
    photo.mask = markRaw(result.mask)
    photo.maskVersion = maskVersion += 1
    photo.subject = result.subject
    photo.maskStatus = result.subject ? 'ready' : 'empty'
    photo.fineMask = result.fine
    photo.effect.feather = featherFor(photo.effect.feather, result.fine)
    frameAt(photos.value.indexOf(photo))
    return true
  } catch (error) {
    console.error('subject extraction failed', error)
    photo.maskStatus = 'error'
    return false
  }
}

async function extractFine(photo: WallpaperPhoto) {
  matting.value = { phase: 'running' }
  try {
    const { extractFineSubject } = await import('@/composables/wallpaper/fineMask')
    const result = await extractFineSubject(toRaw(photo).source, (progress) => {
      matting.value = progress
    })
    return { ...result, fine: true }
  } catch (error) {
    console.error('fine matting failed', error)
    fineMatting.value = false
    messages.value = [text.value.fine.failed]
    return null
  } finally {
    matting.value = null
  }
}

/** 精细抠图失败时，已有遮罩的照片保持原样，没有的改用快速抠图 */
async function extractFast(photo: WallpaperPhoto, fallback: boolean) {
  if (fallback && photo.mask) return null
  const { extractSubject } = await import('@/composables/wallpaper/subjectMask')
  return { ...(await extractSubject(photo.preview)), fine: false }
}

/** 重新抠图算一步操作，可以撤销；画面上的人物同时换成新的边缘 */
async function refineMask(photo: WallpaperPhoto) {
  if (!(await extract(photo, true, true))) return
  photo.maskEdits += 1
  if (mode.value === 'layers') refreshSubject(photo)
}

function refineLayerMask() {
  if (layerPhoto.value) void refineMask(layerPhoto.value)
  else messages.value = [text.value.layer.photoRemoved]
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
  const { measureFineMask } = await import('@/composables/wallpaper/fineMask')
  const measure = active.value.fineMask ? measureFineMask : measureSubject
  active.value.mask = markRaw(mask)
  active.value.maskVersion = maskVersion += 1
  active.value.maskEdits += 1
  active.value.subject = measure(mask)
  active.value.maskStatus = active.value.subject ? 'ready' : 'empty'
  if (mode.value === 'layers') refreshSubject(active.value)
  if (active.value.subject) void fillSlot(active.value.id, null)
}

function editLayerMask() {
  const index = photos.value.findIndex((photo) => photo.id === activeSticker.value?.photoId)
  if (index < 0) {
    messages.value = [text.value.layer.photoRemoved]
    return
  }
  activeIndex.value = index
  maskEditorOpen.value = true
}

function chooseBackground(background: WallpaperBackground) {
  if (!active.value) return
  active.value.effect.background = background
  active.value.effect.dim = background === 'dim' ? 55 : 0
}

function choosePreset(id: WallpaperPresetId) {
  activePreset.value = id
  if (id === 'film') filmSeed.value = nextFilmSeed(filmSeed.value)
  applyPreset(id, photos.value, settings, filmSeed.value)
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

function chooseMode(value: WallpaperMode) {
  mode.value = value
  activeStickerId.value = null
  activeDividerId.value = null
  messages.value = []
  if (!tabs.value.some((tab) => tab === activeTab.value)) {
    activeTab.value = value === 'layers' && photos.value.length ? 'layers' : 'photos'
  } else if (value === 'layers' && photos.value.length) activeTab.value = 'layers'
}

function chooseLayout(index: number) {
  layoutIndex.value = index
  if (pending.value?.mode === 'grid') {
    pending.value = { ...pending.value, slots: pending.value.slots.filter((slot) => slot.required) }
  }
  layout.value = layoutsFor(device.value, cellsWanted.value)[index]
  activeDividerId.value = null
  emptyCell.value = null
}

/** 改成自己的版式：拖过分割线、切过格子、随机生成的都算 */
function customize(next: WallpaperLayout) {
  layout.value = next
  layoutIndex.value = -1
}

/** 照片变多后保证每张都有格子：先用空格子，不够时再切开最大的一格 */
function fitLayout() {
  emptyCell.value = null
  const count = Math.min(gridMax.value, photos.value.length)
  if (countCells(layout.value) >= count) return
  let next: WallpaperLayout | null = layoutIndex.value < 0 ? layout.value : null
  while (next !== null && countCells(next) < count) {
    next = growLayout(next, size.value.width / size.value.height)
  }
  if (next === null) chooseLayout(0)
  else customize(next)
}

function randomizeLayout(style: LineStyle) {
  const shapes = photos.value.map(({ source, placement }) =>
    placement.quarter % 180 ? source.height / source.width : source.width / source.height,
  )
  const ratio = size.value.width / size.value.height
  customize(randomLayout(countCells(layout.value), ratio, shapes, style))
  activeDividerId.value = null
}

function removeActiveCell() {
  if (activeCell.value < photos.value.length) {
    layoutIndex.value = -1
    removeActive()
    return
  }
  const slot = activeCell.value - photos.value.length
  customize(removeCell(layout.value, activeCell.value))
  if (pending.value?.mode === 'grid') {
    pending.value = { ...pending.value, slots: pending.value.slots.filter((_, i) => i !== slot) }
  }
  emptyCell.value = null
  activeDividerId.value = null
}

/** 空格子按编号依次放照片，把点中的这一格换到最前面 */
function reserveCell(cell: number) {
  if (pending.value?.mode === 'grid') {
    pickSlot(cell - photos.value.length)
  } else if (cell !== photos.value.length) {
    customize(swapCells(layout.value, cell, photos.value.length))
  }
  emptyCell.value = photos.value.length
}

function addToCell(cell: number) {
  reserveCell(cell)
  activeTab.value = 'photos'
  fileInputRef.value?.click()
}

function swapPhotos(from: number, to: number) {
  const list = photos.value
  if (list[to]) {
    ;[list[from], list[to]] = [list[to], list[from]]
    selectPhoto(to)
  } else customize(swapCells(layout.value, from, to))
}

watch(activeTab, () => {
  if (panelRef.value) panelRef.value.scrollTop = 0
})

/** 手机上画面吸顶，设置面板可能在屏幕外或被画面挡住，滚到画面正下方 */
async function openDividerPanel() {
  activeTab.value = 'layout'
  await nextTick()
  const panel = dividerPanelRef.value?.$el.getBoundingClientRect()
  const stageBox = stageSectionRef.value?.getBoundingClientRect()
  if (!panel || !stageBox) return
  if (stageBox.right <= panel.left) {
    panelRef.value?.scrollTo({ top: 0 })
    return
  }
  // 画面还没吸顶时，滚动后会停在 64px 的页头下方
  const stageBottom = Math.min(stageBox.top, 64) + stageBox.height
  if (panel.top >= stageBottom && panel.bottom <= window.innerHeight) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollBy({ top: panel.top - stageBottom - 12, behavior: reduced ? 'auto' : 'smooth' })
}

const refit = createRefit()

/** 换尺寸时让铺到边缘的照片图层跟着新比例缩放，避免两侧露底 */
function resize(action: () => void) {
  const from = size.value
  action()
  refit(stickerLists.layers, from, size.value)
}

const chosenSize = computed({
  get: () => sizeId.value,
  set: (value) => resize(() => (sizeId.value = value)),
})

function chooseDevice(value: WallpaperDevice) {
  if (value === device.value) return
  resize(() => {
    device.value = value
    // 自己改的版式留着，左右分的改成上下分
    if (layoutIndex.value < 0) customize(transposeLayout(layout.value))
    else chooseLayout(0)
    sizeId.value = deviceSize.value?.device === value ? 'device' : WALLPAPER_SIZES[value][0].id
  })
}

/* ---------- 设计 ---------- */

/** 还差哪些图；都补齐后为空 */
const missing = computed(() => {
  if (!pending.value) return null
  const images = stickers.value.filter(({ kind, slot }) => kind === 'image' && slot)
  const wantsTiles = settings.backdropMode === 'tiles' && tiles.value.every(isPhotoTile)
  const result = {
    photos: requiredSlots(pending.value.slots),
    images: new Set(images.map(({ slot }) => slot)).size,
    tiles: wantsTiles ? pending.value.tiles : 0,
    texture: settings.texture === 'image' && !textureImage.value,
  }
  return Object.values(result).some(Boolean) ? result : null
})

watch(missing, (value) => {
  if (!value) pending.value = null
})

const formatTime = (time: number) =>
  new Date(time).toLocaleString(route.params.lang === 'ja' ? 'ja' : 'zh', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

function openDesigns(tab?: DesignTab) {
  if (tab) designTab.value = tab
  designMessage.value = ''
  refreshDesigns()
  designsOpen.value = true
}

const currentDesign = () =>
  captureDesign({
    mode: mode.value,
    device: device.value,
    width: size.value.width,
    height: size.value.height,
    settings,
    layout: layout.value,
    photos: photos.value,
    stickers: stickers.value,
    tiles: tiles.value,
    pending: pending.value,
  })

function keepDesign() {
  const { designs: words } = text.value
  designMessage.value = storeDesign(currentDesign()) ? words.kept : words.notStored
}

async function importDesign(file: File) {
  const { designs: words } = text.value
  const design = await readDesignFile(file)
  if (!design) designMessage.value = words.invalid
  // 换一个编号，别人改过的同一份设计不会盖掉自己的
  else
    designMessage.value = storeDesign({ ...design, id: createId('design'), savedAt: Date.now() })
      ? words.imported
      : words.notStored
}

/** 有同样尺寸就用；没有时用本机屏幕，再不行选比例最接近的 */
function sizeFor(design: WallpaperDesign) {
  const own = deviceSize.value?.device === design.device ? deviceSize.value : null
  const list = WALLPAPER_SIZES[design.device]
  const exact = (item: { width: number; height: number }) =>
    item.width === design.width && item.height === design.height
  if (own && exact(own)) return 'device'
  const same = list.find(exact)
  if (same) return same.id
  if (own) return 'device'
  const distance = (item: WallpaperSize) =>
    Math.abs(Math.log(item.width / item.height / (design.width / design.height)))
  return [...list].sort((a, b) => distance(a) - distance(b))[0].id
}

let applying = false
/** 换上设计；画面上已有的照片直接填进去，差的显示占位框 */
async function applyDesign(design: WallpaperDesign) {
  const layered = design.mode === 'layers'
  if (
    (layered && !window.matchMedia('(min-width: 1024px)').matches) ||
    countCells(design.layout) > gridMax.value
  ) {
    designMessage.value = text.value.designs.needPc
    return
  }
  if (applying || loadingPhotos.value) return
  applying = true
  try {
    // 编号每次重新生成，撤销后再套用别的设计也不会串
    const ids = new Map(design.slots.map((slot) => [slot.id, createId('slot')]))
    const words = text.value.designs
    const layers = await Promise.all(
      design.layers.map((layer) => {
        if (layer.slot && !ids.has(layer.slot)) ids.set(layer.slot, createId('slot'))
        const order = layer.slot ? [...ids.keys()].indexOf(layer.slot) : 0
        const name = fillText(layer.kind === 'image' ? words.imageName : words.slotName, {
          n: order + 1,
        })
        return createDesignSticker(layer, order, name, layer.slot && ids.get(layer.slot)!)
      }),
    )
    if (disposed) return
    if (commitTimer) commitHistory()

    const slots = design.slots.map((slot) => ({ ...slot, id: ids.get(slot.id)! }))
    const known = (photo: WallpaperPhoto) =>
      slots.some((slot) => isSamePhoto(slot.print, printOf(photo)))
    // 原来就在这个设计里的照片优先；格子放不下的移除
    const current = [...photos.value].sort((a, b) => Number(known(b)) - Number(known(a)))
    const kept = layered ? current : current.slice(0, requiredSlots(slots))
    messages.value =
      kept.length < current.length
        ? [fillText(words.dropped, { count: current.length - kept.length })]
        : []

    photos.value = []
    Object.assign(settings, design.settings)
    mode.value = design.mode
    device.value = design.device
    sizeId.value = sizeFor(design)
    stickerLists[design.mode] = layers
    refit(stickerLists.layers, design, size.value)
    if (layered) {
      if (layoutIndex.value < 0) chooseLayout(0)
    } else customize(design.layout)
    tiles.value = tiles.value.filter((tile) => !isPhotoTile(tile))
    pending.value = { mode: design.mode, slots, tiles: design.tiles, tileOrder: {} }
    activePreset.value = null
    activeStickerId.value = null
    activeDividerId.value = null
    slotPicked.value = false
    kept.forEach(admitPhoto)
    selectPhoto(0)
    photos.value.forEach((_, index) => frameAt(index))
    activeTab.value = 'photos'
    designsOpen.value = false
  } finally {
    applying = false
  }
}

/** 把照片加进来；套用设计时放到对应的空位，并换上那个位置的效果 */
function admitPhoto(photo: WallpaperPhoto) {
  let slot: DesignSlot | undefined
  if (pending.value) {
    const index = chooseSlot(pending.value.slots, printOf(photo), slotPicked.value)
    if (index > 0) pickSlot(index)
    slotPicked.value = false
    const [first, ...rest] = pending.value.slots
    slot = first
    pending.value = { ...pending.value, slots: rest }
  }
  photos.value.push(photo)
  fitLayout()
  if (slot?.required) dressPhoto(photos.value[photos.value.length - 1], slot)
}

function dressPhoto(photo: WallpaperPhoto, slot: DesignSlot) {
  photo.effect = { ...slot.effect }
  if (photo.mask) photo.effect.feather = featherFor(photo.effect.feather, photo.fineMask)
  // 位置和缩放只对原来那张照片有意义，换了照片就重新对准人物
  photo.placement = isSamePhoto(slot.print, printOf(photo))
    ? { ...slot.placement }
    : createPlacement()
  if (slot.backdrop) settings.backdropPhoto = photo.id
  if (slot.tile && !tiles.value.some(({ id }) => id === tileIdOf(photo))) {
    const order = { ...pending.value?.tileOrder, [tileIdOf(photo)]: slot.tile }
    if (pending.value) pending.value = { ...pending.value, tileOrder: order }
    // 照片不一定按顺序填，小图仍按设计里的顺序排；另外上传的放在后面
    tiles.value = [...tiles.value, createTileFromPhoto(photo)].sort(
      (a, b) => (order[a.id] ?? Infinity) - (order[b.id] ?? Infinity) || 0,
    )
  }
  for (const item of [...stickerLists.grid, ...stickerLists.layers]) {
    if (item.slot === slot.id) item.photoId = photo.id
  }
  void fillSlot(photo.id, slot)
}

/** 下一张照片放进第 index 个空位 */
function pickSlot(index: number) {
  if (!pending.value) return
  const next = bringSlotForward(pending.value, layout.value, photos.value.length, index)
  if (next.layout !== layout.value) customize(next.layout)
  pending.value = next.pending
  slotPicked.value = true
}

function requeueSlot(id: string) {
  const current = pending.value ?? { mode: mode.value, slots: [], tiles: 0, tileOrder: {} }
  if (current.slots.some((slot) => slot.id === id)) return
  const slot = { ...blankSlot(id), required: true, masked: true }
  pending.value = { ...current, slots: [...current.slots, slot] }
}

const imageSlot = ref('')

function fillPlaceholder(sticker: WallpaperSticker) {
  if (!sticker.slot) return
  if (sticker.kind === 'image') {
    imageSlot.value = sticker.slot
    imageInputRef.value?.click()
    return
  }
  const index = photos.value.findIndex((photo) => photo.id === sticker.photoId)
  if (index >= 0) {
    // 照片已经放好，只是没抠出人物：有遮罩就直接用，没有就打开画笔修补
    selectPhoto(index)
    if (photos.value[index].subject) void fillSlot(photos.value[index].id, null)
    else maskEditorOpen.value = true
    return
  }
  requeueSlot(sticker.slot)
  pickSlot(pending.value!.slots.findIndex(({ id }) => id === sticker.slot))
  activeTab.value = 'photos'
  fileInputRef.value?.click()
}

function onSlotImage(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void fillImage(imageSlot.value, file)
}

/** 不再等剩下的图：占位图层去掉，空格子留着露出背景 */
function finishDesign() {
  stickers.value = filledStickers.value
  activeStickerId.value = null
  if (settings.texture === 'image' && !textureImage.value) settings.texture = 'none'
  pending.value = null
  slotPicked.value = false
}

/* ---------- 手势 ---------- */

const pointers = new Map<number, { x: number; y: number }>()
/** 双指旋转贴图时未吸附的原始角度，避免一直卡在吸附位置 */
let twist = 0
/** 拖动时没有吸附的位置，离开对齐线后能继续跟手 */
let loose = { x: 0, y: 0 }
const guides = shallowRef<SnapGuide[]>([])
/** 照片拖到格子边缘后，再拖这么远（屏幕像素）才会移出去，避免不小心露底 */
const EDGE_HOLD = 28
/** 缩小到刚好铺满时停住；双指再捏拢一成、滚轮停一下再滚，才继续缩小 */
const ZOOM_HOLD = 0.9
const WHEEL_PAUSE = 250
let photoDrag: PhotoDrag | null = null
let pinchZoom: number | null = null
let wheelStop = 0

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

/** 从上往下找第一个点得到的图层；自由图层会跳过透明处，点到后面的人物 */
function stickerAt(point: { x: number; y: number }) {
  const { width, height } = size.value
  return [...stickers.value].reverse().find((item) => {
    if (!item.visible || item.locked || !hitSticker(item, point, width, height)) return false
    const image = mode.value === 'layers' && item.kind !== 'text' && stickerCache.peek(item.id)
    return !image || isLayerVisibleAt(item, image, point, width, height)
  })
}

function onPointerDown(event: PointerEvent) {
  if (!editable.value || event.button !== 0) return
  stageRef.value?.setPointerCapture(event.pointerId)
  const point = stagePoint(event)
  if (!pointers.size) {
    const sticker = stickerAt(point)
    activeStickerId.value = sticker?.id ?? null
    activeDividerId.value = null
    if (sticker) {
      activeTab.value = mode.value === 'layers' ? 'layers' : 'sticker'
      twist = sticker.rotation
      loose = { x: sticker.x, y: sticker.y }
    }
    const index = sticker ? -1 : cellAt(point)
    if (index >= 0 && photos.value[index]) selectPhoto(index)
    else if (index >= 0) emptyCell.value = index
  }
  pointers.set(event.pointerId, point)
  photoDrag = pinchZoom = null
}

function moveSticker(
  sticker: WallpaperSticker,
  previous: { x: number; y: number },
  point: { x: number; y: number },
  other: { x: number; y: number } | null,
  free: boolean,
) {
  const share = other ? 0.5 : 1
  // 放大的图层中心可以移到画面外，只露出一部分
  const reach = mode.value === 'layers' ? 1.5 : 0.1
  const clamp = (value: number) => Math.min(1 + reach, Math.max(-reach, value))
  loose = {
    x: clamp(loose.x + ((point.x - previous.x) * share) / size.value.width),
    y: clamp(loose.y + ((point.y - previous.y) * share) / size.value.height),
  }
  const others = stickers.value.filter((item) => item.id !== sticker.id && item.visible)
  const snapped = snapPosition(sticker, loose, others, size.value, SNAP_REACH / stage.value.scale)
  const { x, y } = free || other ? loose : snapped
  sticker.x = x
  sticker.y = y
  guides.value = free || other ? [] : snapped.guides
  if (!other) return
  const before = Math.hypot(previous.x - other.x, previous.y - other.y)
  const after = Math.hypot(point.x - other.x, point.y - other.y)
  if (before > 0) sticker.size = clampSize((sticker.size * after) / before)
  const turned =
    Math.atan2(point.y - other.y, point.x - other.x) -
    Math.atan2(previous.y - other.y, previous.x - other.x)
  // 跨过 ±180° 时取较小的一侧，避免突然转一整圈
  twist += (Math.atan2(Math.sin(turned), Math.cos(turned)) * 180) / Math.PI
  sticker.rotation = normalizeRotation(twist)
}

function onPointerMove(event: PointerEvent) {
  const previous = pointers.get(event.pointerId)
  if (previous && activeSticker.value?.locked) return
  if (previous && activeSticker.value) {
    const point = stagePoint(event)
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1] || null
    moveSticker(activeSticker.value, previous, point, other, event.altKey)
    pointers.set(event.pointerId, point)
    return
  }
  const rect = rects.value[activeIndex.value]
  if (!previous || !active.value || !rect || activeCell.value !== activeIndex.value) return
  const point = stagePoint(event)
  const dx = point.x - previous.x
  const dy = point.y - previous.y
  if (dx || dy) draggingPhoto.value = true
  if (pointers.size >= 2) {
    const other = [...pointers].find(([id]) => id !== event.pointerId)![1]
    const before = Math.hypot(previous.x - other.x, previous.y - other.y)
    const after = Math.hypot(point.x - other.x, point.y - other.y)
    panPhoto(active.value, rect, dx / 2, dy / 2)
    if (before > 0) {
      const focus = { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 }
      const { zoom } = active.value.placement
      pinchZoom = ((pinchZoom ?? (zoom < 1 ? zoom * ZOOM_HOLD : zoom)) * after) / before
      pinchZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM * ZOOM_HOLD, pinchZoom))
      const next = pinchZoom >= 1 ? pinchZoom : Math.min(1, pinchZoom / ZOOM_HOLD)
      zoomPhoto(active.value, rect, next / zoom, focus.x, focus.y)
    }
  } else if (dx || dy) {
    const hold = EDGE_HOLD / stage.value.scale
    photoDrag ??= startDrag(active.value, rect, hold)
    dragPhoto(active.value, rect, photoDrag, dx, dy, hold)
  }
  pointers.set(event.pointerId, point)
}

function onPointerEnd(event: PointerEvent) {
  pointers.delete(event.pointerId)
  photoDrag = pinchZoom = null
  if (!pointers.size) draggingPhoto.value = false
  guides.value = []
}

function onWheel(event: WheelEvent) {
  const point = hasContent.value ? stagePoint(event) : null
  const sticker = activeSticker.value
  if (
    point &&
    sticker &&
    !sticker.locked &&
    hitSticker(sticker, point, size.value.width, size.value.height)
  ) {
    event.preventDefault()
    sticker.size = clampSize(sticker.size * Math.exp(-event.deltaY * 0.0012))
    return
  }
  const index = point ? cellAt(point) : -1
  const photo = photos.value[index]
  if (!point || !photo) return
  event.preventDefault()
  selectPhoto(index)
  const { zoom } = photo.placement
  let factor = Math.exp(-event.deltaY * 0.0012)
  if (factor < 1 && event.timeStamp - wheelStop < WHEEL_PAUSE) {
    wheelStop = event.timeStamp
    return
  }
  if (zoom > 1 && zoom * factor < 1) {
    factor = 1 / zoom
    wheelStop = event.timeStamp
  }
  zoomPhoto(photo, rects.value[index], factor, point.x, point.y)
}

/* ---------- 导出 ---------- */

async function save() {
  if (!canSave.value || exporting.value) return
  exporting.value = true
  messages.value = []
  await new Promise((resolve) => setTimeout(resolve, 30))
  try {
    const blob = await exportWallpaper(
      getRenderer(),
      {
        width: size.value.width,
        height: size.value.height,
        layout: activeLayout.value,
        photos: photos.value,
        stickers: filledStickers.value,
        tiles: tiles.value,
        textureImage: textureImage.value,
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
    const design = currentDesign()
    result.value = {
      url: URL.createObjectURL(blob),
      file,
      design,
      stored: storeDesign(design),
      shared: false,
    }
    prompted = false
  } catch (error) {
    console.error('wallpaper export failed', error)
    messages.value = [text.value.errors.export]
  } finally {
    exporting.value = false
  }
}

let prompted = false
/** 下载说明这张壁纸做完了，问一次要不要分享设计；同一张只问一次 */
function askShare() {
  if (prompted || !result.value || result.value.shared || sharePromptOff()) return
  prompted = true
  // 等浏览器先开始下载
  window.setTimeout(() => (sharing.value = Boolean(result.value)), 300)
}

function onShared() {
  if (result.value) result.value = { ...result.value, shared: true }
}

async function shareResult() {
  if (!result.value) return
  try {
    await navigator.share({ files: [result.value.file] })
    askShare()
  } catch {
    // 用户取消分享，不需要提示
  }
}

function closeResult() {
  if (result.value) URL.revokeObjectURL(result.value.url)
  result.value = null
  sharing.value = false
}

/* ---------- 生命周期 ---------- */

let resizeObserver: ResizeObserver | null = null

function onBeforeUnload(event: BeforeUnloadEvent) {
  if ((unsaved.value || draftSaving) && hasContent.value) event.preventDefault()
}

watch(expanded, (value) => {
  document.documentElement.style.overflow = value ? 'hidden' : ''
})

onBeforeRouteLeave(async () => {
  if (!unsaved.value && !draftSaving) return true
  if (await flushDraft()) return true
  return window.confirm(text.value.leave)
})

/** 切到别的应用时系统可能直接关掉页面，先存一次 */
function onHidden() {
  if (document.visibilityState === 'hidden' && unsaved.value) void flushDraft()
}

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
  if (window.matchMedia('(pointer: coarse)').matches) gridMax.value = MAX_TOUCH_PHOTOS
  resize(() => {
    device.value = own
    chooseLayout(0)
    sizeId.value = 'device'
  })

  resizeObserver = new ResizeObserver(([entry]) => {
    stageBox.width = entry.contentRect.width
    stageBox.height = entry.contentRect.height
  })
  if (stageBoxRef.value) resizeObserver.observe(stageBoxRef.value)
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('dragover', onDragOver)
  window.addEventListener('dragleave', onDragLeave)
  window.addEventListener('drop', onDrop)
  window.addEventListener('paste', onPaste)
  document.addEventListener('visibilitychange', onHidden)
  findDraft()
    .then((found) => {
      if (!found || disposed || hasContent.value) return
      draft.value = { time: formatTime(found.savedAt) }
    })
    .catch(() => undefined)
  refreshDesigns()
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
  window.clearTimeout(draftTimer)
  window.removeEventListener('dragover', onDragOver)
  window.removeEventListener('dragleave', onDragLeave)
  window.removeEventListener('drop', onDrop)
  window.removeEventListener('paste', onPaste)
  document.removeEventListener('visibilitychange', onHidden)
  closeResult()
  loadedPhotos.forEach(releasePhoto)
  layerCache.clear()
  stickerCache.clear()
  document.documentElement.style.overflow = ''
  renderer?.dispose()
  void import('@/composables/wallpaper/fineMask').then(({ releaseMatting }) => releaseMatting())
})
</script>
