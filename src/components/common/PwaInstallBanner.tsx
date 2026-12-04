import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { getTodayISO } from '../../lib/utils';
import { Button } from '../ui/primitives';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DAYS_KEY = 'yash_days_used';
const DISMISSED_KEY = 'yash_pwa_install_dismissed';

/**
 * Records unique active calendar days and surfaces a single, calm install prompt
 * once the user has used the app across >= 2 distinct days and the browser fires
 * `beforeinstallprompt`.
 */
export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let qualified = false;
    try {
      if (localStorage.getItem(DISMISSED_KEY) === '1') return;
      const today = getTodayISO();
      const raw = localStorage.getItem(DAYS_KEY);
      const days: string[] = raw ? JSON.parse(raw) : [];
      if (!days.includes(today)) {
        days.push(today);
        localStorage.setItem(DAYS_KEY, JSON.stringify(days.slice(-30)));
      }
      qualified = days.length >= 2;
    } catch {
      qualified = false;
    }

    if (!qualified) return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  if (!visible || !deferredPrompt) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    dismiss();
  };

  return (
    <div
      role="region"
      aria-label="Install Yashwanth Hub app"
      className="fixed bottom-20 lg:bottom-5 right-4 z-40 max-w-sm rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-4 flex items-center justify-between gap-3"
    >
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--hub-ink)]">Install Yashwanth Hub</p>
        <p className="text-xs text-[var(--hub-muted)]">Keep your field notebook offline on this device.</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <Button variant="primary" size="sm" onClick={handleInstall}>
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Install</span>
        </Button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          className="p-1.5 rounded-[var(--hub-radius-sm)] text-[var(--hub-muted)] hover:text-[var(--hub-ink)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
