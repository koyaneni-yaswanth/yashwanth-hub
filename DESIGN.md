# DESIGN.md — Yashwanth Hub Editorial Design Specification

**Direction:** *Engineer's field notebook meets calm editorial magazine.*  
**Stack:** React 19, TypeScript, Vite, Tailwind CSS v4 (`--hub-*` tokens in `src/index.css`), Dexie/IndexedDB, Supabase sync, PWA + Capacitor.

---

## 1. Palette (`--hub-*` Tokens)

### Light Mode — Warm Field Paper
| Token | Value | Role |
| :--- | :--- | :--- |
| `--hub-bg` | `#f5f2eb` | Warm unbleached paper background |
| `--hub-surface` | `#fcfbf8` | Primary card / notebook sheet |
| `--hub-surface-subtle` | `#efeae0` | Recessed input / secondary band |
| `--hub-ink` | `#16191d` | Ink-dark primary copy (≥ 14:1 contrast) |
| `--hub-muted` | `#575d66` | Secondary labels & metadata (≥ 5.7:1 contrast) |
| `--hub-line` | `#dcd5c7` | Fine `1px` drafting rules & borders |
| `--hub-accent` | `#0f766e` | Primary teal accent (focus, active route, primary CTA) |
| `--hub-accent-hover` | `#0d5e58` | Teal hover state |
| `--hub-accent-ink` | `#ffffff` | Text on teal accent |
| `--hub-amber` | `#b45309` | Signal colour for overdue items & attention alerts |
| `--hub-red` | `#b42318` | Destructive / error state |

### Dark Mode — Night Workshop
| Token | Value | Role |
| :--- | :--- | :--- |
| `--hub-bg` | `#0f1216` | Matte night-workshop slate (non-neon) |
| `--hub-surface` | `#161b22` | Elevated workbench surface |
| `--hub-surface-subtle` | `#11161c` | Recessed input / code well |
| `--hub-ink` | `#ede9df` | Warm ivory ink |
| `--hub-muted` | `#95a0ad` | Technical metadata |
| `--hub-line` | `#27303c` | Fine `1px` rules |
| `--hub-accent` | `#2dd4bf` | Calm workshop teal (4.5:1+ on `#0f1216`) |
| `--hub-accent-hover` | `#5eead4` | Teal hover |
| `--hub-accent-ink` | `#0b1315` | Dark ink on teal CTA |
| `--hub-amber` | `#f59e0b` | Signal amber for overdue / attention |
| `--hub-red` | `#f87171` | Error / destructive |

---

## 2. Typography & Type Scale

- **Headings (`--font-display`):** `Bricolage Grotesque` (tight tracking `-0.025em`)
- **Body (`--font-sans`):** `IBM Plex Sans` (comfortable reading measure `max-w-[65ch]`)
- **Data / Dates / Section Numbers (`--font-mono`):** `JetBrains Mono` (`tabular-nums`, section indices `01`, `02`, `03`)

| Step | Size | Line Height | Usage |
| :--- | :--- | :--- | :--- |
| `xs` | `12px` | `1.4` | Monospace dates, tags, section indices (`01`) |
| `sm` | `14px` | `1.5` | Secondary metadata, dense task rows |
| `base` | `16px` | `1.6` | Body copy, notebook entries |
| `lg` | `20px` | `1.35` | Card & section titles |
| `xl` | `28px` | `1.2` | Page sub-headers |
| `2xl` | `40px` | `1.12` | Page titles |
| `3xl` | `56px` | `1.06` | Editorial hero display |

---

## 3. Spacing, Layout & Texture

- **Grid:** Asymmetric 12-column desktop grid (`lg:grid-cols-12`, e.g. 7-col primary + 5-col margin notes) with generous whitespace (`gap-6` / `gap-8`).
- **Radii:** Small, restrained corners (`6px` inputs/badges, `8px` buttons/cards, `10px` panels) — **no pill-shaped cards everywhere**.
- **Elevation:** `1px solid var(--hub-line)` borders over drop shadows.
- **Details:** Fine `1px` horizontal rules, subtle engineering tick marks (`data-tick`), and a `< 3%` opacity paper-grain overlay disabled under `@media (prefers-contrast: more)`.

---

## 4. Base Components (`src/components/ui/`)

- `Button` (`primary` teal, `secondary` bordered paper, `ghost`, `danger`, `sm/md/lg`, `6–8px` radius)
- `Panel` (`1px` border, `8–10px` radius, `p-5` or `p-6`, zero blur/glassmorphism)
- `SectionHeader` (monospace index `01`, eyebrow, display heading, optional `1px` bottom rule)
- `Badge` (`neutral`, `teal`, `amber` signal, `danger`, `6px` radius, monospace)
- `Field` / `Input` (clean `1px` border, `6–8px` radius, `2px` teal focus ring)

---

## 5. Banned Patterns (Never Use)

- Purple/blue gradient blobs, glowing orbs, "aurora" backgrounds, or glassmorphism on every card.
- Sparkle (`✨`) icons as decoration, robot/brain clip-art, or the phrase `"AI-powered"` in headings.
- Centered hero with gradient headline + two pill buttons + three identical feature cards.
- Emoji in headings, fake testimonials, fake metrics, fake logos, or lorem ipsum.
- Simultaneous bounce/fade-in animations; motion is limited to **one meaningful moment per screen** (`150–300ms`, `ease-out`, `prefers-reduced-motion` safe).

---

## 6. Media & Real-Photo Placeholders

### Atmospheric Visuals (`/public/media/nature/`)
- `mountain-sunrise` — Atmospheric dawn ridge backdrop (used for atmosphere only, never labeled as a product prototype).
- `wind-valley` — Highland wind corridor atmosphere.
- `ocean-horizon` & `forest-mist` — Secondary atmosphere stills.
- Section images: `workbench-golden-hour` (PAWAN SHAKTI), `notebook-chai-morning` (Goals), `memory-vault-archive` (Memory Vault), `robotics-lab-night`, plus `/public/media/hero-poster`.

**Delivery format:** pages use WebP at two widths — `<name>-1376.webp` (full) and `<name>-800.webp` (phones) — via `srcSet`/`sizes`, with `width`/`height` set. The original `.jpg` files are kept only as source masters and are not referenced by the app. When adding a new image, export both WebP widths (quality ≈ 74) rather than shipping the JPEG.

### Real Prototype & Team Placeholders (`/public/media/real/`)
Supply actual photographs for **PAWAN SHAKTI** and **Robotics Lab** in `/public/media/real/`:
1. `/public/media/real/pawan-shakti-prototype.jpg` — Real benchtop/field wind turbine prototype photo (TRL 4–5).
2. `/public/media/real/pawan-shakti-dyno-test.jpg` — Real P-v test bench / generator setup photo.
3. `/public/media/real/robotics-piper-bench.jpg` — Real AgileX PiPER 6-DOF arm on lab bench.
4. `/public/media/real/team-founder.jpg` — Real founder / team photograph.
