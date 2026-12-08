import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ClipboardPaste,
  Clock,
  Film,
  Globe,
  Images,
  ShieldCheck,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CustomCursor } from './components/CustomCursor';
import { DeveloperProfileModal } from './components/DeveloperProfileModal';
import { ExtractorWorkspace, type ExtractorWorkspaceHandle } from './components/ExtractorWorkspace';
import { HeroParticleCanvas } from './components/HeroParticleCanvas';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { COPY, type Language } from './i18n/copy';

const HERO_IMAGE = '/src/assets/images/hero_media_studio_1796624731605.jpg';
const STEP_IMAGES = [
  '/src/assets/images/step_copy_instagram_link_1796706662429.jpg',
  '/src/assets/images/step_paste_instakosh_box_1796706663114.jpg',
  '/src/assets/images/step_save_hd_gallery_1796706662836.jpg',
] as const;

const FEATURE_ICONS = [Film, Clock, Images, ShieldCheck] as const;

export function App() {
  const [lang, setLang] = useState<Language>('mr');
  const [toast, setToast] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedStepImgs, setFailedStepImgs] = useState<Record<number, boolean>>({});
  const [developerModalOpen, setDeveloperModalOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const extractorRef = useRef<ExtractorWorkspaceHandle | null>(null);

  const t = COPY[lang];

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const handleTopCta = async () => {
    await extractorRef.current?.pasteAndFetch();
    document.getElementById('downloader')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <MotionConfig reducedMotion="user">
      <CustomCursor />
      <div id="top" className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#111827]">
        {/* Animated Accent Hairline + Strict 3-Zone Top Bar */}
        <header className="sticky top-0 z-40 bg-[#FAF9F7]/90 backdrop-blur-md border-b border-zinc-200/80">
          <div
            aria-hidden="true"
            className="h-0.5 w-full bg-gradient-to-r from-[#E11D48] via-[#F97316] to-[#DB2777] animate-accent-bar"
          />
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
            <a
              href="#top"
              className="font-display text-xl font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 transition-opacity hover:opacity-80"
            >
              {t.brand}
            </a>

            <nav
              aria-label="Primary Navigation"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600"
            >
              <a
                href="#downloader"
                className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.nav.downloader}
              </a>
              <a
                href="#features"
                className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.nav.features}
              </a>
              <a
                href="#how-to-use"
                className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.nav.howToUse}
              </a>
              <a
                href="#faq"
                className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.nav.faq}
              </a>
              <button
                type="button"
                onClick={() => setDeveloperModalOpen(true)}
                className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.nav.developer}
              </button>
            </nav>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <PWAInstallButton
                lang={lang}
                variant="header"
                onInstalled={() => showToast(t.pwa.installedToast)}
              />
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setDeveloperModalOpen(true)}
                className="md:hidden px-3 py-2 min-h-[40px] text-xs font-medium text-zinc-700 hover:text-zinc-900 border border-zinc-200 bg-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.nav.developer}
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={handleTopCta}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
              >
                <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.topCta}</span>
              </motion.button>
            </div>
          </div>
        </header>

        <main className="flex-1">
          {/* Studio Hero Split with Particle Canvas & 3D Floating Card */}
          <section className="relative overflow-hidden py-7 sm:py-11 lg:py-16">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 studio-grid-bg opacity-55 [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_80%)]"
            />
            <HeroParticleCanvas />
            <motion.div
              aria-hidden="true"
              animate={{ x: [0, 22, 0], y: [0, -12, 0] }}
              transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[42rem] h-64 rounded-full bg-gradient-to-r from-rose-200/40 via-amber-100/35 to-pink-200/40 blur-3xl"
            />

            <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-stretch">
                {/* Left Column */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="lg:col-span-7 flex flex-col justify-between gap-5 lg:gap-8"
                >
                  <div className="space-y-3 sm:space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs font-medium text-zinc-600">{t.heroKicker}</p>
                      <div
                        role="group"
                        aria-label="Language Switcher"
                        className="inline-flex items-center gap-1 p-1 bg-white/90 border border-zinc-200 rounded-lg shadow-2xs"
                      >
                        <button
                          type="button"
                          onClick={() => setLang('mr')}
                          className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            lang === 'mr'
                              ? 'text-white'
                              : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                        >
                          {lang === 'mr' && (
                            <motion.span
                              layoutId="lang-pill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 bg-zinc-900 rounded-md"
                            />
                          )}
                          <span className="relative z-10">मराठी</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLang('en')}
                          className={`relative px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            lang === 'en'
                              ? 'text-white'
                              : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                        >
                          {lang === 'en' && (
                            <motion.span
                              layoutId="lang-pill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 bg-zinc-900 rounded-md"
                            />
                          )}
                          <span className="relative z-10">English</span>
                        </button>
                      </div>
                    </div>

                    <h1
                      className="hero-gradient-text font-display font-bold tracking-tight leading-[1.14]"
                      style={{
                        fontSize: 'clamp(1.85rem, 4.1vw, 3.55rem)',
                        textWrap: 'balance',
                      }}
                    >
                      {t.heroTitle}
                    </h1>

                    <p className="text-sm sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
                      {t.heroSubtitle}
                    </p>
                  </div>

                  <div className="hidden sm:flex flex-wrap items-center gap-4 pt-2">
                    <motion.a
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      href="#downloader"
                      onClick={(e) => {
                        e.preventDefault();
                        handleTopCta();
                      }}
                      className="btn-shimmer inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#E11D48] to-[#DB2777] hover:from-[#BE123C] hover:to-[#BE185D] rounded-xl transition-all whitespace-nowrap shadow-sm shadow-rose-500/20"
                    >
                      <span>{t.downloadAction}</span>
                    </motion.a>
                    <motion.a
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      href="#how-to-use"
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-xl transition-colors whitespace-nowrap"
                    >
                      <span>{t.nav.howToUse}</span>
                    </motion.a>
                    <PWAInstallButton
                      lang={lang}
                      variant="hero"
                      onInstalled={() => showToast(t.pwa.installedToast)}
                    />
                  </div>
                </motion.div>

                {/* Right Column: 3D Floating Hero Studio Frame + Orbital Ring (Desktop) */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.35, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="hidden lg:block lg:col-span-5 relative"
                >
                  <div
                    aria-hidden="true"
                    className="orbital-ring pointer-events-none absolute top-1/2 left-1/2 w-[23rem] h-[23rem] rounded-full border border-dashed border-rose-400/35"
                  />
                  <div className="hero-card-3d group relative h-full min-h-[300px] rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-900 shadow-[0_24px_60px_-20px_rgba(225,29,72,0.28)]">
                    {!heroImgFailed ? (
                      <img
                        src={HERO_IMAGE}
                        alt="InstaKosh creator studio workspace"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-zinc-900 to-zinc-800 text-white">
                        <Globe className="w-8 h-8 text-rose-400 mb-2" />
                        <span className="font-display font-semibold">InstaKosh</span>
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-zinc-950/90 via-zinc-950/45 to-transparent text-white">
                      <p className="font-mono text-xs text-zinc-200 tracking-tight transition-transform duration-300 group-hover:translate-x-1">
                        MP4 1080p · Original Audio · JPG Carousel
                      </p>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </section>

          {/* Interactive Instagram Downloader Workspace */}
          <ExtractorWorkspace
            ref={extractorRef}
            lang={lang}
            onNotify={showToast}
          />

          {/* Core Capabilities Bento Grid */}
          <section id="features" className="py-16 border-t border-zinc-200 bg-[#FAF9F7]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35 }}
                className="max-w-2xl mb-10"
              >
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900"
                  style={{ textWrap: 'balance' }}
                >
                  {t.featuresHeading}
                </h2>
                <p className="mt-2 text-base text-zinc-600">{t.featuresLead}</p>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {t.features.map((feat, idx) => {
                  const spanClass = idx === 0 || idx === 3 ? 'md:col-span-2' : 'md:col-span-1';
                  const isFeaturedDark = idx === 0;
                  const Icon = FEATURE_ICONS[idx] ?? Film;

                  return (
                    <motion.article
                      key={feat.num}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.32, delay: idx * 0.07 }}
                      whileHover={{ y: -4 }}
                      className={`group relative overflow-hidden ${spanClass} p-6 sm:p-8 rounded-2xl border flex flex-col justify-between gap-6 transition-shadow duration-200 ${
                        isFeaturedDark
                          ? 'bg-zinc-950 text-white border-zinc-800 shadow-[0_18px_40px_-20px_rgba(24,24,27,0.5)] hover:shadow-[0_24px_50px_-18px_rgba(225,29,72,0.28)]'
                          : 'bg-white text-zinc-900 border-zinc-200 hover:border-zinc-300 hover:shadow-[0_14px_32px_-16px_rgba(24,24,27,0.14)]'
                      }`}
                    >
                      {isFeaturedDark && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-rose-600/15 blur-3xl opacity-60 group-hover:opacity-100 transition-opacity duration-300"
                        />
                      )}
                      <div className="relative space-y-4">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <span
                              className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3 ${
                                isFeaturedDark
                                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-400'
                                  : 'bg-rose-50 border-rose-100 text-[#E11D48]'
                              }`}
                            >
                              <Icon className="w-5 h-5" aria-hidden="true" />
                            </span>
                            <span
                              className={`font-mono text-xs tabular-nums ${
                                isFeaturedDark ? 'text-zinc-400' : 'text-zinc-500'
                              }`}
                            >
                              {feat.num}
                            </span>
                          </div>
                          <span
                            className={`text-xs font-medium ${
                              isFeaturedDark ? 'text-zinc-400' : 'text-zinc-500'
                            }`}
                          >
                            {feat.meta}
                          </span>
                        </div>
                        <h3
                          className={`font-display text-xl font-semibold ${
                            isFeaturedDark ? 'text-white' : 'text-zinc-900'
                          }`}
                        >
                          {feat.title}
                        </h3>
                        <p
                          className={`text-sm sm:text-base leading-relaxed ${
                            isFeaturedDark ? 'text-zinc-300' : 'text-zinc-600'
                          }`}
                        >
                          {feat.desc}
                        </p>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Visual Step-by-Step How To Use Guide */}
          <section id="how-to-use" className="py-16 border-t border-zinc-200 bg-white">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.3 }}
                className="max-w-2xl mb-10"
              >
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900"
                  style={{ textWrap: 'balance' }}
                >
                  {t.howToHeading}
                </h2>
                <p className="mt-2 text-base text-zinc-600">{t.howToLead}</p>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {t.howToSteps.map((step, idx) => {
                  const stepImg = STEP_IMAGES[idx];
                  const imgBroken = failedStepImgs[idx];
                  return (
                    <motion.article
                      key={step.num}
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.3, delay: idx * 0.08 }}
                      whileHover={{ y: -4 }}
                      className="group rounded-2xl border border-zinc-200 bg-[#FAF9F7] overflow-hidden flex flex-col shadow-xs hover:border-zinc-300 hover:shadow-[0_16px_36px_-16px_rgba(24,24,27,0.14)] transition-all"
                    >
                      <div className="relative aspect-[4/3] bg-zinc-100 overflow-hidden border-b border-zinc-200">
                        {!imgBroken ? (
                          <img
                            src={stepImg}
                            alt={step.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedStepImgs((prev) => ({ ...prev, [idx]: true }))
                            }
                            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-zinc-100 to-zinc-200 text-zinc-500">
                            <span className="font-mono text-lg font-semibold text-[#E11D48]">
                              {step.num}
                            </span>
                            <span className="text-sm font-medium text-zinc-700 mt-1">
                              {step.title}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-5 sm:p-6 flex-1 flex flex-col gap-2.5 bg-white">
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-rose-50 border border-rose-100 font-mono text-xs font-semibold text-[#E11D48] tabular-nums shrink-0 transition-colors duration-200 group-hover:bg-[#E11D48] group-hover:text-white">
                            {step.num.replace('.', '')}
                          </span>
                          <h3 className="font-display text-base sm:text-lg font-semibold text-zinc-900">
                            {step.title}
                          </h3>
                        </div>
                        <p className="text-sm text-zinc-600 leading-relaxed">{step.desc}</p>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Interactive FAQ Accordion */}
          <section id="faq" className="py-16 border-t border-zinc-200 bg-[#FAF9F7]">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.3 }}
                className="mb-10"
              >
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900"
                  style={{ textWrap: 'balance' }}
                >
                  {t.faqHeading}
                </h2>
                <p className="mt-2 text-base text-zinc-600">{t.faqLead}</p>
              </motion.div>

              <div className="space-y-3">
                {t.faqs.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <motion.div
                      key={item.q}
                      initial={{ opacity: 0, y: 10 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.25, delay: idx * 0.05 }}
                      className="rounded-2xl bg-white border border-zinc-200 overflow-hidden transition-colors hover:border-zinc-300"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full px-5 py-4 min-h-[56px] flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
                      >
                        <span className="font-display text-sm sm:text-base font-semibold text-zinc-900">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#E11D48]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            key="faq-answer"
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.18 }}
                            className="px-5 pb-4 pt-0 text-sm text-zinc-600 leading-relaxed border-t border-zinc-100"
                          >
                            <p className="pt-3">{item.a}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </section>
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-zinc-200 bg-white py-10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-1">
              <a
                href="#top"
                className="font-display text-lg font-bold tracking-tight text-zinc-900"
              >
                {t.brand}
              </a>
              <p className="text-sm font-medium text-zinc-700">{t.footerCredit}</p>
              <p className="text-xs text-zinc-500">{t.footerNote}</p>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-zinc-600">
              <a href="#downloader" className="hover:text-zinc-900 whitespace-nowrap">
                {t.nav.downloader}
              </a>
              <a href="#features" className="hover:text-zinc-900 whitespace-nowrap">
                {t.nav.features}
              </a>
              <a href="#how-to-use" className="hover:text-zinc-900 whitespace-nowrap">
                {t.nav.howToUse}
              </a>
              <a href="#faq" className="hover:text-zinc-900 whitespace-nowrap">
                {t.nav.faq}
              </a>
              <button
                type="button"
                onClick={() => setDeveloperModalOpen(true)}
                className="hover:text-zinc-900 whitespace-nowrap cursor-pointer"
              >
                {t.nav.developer}
              </button>
            </div>
          </div>
        </footer>

        <DeveloperProfileModal
          open={developerModalOpen}
          lang={lang}
          onClose={() => setDeveloperModalOpen(false)}
          onNotify={showToast}
        />

        <OfflineIndicator lang={lang} />

        <AnimatePresence>
          {toast && (
            <motion.div
              key="toast-banner"
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              role="status"
              aria-live="polite"
              className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-medium shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default App;
