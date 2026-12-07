export type MediaKind = 'reel' | 'video' | 'photo' | 'story' | 'carousel' | 'profile';

export type DownloadTab = 'all' | 'video' | 'story' | 'photo';

export interface ExtractedMediaItem {
  id: string;
  type: 'video' | 'photo';
  url: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  filename: string;
  qualityLabel: string;
}

export interface ExtractionResult {
  ok: boolean;
  sourceUrl: string;
  normalizedUrl: string;
  shortcode?: string;
  username?: string;
  kind: MediaKind;
  caption?: string;
  authorName?: string;
  authorHandle?: string;
  items: ExtractedMediaItem[];
  extractedVia: 'server-embed' | 'server-graphql' | 'server-og' | 'server-cobalt' | 'client-cobalt';
  extractedAt: string;
  errorCode?:
    | 'INVALID_URL'
    | 'UNSUPPORTED_HOST'
    | 'PRIVATE_OR_NOT_FOUND'
    | 'STORY_REQUIRES_SESSION'
    | 'RATE_LIMITED'
    | 'NETWORK_ERROR';
  errorMessage?: string;
  errorMessageMr?: string;
}

export interface HistoryEntry {
  id: string;
  sourceUrl: string;
  kind: MediaKind;
  authorHandle?: string;
  caption?: string;
  thumbnailUrl?: string;
  items: ExtractedMediaItem[];
  savedAt: string;
}
