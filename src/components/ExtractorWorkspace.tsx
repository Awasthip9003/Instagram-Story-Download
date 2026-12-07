import React, { useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { COPY, type Language } from '../i18n/copy';
import {
  buildProxyDownloadUrl,
  clearHistoryStorage,
  extractInstagramFromClient,
  loadHistory,
  saveHistoryEntry,
} from '../services/instagramClient';
import type { DownloadTab, ExtractionResult, HistoryEntry } from '../types/instagram';

interface ExtractorWorkspaceProps {
  lang: Language;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onOpenSettings: () => void;
  onNotify: (message: string) => void;
}

const SAMPLE_TEMPLATES: Record<DownloadTab, string> = {
  all: 'https://www.instagram.com/reel/C8xYzExample/',
  video: 'https://www.instagram.com/reel/C8xYzExample/',
  story: 'https://www.instagram.com/stories/instagram/3400000000000000000/',
  photo: 'https://www.instagram.com/p/C8xYzExample/',
};

export const ExtractorWorkspace: React.FC<ExtractorWorkspaceProps> = ({
  lang,
  inputRef,
  onOpenSettings,
  onNotify,
}) => {
  const t = COPY[lang];
  const [activeTab, setActiveTab] = useState<DownloadTab>('all');
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ExtractionResult | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrlInput(text.trim());
        inputRef.current?.focus();
      } else {
        inputRef.current?.focus();
      }
    } catch {
      onNotify(t.clipboardDenied);
      inputRef.current?.focus();
    }
  };

  const handleExtract = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (loading) return;

    setLoading(true);
    setResult(null);
    setFailedImages({});

    try {
      const extracted = await extractInstagramFromClient(urlInput);
      setResult(extracted);
      if (extracted.ok && extracted.items.length > 0) {
        setHistory(saveHistoryEntry(extracted));
      }
    } finally {
      setLoading(false);
    }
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
      extractedVia: 'server-embed',
      extractedAt: entry.savedAt,
    });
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
    <section id="downloader" className="py-12 border-t border-zinc-200 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Segmented Mode Bar + Settings Trigger */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div
            role="tablist"
            aria-label="Instagram Media Type"
            className="inline-flex items-center gap-1 p-1 bg-zinc-100 rounded-lg border border-zinc-200 overflow-x-auto max-w-full"
          >
            {(['all', 'video', 'story', 'photo'] as const).map((tabKey) => {
              const active = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tabKey)}
                  className={`px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48] ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {t.tabs[tabKey]}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
          >
            <Settings2 className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
            <span>{t.apiSettingsBtn}</span>
          </button>
        </div>

        {/* Link Extraction Form */}
        <form onSubmit={handleExtract} className="space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch gap-3 p-2 bg-zinc-50 border border-zinc-200 rounded-xl focus-within:border-zinc-900 focus-within:bg-white transition-colors">
            <div className="relative flex-1 flex items-center min-w-0">
              <input
                ref={inputRef}
                type="url"
                inputMode="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={t.placeholders[activeTab]}
                aria-label="Instagram Link"
                className="w-full h-11 px-3.5 pr-24 bg-transparent text-zinc-900 placeholder:text-zinc-400 text-sm sm:text-base font-mono focus:outline-none min-w-0"
              />
              <div className="absolute right-1.5 flex items-center gap-1">
                {urlInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setUrlInput('');
                      setResult(null);
                      inputRef.current?.focus();
                    }}
                    aria-label={t.clearBtn}
                    className="p-2 text-zinc-400 hover:text-zinc-700 rounded-md transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-md hover:bg-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.pasteBtn}</span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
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
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 px-1">
            <span>{t.sampleHint}</span>
            <button
              type="button"
              onClick={() => setUrlInput(SAMPLE_TEMPLATES[activeTab])}
              className="font-mono text-zinc-700 hover:text-[#E11D48] underline underline-offset-2 cursor-pointer truncate max-w-xs sm:max-w-md"
            >
              {SAMPLE_TEMPLATES[activeTab]}
            </button>
          </div>
        </form>

        {/* Error State */}
        {result && !result.ok && (
          <div
            role="alert"
            className="mt-6 p-5 rounded-xl border border-rose-200 bg-rose-50/70 text-zinc-900"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-rose-800">
                  {lang === 'mr' ? 'मीडिया मिळू शकला नाही' : 'Extraction could not complete'}
                </p>
                <p className="text-sm text-zinc-700 leading-relaxed">
                  {lang === 'mr' ? result.errorMessageMr || result.errorMessage : result.errorMessage}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-zinc-900 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start"
              >
                <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.apiSettingsBtn}</span>
              </button>
            </div>
          </div>
        )}

        {/* Extracted Results */}
        {result && result.ok && displayItems.length > 0 && (
          <div className="mt-8 pt-8 border-t border-zinc-200">
            <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-zinc-900">
                  {t.resultsHeading}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-zinc-500">
                  {result.authorHandle && <span className="font-medium text-zinc-800">{result.authorHandle}</span>}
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
              {displayItems.map((item) => {
                const downloadHref = buildProxyDownloadUrl(item, result.extractedVia);
                const imgSrc = item.type === 'photo' ? item.url : item.thumbnailUrl;
                const imgBroken = failedImages[item.id];

                return (
                  <article
                    key={item.id}
                    className="flex flex-col border border-zinc-200 rounded-xl bg-white overflow-hidden"
                  >
                    <div className="relative aspect-[4/5] bg-zinc-100 overflow-hidden">
                      {item.type === 'video' ? (
                        <video
                          src={item.url}
                          poster={item.thumbnailUrl}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover bg-zinc-950"
                        />
                      ) : imgSrc && !imgBroken ? (
                        <img
                          src={imgSrc}
                          alt={item.filename}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-zinc-100 to-zinc-200 text-zinc-500">
                          <ImageIcon className="w-8 h-8 mb-2" />
                          <span className="text-xs font-mono break-all">{item.filename}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 flex flex-col gap-3">
                      <div className="flex items-center justify-between text-xs text-zinc-500">
                        <span className="font-mono text-zinc-700">{item.qualityLabel}</span>
                        <span className="uppercase font-mono">{item.type}</span>
                      </div>

                      <div className="flex flex-col gap-2">
                        <a
                          href={downloadHref}
                          download={item.filename}
                          className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                          <span>{t.downloadFile}</span>
                        </a>

                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t.openOriginal}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyText(item.url, item.id)}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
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
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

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
              {history.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => handleLoadHistoryItem(entry)}
                  className="flex items-center gap-3 p-3 text-left border border-zinc-200 rounded-lg bg-zinc-50/70 hover:bg-white hover:border-zinc-300 transition-colors cursor-pointer min-w-0"
                >
                  <div className="w-11 h-11 rounded-md bg-zinc-200 overflow-hidden shrink-0 flex items-center justify-center text-zinc-500">
                    {entry.thumbnailUrl ? (
                      <img
                        src={entry.thumbnailUrl}
                        alt={entry.authorHandle || entry.kind}
                        referrerPolicy="no-referrer"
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
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
