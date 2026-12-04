import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS: Array<{
  section: string;
  items: Array<{ keys: string; description: string }>;
}> = [
  {
    section: 'Global Navigation',
    items: [
      { keys: '⌘K / Ctrl+K', description: 'Open Command Palette (jump to any page)' },
      { keys: 'Ctrl+Q', description: 'Open Quick Capture' },
      { keys: 'Ctrl+Shift+F', description: 'Toggle Focus Mode' },
      { keys: '?', description: 'Show / hide this shortcuts reference' },
    ],
  },
  {
    section: 'Tasks List',
    items: [
      { keys: 'j / k', description: 'Move selection down / up' },
      { keys: 'x', description: 'Toggle selected task done' },
      { keys: 's', description: 'Star / unstar selected task' },
      { keys: 't', description: 'Set selected task due date to today' },
    ],
  },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts"
        className="w-full max-w-md rounded-[var(--hub-radius)] border border-[var(--hub-line)] bg-[var(--hub-surface)] p-6 space-y-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--hub-line)]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--hub-muted)]">
              Reference
            </p>
            <h2 className="font-display text-lg font-bold text-[var(--hub-ink)]">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="p-1.5 rounded-[var(--hub-radius-sm)] text-[var(--hub-muted)] hover:text-[var(--hub-ink)] hover:bg-[var(--hub-surface-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.section} className="space-y-2">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--hub-accent)] font-semibold">
                {group.section}
              </h3>
              <ul className="divide-y divide-[var(--hub-line)]">
                {group.items.map((item) => (
                  <li key={item.keys} className="py-2 flex items-center justify-between gap-4 text-sm">
                    <span className="text-[var(--hub-ink)]">{item.description}</span>
                    <kbd className="px-2 py-0.5 rounded-[6px] border border-[var(--hub-line)] bg-[var(--hub-surface-subtle)] font-mono text-xs text-[var(--hub-ink)] shrink-0">
                      {item.keys}
                    </kbd>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
