import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COPY, type Language } from '../i18n/copy';
import {
  buildProxyDownloadUrl,
  buildProxyPreviewUrl,
  clearHistoryStorage,
  extractInstagramFromClient,
  extractInstagramUrlFromText,
  loadHistory,
  saveHistoryEntry,
} from '../services/instagramClient';
import type { DownloadTab, ExtractionResult, HistoryEntry } from '../types/instagram';

export interface ExtractorWorkspaceHandle {
  pasteAndFetch: () => Promise<void>;
  focusInput: () => void;
}

interface ExtractorWorkspaceProps {
  lang: Language;
  onNotify: (message: string) => void;
}

const SAMPLE_TEMPLATES: Record<DownloadTab, string> = {
  all: 'https://www.instagram.com/reel/DgmNDGEhBj2/',
  video: 'https://www.instagram.com/reel/DgmNDGEhBj2/',
  story: 'https://www.instagram.com/stories/instagram/3400000000000000000/',
  photo: 'https://www.instagram.com/p/C8xYzExample/',
};

export const ExtractorWorkspace = forwardRef<ExtractorWorkspaceHandle, ExtractorWorkspaceProps>(
  ({ lang, onNotify }, ref) => {
    const t = COPY[lang];
    const [activeTab, setActiveTab] = useState<DownloadTab>('all');
    const [urlInput, setUrlInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<ExtractionResult | null>(null);
    const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
    const [failedHistoryThumbs, setFailedHistoryThumbs] = useState<Record<string, boolean>>({});
    const [clipboardHelp, setClipboardHelp] = useState<string | null>(null);
    const localInputRef = useRef<HTMLInputElement | null>(null);
    const resultsRef = useRef<HTMLDivElement | null>(null);

    const runExtraction = async (targetUrl: string) => {
      if (loading || !targetUrl.trim()) return;
      setClipboardHelp(null);
      setLoading(true);
      setResult(null);
      setFailedImages({});

      try {
        const extracted = await extractInstagramFromClient(targetUrl);
        setResult(extracted);
        if (extracted.ok && extracted.items.length > 0) {
          setHistory(saveHistoryEntry(extracted));
          window.setTimeout(() => {
            resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }, 120);
        }
      } finally {
        setLoading(false);
      }
    };

    const handlePasteFromClipboard = async () => {
      setClipboardHelp(null);
      // Read clipboard synchronously inside user gesture first
      if (navigator.clipboard?.readText) {
        try {
          const text = await navigator.clipboard.readText();
          const cleaned = extractInstagramUrlFromText(text);
          if (cleaned) {
            setUrlInput(cleaned);
            onNotify(t.pastedToast);
            localInputRef.current?.focus();
            if (/instagram\.com|instagr\.am/i.test(cleaned)) {
              void runExtraction(cleaned);
            }
            return;
          }
          onNotify(t.clipboardEmpty);
          localInputRef.current?.focus();
          return;
        } catch {
          // Fall through to execCommand fallback below
        }
      }

      // Fallback for older browsers / restricted WebViews
      if (localInputRef.current) {
        localInputRef.current.focus();
        try {
          const pastedOk = document.execCommand('paste');
          if (pastedOk && localInputRef.current.value.trim()) {
            const cleaned = extractInstagramUrlFromText(localInputRef.current.value);
            setUrlInput(cleaned);
            onNotify(t.pastedToast);
            if (/instagram\.com|instagr\.am/i.test(cleaned)) {
              void runExtraction(cleaned);
            }
            return;
          }
        } catch {
          // Ignore legacy execCommand failure
        }
      }

      const inIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();
      const helpMsg = inIframe ? t.clipboardIframeHint : t.clipboardDenied;
      setClipboardHelp(helpMsg);
      onNotify(t.clipboardDenied);
      localInputRef.current?.focus();
      localInputRef.current?.select();
    };

    useImperativeHandle(ref, () => ({
      pasteAndFetch: handlePasteFromClipboard,
      focusInput: () => localInputRef.current?.focus(),
    }));

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const nextRaw = e.target.value;
      const prevLen = urlInput.length;
      setClipboardHelp(null);
      setUrlInput(nextRaw);

      // Detect bulk paste from mobile keyboard clipboard chip (Gboard / SwiftKey)
      if (nextRaw.length - prevLen >= 12) {
        const cleaned = extractInstagramUrlFromText(nextRaw);
        if (
          /^https?:\/\/(?:www\.|m\.)?(?:instagram\.com|instagr\.am)\/(?:reel|reels|p|tv|stories)\/[^/\s]+/i.test(
            cleaned
          )
        ) {
          setUrlInput(cleaned);
          void runExtraction(cleaned);
        }
      }
    };

    const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
      setClipboardHelp(null);
      const rawPasted = e.clipboardData.getData('text');
      const cleaned = extractInstagramUrlFromText(rawPasted);
      if (cleaned && /instagram\.com|instagr\.am/i.test(cleaned)) {
        e.preventDefault();
        setUrlInput(cleaned);
        onNotify(t.pastedToast);
        void runExtraction(cleaned);
      }
    };

    const handleExtract = async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      const cleaned = extractInstagramUrlFromText(urlInput);
      if (cleaned && cleaned !== urlInput) {
        setUrlInput(cleaned);
      }
      await runExtraction(cleaned || urlInput);
    };

    const handleCopyText = async (text: string, id: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedId(id);
        onNotify(t.copiedToast);
        setTimeout(() => {
          setCopiedId((prev) => (prev === id ? null : prev));
        }, 1800);
      } catch {
        onNotify(t.clipboardDenied);
      }
    };

    const handleLoadHistoryItem = (entry: HistoryEntry) => {
      setUrlInput(entry.sourceUrl);
      setResult({
        ok: true,
        sourceUrl: entry.sourceUrl,
        normalizedUrl: entry.sourceUrl,
        kind: entry.kind,
        authorHandle: entry.authorHandle,
        caption: entry.caption,
        items: entry.items,
        extractedVia: 'server-graphql',
        extractedAt: entry.savedAt,
      });
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
    };

    const filteredItems =
      result?.ok && result.items.length > 0
        ? result.items.filter((item) => {
            if (activeTab === 'video') return item.type === 'video';
            if (activeTab === 'photo') return item.type === 'photo';
            return true;
          })
        : [];

    const displayItems =
      filteredItems.length > 0 ? filteredItems : result?.ok ? result.items : [];

    return (
      <section id="downloader" className="py-8 sm:py-12 border-t border-zinc-200/80 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Centered Category Selector & Elevated Studio Input Container */}
          <div className="max-w-4xl mx-auto">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mb-4">
              <div
                role="tablist"
                aria-label="Instagram Media Type"
                className="inline-flex items-center gap-1 p-1 bg-zinc-100/90 rounded-xl border border-zinc-200/90 overflow-x-auto max-w-full"
              >
                {(
                  [
                    { key: 'all', Icon: Layers },
                    { key: 'video', Icon: Film },
                    { key: 'story', Icon: Clock },
                    { key: 'photo', Icon: ImageIcon },
                  ] as const
                ).map(({ key: tabKey, Icon }) => {
                  const active = activeTab === tabKey;
                  return (
                    <button
                      key={tabKey}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tabKey)}
                      className={`relative inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48] ${
                        active ? 'text-zinc-900' : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="instakosh-active-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 bg-white rounded-lg shadow-sm ring-1 ring-zinc-200/70"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1.5">
                        <Icon
                          className={`w-3.5 h-3.5 transition-colors ${
                            active ? 'text-[#E11D48]' : 'text-zinc-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{t.tabs[tabKey]}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Link Extraction Form */}
            <form onSubmit={handleExtract} className="space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch gap-3 p-2.5 bg-white border border-zinc-200 rounded-2xl shadow-[0_14px_40px_-14px_rgba(24,24,27,0.12)] focus-within:border-[#E11D48] focus-within:ring-4 focus-within:ring-rose-500/10 transition-all">
                <div className="flex-1 flex items-center gap-1.5 min-w-0 bg-zinc-50/80 rounded-xl px-2 py-1">
                  <input
                    ref={localInputRef}
                    type="url"
                    inputMode="url"
                    value={urlInput}
                    onChange={handleInputChange}
                    onPaste={handleInputPaste}
                    placeholder={t.placeholders[activeTab]}
                    aria-label="Instagram Link"
                    className="flex-1 min-h-[44px] px-2 bg-transparent text-zinc-900 placeholder:text-zinc-400 text-sm sm:text-base font-mono focus:outline-none min-w-0"
                  />
                  {urlInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setUrlInput('');
                        setResult(null);
                        setClipboardHelp(null);
                        localInputRef.current?.focus();
                      }}
                      aria-label={t.clearBtn}
                      className="p-2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-zinc-400 hover:text-zinc-700 rounded-md transition-colors shrink-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={handlePasteFromClipboard}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-zinc-800 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-100 hover:border-zinc-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5 text-[#E11D48]" aria-hidden="true" />
                    <span>{t.pasteBtn}</span>
                  </motion.button>
                </div>

                <motion.button
                  type="submit"
                  disabled={loading}
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  className="btn-shimmer inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] text-sm font-semibold text-white bg-gradient-to-r from-[#E11D48] to-[#DB2777] hover:from-[#BE123C] hover:to-[#BE185D] disabled:opacity-60 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-sm shadow-rose-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>{t.extracting}</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" aria-hidden="true" />
                      <span>{t.downloadAction}</span>
                    </>
                  )}
                </motion.button>
              </div>

              {clipboardHelp && (
                <p
                  role="status"
                  className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5"
                >
                  {clipboardHelp}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 px-1">
                <span>{t.sampleHint}</span>
                <button
                  type="button"
                  onClick={() => {
                    const sample = SAMPLE_TEMPLATES[activeTab];
                    setUrlInput(sample);
                    if (sample.includes('DgmNDGEhBj2')) {
                      void runExtraction(sample);
                    }
                  }}
                  className="font-mono text-zinc-700 hover:text-[#E11D48] underline underline-offset-2 cursor-pointer truncate max-w-xs sm:max-w-md"
                >
                  {SAMPLE_TEMPLATES[activeTab]}
                </button>
              </div>
            </form>

            {/* Error State */}
            <AnimatePresence>
              {result && !result.ok && (
                <motion.div
                  key="extract-error"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2 }}
                  role="alert"
                  className="mt-6 p-5 rounded-xl border border-rose-200 bg-rose-50/70 text-zinc-900"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-rose-800">
                      {lang === 'mr' ? 'मीडिया मिळू शकला नाही' : 'Extraction could not complete'}
                    </p>
                    <p className="text-sm text-zinc-700 leading-relaxed">
                      {lang === 'mr' ? result.errorMessageMr || result.errorMessage : result.errorMessage}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Extracted Results (preview + direct MP4 / JPG downloads) */}
          <AnimatePresence>
            {result && result.ok && displayItems.length > 0 && (
              <motion.div
                key="extract-results"
                ref={resultsRef}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="mt-8 pt-8 border-t border-zinc-200"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-zinc-900">
                      {t.resultsHeading}
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-zinc-500">
                      {result.authorHandle && (
                        <span className="font-medium text-zinc-800">{result.authorHandle}</span>
                      )}
                      {result.authorHandle && <span aria-hidden="true">·</span>}
                      <span className="uppercase font-mono">{result.kind}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {displayItems.length} {displayItems.length === 1 ? 'file' : 'files'}
                      </span>
                    </div>
                  </div>
                  {result.caption && (
                    <p className="text-sm text-zinc-600 max-w-xl line-clamp-2">{result.caption}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {displayItems.map((item, idx) => {
                    const downloadHref = buildProxyDownloadUrl(item, result.extractedVia);
                    const videoPreviewSrc =
                      item.type === 'video'
                        ? buildProxyPreviewUrl(item.url, item.filename, result.extractedVia)
                        : undefined;
                    const posterPreviewSrc = item.thumbnailUrl
                      ? buildProxyPreviewUrl(
                          item.thumbnailUrl,
                          item.filename.replace(/\.mp4$/i, '.jpg'),
                          result.extractedVia
                        )
                      : undefined;
                    const imgPreviewSrc =
                      item.type === 'photo'
                        ? buildProxyPreviewUrl(item.url, item.filename, result.extractedVia)
                        : posterPreviewSrc;
                    const imgBroken = failedImages[item.id];
                    const thumbDownloadHref = item.thumbnailUrl
                      ? buildProxyDownloadUrl(
                          {
                            ...item,
                            url: item.thumbnailUrl,
                            filename: item.filename.replace(/\.mp4$/i, '_cover.jpg'),
                          },
                          result.extractedVia
                        )
                      : undefined;

                    return (
                      <motion.article
                        key={item.id}
                        initial={{ opacity: 0, y: 14, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.25, delay: Math.min(idx * 0.06, 0.3) }}
                        whileHover={{ y: -4 }}
                        className="flex flex-col border border-zinc-200 rounded-2xl bg-white overflow-hidden shadow-xs hover:shadow-[0_16px_38px_-14px_rgba(24,24,27,0.16)] transition-shadow"
                      >
                        <div className="relative aspect-[9/16] max-h-[460px] bg-zinc-950 overflow-hidden">
                          {item.type === 'video' && videoPreviewSrc ? (
                            <video
                              key={videoPreviewSrc}
                              src={videoPreviewSrc}
                              poster={posterPreviewSrc}
                              controls
                              playsInline
                              preload="metadata"
                              className="w-full h-full object-contain bg-zinc-950"
                            />
                          ) : imgPreviewSrc && !imgBroken ? (
                            <img
                              src={imgPreviewSrc}
                              alt={item.filename}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                              }
                              className="w-full h-full object-cover bg-zinc-100"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-zinc-100 to-zinc-200 text-zinc-500">
                              <ImageIcon className="w-8 h-8 mb-2" />
                              <span className="text-xs font-mono break-all">{item.filename}</span>
                            </div>
                          )}
                        </div>

                        <div className="p-4 flex flex-col gap-2.5">
                          <div className="flex items-center justify-between text-xs text-zinc-500">
                            <span className="font-mono font-medium text-zinc-800">
                              {item.qualityLabel}
                            </span>
                            <span className="uppercase font-mono">{item.type}</span>
                          </div>

                          <motion.a
                            whileTap={{ scale: 0.98 }}
                            href={downloadHref}
                            download={item.filename}
                            className="btn-shimmer inline-flex items-center justify-center gap-2 w-full px-4 py-3 min-h-[44px] text-sm font-semibold text-white bg-gradient-to-r from-[#E11D48] to-[#DB2777] hover:from-[#BE123C] hover:to-[#BE185D] rounded-xl transition-all whitespace-nowrap shadow-xs"
                          >
                            <Download className="w-4 h-4" aria-hidden="true" />
                            <span>{item.type === 'video' ? t.downloadVideo : t.downloadPhoto}</span>
                          </motion.a>

                          {item.type === 'video' && thumbDownloadHref && (
                            <a
                              href={thumbDownloadHref}
                              download={item.filename.replace(/\.mp4$/i, '_cover.jpg')}
                              className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 min-h-[40px] text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-xl transition-colors whitespace-nowrap"
                            >
                              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.downloadThumb}</span>
                            </a>
                          )}

                          <div className="grid grid-cols-2 gap-2">
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.openOriginal}</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyText(item.url, item.id)}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {copiedId === item.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>{t.copyMediaUrl}</span>
                            </button>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Recent History */}
          <div className="mt-10 pt-8 border-t border-zinc-200">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-sm font-semibold text-zinc-900">{t.historyTitle}</h3>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory(clearHistoryStorage())}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.clearHistory}</span>
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="text-sm text-zinc-500">{t.emptyHistory}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {history.map((entry, idx) => (
                  <motion.button
                    key={entry.id}
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: Math.min(idx * 0.04, 0.2) }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleLoadHistoryItem(entry)}
                    className="flex items-center gap-3 p-3 text-left border border-zinc-200 rounded-xl bg-zinc-50/70 hover:bg-white hover:border-zinc-300 hover:shadow-sm transition-colors cursor-pointer min-w-0"
                  >
                    <div className="w-11 h-11 rounded-md bg-zinc-200 overflow-hidden shrink-0 flex items-center justify-center text-zinc-500">
                      {entry.thumbnailUrl && !failedHistoryThumbs[entry.id] ? (
                        <img
                          src={buildProxyPreviewUrl(
                            entry.thumbnailUrl,
                            'thumb.jpg',
                            'server-graphql'
                          )}
                          alt={entry.authorHandle || entry.kind}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedHistoryThumbs((prev) => ({ ...prev, [entry.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Film className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-zinc-900 truncate">
                        {entry.authorHandle || entry.sourceUrl}
                      </p>
                      <p className="text-xs text-zinc-500 font-mono truncate">
                        {entry.kind} · {entry.items.length} file
                      </p>
                    </div>
                  </motion.button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }
);

ExtractorWorkspace.displayName = 'ExtractorWorkspace';
