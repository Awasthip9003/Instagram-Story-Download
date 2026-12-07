import type { ExtractedMediaItem, ExtractionResult, MediaKind } from '../types/instagram.ts';

const ALLOWED_IG_HOSTS = new Set([
  'instagram.com',
  'www.instagram.com',
  'm.instagram.com',
  'instagr.am',
  'www.instagr.am',
]);

const ALLOWED_CDN_SUFFIXES = [
  '.cdninstagram.com',
  '.fbcdn.net',
  '.instagram.com',
];

const DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface ParsedInstagramTarget {
  normalizedUrl: string;
  kind: MediaKind;
  shortcode?: string;
  username?: string;
  storyId?: string;
}

function isIpv4OrPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  // Block raw IP literals (v4 or bracketed v6)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower) || lower.startsWith('[')) {
    return true;
  }
  return false;
}

export function isAllowedInstagramCdnUrl(rawUrl: string): { valid: boolean; parsed?: URL } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return { valid: false };
    }
    const host = parsed.hostname.toLowerCase();
    if (isIpv4OrPrivateHost(host)) {
      return { valid: false };
    }
    const allowed = ALLOWED_CDN_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix)
    );
    return allowed ? { valid: true, parsed } : { valid: false };
  } catch {
    return { valid: false };
  }
}

export function sanitizeDownloadFilename(rawName: string, fallbackExt: string): string {
  const cleaned = rawName
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 80);
  if (!cleaned) {
    return `instakosh_media.${fallbackExt}`;
  }
  if (!/\.(mp4|jpg|jpeg|webp|png)$/i.test(cleaned)) {
    return `${cleaned}.${fallbackExt}`;
  }
  return cleaned;
}

