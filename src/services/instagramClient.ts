import type { ExtractedMediaItem, ExtractionResult, HistoryEntry, MediaKind } from '../types/instagram';

const HISTORY_STORAGE_KEY = 'instakosh_history_v1';
const COBALT_ENDPOINT_KEY = 'instakosh_cobalt_endpoint_v1';

export function getSavedCobaltEndpoint(): string {
  try {
    return localStorage.getItem(COBALT_ENDPOINT_KEY) || '';
  } catch {
    return '';
  }
}

export function saveCobaltEndpoint(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      localStorage.removeItem(COBALT_ENDPOINT_KEY);
    } else {
      localStorage.setItem(COBALT_ENDPOINT_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistoryEntry(result: ExtractionResult): HistoryEntry[] {
  if (!result.ok || result.items.length === 0) return loadHistory();
  const current = loadHistory();
  const newEntry: HistoryEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    sourceUrl: result.normalizedUrl,
    kind: result.kind,
    authorHandle: result.authorHandle,
    caption: result.caption,
    thumbnailUrl: result.items[0]?.thumbnailUrl || (result.items[0]?.type === 'photo' ? result.items[0]?.url : undefined),
    items: result.items,
    savedAt: result.extractedAt,
  };
  const deduped = current.filter((item) => item.sourceUrl !== newEntry.sourceUrl);
  const next = [newEntry, ...deduped].slice(0, 8);
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function clearHistoryStorage(): HistoryEntry[] {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return [];
}

export function validateInstagramInputClient(rawInput: string): {
  valid: boolean;
  normalized?: string;
  kind?: MediaKind;
  errorMr?: string;
  errorEn?: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      errorMr: 'कृपया इंस्टाग्राम लिंक किंवा युझरनेम पेस्ट करा.',
      errorEn: 'Please paste an Instagram link or username.',
    };
  }

  if (/^@?[a-zA-Z0-9._]{1,30}$/.test(trimmed)) {
    const handle = trimmed.replace(/^@/, '');
    return {
      valid: true,
      normalized: `https://www.instagram.com/${handle}/`,
      kind: 'profile',
    };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^(www\.)?(instagram\.com|instagr\.am)\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return {
        valid: false,
        errorMr: 'कृपया वैध instagram.com लिंक पेस्ट करा.',
        errorEn: 'Please paste a valid instagram.com URL.',
      };
    }
  }

  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (
      !['instagram.com', 'www.instagram.com', 'm.instagram.com', 'instagr.am', 'www.instagr.am'].includes(
        host
      )
    ) {
      return {
        valid: false,
        errorMr: 'फक्त अधिकृत instagram.com किंवा instagr.am लिंक सपोर्टेड आहेत.',
        errorEn: 'Only official instagram.com or instagr.am links are supported.',
      };
    }
    const path = parsed.pathname.toLowerCase();
    let kind: MediaKind = 'photo';
    if (path.includes('/reel')) kind = 'reel';
    else if (path.includes('/stories')) kind = 'story';
    else if (path.includes('/tv/')) kind = 'video';
    return { valid: true, normalized: parsed.toString(), kind };
  } catch {
    return {
      valid: false,
      errorMr: 'लिंकचा फॉरमॅट चुकीचा आहे.',
      errorEn: 'The URL format is invalid.',
    };
  }
}

async function extractViaClientCobalt(
  endpointUrl: string,
  targetUrl: string,
  kind: MediaKind
): Promise<ExtractionResult | null> {
  try {
    const parsedEndpoint = new URL(endpointUrl);
    if (parsedEndpoint.protocol !== 'https:' && parsedEndpoint.protocol !== 'http:') {
      return null;
    }

    const res = await fetch(parsedEndpoint.toString(), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: targetUrl,
        videoQuality: '1080',
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as {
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
          id: `client-cobalt-${idx + 1}`,
          type: isVideo ? 'video' : 'photo',
          url: entry.url,
          thumbnailUrl: entry.thumb,
          filename: `instakosh_${idx + 1}.${isVideo ? 'mp4' : 'jpg'}`,
          qualityLabel: isVideo ? 'HD MP4' : 'Original JPG',
        });
      });
    } else if (data.url) {
      const isPhoto = /\.(jpg|jpeg|png|webp)(\?|$)/i.test(data.url);
      items.push({
        id: 'client-cobalt-1',
        type: isPhoto ? 'photo' : 'video',
        url: data.url,
        filename: `instakosh_media.${isPhoto ? 'jpg' : 'mp4'}`,
        qualityLabel: isPhoto ? 'Original JPG' : 'HD MP4',
      });
    }

    if (items.length === 0) return null;

    return {
      ok: true,
      sourceUrl: targetUrl,
      normalizedUrl: targetUrl,
      kind,
      items,
      extractedVia: 'client-cobalt',
      extractedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function extractInstagramFromClient(rawUrl: string): Promise<ExtractionResult> {
  const clientCheck = validateInstagramInputClient(rawUrl);
  if (!clientCheck.valid || !clientCheck.normalized) {
    return {
      ok: false,
      sourceUrl: rawUrl,
      normalizedUrl: rawUrl,
      kind: 'video',
      items: [],
      extractedVia: 'server-og',
      extractedAt: new Date().toISOString(),
      errorCode: 'INVALID_URL',
      errorMessage: clientCheck.errorEn,
      errorMessageMr: clientCheck.errorMr,
    };
  }

  const customCobalt = getSavedCobaltEndpoint();

  // 1. Try built-in Express backend first (when running locally or on Node server)
  try {
    const res = await fetch('/api/instagram/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: rawUrl }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = (await res.json()) as ExtractionResult;
      if (data.ok) {
        return data;
      }
      // If server couldn't extract (e.g. story/rate-limit) and user configured a browser Cobalt API, try it!
      if (customCobalt) {
        const cobaltRes = await extractViaClientCobalt(
          customCobalt,
          clientCheck.normalized,
          clientCheck.kind || 'video'
        );
        if (cobaltRes) return cobaltRes;
      }
      return data;
    }
  } catch {
    // Likely static hosting (GitHub Pages) where /api/* does not exist
  }

  // 2. Static GitHub Pages fallback via user-configured Cobalt endpoint
  if (customCobalt) {
    const cobaltRes = await extractViaClientCobalt(
      customCobalt,
      clientCheck.normalized,
      clientCheck.kind || 'video'
    );
    if (cobaltRes) return cobaltRes;
  }

  return {
    ok: false,
    sourceUrl: rawUrl,
    normalizedUrl: clientCheck.normalized,
    kind: clientCheck.kind || 'video',
    items: [],
    extractedVia: 'client-cobalt',
    extractedAt: new Date().toISOString(),
    errorCode: 'NETWORK_ERROR',
    errorMessage:
      'Static GitHub Pages mode detected without a configured API endpoint. Open "GitHub / API Settings" to connect a Cobalt-compatible extractor API, or deploy the included Express server.',
    errorMessageMr:
      'सध्या वेबसाइट स्टॅटिक GitHub Pages मोडवर आहे आणि API एंडपॉइंट सेट नाही. कृपया "GitHub / API सेटिंग्ज" मध्ये तुमचा Cobalt API URL जोडा किंवा Node.js सर्व्हर वापरा.',
  };
}

export function buildProxyDownloadUrl(item: ExtractedMediaItem, via: ExtractionResult['extractedVia']): string {
  if (via === 'client-cobalt') {
    return item.url;
  }
  const params = new URLSearchParams({
    url: item.url,
    filename: item.filename,
  });
  return `/api/instagram/proxy-download?${params.toString()}`;
}
