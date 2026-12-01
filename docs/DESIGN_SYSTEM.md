# Design System — Sylva-Glass × Yashwanth Hub

## 1. Color Tokens (`src/index.css`)
| Token | CSS Variable / Hex | Usage |
|---|---|---|
| Canvas Background | `--hub-bg: #0d1014` | Root viewport & 3D scene fog |
| Primary Surface | `--hub-surface: #10151c` | Station drawers, modals, sidebars |
| Card Surface | `#141a22` (`border-white/10`) | Glass cards, chapter panels |
| Floating Nav | `rgba(17, 22, 29, 0.92)` | Top glass pill nav |
| Amber Primary | `--hub-accent: #e2a45b` (hover `#eeb771`, ink `#12161c`) | Primary CTAs, active nav pills, progress bar |
| Cyan Telemetry | `--hub-accent-2: #5ce3e8` | AI core, robotics telemetry, secondary highlights |
| Live Green | `#6dd492` | Connected / active status badges |
| Text Primary | `--hub-ink: #f5f3ec` | Headlines & primary copy |
| Text Secondary | `#b5c0cc` | Narratives & descriptions |
| Text Muted | `--hub-muted: #96a4b3` | Eyebrows, captions, metadata |

## 2. Typography (`index.html` + `src/index.css`)
- **Display (`.font-display`):** `Syne` (600, 700, 800)
- **Body (`--font-sans`):** `Instrument Sans` (400, 500, 600)
- **Technical / Tabular (`.font-mono-tabular`):** `JetBrains Mono` (400, 500)

## 3. Shared Primitives
- `.universe-scroll`: 6px amber-tinted custom scrollbar
- `.studio-slider`: 4px track with `#e2a45b` thumb + amber glow ring
- `.tooltip-glass`, `.glass-nav`, `.glass-panel`, `.station-panel`, `.progress-amber`, `.nav-active`, `.nav-inactive`
- `src/components/ui/uiClasses.ts`: `buttonClasses`, `badgeClasses`, `panelClasses`, `inputClasses`