export function parseInstagramUrl(rawInput: string): {
  ok: boolean;
  target?: ParsedInstagramTarget;
  errorCode?: ExtractionResult['errorCode'];
  errorMessage?: string;
  errorMessageMr?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      errorCode: 'INVALID_URL',
      errorMessage: 'Please paste an Instagram post, reel, story, or profile link.',
      errorMessageMr: 'कृपया इंस्टाग्राम पोस्ट, रील, स्टोरी किंवा प्रोफाइलची लिंक पेस्ट करा.',
    };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^(www\.)?(instagram\.com|instagr\.am)\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else if (/^@?[a-zA-Z0-9._]{1,30}$/.test(candidate)) {
      const handle = candidate.replace(/^@/, '');
      return {
        ok: true,
        target: {
          normalizedUrl: `https://www.instagram.com/${handle}/`,
          kind: 'profile',
          username: handle,
        },
      };
    } else {
      return {
        ok: false,
        errorCode: 'INVALID_URL',
        errorMessage: 'Enter a valid Instagram URL (e.g. https://www.instagram.com/reel/...).',
        errorMessageMr: 'कृपया वैध इंस्टाग्राम लिंक टाका (उदा. https://www.instagram.com/reel/...).',
      };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      ok: false,
      errorCode: 'INVALID_URL',
      errorMessage: 'The pasted URL format is invalid.',
      errorMessageMr: 'पेस्ट केलेल्या लिंकचा फॉरमॅट चुकीचा आहे.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      ok: false,
      errorCode: 'UNSUPPORTED_HOST',
      errorMessage: 'Only http and https links are supported.',
      errorMessageMr: 'फक्त http आणि https लिंक वापरता येतात.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (isIpv4OrPrivateHost(host) || !ALLOWED_IG_HOSTS.has(host)) {
    return {
      ok: false,
      errorCode: 'UNSUPPORTED_HOST',
      errorMessage: 'Only official instagram.com or instagr.am links are supported.',
      errorMessageMr: 'फक्त अधिकृत instagram.com किंवा instagr.am लिंक सपोर्टेड आहेत.',
    };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length === 0) {
    return {
      ok: false,
      errorCode: 'INVALID_URL',
      errorMessage: 'Paste a specific Reel, Post, Story, or Profile link instead of the homepage.',
      errorMessageMr: 'होमपेजऐवजी रील, पोस्ट, स्टोरी किंवा प्रोफाइलची नेमकी लिंक पेस्ट करा.',
    };
  }

  // Handle /share/reel/... or /share/p/...
  const cleanSegments = segments[0] === 'share' ? segments.slice(1) : segments;
  const first = cleanSegments[0]?.toLowerCase();
  const second = cleanSegments[1];
  const third = cleanSegments[2];

  if ((first === 'reel' || first === 'reels') && second) {
    return {
      ok: true,
      target: {
        normalizedUrl: `https://www.instagram.com/reel/${second}/`,
        kind: 'reel',
        shortcode: second,
      },
    };
  }

  if (first === 'p' && second) {
    return {
      ok: true,
      target: {
        normalizedUrl: `https://www.instagram.com/p/${second}/`,
        kind: 'photo',
        shortcode: second,
      },
    };
  }

  if (first === 'tv' && second) {
    return {
      ok: true,
      target: {
        normalizedUrl: `https://www.instagram.com/tv/${second}/`,
        kind: 'video',
        shortcode: second,
      },
    };
  }

  if (first === 'stories' && second) {
    if (second.toLowerCase() === 'highlights' && third) {
      return {
        ok: true,
        target: {
          normalizedUrl: `https://www.instagram.com/stories/highlights/${third}/`,
          kind: 'story',
          storyId: third,
        },
      };
    }
    return {
      ok: true,
      target: {
        normalizedUrl: third
          ? `https://www.instagram.com/stories/${second}/${third}/`
          : `https://www.instagram.com/stories/${second}/`,
        kind: 'story',
        username: second,
        storyId: third,
      },
    };
  }

  // Username profile path /<username>/
  if (
    cleanSegments.length === 1 &&
    !['explore', 'accounts', 'direct', 'about', 'legal'].includes(first)
  ) {
    return {
      ok: true,
      target: {
        normalizedUrl: `https://www.instagram.com/${cleanSegments[0]}/`,
        kind: 'profile',
        username: cleanSegments[0],
      },
    };
  }

  return {
    ok: false,
    errorCode: 'INVALID_URL',
    errorMessage: 'Could not recognize this Instagram link type. Try a Reel, Post, or Story URL.',
    errorMessageMr: 'ही इंस्टाग्राम लिंक ओळखता आली नाही. कृपया Reel, Post किंवा Story ची लिंक वापरून पहा.',
  };
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\\u0026/g, '&')
    .replace(/\\\//g, '/');
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 12000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function buildCookieHeader(): Record<string, string> {
  const sessionCookie = process.env.IG_SESSION_COOKIE?.trim();
  if (!sessionCookie) return {};
  const cookieVal = sessionCookie.includes('sessionid=')
    ? sessionCookie
    : `sessionid=${sessionCookie}`;
  return { Cookie: cookieVal };
}

function extractMetaContent(html: string, property: string): string | undefined {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
      'i'
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
      'i'
    ),
  ];
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) {
      return decodeHtmlEntities(match[1]);
    }
  }
  return undefined;
}

