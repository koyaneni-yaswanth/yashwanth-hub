import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Sun,
  Moon,
  Cloud,
  RefreshCw,
  WifiOff,
  Menu,
  Bell,
  Search,
  Plus,
  UserCheck,
  LogIn,
  AlertTriangle,
  Compass,
  Crosshair,
  ChevronDown,
} from 'lucide-react';
import { db } from '../../db';
import { TurbineLogo } from '../common/TurbineLogo';
import { useTheme } from '../../context/ThemeContext';
import { useSync } from '../../context/SyncContext';
import { useFocusMode } from '../../context/FocusModeContext';
import { CORE_NAV_ITEMS } from '../../lib/hubArchitecture';
import { SupabaseAuthService, type AuthState } from '../../services/auth/supabaseAuthService';
import type { Area, NavigationTab } from '../../types';

interface HeaderProps {
  currentTab?: NavigationTab;
  currentArea: string;
  onAreaChange: (area: string) => void;
  areas: Area[];
  onOpenMobileMenu: () => void;
  onOpenCommandPalette: () => void;
  onOpenQuickCapture?: () => void;
  onOpenSyncModal?: () => void;
  onNavigate: (tab: NavigationTab) => void;
  turbineDuration?: number;
  hudMode?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  currentArea,
  onAreaChange,
  areas,
  onOpenMobileMenu,
  onOpenCommandPalette,
  onOpenQuickCapture,
  onOpenSyncModal,
  onNavigate,
  turbineDuration = 8,
  hudMode = false,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const { status, queueCount, failedCount, signedIn, statusMessage, syncNow } = useSync();
  const focus = useFocusMode();
  const [authState, setAuthState] = React.useState<AuthState>(() => SupabaseAuthService.getState());
  const [openDropdownId, setOpenDropdownId] = React.useState<string | null>(null);
  const navRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    return SupabaseAuthService.subscribe(setAuthState);
  }, []);

  React.useEffect(() => {
    setOpenDropdownId(null);
  }, [currentTab]);

  React.useEffect(() => {
    if (!openDropdownId) return;
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdownId(null);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [openDropdownId]);

  // Soft shadow under the header once content scrolls beneath it.
  const [isScrolled, setIsScrolled] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const unreadNotifs =
    useLiveQuery(() => db.notifications.filter((n) => !n.read).toArray(), []) || [];

  const todayStr = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date());

  const getSyncDot = () => {
    if (status === 'syncing') {
      return {
        icon: <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-800 dark:text-amber-300" />,
        title: 'Syncing workspace...',
        label: 'Syncing',
      };
    }
    if (status === 'offline') {
      return {
        icon: <WifiOff className="w-3.5 h-3.5 text-red-700 dark:text-red-300" />,
        title: queueCount > 0 ? `Offline — ${queueCount} change(s) saved locally, will sync when online` : 'Offline — changes saved locally',
        label: queueCount > 0 ? `Offline · ${queueCount}` : 'Offline',
      };
    }
    if (status === 'error') {
      return {
        icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-800 dark:text-amber-300" />,
        title: statusMessage,
        label: failedCount > 0 ? `Sync issue · ${failedCount}` : 'Sync issue',
      };
    }
    if (status === 'synced') {
      return {
        icon: <Cloud className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300" />,
        title: statusMessage || 'Cloud synced',
        label: queueCount > 0 ? `${queueCount} pending` : 'Synced',
      };
    }
    return {
      icon: <span className="w-2 h-2 rounded-full bg-teal-500 inline-block" />,
      title: 'Local mode — saved safely on this device',
      label: 'Saved locally',
    };
  };

  const syncInfo = getSyncDot();

  return (
    <header className="sticky top-0 z-30 px-2.5 sm:px-4 pt-2 sm:pt-3 pb-1 safe-area-header pointer-events-none">
      <div
        className={`pointer-events-auto mx-auto rounded-2xl backdrop-blur-2xl px-2.5 sm:px-3.5 py-2 border transition-all duration-200 ${
          hudMode ? 'max-w-[1440px]' : 'max-w-7xl'
        } ${
          hudMode
            ? 'bg-[rgba(7,10,18,0.78)] border-[rgba(92,227,232,0.22)] text-[#E6F1FF]'
            : 'bg-[#11161d]/82 border-white/12 text-[var(--hub-ink)]'
        }${isScrolled ? ' is-scrolled shadow-[0_14px_40px_rgba(0,0,0,0.45)]' : ' shadow-[0_8px_28px_rgba(0,0,0,0.28)]'}`}
      >
        <div className="flex items-center justify-between gap-1.5 sm:gap-3 w-full">
        {/* Left: Menu + Brand */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-1.5 sm:p-2 rounded-xl text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:bg-white/6 cursor-pointer shrink-0"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-2 cursor-pointer text-left min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce3e8] rounded-xl pr-1"
          >
            <TurbineLogo size={26} durationSeconds={turbineDuration} />
            <div className="min-w-0">
              <h1
                className={`text-[13px] sm:text-base font-bold font-display tracking-tight leading-tight truncate ${
                  hudMode ? 'text-[#f5f3ec]' : 'text-[var(--hub-ink)]'
                }`}
              >
                Yashwanth Hub
              </h1>
              <div
                className={`hidden sm:block text-[10px] font-medium leading-tight ${
                  hudMode ? 'text-[#96a4b3]' : 'text-[var(--hub-muted)]'
                }`}
              >
                {todayStr}
              </div>
            </div>
          </button>
        </div>

        {/* Center: Floating Glass Core Navigation + Command Palette */}
        <div className="hidden lg:flex items-center gap-1.5 min-w-0">
          <nav ref={navRef} aria-label="Primary Navigation" className="flex items-center gap-0.5">
            {CORE_NAV_ITEMS.map((item) => {
              if (item.tab) {
                const active = currentTab === item.tab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.tab!)}
                    aria-current={active ? 'page' : undefined}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce3e8] ${
                      active
                        ? hudMode
                          ? 'bg-[#5ce3e8]/18 text-[#5ce3e8] border border-[#5ce3e8]/45'
                          : 'bg-[#e2a45b]/22 text-[#fae4be] border border-[#e2a45b]/35'
                        : hudMode
                        ? 'text-[#A8B8D0] hover:text-[#E6F1FF] hover:bg-white/6 border border-transparent'
                        : 'text-[#aeb9c4] hover:text-white hover:bg-white/6 border border-transparent'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              }

              const children = item.children || [];
              const hasActiveChild = children.some((c) => c.tab === currentTab);
              const isOpen = openDropdownId === item.id;
              return (
                <div key={item.id} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenDropdownId(isOpen ? null : item.id)}
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5ce3e8] ${
                      hasActiveChild || isOpen
                        ? hudMode
                          ? 'bg-[#5ce3e8]/16 text-[#5ce3e8] border border-[#5ce3e8]/40'
                          : 'bg-[#e2a45b]/20 text-[#fae4be] border border-[#e2a45b]/35'
                        : hudMode
                        ? 'text-[#A8B8D0] hover:text-[#E6F1FF] hover:bg-white/6 border border-transparent'
                        : 'text-[#aeb9c4] hover:text-white hover:bg-white/6 border border-transparent'
                    }`}
                  >
                    <span>{item.label}</span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div
                      role="menu"
                      aria-label={`${item.label} menu`}
                      className="absolute left-0 top-full mt-2 w-60 rounded-2xl border border-white/15 bg-[#0c1118]/95 backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-1.5 z-50"
                    >
                      {children.map((child) => {
                        const childActive = currentTab === child.tab;
                        return (
                          <button
                            key={child.tab}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setOpenDropdownId(null);
                              onNavigate(child.tab);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-xl transition-colors cursor-pointer flex flex-col gap-0.5 ${
                              childActive
                                ? 'bg-[#5ce3e8]/15 text-[#5ce3e8]'
                                : 'text-[#E6F1FF] hover:bg-white/8'
                            }`}
                          >
                            <span className="text-xs font-semibold">{child.label}</span>
                            <span className="text-[11px] text-[#8FA2BC] leading-snug">
                              {child.description}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <button
            onClick={onOpenCommandPalette}
            aria-label="Search or jump to any page (Ctrl+K)"
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-white/12 bg-white/5 text-xs text-[#A8B8D0] hover:text-[#E6F1FF] hover:border-[#5ce3e8]/50 transition-all cursor-pointer shrink-0"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden xl:inline truncate">Jump…</span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-black/35 border border-white/12 rounded">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right: Essential Controls Only */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* Mobile & Tablet 1-Tap 3D Studio Pill */}
          <button
            type="button"
            onClick={() => onNavigate('universe')}
            data-testid="header-mobile-3d-btn"
            aria-label="Open 3D Studio"
            title="Open Interactive 3D Engineering Studio"
            className={`lg:hidden inline-flex items-center gap-1 px-2 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
              currentTab === 'universe'
                ? 'border-[#e2a45b]/60 bg-[#e2a45b]/18 text-[#e2a45b]'
                : 'border-[var(--hub-line)] bg-[var(--hub-bg)]/80 text-[var(--hub-ink)]'
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-[#e2a45b]" />
            <span>3D</span>
          </button>

          {/* Mobile Search Icon */}
          <button
            onClick={onOpenCommandPalette}
            className="md:hidden p-2 rounded-xl text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:bg-[var(--hub-bg)] cursor-pointer"
            aria-label="Search"
            title="Search (Ctrl+K)"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Workspace Area Filter (Compact) */}
          <div className="relative hidden sm:block">
            <select
              value={currentArea}
              onChange={(e) => onAreaChange(e.target.value)}
              aria-label="Filter by workspace area"
              className="text-xs font-medium py-1.5 pl-2.5 pr-7 rounded-xl border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--hub-accent)] transition-colors cursor-pointer appearance-none"
            >
              <option value="All">All Areas</option>
              {areas.map((a) => (
                <option key={a.id} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>
            <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-[10px] text-[var(--hub-muted)]">
              ▾
            </span>
          </div>

          {/* Primary Quick Add Button (on phones, MobileNav provides the center '+' FAB cleanly without duplicating buttons) */}
          {onOpenQuickCapture && (
            <button
              onClick={onOpenQuickCapture}
              className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--hub-accent)] text-[var(--hub-accent-ink)] text-xs font-semibold whitespace-nowrap hover:bg-[var(--hub-accent-hover)] transition-colors cursor-pointer shadow-xs"
              title="Quick Add or Voice Capture (Ctrl+Q)"
              aria-label="Quick Add"
            >
              <Plus className="w-4 h-4" />
              <span>Quick Add</span>
            </button>
          )}

          {/* Focus Mode Toggle (One Thing at a Time — Home strip & mobile drawer also expose it on xs) */}
          <button
            type="button"
            onClick={focus.toggleFocusMode}
            aria-pressed={focus.enabled}
            aria-label={focus.enabled ? `Exit Focus Mode (${focus.workspace.shortLabel})` : 'Enter Focus Mode (Ctrl+Shift+F)'}
            title={focus.enabled ? `Focused: ${focus.workspace.label} (Click to exit)` : 'Enter Focus Mode (Ctrl+Shift+F)'}
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              focus.enabled
                ? 'border-[#7C5CFF]/60 bg-[#7C5CFF]/15 text-[#E6F1FF] dark:text-[#E6F1FF] hover:bg-[#7C5CFF]/25'
                : 'border-[var(--hub-line)] bg-[var(--hub-bg)]/60 text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:border-[var(--hub-accent)]/40'
            }`}
          >
            <Crosshair className={`w-3.5 h-3.5 shrink-0 ${focus.enabled ? 'text-[#3BE8FF]' : ''}`} />
            <span className="hidden lg:inline">
              {focus.enabled ? focus.workspace.shortLabel : 'Focus'}
            </span>
          </button>

          {/* Always-visible Account / Live Sync Pill (Mobile + Desktop) */}
          <button
            type="button"
            onClick={() => {
              if (onOpenSyncModal) {
                onOpenSyncModal();
              } else if (authState.configured && !signedIn && !authState.user) {
                onNavigate('integrations');
              } else if (status === 'error' || (authState.configured && signedIn)) {
                void syncNow();
              } else {
                onNavigate('integrations');
              }
            }}
            title={
              authState.configured && (signedIn || authState.user)
                ? `${authState.user?.email || 'Signed in'} • ${statusMessage} (Click to sync now)`
                : statusMessage || syncInfo.title
            }
            aria-label={
              authState.configured && !signedIn && !authState.user
                ? 'Sign in to sync across devices'
                : status === 'syncing'
                ? 'Syncing across devices'
                : 'Cloud sync status — click to sync now'
            }
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
              authState.configured && !signedIn && !authState.user && status !== 'offline'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/15'
                : status === 'error'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/15'
                : 'border-[var(--hub-line)] bg-[var(--hub-bg)]/60 text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:border-[var(--hub-accent)]/40'
            }`}
          >
            {authState.configured && status !== 'offline' && status !== 'error' && status !== 'syncing' ? (
              signedIn || authState.user ? (
                <UserCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              ) : (
                <LogIn className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0" />
              )
            ) : (
              syncInfo.icon
            )}
            <span className="max-w-[96px] truncate hidden sm:inline">
              {status === 'syncing'
                ? 'Syncing'
                : status === 'offline'
                ? syncInfo.label
                : status === 'error'
                ? failedCount > 0
                  ? `Retry · ${failedCount}`
                  : 'Sync issue'
                : authState.configured
                ? signedIn || authState.user
                  ? queueCount > 0
                    ? `Syncing · ${queueCount}`
                    : 'Synced'
                  : 'Sign in'
                : syncInfo.label}
            </span>
          </button>

          {/* Notifications Bell */}
          <button
            onClick={() => onNavigate('notifications')}
            className="relative p-2 rounded-xl text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:bg-[var(--hub-bg)] transition-colors cursor-pointer"
            aria-label={unreadNotifs.length > 0 ? `Notifications (${unreadNotifs.length} unread)` : 'Notifications'}
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifs.length > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[var(--hub-surface)]" />
            )}
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:bg-[var(--hub-bg)] transition-colors cursor-pointer"
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
            title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[#e2a45b]" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>
        </div>
      </div>
      {/* Offline / sync-problem notice — visible on every screen size, announced politely */}
      <div role="status" aria-live="polite" className="max-w-7xl mx-auto">
        {(status === 'offline' || (status === 'error' && failedCount > 0)) && (
          <p
            className={`mt-2 flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium ${
              status === 'offline'
                ? 'bg-[var(--hub-bg)] text-[var(--hub-muted)] border border-[var(--hub-line)]'
                : 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30'
            }`}
          >
            {status === 'offline' ? <WifiOff className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
            <span className="min-w-0">
              {status === 'offline'
                ? "You're offline. Everything you change is saved on this device and syncs when you reconnect."
                : statusMessage}
            </span>
          </p>
        )}
      </div>
      </div>
    </header>
  );
};
