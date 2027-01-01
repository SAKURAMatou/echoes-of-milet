import type { RelatedArticleGroup } from './articleType'
import type { ExtraInformationGroup } from './extraInformation'
import type { Work } from './releaseType'
import type { TimelineMilestone, TimelineStage } from './timeline/timelineStages'

export interface GalleryImage {
  storage?: 'milet' | 'blog'
  img_type?: string
  access_route?: string
  link: string
  previewLink?: string
  prelink: string
  url_original?: string
  url_webp?: string
  w?: number
  h?: number
  weight?: number
  height?: number
  comment?: string
}

export interface GalleryAlbumDescription {
  lang: string
  title: string
  description: string
}

export interface GalleryAlbumMetadata {
  galleryId: string
  imgCount: number
  description: GalleryAlbumDescription[]
}

export interface GalleryPageData {
  album?: GalleryAlbumMetadata | null
  error?: string
  images: GalleryImage[]
  maxPage: number
}

export interface PublicNewsItem {
  id: number
  lang: 'zh-CN' | 'ja-JP' | 'en-US'
  title: string
  url: string
  publishDate: string
  summary: string
  coverImage: string
  sourceHost: string
  topic: string
}

export interface PublicNewsTopic {
  topic: string
  count: number
  sortOrder?: number
}

export interface NewsPageData {
  error?: string
  items: PublicNewsItem[]
  topics: PublicNewsTopic[]
  hasMore: boolean
}

export interface PublicTimelineItem {
  event_date: string
  timeline_title: string
  timeline_body: string
  link_url: string
  timeline_id?: number | string
  extraInfo?: ExtraInformationGroup
  articles?: RelatedArticleGroup
}

/** 时间线第一页，两种语言一起返回，切换语言时不用重新请求 */
export interface TimelinePageData {
  zh: PublicTimelineItem[]
  jp: PublicTimelineItem[]
  hasMore: boolean
  /** 服务端配置的阶段与配色，已经过校验；没有配置时为空，页面使用内置阶段 */
  stages?: TimelineStage[]
  /** 时间线没有写到的作品和演出，已经过校验 */
  milestones: TimelineMilestone[]
}

export interface ReleasePageData {
  error?: string
  items: Work[]
  total: number
}