function extractItemsFromMediaJson(
  media: Record<string, unknown>,
  shortcode: string
): { items: ExtractedMediaItem[]; username?: string; caption?: string; kind: MediaKind } {
  const items: ExtractedMediaItem[] = [];
  const owner = media.owner as Record<string, unknown> | undefined;
  const username = typeof owner?.username === 'string' ? owner.username : undefined;

  let caption: string | undefined;
  const captionEdges = (
    media.edge_media_to_caption as { edges?: Array<{ node?: { text?: string } }> } | undefined
  )?.edges;
  if (captionEdges?.[0]?.node?.text) {
    caption = captionEdges[0].node.text;
  }

  const sidecarEdges = (
    media.edge_sidecar_to_children as
      | { edges?: Array<{ node?: Record<string, unknown> }> }
      | undefined
  )?.edges;

  if (Array.isArray(sidecarEdges) && sidecarEdges.length > 0) {
    sidecarEdges.forEach((edge, idx) => {
      const node = edge.node;
      if (!node) return;
      const isVideo = Boolean(node.is_video && typeof node.video_url === 'string');
      const mediaUrl = isVideo
        ? String(node.video_url)
        : typeof node.display_url === 'string'
        ? node.display_url
        : undefined;
      if (!mediaUrl) return;
      items.push({
        id: `${shortcode}-${idx + 1}`,
        type: isVideo ? 'video' : 'photo',
        url: mediaUrl,
        thumbnailUrl: typeof node.display_url === 'string' ? node.display_url : undefined,
        filename: sanitizeDownloadFilename(
          `instakosh_${username || shortcode}_${idx + 1}`,
          isVideo ? 'mp4' : 'jpg'
        ),
        qualityLabel: isVideo ? 'HD MP4' : 'Original JPG',
      });
    });
    return { items, username, caption, kind: 'carousel' };
  }

  const isVideo = Boolean(media.is_video && typeof media.video_url === 'string');
  const url = isVideo
    ? String(media.video_url)
    : typeof media.display_url === 'string'
    ? media.display_url
    : undefined;

  if (url) {
    items.push({
      id: `${shortcode}-1`,
      type: isVideo ? 'video' : 'photo',
      url,
      thumbnailUrl: typeof media.display_url === 'string' ? media.display_url : undefined,
      filename: sanitizeDownloadFilename(
        `instakosh_${username || shortcode}`,
        isVideo ? 'mp4' : 'jpg'
      ),
      qualityLabel: isVideo ? 'HD MP4' : 'Original JPG',
    });
  }

  return {
    items,
    username,
    caption,
    kind: isVideo ? 'video' : 'photo',
  };
}

async function tryEmbedExtraction(
  target: ParsedInstagramTarget
): Promise<ExtractionResult | null> {
  if (!target.shortcode) return null;

  const embedUrl = `https://www.instagram.com/p/${encodeURIComponent(
    target.shortcode
  )}/embed/captioned/`;

  const response = await fetchWithTimeout(embedUrl, {
    headers: {
      'User-Agent': DESKTOP_USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      ...buildCookieHeader(),
    },
  });

  if (!response.ok) return null;
  const html = await response.text();

  // Check for embedded JSON payload (gql_data or shortcode_media)
  const gqlMatch = html.match(/"shortcode_media":(\{.*?\}),"extensions"/s);
  if (gqlMatch?.[1]) {
    try {
      const parsedMedia = JSON.parse(gqlMatch[1]) as Record<string, unknown>;
      const extracted = extractItemsFromMediaJson(parsedMedia, target.shortcode);
      if (extracted.items.length > 0) {
        return {
          ok: true,
          sourceUrl: target.normalizedUrl,
          normalizedUrl: target.normalizedUrl,
          shortcode: target.shortcode,
          username: extracted.username,
          authorHandle: extracted.username ? `@${extracted.username}` : undefined,
          caption: extracted.caption,
          kind: target.kind === 'reel' ? 'reel' : extracted.kind,
          items: extracted.items,
          extractedVia: 'server-embed',
          extractedAt: new Date().toISOString(),
        };
      }
    } catch {
      // Fall through to regex/DOM tag parsing
    }
  }

  const items: ExtractedMediaItem[] = [];
  const videoMatches = [...html.matchAll(/"video_url":"([^"]+)"/g)];
  const displayMatches = [...html.matchAll(/"display_url":"([^"]+)"/g)];
  const imgSrcMatch = html.match(/<img[^>]+class="[^"]*EmbeddedMediaImage[^"]*"[^>]+src="([^"]+)"/i);
  const videoSrcMatch = html.match(/<video[^>]+src="([^"]+)"/i);
  const usernameMatch = html.match(/class="UsernameText"[^>]*>([^<]+)</i);
  const captionMatch = html.match(/<div class="Caption"[^>]*>([\s\S]*?)<\/div>/i);

  const username = usernameMatch?.[1]?.trim();
  const thumb = displayMatches[0]?.[1]
    ? decodeHtmlEntities(displayMatches[0][1])
    : imgSrcMatch?.[1]
    ? decodeHtmlEntities(imgSrcMatch[1])
    : undefined;

  const seenUrls = new Set<string>();

  for (const m of videoMatches) {
    const url = decodeHtmlEntities(m[1]);
    if (!seenUrls.has(url) && isAllowedInstagramCdnUrl(url).valid) {
      seenUrls.add(url);
      items.push({
        id: `${target.shortcode}-v-${items.length + 1}`,
        type: 'video',
        url,
        thumbnailUrl: thumb,
        filename: sanitizeDownloadFilename(
          `instakosh_${username || target.shortcode}_${items.length + 1}`,
          'mp4'
        ),
        qualityLabel: 'HD MP4',
      });
    }
  }

  if (videoSrcMatch?.[1]) {
    const url = decodeHtmlEntities(videoSrcMatch[1]);
    if (!seenUrls.has(url) && isAllowedInstagramCdnUrl(url).valid) {
      seenUrls.add(url);
      items.push({
        id: `${target.shortcode}-vs-1`,
        type: 'video',
        url,
        thumbnailUrl: thumb,
        filename: sanitizeDownloadFilename(`instakosh_${username || target.shortcode}`, 'mp4'),
        qualityLabel: 'HD MP4',
      });
    }
  }

  if (items.length === 0 && thumb && isAllowedInstagramCdnUrl(thumb).valid) {
    items.push({
      id: `${target.shortcode}-p-1`,
      type: 'photo',
      url: thumb,
      thumbnailUrl: thumb,
      filename: sanitizeDownloadFilename(`instakosh_${username || target.shortcode}`, 'jpg'),
      qualityLabel: 'Original JPG',
    });
  }

  if (items.length === 0) return null;

  const cleanCaption = captionMatch?.[1]
    ? captionMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : undefined;

  return {
    ok: true,
    sourceUrl: target.normalizedUrl,
    normalizedUrl: target.normalizedUrl,
    shortcode: target.shortcode,
    username,
    authorHandle: username ? `@${username}` : undefined,
    caption: cleanCaption,
    kind: target.kind === 'reel' ? 'reel' : items[0].type === 'video' ? 'video' : 'photo',
    items,
    extractedVia: 'server-embed',
    extractedAt: new Date().toISOString(),
  };
}

