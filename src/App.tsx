import React, { useRef, useState } from 'react';
import { Check, ClipboardPaste, Copy, Github, Globe } from 'lucide-react';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { ExtractorWorkspace } from './components/ExtractorWorkspace';
import { COPY, type Language } from './i18n/copy';

const HERO_IMAGE = '/src/assets/images/hero_media_studio_1796624731605.jpg';
const WORKFLOW_IMAGE = '/src/assets/images/feature_mobile_workflow_1796624731685.jpg';

const GIT_COMMANDS = `git init
git add .
git commit -m "Initial commit: InstaKosh by Awasthi Pradeep"
git branch -M main
git remote add origin https://github.com/<your-username>/instakosh.git
git push -u origin main`;

export function App() {
  const [lang, setLang] = useState<Language>('mr');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedGit, setCopiedGit] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [workflowImgFailed, setWorkflowImgFailed] = useState(false);
  const extractorInputRef = useRef<HTMLInputElement | null>(null);

  const t = COPY[lang];

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const handleTopCta = async () => {
    document.getElementById('downloader')?.scrollIntoView({ behavior: 'smooth' });
    try {
      const text = await navigator.clipboard.readText();
      if (text && extractorInputRef.current) {
        const nativeSetter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          'value'
        )?.set;
        nativeSetter?.call(extractorInputRef.current, text.trim());
        extractorInputRef.current.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } catch {
      // Clipboard access requires explicit focus; still focus input
    }
    window.setTimeout(() => extractorInputRef.current?.focus(), 250);
  };

  const handleCopyGitCommands = async () => {
    try {
      await navigator.clipboard.writeText(GIT_COMMANDS);
      setCopiedGit(true);
      showToast(t.copiedToast);
      window.setTimeout(() => setCopiedGit(false), 1800);
    } catch {
      showToast(t.clipboardDenied);
    }
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAFAFB] text-[#111827]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#FAFAFB]/95 backdrop-blur-sm border-b border-zinc-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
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
              href="#github-setup"
              className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.github}
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleTopCta}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E11D48]"
            >
              <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.topCta}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section className="py-12 lg:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* Left Column */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-8">
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="text-xs font-medium text-zinc-500">{t.heroKicker}</p>
                    <div
                      role="group"
                      aria-label="Language Switcher"
                      className="inline-flex items-center gap-1 p-1 bg-zinc-100 border border-zinc-200 rounded-lg"
                    >
                      <button
                        type="button"
                        onClick={() => setLang('mr')}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          lang === 'mr'
                            ? 'bg-white text-zinc-900 shadow-xs'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        मराठी
                      </button>
                      <button
                        type="button"
                        onClick={() => setLang('en')}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          lang === 'en'
                            ? 'bg-white text-zinc-900 shadow-xs'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        English
                      </button>
                    </div>
                  </div>

                  <h1
                    className="font-display font-bold tracking-tight text-zinc-900 leading-[1.12]"
                    style={{
                      fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                      textWrap: 'balance',
                    }}
                  >
                    {t.heroTitle}
                  </h1>

                  <p className="text-base sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
                    {t.heroSubtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <a
                    href="#downloader"
                    onClick={(e) => {
                      e.preventDefault();
                      handleTopCta();
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <span>{t.downloadAction}</span>
                  </a>
                  <a
                    href="#github-setup"
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Github className="w-4 h-4" aria-hidden="true" />
                    <span>{t.nav.github}</span>
                  </a>
                </div>
              </div>

              {/* Right Column: Hero Media Visual */}
              <div className="lg:col-span-5">
                <div className="relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE}
                      alt="InstaKosh creator studio workspace"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-zinc-100 to-zinc-200">
                      <Globe className="w-8 h-8 text-zinc-400 mb-2" />
                      <span className="font-display font-semibold text-zinc-700">InstaKosh</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Instagram Downloader Workspace */}
        <ExtractorWorkspace
          lang={lang}
          inputRef={extractorInputRef}
          onOpenSettings={() => setSettingsOpen(true)}
          onNotify={showToast}
        />

        {/* Core Capabilities Bento Grid */}
        <section id="features" className="py-16 border-t border-zinc-200 bg-[#FAFAFB]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-10">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900"
                style={{ textWrap: 'balance' }}
              >
                {t.featuresHeading}
              </h2>
              <p className="mt-2 text-base text-zinc-600">{t.featuresLead}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {t.features.map((feat, idx) => {
                const spanClass = idx === 0 || idx === 3 ? 'md:col-span-2' : 'md:col-span-1';
                return (
                  <article
                    key={feat.num}
                    className={`${spanClass} p-6 sm:p-8 rounded-xl bg-white border border-zinc-200 flex flex-col justify-between gap-6`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-mono text-xs text-zinc-500 tabular-nums">
                          {feat.num}
                        </span>
                        <span className="text-xs text-zinc-500">{feat.meta}</span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-zinc-900">
                        {feat.title}
                      </h3>
                      <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
                        {feat.desc}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How To Use */}
        <section id="how-to-use" className="py-16 border-t border-zinc-200 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-5">
                <div className="h-64 sm:h-80 lg:h-full min-h-[280px] rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100">
                  {!workflowImgFailed ? (
                    <img
                      src={WORKFLOW_IMAGE}
                      alt="Mobile and camera workflow for saving Instagram media"
                      referrerPolicy="no-referrer"
                      onError={() => setWorkflowImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-sm text-zinc-500">
                      InstaKosh Workflow
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col justify-center">
                <h2
                  className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 mb-8"
                  style={{ textWrap: 'balance' }}
                >
                  {t.howToHeading}
                </h2>

                <div className="divide-y divide-zinc-200 border-t border-b border-zinc-200">
                  {t.howToSteps.map((step) => (
                    <div key={step.num} className="py-5 flex items-start gap-5">
                      <span className="font-mono text-sm font-medium text-[#E11D48] tabular-nums pt-0.5 shrink-0">
                        {step.num}
                      </span>
                      <div className="space-y-1">
                        <h3 className="font-display text-base sm:text-lg font-semibold text-zinc-900">
                          {step.title}
                        </h3>
                        <p className="text-sm text-zinc-600 leading-relaxed">{step.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* GitHub Deployment Section */}
        <section id="github-setup" className="py-16 border-t border-zinc-200 bg-[#FAFAFB]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-6 space-y-6">
                <div>
                  <h2
                    className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900"
                    style={{ textWrap: 'balance' }}
                  >
                    {t.githubSectionHeading}
                  </h2>
                  <p className="mt-3 text-sm sm:text-base text-zinc-600 leading-relaxed">
                    {t.githubSectionSub}
                  </p>
                </div>

                <div className="space-y-5">
                  {t.githubSteps.map((gStep) => (
                    <div
                      key={gStep.title}
                      className="p-5 rounded-xl bg-white border border-zinc-200 space-y-1.5"
                    >
                      <h3 className="font-display text-base font-semibold text-zinc-900">
                        {gStep.title}
                      </h3>
                      <p className="text-sm text-zinc-600 leading-relaxed">{gStep.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-8 rounded-xl bg-zinc-900 text-zinc-100 border border-zinc-800">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="font-mono text-xs text-zinc-400">
                      GitHub CLI · .github/workflows/deploy.yml
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyGitCommands}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-900 bg-white hover:bg-zinc-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedGit ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{t.copyCommands}</span>
                    </button>
                  </div>

                  <pre className="p-4 rounded-lg bg-zinc-950 border border-zinc-800 text-xs sm:text-sm font-mono text-zinc-200 overflow-x-auto leading-relaxed">
                    <code>{GIT_COMMANDS}</code>
                  </pre>
                </div>

                <div className="mt-6 pt-5 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
                  <span>Developer: Awasthi Pradeep</span>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="text-white underline underline-offset-4 hover:text-rose-300 cursor-pointer"
                  >
                    {t.apiSettingsBtn}
                  </button>
                </div>
              </div>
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
            <a href="#github-setup" className="hover:text-zinc-900 whitespace-nowrap">
              {t.nav.github}
            </a>
          </div>
        </div>
      </footer>

      <ApiSettingsModal
        open={settingsOpen}
        lang={lang}
        onClose={() => setSettingsOpen(false)}
        onSaved={showToast}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-zinc-900 text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
