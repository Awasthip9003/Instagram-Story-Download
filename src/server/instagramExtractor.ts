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

const GOOGLEBOT_USER_AGENT =
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

const GOOGLEBOT_MOBILE_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

const APPLEBOT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)';

const CRAWLER_USER_AGENT =
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

const BINGBOT_USER_AGENT =
  'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)';

const DUCKDUCKBOT_USER_AGENT =
  'DuckDuckBot/1.0; (+http://duckduckgo.com/duckduckbot.html)';

const BOT_HTML_USER_AGENTS = [
  GOOGLEBOT_USER_AGENT,
  APPLEBOT_USER_AGENT,
  CRAWLER_USER_AGENT,
  BINGBOT_USER_AGENT,
] as const;

const TELEGRAM_BOT_USER_AGENT = 'TelegramBot (like TwitterBot)';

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
    if (
      (host === 'www.fxinstagram.com' || host === 'fxinstagram.com' || host === 'd.fxinstagram.com') &&
      (/^\/(?:video|image|grid)\//i.test(parsed.pathname) || /\.(?:mp4|jpg|jpeg|png|webp)$/i.test(parsed.pathname))
    ) {
      return { valid: true, parsed };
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

  // Support profile-scoped post/reel URLs: instagram.com/<username>/reel/<shortcode>/ or /<username>/p/<shortcode>/
  if (
    segments[0] !== 'share' &&
    second &&
    third &&
    ['reel', 'reels', 'p', 'tv'].includes(second.toLowerCase())
  ) {
    const mediaSeg = second.toLowerCase();
    if (mediaSeg === 'reel' || mediaSeg === 'reels') {
      return {
        ok: true,
        target: {
          normalizedUrl: `https://www.instagram.com/reel/${third}/`,
          kind: 'reel',
          shortcode: third,
          username: cleanSegments[0],
        },
      };
    }
    if (mediaSeg === 'tv') {
      return {
        ok: true,
        target: {
          normalizedUrl: `https://www.instagram.com/tv/${third}/`,
          kind: 'video',
          shortcode: third,
          username: cleanSegments[0],
        },
      };
    }
    return {
      ok: true,
      target: {
        normalizedUrl: `https://www.instagram.com/p/${third}/`,
        kind: 'photo',
        shortcode: third,
        username: cleanSegments[0],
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
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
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

interface PolarisMediaNode {
  code?: string;
  video_versions?: Array<{ url?: string; width?: number; height?: number; type?: number }>;
  image_versions2?: { candidates?: Array<{ url?: string; width?: number; height?: number }> };
  carousel_media?: PolarisMediaNode[];
  user?: { username?: string; full_name?: string };
  caption?: { text?: string };
}

function findPolarisMediaNodes(root: unknown, results: PolarisMediaNode[] = []): PolarisMediaNode[] {
  if (!root || typeof root !== 'object') return results;
  if (Array.isArray(root)) {
    for (const item of root) {
      findPolarisMediaNodes(item, results);
    }
    return results;
  }

  const obj = root as Record<string, unknown>;
  if (
    (Array.isArray(obj.video_versions) && obj.video_versions.length > 0) ||
    (Array.isArray(obj.carousel_media) && obj.carousel_media.length > 0) ||
    (obj.image_versions2 &&
      typeof obj.image_versions2 === 'object' &&
      Array.isArray((obj.image_versions2 as { candidates?: unknown[] }).candidates) &&
      typeof obj.code === 'string')
  ) {
    results.push(obj as unknown as PolarisMediaNode);
    return results;
  }

  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') {
      findPolarisMediaNodes(val, results);
    }
  }
  return results;
}

function pickBestCandidateUrl(
  candidates?: Array<{ url?: string; width?: number; height?: number }>
): { url?: string; width?: number; height?: number } {
  if (!Array.isArray(candidates) || candidates.length === 0) return {};
  const valid = candidates.filter((c) => typeof c.url === 'string' && isAllowedInstagramCdnUrl(c.url).valid);
  if (valid.length === 0) return {};
  valid.sort((a, b) => (b.width || 0) - (a.width || 0));
  return valid[0];
}

function shortcodeToMediaId(shortcode: string): string | null {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let id = 0n;
  for (const ch of shortcode) {
    const idx = alphabet.indexOf(ch);
    if (idx < 0) return null;
    id = id * 64n + BigInt(idx);
  }
  return id > 0n ? id.toString() : null;
}

async function resolveShareOrShortUrl(rawUrl: string): Promise<string> {
  const trimmed = rawUrl.trim();
  if (!trimmed) return rawUrl;

  let currentUrl: URL;
  try {
    currentUrl = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    return rawUrl;
  }

  const host = currentUrl.hostname.toLowerCase();
  const isSharePath = /^\/share\//i.test(currentUrl.pathname);
  const isShortHost = host === 'instagr.am' || host === 'www.instagr.am';
  if (!isSharePath && !isShortHost) {
    return rawUrl;
  }

  for (let hop = 0; hop < 5; hop++) {
    const hopHost = currentUrl.hostname.toLowerCase();
    if (isIpv4OrPrivateHost(hopHost) || !ALLOWED_IG_HOSTS.has(hopHost)) {
      break;
    }

    try {
      const res = await fetchWithTimeout(
        currentUrl.toString(),
        {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent': DESKTOP_USER_AGENT,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            ...buildCookieHeader(),
          },
        },
        7000
      );

      const location = res.headers.get('location');
      if (location && res.status >= 300 && res.status < 400) {
        const nextUrl = new URL(location, currentUrl);
        if (ALLOWED_IG_HOSTS.has(nextUrl.hostname.toLowerCase())) {
          currentUrl = nextUrl;
          if (!/^\/share\//i.test(currentUrl.pathname) && !currentUrl.pathname.startsWith('/accounts/login')) {
            return currentUrl.toString();
          }
          continue;
        }
        break;
      }

      if (res.ok) {
        const html = await res.text();
        const canonicalMatch =
          html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ||
          html.match(/<meta[^>]+property=["']og:url["'][^>]+content=["']([^"']+)["']/i);
        if (canonicalMatch?.[1]) {
          const decoded = decodeHtmlEntities(canonicalMatch[1]);
          const parsedCanonical = new URL(decoded, currentUrl);
          if (
            ALLOWED_IG_HOSTS.has(parsedCanonical.hostname.toLowerCase()) &&
            !/^\/share\//i.test(parsedCanonical.pathname)
          ) {
            return parsedCanonical.toString();
          }
        }
      }
      break;
    } catch {
      break;
    }
  }

  return currentUrl.toString();
}

function parsePolarisHtml(
  html: string,
  target: ParsedInstagramTarget
): ExtractionResult | null {
  const shortcode = target.shortcode || 'media';
  const jsonScripts = [...html.matchAll(/<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g)];
  const items: ExtractedMediaItem[] = [];
  const seenUrls = new Set<string>();
  let username: string | undefined = target.username;
  let authorName: string | undefined;
  let caption: string | undefined;
  let detectedKind: MediaKind = target.kind;

  for (const scriptMatch of jsonScripts) {
    const rawJson = scriptMatch[1];
    if (
      !rawJson.includes('video_versions') &&
      !rawJson.includes('image_versions2') &&
      !rawJson.includes('carousel_media')
    ) {
      continue;
    }

    try {
      const parsedJson = JSON.parse(rawJson);
      const nodes = findPolarisMediaNodes(parsedJson);
      if (nodes.length === 0) continue;

      const primaryNode = nodes.find((n) => n.code === shortcode) || nodes[0];
      if (!username && primaryNode.user?.username) username = primaryNode.user.username;
      if (!authorName && primaryNode.user?.full_name) authorName = primaryNode.user.full_name;
      if (!caption && primaryNode.caption?.text) caption = primaryNode.caption.text;

      if (Array.isArray(primaryNode.carousel_media) && primaryNode.carousel_media.length > 0) {
        detectedKind = 'carousel';
        primaryNode.carousel_media.forEach((slide, idx) => {
          const thumb = pickBestCandidateUrl(slide.image_versions2?.candidates);
          const vid = pickBestCandidateUrl(slide.video_versions);
          if (vid.url && !seenUrls.has(vid.url)) {
            seenUrls.add(vid.url);
            items.push({
              id: `${shortcode}-c-${idx + 1}`,
              type: 'video',
              url: vid.url,
              thumbnailUrl: thumb.url,
              width: vid.width,
              height: vid.height,
              filename: sanitizeDownloadFilename(
                `instakosh_${username || shortcode}_${idx + 1}`,
                'mp4'
              ),
              qualityLabel: vid.height ? `${vid.height}p MP4` : 'HD MP4',
            });
          } else if (thumb.url && !seenUrls.has(thumb.url)) {
            seenUrls.add(thumb.url);
            items.push({
              id: `${shortcode}-c-${idx + 1}`,
              type: 'photo',
              url: thumb.url,
              thumbnailUrl: thumb.url,
              width: thumb.width,
              height: thumb.height,
              filename: sanitizeDownloadFilename(
                `instakosh_${username || shortcode}_${idx + 1}`,
                'jpg'
              ),
              qualityLabel: thumb.width ? `${thumb.width}px JPG` : 'Original JPG',
            });
          }
        });
      } else {
        const thumb = pickBestCandidateUrl(primaryNode.image_versions2?.candidates);
        const vid = pickBestCandidateUrl(primaryNode.video_versions);
        if (vid.url && !seenUrls.has(vid.url)) {
          seenUrls.add(vid.url);
          detectedKind = target.kind === 'reel' ? 'reel' : 'video';
          items.push({
            id: `${shortcode}-v-1`,
            type: 'video',
            url: vid.url,
            thumbnailUrl: thumb.url,
            width: vid.width,
            height: vid.height,
            filename: sanitizeDownloadFilename(`instakosh_${username || shortcode}`, 'mp4'),
            qualityLabel: vid.height ? `${vid.height}p MP4` : 'HD MP4',
          });
        } else if (
          thumb.url &&
          !seenUrls.has(thumb.url) &&
          target.kind !== 'reel' &&
          target.kind !== 'video'
        ) {
          seenUrls.add(thumb.url);
          detectedKind = 'photo';
          items.push({
            id: `${shortcode}-p-1`,
            type: 'photo',
            url: thumb.url,
            thumbnailUrl: thumb.url,
            width: thumb.width,
            height: thumb.height,
            filename: sanitizeDownloadFilename(`instakosh_${username || shortcode}`, 'jpg'),
            qualityLabel: thumb.width ? `${thumb.width}px JPG` : 'Original JPG',
          });
        }
      }

      if (items.length > 0) break;
    } catch {
      // Continue scanning remaining script tags
    }
  }

  // Fallback inside the same HTML for og:video or escaped video_url
  if (items.length === 0) {
    const ogVideo =
      extractMetaContent(html, 'og:video:secure_url') || extractMetaContent(html, 'og:video');
    const ogImage = extractMetaContent(html, 'og:image');
    const videoUrlMatch = html.match(/"video_url":"([^"]+)"/);
    const candidateVideo = ogVideo || (videoUrlMatch?.[1] ? decodeHtmlEntities(videoUrlMatch[1]) : undefined);
    if (candidateVideo && isAllowedInstagramCdnUrl(candidateVideo).valid) {
      items.push({
        id: `${shortcode}-v-1`,
        type: 'video',
        url: candidateVideo,
        thumbnailUrl: ogImage && isAllowedInstagramCdnUrl(ogImage).valid ? ogImage : undefined,
        filename: sanitizeDownloadFilename(`instakosh_${username || shortcode}`, 'mp4'),
        qualityLabel: 'HD MP4',
      });
    }
  }

  if (items.length === 0) return null;

  return {
    ok: true,
    sourceUrl: target.normalizedUrl,
    normalizedUrl: target.normalizedUrl,
    shortcode: target.shortcode,
    username,
    authorName,
    authorHandle: username ? `@${username}` : undefined,
    caption,
    kind: detectedKind,
    items,
    extractedVia: 'server-graphql',
    extractedAt: new Date().toISOString(),
  };
}

async function tryBotHtmlPolarisExtraction(
  target: ParsedInstagramTarget
): Promise<ExtractionResult | null> {
  if (!target.shortcode) return null;

  const attemptFetch = async (pageUrl: string, ua: string): Promise<ExtractionResult | null> => {
    try {
      const response = await fetchWithTimeout(
        pageUrl,
        {
          headers: {
            'User-Agent': ua,
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            ...buildCookieHeader(),
          },
        },
        5500
      );
      if (!response.ok) return null;
      const html = await response.text();
      return parsePolarisHtml(html, target);
    } catch {
      return null;
    }
  };

  for (const ua of BOT_HTML_USER_AGENTS) {
    const res = await attemptFetch(target.normalizedUrl, ua);
    if (res) return res;
  }

  if (target.kind === 'reel' || target.kind === 'video') {
    const postUrl = `https://www.instagram.com/p/${encodeURIComponent(target.shortcode)}/`;
    for (const ua of [GOOGLEBOT_USER_AGENT, BINGBOT_USER_AGENT]) {
      const res = await attemptFetch(postUrl, ua);
      if (res) return res;
    }
  }

  return null;
}

async function tryAuthenticatedMediaInfoApi(
  target: ParsedInstagramTarget
): Promise<ExtractionResult | null> {
  if (!target.shortcode || !process.env.IG_SESSION_COOKIE?.trim()) return null;
  const mediaId = shortcodeToMediaId(target.shortcode);
  if (!mediaId) return null;

  const response = await fetchWithTimeout(
    `https://www.instagram.com/api/v1/media/${mediaId}/info/`,
    {
      headers: {
        'User-Agent': DESKTOP_USER_AGENT,
        Accept: 'application/json',
        'X-IG-App-ID': '936619743392459',
        ...buildCookieHeader(),
      },
    },
    9000
  );
  if (!response.ok) return null;
  const json = (await response.json()) as { items?: PolarisMediaNode[] };
  const primaryNode = json.items?.[0];
  if (!primaryNode) return null;

  const wrappedHtml = `<script type="application/json">${JSON.stringify(primaryNode)}</script>`;
  return parsePolarisHtml(wrappedHtml, target);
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

async function fetchAndParseEmbedUrl(
  embedUrl: string,
  target: ParsedInstagramTarget
): Promise<ExtractionResult | null> {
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
  const shortcode = target.shortcode || 'media';

  const gqlMatch = html.match(/"shortcode_media":(\{.*?\}),"extensions"/s);
  if (gqlMatch?.[1]) {
    try {
      const parsedMedia = JSON.parse(gqlMatch[1]) as Record<string, unknown>;
      const extracted = extractItemsFromMediaJson(parsedMedia, shortcode);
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
      // Fall through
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
        id: `${shortcode}-v-${items.length + 1}`,
        type: 'video',
        url,
        thumbnailUrl: thumb,
        filename: sanitizeDownloadFilename(
          `instakosh_${username || shortcode}_${items.length + 1}`,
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
        id: `${shortcode}-vs-1`,
        type: 'video',
        url,
        thumbnailUrl: thumb,
        filename: sanitizeDownloadFilename(`instakosh_${username || shortcode}`, 'mp4'),
        qualityLabel: 'HD MP4',
      });
    }
  }

  if (
    items.length === 0 &&
    thumb &&
    isAllowedInstagramCdnUrl(thumb).valid &&
    target.kind !== 'reel' &&
    target.kind !== 'video'
  ) {
    items.push({
      id: `${shortcode}-p-1`,
      type: 'photo',
      url: thumb,
      thumbnailUrl: thumb,
      filename: sanitizeDownloadFilename(`instakosh_${username || shortcode}`, 'jpg'),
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

async function tryEmbedExtraction(
  target: ParsedInstagramTarget
): Promise<ExtractionResult | null> {
  if (!target.shortcode) return null;
  const code = encodeURIComponent(target.shortcode);
  const candidates = [
    `https://www.instagram.com/p/${code}/embed/captioned/`,
    `https://www.instagram.com/reel/${code}/embed/captioned/`,
    `https://www.instagram.com/p/${code}/embed/`,
  ];

  for (const url of candidates) {
    const res = await fetchAndParseEmbedUrl(url, target).catch(() => null);
    if (res) return res;
  }
  return null;
}

async function tryOpenGraphExtraction(
  target: ParsedInstagramTarget,
  userAgent = DESKTOP_USER_AGENT
): Promise<ExtractionResult | null> {
  const response = await fetchWithTimeout(target.normalizedUrl, {
    headers: {
      'User-Agent': userAgent,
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
  } else if (
    ogImage &&
    isAllowedInstagramCdnUrl(ogImage).valid &&
    target.kind !== 'reel' &&
    target.kind !== 'video'
  ) {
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
  const rawCobalt = process.env.COBALT_API_URL?.trim();
  if (!rawCobalt) return null;

  const endpoints = rawCobalt
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);

  for (const cobaltUrl of endpoints) {
    let endpoint: URL;
    try {
      endpoint = new URL(cobaltUrl);
      if (endpoint.protocol !== 'https:' && endpoint.protocol !== 'http:') {
        continue;
      }
    } catch {
      continue;
    }

    try {
      const response = await fetchWithTimeout(
        endpoint.toString(),
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            url: target.normalizedUrl,
            videoQuality: '1080',
          }),
        },
        9000
      );

      if (!response.ok) continue;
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

      if (items.length > 0) {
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
    } catch {
      // Try next Cobalt endpoint
    }
  }

  return null;
}

async function tryFxInstagramFallback(
  target: ParsedInstagramTarget
): Promise<ExtractionResult | null> {
  if (!target.shortcode) return null;

  const code = encodeURIComponent(target.shortcode);
  const pathKind =
    target.kind === 'reel' ? 'reel' : target.kind === 'video' ? 'tv' : 'p';
  const fxUrl = `https://www.fxinstagram.com/${pathKind}/${code}/`;

  const response = await fetchWithTimeout(
    fxUrl,
    {
      headers: {
        'User-Agent': TELEGRAM_BOT_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    },
    8000
  );

  if (!response.ok) return null;
  const html = await response.text();

  const ogVideo =
    extractMetaContent(html, 'og:video:secure_url') ||
    extractMetaContent(html, 'og:video') ||
    extractMetaContent(html, 'twitter:player:stream');
  const ogImage = extractMetaContent(html, 'og:image');
  const ogTitle = extractMetaContent(html, 'og:title');
  const ogDesc = extractMetaContent(html, 'og:description');
  const widthStr = extractMetaContent(html, 'og:video:width');
  const heightStr = extractMetaContent(html, 'og:video:height');
  const width = widthStr ? Number.parseInt(widthStr, 10) || undefined : undefined;
  const height = heightStr ? Number.parseInt(heightStr, 10) || undefined : undefined;

  const handleMatch = ogTitle?.match(/\(@([a-zA-Z0-9._]+)\)/);
  const username = target.username || handleMatch?.[1];
  const authorName = ogTitle?.replace(/\s*\(@[a-zA-Z0-9._]+\)\s*$/, '').trim() || undefined;
  const safeThumb = ogImage && isAllowedInstagramCdnUrl(ogImage).valid ? ogImage : undefined;

  const items: ExtractedMediaItem[] = [];
  if (ogVideo && isAllowedInstagramCdnUrl(ogVideo).valid) {
    items.push({
      id: `${target.shortcode}-fx-1`,
      type: 'video',
      url: ogVideo,
      thumbnailUrl: safeThumb,
      width,
      height,
      filename: sanitizeDownloadFilename(`instakosh_${username || target.shortcode}`, 'mp4'),
      qualityLabel: height ? `${height}p MP4` : 'HD MP4',
    });
  } else if (safeThumb && target.kind !== 'reel' && target.kind !== 'video') {
    items.push({
      id: `${target.shortcode}-fx-1`,
      type: 'photo',
      url: safeThumb,
      thumbnailUrl: safeThumb,
      filename: sanitizeDownloadFilename(`instakosh_${username || target.shortcode}`, 'jpg'),
      qualityLabel: 'Original JPG',
    });
  }

  if (items.length === 0) return null;

  return {
    ok: true,
    sourceUrl: target.normalizedUrl,
    normalizedUrl: target.normalizedUrl,
    shortcode: target.shortcode,
    username,
    authorName,
    authorHandle: username ? `@${username}` : undefined,
    caption: ogDesc,
    kind: target.kind === 'reel' ? 'reel' : items[0].type === 'video' ? 'video' : 'photo',
    items,
    extractedVia: 'server-embed',
    extractedAt: new Date().toISOString(),
  };
}

export async function extractInstagramMedia(rawUrl: string): Promise<ExtractionResult> {
  const resolvedInput = await resolveShareOrShortUrl(rawUrl).catch(() => rawUrl);
  const parsed = parseInstagramUrl(resolvedInput);
  if (!parsed.ok || !parsed.target) {
    return {
      ok: false,
      sourceUrl: rawUrl,
      normalizedUrl: resolvedInput,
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
    const cobaltRes = await tryServerCobaltFallback(target).catch(() => null);
    if (cobaltRes) return cobaltRes;

    if (target.shortcode) {
      // 1. Authenticated media info API when IG_SESSION_COOKIE is set
      const authMediaRes = await tryAuthenticatedMediaInfoApi(target).catch(() => null);
      if (authMediaRes) return authMediaRes;

      // 2. Multi-crawler HTML Polaris JSON extraction (returns true progressive MP4 video_versions & carousels)
      const botHtmlRes = await tryBotHtmlPolarisExtraction(target).catch(() => null);
      if (botHtmlRes) return botHtmlRes;

      // 3. FXInstagram OpenGraph media fallback (reliable when cloud host IPs are rate-limited by Meta)
      const fxRes = await tryFxInstagramFallback(target).catch(() => null);
      if (fxRes) return fxRes;

      // 4. Embed captioned/standard HTML fallback
      const embedRes = await tryEmbedExtraction(target).catch(() => null);
      if (embedRes) return embedRes;

      // 5. Legacy GraphQL query fallback
      const gqlRes = await tryGraphQlExtraction(target).catch(() => null);
      if (gqlRes) return gqlRes;
    }

    const crawlerOgRes = await tryOpenGraphExtraction(target, CRAWLER_USER_AGENT).catch(() => null);
    if (crawlerOgRes) return crawlerOgRes;

    const ogRes = await tryOpenGraphExtraction(target, DESKTOP_USER_AGENT).catch(() => null);
    if (ogRes) return ogRes;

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
          'Instagram Stories require an active session or an external Cobalt-compatible extractor API.',
        errorMessageMr:
          'इंस्टाग्राम स्टोरी डाउनलोड करण्यासाठी खाते सार्वजनिक असावे लागते किंवा सर्व्हरवर IG_SESSION_COOKIE आवश्यक असते.',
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
        'Could not extract media from this link. The post may be private, deleted, or temporarily restricted.',
      errorMessageMr:
        'या लिंकवरून मीडिया मिळू शकला नाही. पोस्ट प्रायव्हेट असू शकते, हटवली गेली असेल किंवा तात्पुरती मर्यादा आली आहे.',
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
