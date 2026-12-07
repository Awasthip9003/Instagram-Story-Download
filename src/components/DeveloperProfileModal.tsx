import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Mail, User, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { COPY, type Language } from '../i18n/copy';

const DEVELOPER_PHOTO = '/assets/aistudio/IMG-20261207-WA0006_ea7ab5c4.jpg';
const DEVELOPER_EMAIL = 'awasthip9003@gmail.com';
const DEVELOPER_INSTAGRAM_HANDLE = 'awasthip1567';
const DEVELOPER_GITHUB_HANDLE = 'Awasthip9003';

interface DeveloperProfileModalProps {
  open: boolean;
  lang: Language;
  onClose: () => void;
  onNotify: (message: string) => void;
}

export function DeveloperProfileModal({
  open,
  lang,
  onClose,
  onNotify,
}: DeveloperProfileModalProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [emailCopied, setEmailCopied] = useState(false);

  const t = COPY[lang].developerProfile;

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(DEVELOPER_EMAIL);
      setEmailCopied(true);
      onNotify(t.emailCopied);
      window.setTimeout(() => setEmailCopied(false), 1800);
    } catch {
      onNotify(DEVELOPER_EMAIL);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="developer-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-zinc-950/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="developer-modal-title"
          onClick={onClose}
        >
          <motion.div
            key="developer-modal-card"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Studio Dark Header */}
            <div className="relative bg-zinc-950 text-white p-5 sm:p-6 overflow-hidden">
              <motion.div
                aria-hidden="true"
                animate={{ x: [0, 14, 0], y: [0, -8, 0] }}
                transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full bg-rose-600/25 blur-3xl"
              />
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <motion.div
                    whileHover={{ scale: 1.04 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                    className="w-18 h-18 sm:w-22 sm:h-22 rounded-xl overflow-hidden border border-white/15 bg-zinc-900 shadow-lg shrink-0"
                  >
                    {!imgFailed ? (
                      <img
                        src={DEVELOPER_PHOTO}
                        alt={t.name}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-zinc-900">
                        <User className="w-7 h-7 text-zinc-400" />
                      </div>
                    )}
                  </motion.div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-medium text-zinc-400">{t.kicker}</p>
                    <h2
                      id="developer-modal-title"
                      className="font-display text-lg sm:text-xl font-bold tracking-tight text-white leading-snug"
                    >
                      {t.name}
                    </h2>
                    <p className="text-xs sm:text-sm font-medium text-rose-400">{t.role}</p>
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileHover={{ rotate: 90 }}
                  whileTap={{ scale: 0.9 }}
                  transition={{ duration: 0.18 }}
                  onClick={onClose}
                  aria-label={t.closeLabel}
                  className="inline-flex items-center justify-center w-10 h-10 min-w-[44px] min-h-[44px] rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </motion.button>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 space-y-5 bg-white">
              <p className="text-sm text-zinc-600 leading-relaxed">{t.bio}</p>

              <div className="divide-y divide-zinc-200 border-t border-b border-zinc-200">
                {/* Email */}
                <div className="py-3.5 space-y-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-500">{t.emailLabel}</p>
                    <a
                      href={`mailto:${DEVELOPER_EMAIL}`}
                      className="font-mono text-sm font-medium text-zinc-900 hover:text-[#E11D48] transition-colors break-all"
                    >
                      {DEVELOPER_EMAIL}
                    </a>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <motion.a
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.97 }}
                      href={`mailto:${DEVELOPER_EMAIL}`}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.sendEmail}</span>
                    </motion.a>
                    <motion.button
                      type="button"
                      whileHover={{ y: -1 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={handleCopyEmail}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {emailCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{emailCopied ? t.emailCopied : t.copyEmail}</span>
                    </motion.button>
                  </div>
                </div>

                {/* Instagram */}
                <div className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-500">{t.instagramLabel}</p>
                    <a
                      href={`https://www.instagram.com/${DEVELOPER_INSTAGRAM_HANDLE}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-sm font-medium text-zinc-900 hover:text-[#E11D48] transition-colors"
                    >
                      @{DEVELOPER_INSTAGRAM_HANDLE}
                    </a>
                  </div>
                  <motion.a
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    href={`https://www.instagram.com/${DEVELOPER_INSTAGRAM_HANDLE}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-shimmer inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] text-xs font-semibold text-white bg-gradient-to-r from-[#E11D48] to-[#DB2777] hover:from-[#BE123C] hover:to-[#BE185D] rounded-lg transition-all whitespace-nowrap shrink-0 shadow-xs"
                  >
                    <span>{t.openProfile}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.a>
                </div>

                {/* GitHub */}
                <div className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-500">{t.githubLabel}</p>
                    <a
                      href={`https://github.com/${DEVELOPER_GITHUB_HANDLE}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-sm font-medium text-zinc-900 hover:text-[#E11D48] transition-colors"
                    >
                      github.com/{DEVELOPER_GITHUB_HANDLE}
                    </a>
                  </div>
                  <motion.a
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.97 }}
                    href={`https://github.com/${DEVELOPER_GITHUB_HANDLE}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{t.openProfile}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </motion.a>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
