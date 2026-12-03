import React from 'react';
import {
  Home,
  Compass,
  Layers,
  Sparkles,
  Search,
  Crosshair,
  Settings,
  X,
} from 'lucide-react';
import { CORE_NAV_ITEMS } from '../../lib/hubArchitecture';
import { useFocusMode } from '../../context/FocusModeContext';
import type { NavigationTab } from '../../types';

interface SidebarProps {
  currentTab: NavigationTab;
  onSelectTab: (tab: NavigationTab) => void;
  openTasksCount?: number;
  activeProjectsCount?: number;
  unreadNotifsCount?: number;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  onOpenCommandPalette?: () => void;
  /** Desktop uses the floating glass top navbar; Sidebar renders only as the mobile drawer. */
  mobileOnly?: boolean;
  compactRail?: boolean;
}

const ITEM_ICONS: Record<string, React.ElementType> = {
  home: Home,
  universe: Compass,
  scrolltide: Layers,
  buddy: Sparkles,
};

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  openTasksCount = 0,
  isOpenMobile = false,
  onCloseMobile,
  onOpenCommandPalette,
}) => {
  const focus = useFocusMode();

  if (!isOpenMobile) return null;

  const handleNavClick = (tab: NavigationTab) => {
    onSelectTab(tab);
    onCloseMobile?.();
  };

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        onClick={onCloseMobile}
      />
      <div className="fixed inset-y-0 left-0 w-76 max-w-[85vw] bg-[#0e131b]/95 backdrop-blur-2xl border-r border-white/12 shadow-2xl z-50 flex flex-col py-4 px-3.5 overflow-y-auto">
        {/* Drawer Header */}
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
          <div>
            <span className="font-heading font-bold text-base text-[#f5f3ec]">
              Yashwanth Hub
            </span>
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8FA2BC]">
              Focused Navigation
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close menu"
            className="p-1.5 rounded-xl text-[#8FA2BC] hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1-Tap Command Palette Search */}
        {onOpenCommandPalette && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              onOpenCommandPalette();
            }}
            className="w-full mb-4 flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-white/12 bg-white/5 text-xs text-[#A8B8D0] hover:text-white hover:border-[#5ce3e8]/50 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[#5ce3e8]" />
              <span>Jump to any page…</span>
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-black/35 border border-white/12 rounded">
              ⌘K
            </kbd>
          </button>
        )}

        {/* Focused Core Navigation */}
        <nav aria-label="Mobile Core Navigation" className="flex-1 space-y-4">
          {CORE_NAV_ITEMS.map((item) => {
            if (item.tab) {
              const Icon = ITEM_ICONS[item.id] ?? Compass;
              const active = currentTab === item.tab;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.tab!)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#5ce3e8]/18 text-[#5ce3e8] border border-[#5ce3e8]/40'
                      : 'text-[#E6F1FF] hover:bg-white/6 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            }

            return (
              <div key={item.id} className="space-y-1">
                <div className="px-3 text-[10px] font-mono uppercase tracking-[0.14em] text-[#7A8BA6]">
                  {item.label}
                </div>
                {(item.children || []).map((child) => {
                  const active = currentTab === child.tab;
                  return (
                    <button
                      key={child.tab}
                      type="button"
                      onClick={() => handleNavClick(child.tab)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-left ${
                        active
                          ? 'bg-[#5ce3e8]/18 text-[#5ce3e8] font-semibold'
                          : 'text-[#C8D4E6] hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      <span className="truncate">{child.label}</span>
                      {child.tab === 'tasks' && openTasksCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-[#5ce3e8]/15 text-[#5ce3e8]">
                          {openTasksCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Bottom Focus & Settings */}
        <div className="pt-3 mt-4 border-t border-white/10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              focus.toggleFocusMode();
              onCloseMobile?.();
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
              focus.enabled
                ? 'border-[#7C5CFF]/60 bg-[#7C5CFF]/20 text-[#E6F1FF]'
                : 'border-white/12 bg-white/5 text-[#A8B8D0] hover:text-white'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{focus.enabled ? 'Exit Focus' : 'Focus Mode'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleNavClick('settings')}
            aria-label="Settings"
            className="p-2 rounded-xl border border-white/12 bg-white/5 text-[#A8B8D0] hover:text-white cursor-pointer"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
