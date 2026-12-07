import React, { useState } from 'react';
import { X } from 'lucide-react';
import { COPY, type Language } from '../i18n/copy';
import { getSavedCobaltEndpoint, saveCobaltEndpoint } from '../services/instagramClient';

interface ApiSettingsModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  open,
  lang,
  onClose,
  onSaved,
}) => {
  const t = COPY[lang].settingsModal;
  const [endpoint, setEndpoint] = useState(() => getSavedCobaltEndpoint());

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveCobaltEndpoint(endpoint);
    onSaved(lang === 'mr' ? 'API सेटिंग्ज सेव्ह केल्या.' : 'API settings saved.');
    onClose();
  };

  const handleReset = () => {
    setEndpoint('');
    saveCobaltEndpoint('');
    onSaved(lang === 'mr' ? 'API सेटिंग्ज रीसेट केल्या.' : 'API settings reset.');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-settings-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white border border-zinc-200 p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-4">
          <h2 id="api-settings-title" className="font-display text-lg font-semibold text-zinc-900">
            {t.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-zinc-600 leading-relaxed mb-5">{t.subtitle}</p>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label
              htmlFor="cobalt-endpoint-input"
              className="block text-xs font-medium text-zinc-700 mb-1.5"
            >
              {t.label}
            </label>
            <input
              id="cobalt-endpoint-input"
              type="url"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder={t.placeholder}
              className="w-full px-3.5 py-2.5 text-sm font-mono text-zinc-900 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-900 focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-900 border border-zinc-200 rounded-lg transition-colors cursor-pointer"
            >
              {t.reset}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
            >
              {t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
