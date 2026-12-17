import React, { useState, useEffect } from 'react';
import { Download, X, Share2, PlusSquare, Smartphone, Laptop } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallPwaBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installed, setInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      document.referrer.includes('android-app://')
    );
  });

  // Device detection
  const [deviceInfo] = useState<{
    isIOS: boolean;
    isAndroid: boolean;
    isDesktop: boolean;
    browserName: string;
  }>(() => {
    if (typeof window === 'undefined') {
      return { isIOS: false, isAndroid: false, isDesktop: true, browserName: 'browser' };
    }
    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(ua);
    const isAndroidDevice = /android/.test(ua);
    const isDesktopDevice = !isIOSDevice && !isAndroidDevice;

    let browser = 'Browser';
    if (/edg/.test(ua)) browser = 'Edge';
    else if (/chrome|crios/.test(ua)) browser = 'Chrome';
    else if (/firefox|fxios/.test(ua)) browser = 'Firefox';
    else if (/safari/.test(ua)) browser = 'Safari';

    return {
      isIOS: isIOSDevice,
      isAndroid: isAndroidDevice,
      isDesktop: isDesktopDevice,
      browserName: browser,
    };
  });

  useEffect(() => {
    if (typeof window === 'undefined' || installed) return;

    // Capture native PWA install prompt
    const promptHandler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', promptHandler);

    // Track app installed event
    const installedHandler = () => {
      setInstalled(true);
      setShowGuideModal(false);
    };
    window.addEventListener('appinstalled', installedHandler);

    // Custom event to trigger install popup from header/settings
    const openInstallHandler = () => {
      setShowGuideModal(true);
    };
    window.addEventListener('open-install-pwa', openInstallHandler);


    return () => {
      window.removeEventListener('beforeinstallprompt', promptHandler);
      window.removeEventListener('appinstalled', installedHandler);
      window.removeEventListener('open-install-pwa', openInstallHandler);
    };
  }, [installed]);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setInstalled(true);
          setShowGuideModal(false);
        }
        setDeferredPrompt(null);
        return;
      } catch (err) {
        console.warn('Native install prompt failed, opening guide:', err);
      }
    }

    // If native prompt is not available or device is iOS/desktop Safari/Firefox, show tailored visual guide
    setShowGuideModal(true);
  };

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowGuideModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuideModal]);

  if (installed) return null;

  return (
    <>
      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-[#252b28]/40 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowGuideModal(false);
          }}
        >
          <div className="bg-white border border-[#dfe6e0] rounded-3xl p-6 max-w-md w-full space-y-4 shadow-[0_24px_64px_rgba(37,43,40,0.2)]">
            <div className="flex items-center justify-between pb-3 border-b border-[#e8ede8]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#e9f0eb] border border-[#cad9cf] flex items-center justify-center text-[#4b6b5b]">
                  {deviceInfo.isDesktop ? <Laptop className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
                </div>
                <div>
                  <h3 id="install-title" className="text-base font-bold text-[#252b28]">Install VocaTask</h3>
                  <p className="text-xs text-[#636e68]">
                    {deviceInfo.isIOS ? 'iPhone & iPad (Safari)' : deviceInfo.isAndroid ? 'Android Device' : `${deviceInfo.browserName} on Desktop`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install guide"
                className="p-2 rounded-full border border-[#dfe6e0] bg-white text-[#636e68] hover:text-[#252b28] hover:bg-[#f7f8f5] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#636e68] leading-relaxed">
              Install VocaTask onto your device for offline access, instant microphone capture, and a distraction-free window.
            </p>

            {deferredPrompt && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="w-full py-2.5 rounded-xl bg-[#4b6b5b] hover:bg-[#395747] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <Download className="w-4 h-4" /> Install VocaTask
              </button>
            )}

            {deviceInfo.isIOS && (
              <div className="space-y-3 bg-[#f7f8f5] p-4 rounded-2xl border border-[#dfe6e0] text-xs">
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#e9f0eb] text-[#395747] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
                  <p className="text-[#252b28]">
                    Tap <strong className="inline-flex items-center gap-1 mx-1 px-1.5 py-0.5 rounded bg-white border border-[#dfe6e0]"><Share2 className="w-3 h-3 text-[#4b6b5b]" /> Share</strong> at the bottom of Safari.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#e9f0eb] text-[#395747] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
                  <p className="text-[#252b28]">
                    Scroll down and tap <strong className="inline-flex items-center gap-1 mx-1 px-1.5 py-0.5 rounded bg-white border border-[#dfe6e0]"><PlusSquare className="w-3 h-3 text-[#4b6b5b]" /> Add to Home Screen</strong>.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#e9f0eb] text-[#395747] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">3</span>
                  <p className="text-[#252b28]">Tap <strong>Add</strong> in the top-right corner.</p>
                </div>
              </div>
            )}

            {deviceInfo.isAndroid && (
              <div className="space-y-3 bg-[#f7f8f5] p-4 rounded-2xl border border-[#dfe6e0] text-xs">
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#e9f0eb] text-[#395747] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
                  <p className="text-[#252b28]">Tap the <strong>menu (⋮)</strong> in the top-right corner of Chrome.</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#e9f0eb] text-[#395747] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
                  <p className="text-[#252b28]">
                    Select <strong className="inline-flex items-center gap-1 mx-1 px-1.5 py-0.5 rounded bg-white border border-[#dfe6e0]"><Download className="w-3 h-3 text-[#4b6b5b]" /> Install app</strong> or <strong>Add to Home screen</strong>.
                  </p>
                </div>
              </div>
            )}

            {deviceInfo.isDesktop && (
              <div className="space-y-3 bg-[#f7f8f5] p-4 rounded-2xl border border-[#dfe6e0] text-xs">
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#e9f0eb] text-[#395747] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
                  <p className="text-[#252b28]">Look at the right side of your browser’s address bar.</p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#e9f0eb] text-[#395747] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
                  <p className="text-[#252b28]">
                    Click <strong className="inline-flex items-center gap-1 mx-1 px-1.5 py-0.5 rounded bg-white border border-[#dfe6e0]"><Download className="w-3 h-3 text-[#4b6b5b]" /> Install VocaTask</strong>, or open menu (⋮) → <strong>Install VocaTask</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl border border-[#dfe6e0] bg-[#f7f8f5] hover:bg-[#e9f0eb] text-[#252b28] font-semibold text-xs transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
};