async function tryOpenGraphExtraction(
  target: ParsedInstagramTarget
): Promise<ExtractionResult | null> {
  const response = await fetchWithTimeout(target.normalizedUrl, {
    headers: {
      'User-Agent': DESKTOP_USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      ...buildCookieHeader(),
    },
  });

  if (!response.ok) return null;
  const html = await response.text();

  const ogVideo =
    extractMetaContent(html, 'og:video:secure_url') || extractMetaContent(html, 'og:video');
  const ogImage = extractMetaContent(html, 'og:image');
  const ogTitle = extractMetaContent(html, 'og:title');
  const ogDesc = extractMetaContent(html, 'og:description');

  const items: ExtractedMediaItem[] = [];
  if (ogVideo && isAllowedInstagramCdnUrl(ogVideo).valid) {
    items.push({
      id: `${target.shortcode || target.username || 'media'}-1`,
      type: 'video',
      url: ogVideo,
      thumbnailUrl: ogImage,
      filename: sanitizeDownloadFilename(
        `instakosh_${target.shortcode || target.username || 'video'}`,
        'mp4'
      ),
      qualityLabel: 'HD MP4',
    });
  } else if (ogImage && isAllowedInstagramCdnUrl(ogImage).valid) {
    items.push({
      id: `${target.shortcode || target.username || 'media'}-1`,
      type: 'photo',
      url: ogImage,
      thumbnailUrl: ogImage,
      filename: sanitizeDownloadFilename(
        `instakosh_${target.shortcode || target.username || 'photo'}`,
        'jpg'
      ),
      qualityLabel: target.kind === 'profile' ? 'Profile Picture' : 'Original JPG',
    });
  }

  if (items.length === 0) return null;

  return {
    ok: true,
    sourceUrl: target.normalizedUrl,
    normalizedUrl: target.normalizedUrl,
    shortcode: target.shortcode,
    username: target.username,
    authorHandle: target.username ? `@${target.username}` : undefined,
    authorName: ogTitle,
    caption: ogDesc,
    kind: target.kind,
    items,
    extractedVia: 'server-og',
    extractedAt: new Date().toISOString(),
  };
}

