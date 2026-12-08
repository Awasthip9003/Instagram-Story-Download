import type { ExtractedMediaItem, ExtractionResult, HistoryEntry, MediaKind } from '../types/instagram';

const HISTORY_STORAGE_KEY = 'instakosh_history_v1';
const COBALT_ENDPOINT_KEY = 'instakosh_cobalt_endpoint_v1';
const RENDER_BACKEND_KEY = 'instakosh_render_backend_v1';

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

export function getSavedRenderBackendUrl(): string {
  try {
    return localStorage.getItem(RENDER_BACKEND_KEY) || '';
  } catch {
    return '';
  }
}

export function saveRenderBackendUrl(url: string): void {
  try {
    const trimmed = url.trim().replace(/\/+$/, '');
    if (!trimmed) {
      localStorage.removeItem(RENDER_BACKEND_KEY);
    } else {
      localStorage.setItem(RENDER_BACKEND_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}

function getApiBaseUrl(): string {
  const saved = getSavedRenderBackendUrl();
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_BACKEND_URL
      ? String(import.meta.env.VITE_BACKEND_URL).trim()
      : '';
  const candidate = saved || envUrl;
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Ignore invalid URL
  }
  return '';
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

export function extractInstagramUrlFromText(rawText: string): string {
  const cleanedRaw = rawText.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (!cleanedRaw) return '';

  const match = cleanedRaw.match(
    /(?:https?:\/\/)?(?:www\.|m\.|web\.|l\.)?(?:instagram\.com|instagr\.am)\/[^\s<>"')]+/i
  );
  if (match) {
    let found = match[0].replace(/[.,!?;:]+$/, '');
    if (!/^https?:\/\//i.test(found)) {
      found = `https://${found}`;
    }
    try {
      const parsed = new URL(found);
      if (parsed.hostname.toLowerCase() === 'l.instagram.com') {
        const inner = parsed.searchParams.get('u');
        if (inner && /(?:instagram\.com|instagr\.am)/i.test(inner)) {
          return inner;
        }
      }
    } catch {
      // Ignore URL parse error
    }
    return found;
  }
  return cleanedRaw;
}

export function validateInstagramInputClient(rawInput: string): {
  valid: boolean;
  normalized?: string;
  kind?: MediaKind;
  errorMr?: string;
  errorEn?: string;
} {
  const trimmed = rawInput.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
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
    if (/^(www\.|m\.|web\.)?(instagram\.com|instagr\.am)\//i.test(candidate)) {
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
      host.includes('onrender.com') ||
      host.includes('github.io') ||
      host.includes('run.app')
    ) {
      return {
        valid: false,
        errorMr:
          'तुम्ही वेबसाइटचीच लिंक पेस्ट केली आहे! कृपया Instagram अ‍ॅपमधून Reel, Post किंवा Story ची लिंक कॉपी करून येथे पेस्ट करा.',
        errorEn:
          'It looks like you pasted this app URL. Please copy a Reel, Post, or Story link from Instagram and paste it here.',
      };
    }
    if (
      ![
        'instagram.com',
        'www.instagram.com',
        'm.instagram.com',
        'web.instagram.com',
        'instagr.am',
        'www.instagr.am',
      ].includes(host)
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
  const apiBase = getApiBaseUrl();

  // 1. Try configured Render.com backend or same-origin Express backend
  try {
    const res = await fetch(`${apiBase}/api/instagram/extract`, {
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
    // Likely static GitHub Pages without Render backend configured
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
    errorMessage: 'Could not reach the media server right now. Please try again in a moment.',
    errorMessageMr: 'सध्या सर्व्हरशी संपर्क होऊ शकला नाही. कृपया थोड्या वेळाने पुन्हा प्रयत्न करा.',
  };
}

export function buildProxyDownloadUrl(item: ExtractedMediaItem, via: ExtractionResult['extractedVia']): string {
  if (via === 'client-cobalt') {
    return item.url;
  }
  const apiBase = getApiBaseUrl();
  const params = new URLSearchParams({
    url: item.url,
    filename: item.filename,
  });
  return `${apiBase}/api/instagram/proxy-download?${params.toString()}`;
}

export function buildProxyPreviewUrl(url: string, filename: string, via: ExtractionResult['extractedVia']): string {
  if (via === 'client-cobalt') {
    return url;
  }
  const apiBase = getApiBaseUrl();
  const params = new URLSearchParams({
    url,
    filename,
    inline: '1',
  });
  return `${apiBase}/api/instagram/proxy-download?${params.toString()}`;
}
