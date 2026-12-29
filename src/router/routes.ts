import type { RouteRecordRaw } from 'vue-router'
import { resolvePreferredUrlLang } from '@/composables/useLangRoute'
import { buildShortLinkTarget, shortLinks } from '@/config/shortLinks'
import type { SiteInteractionPreset } from '@/composables/site-interaction'

declare module 'vue-router' {
  interface RouteMeta {
    /** 改成 ssg 时，还要加进 render.config.json 的 ssgRoutes */
    renderMode?: 'ssg' | 'ssr' | 'csr'
    seoKey?: import('@/server/seo').SeoKey
    widePage?: boolean
    scrollPolicy?: 'top' | 'restore' | 'preserve' | 'manual'
    interactionPreset?: SiteInteractionPreset
    showEchoProgress?: boolean
  }
}

export const routes: RouteRecordRaw[] = [
  { path: '/', redirect: () => `/${resolvePreferredUrlLang()}` },
  ...shortLinks.map((link) => ({
    path: `/${link.slug}`,
    redirect: () => buildShortLinkTarget(`/${link.slug}`, resolvePreferredUrlLang()) || '/',
  })),
  {
    path: '/:lang(zh|ja)',
    children: [
      {
        path: '',
        name: 'home',
        meta: {
          renderMode: 'ssg',
          seoKey: 'home',
          scrollPolicy: 'restore',
          interactionPreset: 'quiet',
          showEchoProgress: false,
        },
        component: () => import('@/views/MiletSiteHome.vue'),
      },
      {
        // 只匹配已配置的短链接，其他未知地址由最后的 notFound 处理
        path: `:shortLink(${shortLinks.map((link) => link.slug).join('|')})`,
        redirect: (to) =>
          buildShortLinkTarget(
            `/${to.params.lang}/${to.params.shortLink}`,
            String(to.params.lang) === 'ja' ? 'ja' : 'zh',
          ) || { name: 'home', params: { lang: to.params.lang } },
      },
      {
        path: 'milet/anniversary',
        name: 'miletAnniversary',
        meta: {
          renderMode: 'ssr',
          seoKey: 'anniversary',
          scrollPolicy: 'restore',
          interactionPreset: 'immersive',
          showEchoProgress: false,
        },
        component: () => import('@/views/milet/MiletAnniversaryView.vue'),
      },
      {
        path: 'milet/anniversary/:year(\\d{4})',
        name: 'miletAnniversaryYear',
        meta: {
          renderMode: 'ssr',
          seoKey: 'anniversary',
          scrollPolicy: 'restore',
          interactionPreset: 'immersive',
          showEchoProgress: false,
        },
        component: () => import('@/views/milet/MiletAnniversaryView.vue'),
      },
      {
        path: 'milet/articles/:slug',
        name: 'miletArticle',
        meta: {
          renderMode: 'ssr',
          seoKey: 'article',
          interactionPreset: 'quiet',
          showEchoProgress: true,
        },
        component: () => import('@/views/milet/MiletArticleView.vue'),
      },
      {
        path: 'milet/article-preview/:previewId',
        name: 'miletArticlePreview',
        meta: {
          renderMode: 'csr',
          seoKey: 'article',
          interactionPreset: 'quiet',
          showEchoProgress: true,
        },
        component: () => import('@/views/milet/MiletArticleView.vue'),
      },
      {
        path: 'milet/live/:slug',
        name: 'miletLiveDetail',
        meta: {
          renderMode: 'ssr',
          seoKey: 'liveEvent',
          interactionPreset: 'archive',
          showEchoProgress: true,
        },
        component: () => import('@/views/milet/MiletLiveDetailView.vue'),
      },
      {
        path: 'milet/live-preview/:previewId',
        name: 'miletLivePreview',
        meta: {
          renderMode: 'ssr',
          seoKey: 'liveEvent',
          interactionPreset: 'archive',
          showEchoProgress: true,
        },
        component: () => import('@/views/milet/MiletLivePreviewView.vue'),
      },
      {
        path: 'milet',
        component: () => import('@/views/LayoutApp.vue'),
        children: [
          {
            path: '',
            name: 'milet',
            meta: {
              renderMode: 'ssr',
              seoKey: 'milet',
              scrollPolicy: 'restore',
              interactionPreset: 'standard',
              showEchoProgress: true,
            },
            component: () => import('@/views/milet/MiletHomeView.vue'),
          },
          {
            path: 'live',
            name: 'miletLiveArchive',
            meta: {
              renderMode: 'ssr',
              seoKey: 'liveArchive',
              widePage: true,
              scrollPolicy: 'restore',
              interactionPreset: 'archive',
              showEchoProgress: true,
            },
            component: () => import('@/views/milet/MiletLiveArchiveView.vue'),
          },
          {
            path: 'galleryList',
            name: 'miletPicAlbum',
            meta: {
              renderMode: 'ssr',
              seoKey: 'gallery',
              scrollPolicy: 'restore',
              interactionPreset: 'archive',
              showEchoProgress: true,
            },
            component: () => import('@/views/milet/MiletGalleryView.vue'),
          },
          {
            path: 'galleryDetail/:galleryId',
            name: 'galleryDetail',
            meta: { renderMode: 'ssr', seoKey: 'galleryDetail', interactionPreset: 'archive', showEchoProgress: true },
            component: () => import('@/views/milet/MiletPicList.vue'),
          },
          {
            path: 'timeline',
            name: 'miletTimeLine',
            meta: {
              renderMode: 'ssr',
              seoKey: 'timeline',
              scrollPolicy: 'restore',
              interactionPreset: 'archive',
              showEchoProgress: true,
            },
            component: () => import('@/views/milet/MiletTimeLineAll.vue'),
          },
          {
            path: 'news',
            name: 'miletNews',
            meta: {
              renderMode: 'ssr',
              seoKey: 'news',
              scrollPolicy: 'restore',
              interactionPreset: 'archive',
              showEchoProgress: true,
            },
            component: () => import('@/views/milet/MiletNewsCollectionView.vue'),
          },
          {
            path: 'articles',
            name: 'miletArticles',
            meta: {
              renderMode: 'ssr',
              seoKey: 'articles',
              scrollPolicy: 'restore',
              interactionPreset: 'archive',
              showEchoProgress: true,
            },
            component: () => import('@/views/milet/MiletArticlesView.vue'),
          },
          {
            path: 'release',
            name: 'miletRelease',
            meta: {
              renderMode: 'ssr',
              seoKey: 'release',
              widePage: true,
              scrollPolicy: 'restore',
              interactionPreset: 'archive',
              showEchoProgress: true,
            },
            component: () => import('@/views/milet/ReleasesPage.vue'),
          },
          {
            path: 'interactive',
            name: 'miletEchoRoom',
            meta: {
              renderMode: 'csr',
              // 从模块页返回时回到原来的位置
              scrollPolicy: 'restore',
              interactionPreset: 'challenge',
              showEchoProgress: false,
            },
            component: () => import('@/views/milet/interactive/EchoRoomView.vue'),
          },
          {
            path: 'interactive/song-guess',
            name: 'miletSongGuess',
            meta: { renderMode: 'csr', interactionPreset: 'challenge', showEchoProgress: false },
            component: () => import('@/views/milet/interactive/SongGuessIntroView.vue'),
          },
          {
            path: 'interactive/song-guess/play/:challengeId',
            name: 'miletSongGuessPlay',
            meta: { renderMode: 'csr', interactionPreset: 'challenge', showEchoProgress: false },
            component: () => import('@/views/milet/interactive/SongGuessPlayView.vue'),
          },
          {
            path: 'interactive/song-guess/result/:challengeId',
            name: 'miletSongGuessResult',
            meta: { renderMode: 'csr', interactionPreset: 'challenge', showEchoProgress: false },
            component: () => import('@/views/milet/interactive/SongGuessResultView.vue'),
          },
          {
            path: 'interactive/wallpaper',
            name: 'miletWallpaper',
            meta: {
              renderMode: 'csr',
              widePage: true,
              interactionPreset: 'quiet',
              showEchoProgress: false,
            },
            component: () => import('@/views/milet/interactive/WallpaperStudioView.vue'),
          },
          {
            path: 'interactive/sticker',
            name: 'miletSticker',
            meta: {
              renderMode: 'csr',
              widePage: true,
              interactionPreset: 'quiet',
              showEchoProgress: false,
            },
            component: () => import('@/views/milet/interactive/StickerMakerView.vue'),
          },
          {
            path: 'interactive/pop-card',
            name: 'miletPopCard',
            meta: {
              renderMode: 'csr',
              widePage: true,
              interactionPreset: 'quiet',
              showEchoProgress: false,
            },
            component: () => import('@/views/milet/interactive/PopCardView.vue'),
          },
          {
            path: 'pilgrimage',
            name: 'miletPilgrimage',
            meta: {
              renderMode: 'ssr',
              seoKey: 'pilgrimage',
              widePage: true,
              scrollPolicy: 'manual',
              interactionPreset: 'map',
              showEchoProgress: false,
            },
            component: () => import('@/views/milet/MiletPilgrimageView.vue'),
          },
          {
            path: 'about',
            name: 'aboutMe',
            meta: {
              renderMode: 'ssg',
              seoKey: 'about',
              scrollPolicy: 'restore',
              interactionPreset: 'quiet',
              showEchoProgress: true,
            },
            component: () => import('@/views/AboutMeView.vue'),
          },
          {
            path: 'picalbum',
            name: 'picalbum',
            redirect: (to) => ({ name: 'miletPicAlbum', params: { lang: to.params.lang } }),
          },
        ],
      },
      {
        path: ':notFoundPath(.*)*',
        component: () => import('@/views/LayoutApp.vue'),
        children: [
          {
            path: '',
            name: 'notFound',
            meta: {
              renderMode: 'ssr',
              seoKey: 'notFound',
              interactionPreset: 'quiet',
              showEchoProgress: false,
            },
            component: () => import('@/views/NotFoundView.vue'),
          },
        ],
      },
    ],
  },
]