async function tryGraphQlExtraction(
  target: ParsedInstagramTarget
): Promise<ExtractionResult | null> {
  if (!target.shortcode) return null;
  const variables = JSON.stringify({
    shortcode: target.shortcode,
    fetch_comment_count: 0,
    fetch_related_profile_media: false,
    parent_comment_count: 0,
    child_comment_count: 0,
    fetch_like_count: 0,
    fetch_tagged_user_count: null,
    fetch_preview_comment_count: 0,
    has_threaded_comments: false,
    hoisted_comment_id: null,
    hoisted_reply_id: null,
  });

  const url = `https://www.instagram.com/graphql/query/?query_hash=b3055c01b4b222b1a47dcaa8b5e34ef9&variables=${encodeURIComponent(
    variables
  )}`;

  const response = await fetchWithTimeout(url, {
    headers: {
      'User-Agent': DESKTOP_USER_AGENT,
      Accept: 'application/json',
      'X-IG-App-ID': '936619743392459',
      ...buildCookieHeader(),
    },
  });

  if (!response.ok) return null;
  const json = (await response.json()) as {
    data?: { shortcode_media?: Record<string, unknown> };
  };
  const media = json?.data?.shortcode_media;
  if (!media) return null;

  const extracted = extractItemsFromMediaJson(media, target.shortcode);
  if (extracted.items.length === 0) return null;

  return {
    ok: true,
    sourceUrl: target.normalizedUrl,
    normalizedUrl: target.normalizedUrl,
    shortcode: target.shortcode,
    username: extracted.username,
    authorHandle: extracted.username ? `@${extracted.username}` : undefined,
    caption: extracted.caption,
    kind: target.kind === 'reel' ? 'reel' : extracted.kind,
    items: extracted.items,
    extractedVia: 'server-graphql',
    extractedAt: new Date().toISOString(),
  };
}

async function tryServerCobaltFallback(
  target: ParsedInstagramTarget
): Promise<ExtractionResult | null> {
  const cobaltUrl = process.env.COBALT_API_URL?.trim();
  if (!cobaltUrl) return null;

  let endpoint: URL;
  try {
    endpoint = new URL(cobaltUrl);
    if (endpoint.protocol !== 'https:' && endpoint.protocol !== 'http:') {
      return null;
    }
  } catch {
    return null;
  }

  const response = await fetchWithTimeout(endpoint.toString(), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      url: target.normalizedUrl,
      videoQuality: '1080',
    }),
  });

  if (!response.ok) return null;
  const data = (await response.json()) as {
    status?: string;
    url?: string;
    picker?: Array<{ type?: string; url?: string; thumb?: string }>;
  };

  const items: ExtractedMediaItem[] = [];
  if (data.status === 'picker' && Array.isArray(data.picker)) {
    data.picker.forEach((entry, idx) => {
      if (!entry.url) return;
      const isVideo = entry.type === 'video';
      items.push({
        id: `cobalt-${idx + 1}`,
        type: isVideo ? 'video' : 'photo',
        url: entry.url,
        thumbnailUrl: entry.thumb,
        filename: sanitizeDownloadFilename(
          `instakosh_${target.shortcode || target.username || 'story'}_${idx + 1}`,
          isVideo ? 'mp4' : 'jpg'
        ),
        qualityLabel: isVideo ? 'HD MP4' : 'Original JPG',
      });
    });
  } else if (data.url) {
    const isPhoto = /\.(jpg|jpeg|png|webp)(\?|$)/i.test(data.url);
    items.push({
      id: 'cobalt-1',
      type: isPhoto ? 'photo' : 'video',
      url: data.url,
      filename: sanitizeDownloadFilename(
        `instakosh_${target.shortcode || target.username || 'media'}`,
        isPhoto ? 'jpg' : 'mp4'
      ),
      qualityLabel: isPhoto ? 'Original JPG' : 'HD MP4',
    });
  }

  if (items.length === 0) return null;

  return {
    ok: true,
    sourceUrl: target.normalizedUrl,
    normalizedUrl: target.normalizedUrl,
    shortcode: target.shortcode,
    username: target.username,
    authorHandle: target.username ? `@${target.username}` : undefined,
    kind: target.kind,
    items,
    extractedVia: 'server-cobalt',
    extractedAt: new Date().toISOString(),
  };
}

export async function extractInstagramMedia(rawUrl: string): Promise<ExtractionResult> {
  const parsed = parseInstagramUrl(rawUrl);
  if (!parsed.ok || !parsed.target) {
    return {
      ok: false,
      sourceUrl: rawUrl,
      normalizedUrl: rawUrl,
      kind: 'video',
      items: [],
      extractedVia: 'server-og',
      extractedAt: new Date().toISOString(),
      errorCode: parsed.errorCode || 'INVALID_URL',
      errorMessage: parsed.errorMessage,
      errorMessageMr: parsed.errorMessageMr,
    };
  }

  const target = parsed.target;

  try {
    // 1. Try Cobalt if configured on server
    const cobaltRes = await tryServerCobaltFallback(target).catch(() => null);
    if (cobaltRes) return cobaltRes;

    // 2. For Reels / Posts / IGTV, try Embed -> GraphQL -> OpenGraph
    if (target.shortcode) {
      const embedRes = await tryEmbedExtraction(target).catch(() => null);
      if (embedRes) return embedRes;

      const gqlRes = await tryGraphQlExtraction(target).catch(() => null);
      if (gqlRes) return gqlRes;
    }

    // 3. Try OpenGraph meta tags (works for public posts, profiles, and some stories when session cookie is set)
    const ogRes = await tryOpenGraphExtraction(target).catch(() => null);
    if (ogRes) return ogRes;

    // 4. Honest fallback explanation when Instagram blocks cloud IP or story requires login
    if (target.kind === 'story') {
      return {
        ok: false,
        sourceUrl: rawUrl,
        normalizedUrl: target.normalizedUrl,
        username: target.username,
        kind: 'story',
        items: [],
        extractedVia: 'server-og',
        extractedAt: new Date().toISOString(),
        errorCode: 'STORY_REQUIRES_SESSION',
        errorMessage:
          'Instagram Stories require an active session or an external Cobalt-compatible extractor API. Add IG_SESSION_COOKIE in .env or connect a Cobalt API endpoint in Settings.',
        errorMessageMr:
          'इंस्टाग्राम स्टोरी डाउनलोड करण्यासाठी लॉगिन सेशन (IG_SESSION_COOKIE) किंवा Cobalt API एंडपॉइंट आवश्यक आहे. Settings मध्ये तुमचा API एंडपॉइंट जोडा किंवा .env मध्ये सेशन सेट करा.',
      };
    }

    return {
      ok: false,
      sourceUrl: rawUrl,
      normalizedUrl: target.normalizedUrl,
      shortcode: target.shortcode,
      username: target.username,
      kind: target.kind,
      items: [],
      extractedVia: 'server-og',
      extractedAt: new Date().toISOString(),
      errorCode: 'PRIVATE_OR_NOT_FOUND',
      errorMessage:
        'Could not extract media from this link. The account may be private, deleted, or Instagram temporarily rate-limited this server IP. You can configure a Cobalt API endpoint in Settings.',
      errorMessageMr:
        'या लिंकवरून मीडिया मिळू शकला नाही. खाते प्रायव्हेट असू शकते किंवा इंस्टाग्रामने तात्पुरते सर्व्हर IP वर मर्यादा घातली आहे. तुम्ही Settings मध्ये Cobalt API जोडून प्रयत्न करू शकता.',
    };
  } catch {
    return {
      ok: false,
      sourceUrl: rawUrl,
      normalizedUrl: target.normalizedUrl,
      shortcode: target.shortcode,
      username: target.username,
      kind: target.kind,
      items: [],
      extractedVia: 'server-og',
      extractedAt: new Date().toISOString(),
      errorCode: 'NETWORK_ERROR',
      errorMessage: 'Network error while contacting Instagram. Please try again.',
      errorMessageMr: 'इंस्टाग्रामशी संपर्क साधताना नेटवर्क त्रुटी आली. कृपया पुन्हा प्रयत्न करा.',
    };
  }
}
