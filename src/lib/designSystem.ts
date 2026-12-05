/**
 * Yashwanth Hub — Cinematic Design System
 * Unified visual language for premium 3D engineering universe
 * Single source of truth for colors, materials, lighting, motion, and components
 */

// ============================================================================
// COLOR TOKENS — Cinematic Dark Environment
// ============================================================================

export const cinematicColors = {
  // Core surfaces
  bg: {
    primary: '#050608',        // Deep night black
    secondary: '#0A0E16',      // Slightly elevated
    tertiary: '#0F141C',       // Panel backgrounds
    elevated: '#141A22',       // Cards, modals
    overlay: 'rgba(5, 6, 8, 0.85)', // Frosted overlays
  },

  // Metallic accents
  metallic: {
    gold: '#C6A46B',           // Primary brand - warm amber/gold
    goldBright: '#E8D5B0',     // Bright gold highlights
    goldMuted: '#A88650',      // Muted gold for subtle elements
    steel: '#8BA8C8',          // Secondary brand - cool steel blue
    steelBright: '#B7D1F2',    // Bright steel highlights
    steelMuted: '#5A7A9A',     // Muted steel
    titanium: '#C8D0E0',       // Titanium/silver
    brass: '#D4B870',          // Brass accents
    copper: '#B87333',         // Copper accents
  },

  // Functional lighting
  light: {
    warmKey: '#FFE2B8',        // Warm key light (3000K)
    coolRim: '#9DB8D8',        // Cool rim light (6500K)
    coreEmissive: '#E6C48A',   // Core practical light
    cyanAccent: '#3BE8FF',     // JARVIS/AI cyan
    emeraldAccent: '#34D399',  // Energy/robotics green
    amberAccent: '#F59E0B',    // Warning/energy amber
    violetAccent: '#A78BFA',   // Research violet
    roseAccent: '#EC4899',     // Experiments rose
    orangeAccent: '#F97316',   // Cube/play orange
  },

  // Text & UI
  text: {
    primary: '#F5F3EF',        // Ivory - primary text
    secondary: '#CBD8E8',      // Steel - secondary text
    muted: '#95A0AD',          // Muted steel - tertiary text
    disabled: '#5A6570',       // Disabled state
    inverse: '#050608',        // On gold/steel backgrounds
  },

  // Borders & lines
  border: {
    subtle: 'rgba(198, 164, 107, 0.12)',  // Gold subtle
    default: 'rgba(198, 164, 107, 0.22)', // Gold default
    strong: 'rgba(198, 164, 107, 0.40)',  // Gold strong
    steel: 'rgba(139, 168, 200, 0.18)',   // Steel subtle
    steelStrong: 'rgba(139, 168, 200, 0.35)',
    white: 'rgba(255, 255, 255, 0.10)',
    whiteStrong: 'rgba(255, 255, 255, 0.20)',
  },

  // Shadows & glows
  shadow: {
    card: '0 8px 32px -8px rgba(0, 0, 0, 0.6)',
    cardHover: '0 16px 48px -12px rgba(0, 0, 0, 0.75)',
    modal: '0 24px 64px -16px rgba(0, 0, 0, 0.85)',
    glowGold: '0 0 32px -4px rgba(198, 164, 107, 0.35)',
    glowGoldSoft: '0 0 48px -8px rgba(198, 164, 107, 0.18)',
    glowSteel: '0 0 32px -4px rgba(59, 232, 255, 0.25)',
    glowCyan: '0 0 24px -4px rgba(59, 232, 255, 0.32)',
    innerGlow: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
  },

  // Gradients
  gradient: {
    bgRadial: 'radial-gradient(64rem 42rem at 50% 42%, rgba(198, 164, 107, 0.08), transparent 64%), radial-gradient(48rem 34rem at 78% 18%, rgba(139, 168, 200, 0.08), transparent 62%), #050608',
    surfaceGlass: 'linear-gradient(180deg, rgba(18, 28, 52, 0.86), rgba(9, 15, 30, 0.9))',
    goldToSteel: 'linear-gradient(90deg, #C6A46B, #8BA8C8)',
    goldRadial: 'radial-gradient(closest-side, rgba(198, 164, 107, 0.15), transparent)',
    steelRadial: 'radial-gradient(closest-side, rgba(59, 232, 255, 0.12), transparent)',
  },
} as const;

// ============================================================================
// MATERIAL TOKENS — PBR Material Definitions
// ============================================================================

export const cinematicMaterials = {
  // Base metals
  obsidian: {
    color: '#111621',
    metalness: 0.45,
    roughness: 0.42,
    name: 'Obsidian',
  },
  titanium: {
    color: '#2A3446',
    metalness: 0.88,
    roughness: 0.24,
    name: 'Titanium',
  },
  brass: {
    color: '#C6A46B',
    metalness: 0.92,
    roughness: 0.20,
    emissive: '#4A3615',
    emissiveIntensity: 0.22,
    name: 'Brass',
  },
  steel: {
    color: '#8BA8C8',
    metalness: 0.85,
    roughness: 0.22,
    name: 'Steel',
  },
  graphite: {
    color: '#1E2534',
    metalness: 0.46,
    roughness: 0.40,
    name: 'Graphite',
  },
  darkMetal: {
    color: '#1C2430',
    metalness: 0.78,
    roughness: 0.26,
    name: 'Dark Metal',
  },

  // Emissive materials
  cyanEmit: {
    color: '#3BE8FF',
    emissive: '#3BE8FF',
    emissiveIntensity: 1.3,
    metalness: 0.3,
    roughness: 0.20,
    name: 'Cyan Emitter',
  },
  emeraldEmit: {
    color: '#34D399',
    emissive: '#064E3B',
    emissiveIntensity: 0.35,
    metalness: 0.5,
    roughness: 0.26,
    name: 'Emerald Emitter',
  },
  amberEmit: {
    color: '#F59E0B',
    emissive: '#F59E0B',
    emissiveIntensity: 0.8,
    metalness: 0.6,
    roughness: 0.25,
    name: 'Amber Emitter',
  },
  goldEmit: {
    color: '#C6A46B',
    emissive: '#C6A46B',
    emissiveIntensity: 0.45,
    metalness: 0.55,
    roughness: 0.25,
    name: 'Gold Emitter',
  },
  coreEmit: {
    color: '#E6C48A',
    emissive: '#E6C48A',
    emissiveIntensity: 2.5,
    metalness: 0.65,
    roughness: 0.18,
    name: 'Core Emitter',
  },

  // Specialty
  neoprene: {
    color: '#171E2C',
    roughness: 0.85,
    metalness: 0.08,
    name: 'Neoprene Mat',
  },
  carbonFiber: {
    color: '#14171C',
    metalness: 0.15,
    roughness: 0.35,
    name: 'Carbon Fiber',
  },
  glass: {
    color: '#5CE3E8',
    transmission: 0.95,
    thickness: 0.5,
    roughness: 0.05,
    metalness: 0.02,
    ior: 1.5,
    name: 'Optical Glass',
  },
  visorGlass: {
    color: '#070B11',
    metalness: 0.92,
    roughness: 0.08,
    name: 'LiDAR Visor',
  },
} as const;

// ============================================================================
// LIGHTING PRESETS — Cinematic Lighting Moods
// ============================================================================

export const cinematicLighting = {
  cinema: {
    name: 'Cinema',
    bg: '#0A0E16',
    fog: '#0C111B',
    floor: '#0B1018',
    keyColor: 0xFFE4BD,
    keyIntensity: 1.55,
    keyPos: [11, 9, 10] as const,
    rimColor: 0x8FB3E8,
    rimIntensity: 2.15,
    rimPos: [-13, 7, -15] as const,
    fillSky: 0x2A3445,
    fillGround: 0x0A0C10,
    fillIntensity: 0.34,
    coreColor: 0xE6C48A,
    coreIntensity: 48,
    coreDecay: 1.6,
    corePos: [0, 2.98, -1.22] as const,
    envIntensity: 0.34,
    exposure: 1.0,
    cove: '#C6A46B',
    shadowQuality: 'high' as const,
    introDolly: 0.34,
    introSeconds: 1.85,
  },
  workshop: {
    name: 'Workshop',
    bg: '#131924',
    fog: '#141B27',
    floor: '#141B27',
    keyColor: 0xF7F5EF,
    keyIntensity: 2.05,
    keyPos: [11, 9, 10] as const,
    rimColor: 0xB7D1F2,
    rimIntensity: 2.0,
    rimPos: [-13, 7, -15] as const,
    fillSky: 0x3A4455,
    fillGround: 0x141B27,
    fillIntensity: 0.4,
    coreColor: 0xE8D5B0,
    coreIntensity: 40,
    coreDecay: 1.5,
    corePos: [0, 2.98, -1.22] as const,
    envIntensity: 0.45,
    exposure: 1.12,
    cove: '#E8D5B0',
    shadowQuality: 'high' as const,
  },
  lab: {
    name: 'Cyber Lab',
    bg: '#060B14',
    fog: '#08101C',
    floor: '#08101B',
    keyColor: 0xCBE8FF,
    keyIntensity: 1.48,
    keyPos: [11, 9, 10] as const,
    rimColor: 0x3BE8FF,
    rimIntensity: 2.2,
    rimPos: [-13, 7, -15] as const,
    fillSky: 0x1A2030,
    fillGround: 0x08101C,
    fillIntensity: 0.3,
    coreColor: 0x3BE8FF,
    coreIntensity: 55,
    coreDecay: 1.7,
    corePos: [0, 2.98, -1.22] as const,
    envIntensity: 0.28,
    exposure: 1.02,
    cove: '#3BE8FF',
    shadowQuality: 'medium' as const,
  },
  // New presets for specific environments
  turbine: {
    name: 'Turbine Lab',
    bg: '#06080E',
    fog: '#080C14',
    floor: '#0A0E18',
    keyColor: 0xE8D5B0,
    keyIntensity: 2.2,
    keyPos: [4, 6, 4] as const,
    rimColor: 0x60A5FA,
    rimIntensity: 1.4,
    rimPos: [-5, 3, -4] as const,
    fillSky: 0x1A2030,
    fillGround: 0x0A0E18,
    fillIntensity: 0.85,
    coreColor: 0x2DD4BF,
    coreIntensity: 35,
    coreDecay: 1.5,
    corePos: [0, 1.32, 0.34] as const,
    envIntensity: 0.55,
    exposure: 1.15,
    cove: '#34D399',
    shadowQuality: 'high' as const,
  },
  robotics: {
    name: 'Robotics Lab',
    bg: '#0D1014',
    fog: '#0F141C',
    floor: '#111724',
    keyColor: 0xE2A45B,
    keyIntensity: 2.4,
    keyPos: [12, 18, 10] as const,
    rimColor: 0x5CE3E8,
    rimIntensity: 1.2,
    rimPos: [-16, 10, -14] as const,
    fillSky: 0x2A3445,
    fillGround: 0x141A22,
    fillIntensity: 0.45,
    coreColor: 0x3BE8FF,
    coreIntensity: 42,
    coreDecay: 1.6,
    corePos: [-2.55, 1.48, -0.15] as const,
    envIntensity: 0.4,
    exposure: 1.2,
    cove: '#C6A46B',
    shadowQuality: 'high' as const,
  },
  research: {
    name: 'Research Studio',
    bg: '#0A0E16',
    fog: '#0C111B',
    floor: '#0B1018',
    keyColor: 0xF7F5EF,
    keyIntensity: 1.75,
    keyPos: [10, 12, 8] as const,
    rimColor: 0xA78BFA,
    rimIntensity: 1.8,
    rimPos: [-12, 8, -10] as const,
    fillSky: 0x2A2045,
    fillGround: 0x10141C,
    fillIntensity: 0.35,
    coreColor: 0xA78BFA,
    coreIntensity: 38,
    coreDecay: 1.6,
    corePos: [-16, 0.9, -24] as const,
    envIntensity: 0.34,
    exposure: 1.0,
    cove: '#A78BFA',
    shadowQuality: 'medium' as const,
  },
  command: {
    name: 'Command Center',
    bg: '#05070D',
    fog: '#070B14',
    floor: '#06080E',
    keyColor: 0x3BE8FF,
    keyIntensity: 1.8,
    keyPos: [8, 14, 6] as const,
    rimColor: 0x7C5CFF,
    rimIntensity: 1.6,
    rimPos: [-10, 10, -8] as const,
    fillSky: 0x1A142A,
    fillGround: 0x070B14,
    fillIntensity: 0.3,
    coreColor: 0x3BE8FF,
    coreIntensity: 50,
    coreDecay: 1.8,
    corePos: [0, 2.72, -1.28] as const,
    envIntensity: 0.28,
    exposure: 0.96,
    cove: '#3BE8FF',
    shadowQuality: 'high' as const,
  },
} as const;

// ============================================================================
// CAMERA PRESETS — Cinematic Camera Positions
// ============================================================================

export const cinematicCamera = {
  // Main studio positions
  studio: {
    overview: { pos: [0.18, 3.16, 8.35], target: [0, 1.48, -0.45] },
    about: { pos: [-1.45, 2.02, -0.05], target: [-1.55, 1.85, -1.85] },
    projects: { pos: [0.0, 2.02, 0.0], target: [0.0, 1.86, -1.92] },
    jarvis: { pos: [1.55, 2.02, -0.05], target: [1.55, 1.85, -1.85] },
    research: { pos: [2.75, 2.02, 0.45], target: [2.55, 1.82, -1.35] },
    robotics: { pos: [-2.75, 2.25, 2.55], target: [-2.85, 1.48, 0.35] },
    energy: { pos: [3.45, 2.36, 2.82], target: [3.65, 1.58, 0.68] },
    whiteboard: { pos: [-3.55, 2.25, 0.25], target: [-4.65, 2.05, -0.55] },
    experiment: { pos: [-1.55, 2.05, 3.15], target: [-2.15, 1.52, 1.65] },
    cube: { pos: [0.35, 1.98, 2.65], target: [0.15, 1.38, 1.15] },
    workspace: { pos: [-0.25, 2.35, 5.25], target: [0, 1.45, 0] },
  },

  // Scrolltide chapters
  scrolltide: {
    hero: { pos: [0.6, 1.15, 6.2], target: [0, 0.25, 0] },
    engineering: { pos: [-13.8, 1.9, -1.6], target: [-18.0, 0.7, -6.0] },
    energy: { pos: [22.2, 2.2, -1.5], target: [18.0, 1.35, -6.0] },
    ai: { pos: [3.8, 2.4, -17.5], target: [0.0, 0.8, -22.0] },
    research: { pos: [-12.2, 1.9, -20.0], target: [-16.0, 0.45, -24.0] },
    projects: { pos: [20.4, 1.9, -20.0], target: [16.9, 0.25, -24.0] },
    command: { pos: [2.5, 14.5, 17.5], target: [-2.2, 0.0, -11.0] },
  },

  // CAD viewer presets
  cad: {
    iso: { pos: [3.2, 2.25, 3.6], target: [0, 0.65, 0] },
    front: { pos: [0, 0.85, 4.35], target: [0, 0.72, 0] },
    top: { pos: [0, 4.75, 0.02], target: [0, 0.65, 0] },
    side: { pos: [4.35, 0.85, 0], target: [0, 0.72, 0] },
  },
} as const;

// ============================================================================
// ANIMATION & MOTION TOKENS
// ============================================================================

export const cinematicMotion = {
  // Easing curves
  easing: {
    cinema: 'cubic-bezier(0.65, 0, 0.35, 1)',
    smooth: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    spring: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    snappy: 'cubic-bezier(0.4, 0, 0.2, 1)',
    bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },

  // Durations
  duration: {
    instant: '50ms',
    fast: '120ms',
    normal: '200ms',
    smooth: '300ms',
    cinematic: '500ms',
    epic: '800ms',
    reveal: '1200ms',
  },

  // Stagger
  stagger: {
    tight: '20ms',
    normal: '40ms',
    loose: '80ms',
    cascade: '120ms',
  },

  // Spring configs (for Framer Motion / React Spring)
  spring: {
    gentle: { stiffness: 60, damping: 12 },
    smooth: { stiffness: 120, damping: 14 },
    snappy: { stiffness: 200, damping: 16 },
    bouncy: { stiffness: 180, damping: 12 },
    slow: { stiffness: 40, damping: 10 },
  },

  // Scroll-linked animation
  scroll: {
    cameraDolly: 0.08,
    cameraLift: 1.6,
    parallax: 0.55,
    parallaxRate: 3.2,
    progressRate: 3.1,
  },

  // Reduced motion fallbacks
  reducedMotion: {
    duration: '1ms',
    stagger: '0ms',
    parallax: 0,
  },
} as const;

// ============================================================================
// SPACING & LAYOUT TOKENS
// ============================================================================

export const cinematicSpacing = {
  // Base unit: 4px
  base: 4,
  scale: [0, 4, 8, 12, 16, 20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 112, 128],

  // Component-specific
  component: {
    cardPadding: 24,
    cardGap: 16,
    sectionGap: 48,
    containerMax: 1400,
    containerPadding: 24,
    headerHeight: 56,
    dockHeight: 72,
    sidebarWidth: 280,
  },

  // Border radius
  radius: {
    sm: 6,
    default: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 9999,
  },
} as const;

// ============================================================================
// TYPOGRAPHY SCALE
// ============================================================================

export const cinematicTypography = {
  // Font families
  fontFamily: {
    sans: "'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    display: "'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif",
    serif: "'IBM Plex Sans', 'Iowan Old Style', Georgia, serif",
    mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
  },

  // Fluid type scale (clamp for responsive)
  scale: {
    display: 'clamp(2.5rem, 2rem + 3vw, 4.5rem)',
    title: 'clamp(1.75rem, 1.4rem + 1.5vw, 3rem)',
    heading: 'clamp(1.25rem, 1rem + 1vw, 1.75rem)',
    body: '0.9375rem',
    small: '0.8125rem',
    label: '0.6875rem',
    micro: '0.625rem',
  },

  // Line heights
  lineHeight: {
    tight: 1.02,
    snug: 1.15,
    normal: 1.5,
    relaxed: 1.65,
    loose: 1.8,
  },

  // Letter spacing
  letterSpacing: {
    tight: '-0.035em',
    normal: '-0.02em',
    wide: '0.02em',
    wider: '0.16em',
    mono: '0',
  },

  // Font weights
  weight: {
    light: 300,
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
} as const;

// ============================================================================
// POST-PROCESSING PRESETS
// ============================================================================

export const cinematicPostFX = {
  // Quality tiers
  high: {
    bloom: true,
    bloomStrength: 0.22,
    bloomRadius: 0.36,
    bloomThreshold: 0.64,
    vignette: 0.20,
    grain: 0.022,
    chromaticAberration: 0.0011,
    toneMapping: 'ACESFilmic',
    exposure: 1.04,
    renderScale: 1.0,
    pixelRatio: 2.0,
    shadows: 'high',
    dustCount: 260,
    starsFar: 1400,
    starsNear: 320,
  },
  medium: {
    bloom: true,
    bloomStrength: 0.18,
    bloomRadius: 0.3,
    bloomThreshold: 0.7,
    vignette: 0.18,
    grain: 0.015,
    chromaticAberration: 0,
    toneMapping: 'ACESFilmic',
    exposure: 1.04,
    renderScale: 0.9,
    pixelRatio: 1.5,
    shadows: 'medium',
    dustCount: 140,
    starsFar: 900,
    starsNear: 200,
  },
  low: {
    bloom: false,
    vignette: 0.12,
    grain: 0,
    chromaticAberration: 0,
    toneMapping: 'ACESFilmic',
    exposure: 1.04,
    renderScale: 0.8,
    pixelRatio: 1.0,
    shadows: 'off',
    dustCount: 0,
    starsFar: 500,
    starsNear: 120,
  },

  // Environment-specific overrides
  environment: {
    studio: { bloomStrength: 0.22, vignette: 0.20, grain: 0.022 },
    turbine: { bloomStrength: 0.18, vignette: 0.15, grain: 0.018 },
    robotics: { bloomStrength: 0.20, vignette: 0.18, grain: 0.020 },
    research: { bloomStrength: 0.15, vignette: 0.22, grain: 0.025 },
    command: { bloomStrength: 0.25, vignette: 0.25, grain: 0.015 },
    scrolltide: { bloomStrength: 0.13, vignette: 0.20, grain: 0.018 },
  },
} as const;

// ============================================================================
// COMPONENT VARIANTS — Reusable UI Patterns
// ============================================================================

export const cinematicComponents = {
  // Glass panel
  glass: {
    background: 'linear-gradient(180deg, rgba(18, 28, 52, 0.86), rgba(9, 15, 30, 0.9))',
    border: '1px solid rgba(140, 180, 255, 0.14)',
    borderRadius: 20,
    boxShadow: `
      inset 0 1px 0 rgba(255, 255, 255, 0.06),
      inset 0 0 24px rgba(125, 211, 252, 0.04),
      0 18px 50px -24px rgba(0, 0, 0, 0.9)
    `,
    backdropFilter: 'blur(16px) saturate(1.2)',
    WebkitBackdropFilter: 'blur(16px) saturate(1.2)',
  },

  // HUD glass
  hudGlass: {
    background: 'rgba(10, 16, 28, 0.55)',
    border: '1px solid rgba(59, 232, 255, 0.18)',
    borderRadius: 14,
    backdropFilter: 'blur(16px) saturate(1.2)',
    WebkitBackdropFilter: 'blur(16px) saturate(1.2)',
    boxShadow: `
      inset 0 1px 0 rgba(230, 241, 255, 0.07),
      0 18px 48px -26px rgba(0, 0, 0, 0.92)
    `,
  },

  // Studio glass
  studioGlass: {
    background: 'rgba(16, 21, 28, 0.95)',
    border: '1px solid rgba(226, 164, 91, 0.25)',
    borderRadius: 16,
    backdropFilter: 'blur(12px)',
  },

  // Button variants
  button: {
    primary: {
      background: 'var(--hub-accent)',
      color: 'var(--hub-accent-ink)',
      border: 'none',
      borderRadius: 8,
      padding: '10px 20px',
      fontWeight: 600,
      fontSize: '0.8125rem',
      transition: 'all 150ms cubic-bezier(0.2, 0.7, 0.2, 1)',
      boxShadow: '0 4px 16px -4px color-mix(in srgb, var(--hub-accent) 65%, transparent)',
    },
    secondary: {
      background: 'var(--hub-surface)',
      color: 'var(--hub-ink)',
      border: '1px solid var(--hub-line)',
      borderRadius: 8,
      padding: '10px 20px',
      fontWeight: 600,
      fontSize: '0.8125rem',
      transition: 'all 150ms cubic-bezier(0.2, 0.7, 0.2, 1)',
    },
    ghost: {
      background: 'transparent',
      color: 'var(--hub-muted)',
      border: '1px solid transparent',
      borderRadius: 8,
      padding: '10px 20px',
      fontWeight: 600,
      fontSize: '0.8125rem',
      transition: 'all 150ms cubic-bezier(0.2, 0.7, 0.2, 1)',
    },
    pill: {
      background: 'var(--hub-surface)',
      color: 'var(--hub-ink)',
      border: '1px solid var(--hub-line)',
      borderRadius: 9999,
      padding: '8px 16px',
      fontWeight: 500,
      fontSize: '0.75rem',
      transition: 'all 150ms cubic-bezier(0.2, 0.7, 0.2, 1)',
    },
  },

  // Card
  card: {
    background: 'var(--hub-surface)',
    border: '1px solid var(--hub-line)',
    borderRadius: 16,
    padding: 24,
    transition: 'box-shadow 220ms cubic-bezier(0.2, 0.7, 0.2, 1), border-color 220ms cubic-bezier(0.2, 0.7, 0.2, 1)',
    hoverShadow: '0 12px 40px -12px rgba(0, 0, 0, 0.5)',
    hoverBorder: 'color-mix(in srgb, var(--hub-accent) 28%, var(--hub-line))',
  },

  // Input
  input: {
    background: 'var(--hub-bg)',
    border: '1px solid var(--hub-line)',
    borderRadius: 8,
    padding: '10px 14px',
    color: 'var(--hub-ink)',
    fontSize: '0.8125rem',
    fontFamily: 'inherit',
    transition: 'border-color 150ms cubic-bezier(0.2, 0.7, 0.2, 1), box-shadow 150ms cubic-bezier(0.2, 0.7, 0.2, 1)',
    focusBorder: 'var(--hub-accent)',
    focusShadow: '0 0 0 3px color-mix(in srgb, var(--hub-accent) 20%, transparent)',
  },

  // Slider (studio)
  slider: {
    trackHeight: 4,
    trackBackground: 'rgba(255,255,255,0.08)',
    trackBorderRadius: 9999,
    thumbSize: 14,
    thumbBackground: '#E2A45B',
    thumbBorderRadius: 9999,
    thumbShadow: '0 0 0 3px rgba(226,164,91,0.18)',
    focusRing: '0 0 0 3px rgba(226,164,91,0.32)',
  },

  // Badge
  badge: {
    base: {
      padding: '4px 10px',
      borderRadius: 9999,
      fontSize: '0.6875rem',
      fontWeight: 600,
      fontFamily: 'var(--font-mono)',
    },
    variants: {
      gold: { background: 'rgba(226, 164, 91, 0.18)', color: '#E8D5B0', border: '1px solid rgba(226, 164, 91, 0.35)' },
      steel: { background: 'rgba(139, 168, 200, 0.18)', color: '#B7D1F2', border: '1px solid rgba(139, 168, 200, 0.35)' },
      cyan: { background: 'rgba(59, 232, 255, 0.18)', color: '#5CE3E8', border: '1px solid rgba(59, 232, 255, 0.35)' },
      emerald: { background: 'rgba(52, 211, 153, 0.18)', color: '#6EE7B7', border: '1px solid rgba(52, 211, 153, 0.35)' },
      amber: { background: 'rgba(245, 158, 11, 0.18)', color: '#FDE68A', border: '1px solid rgba(245, 158, 11, 0.35)' },
      violet: { background: 'rgba(167, 139, 250, 0.18)', color: '#DDD6FE', border: '1px solid rgba(167, 139, 250, 0.35)' },
      rose: { background: 'rgba(236, 72, 153, 0.18)', color: '#FBCFE8', border: '1px solid rgba(236, 72, 153, 0.35)' },
      orange: { background: 'rgba(249, 115, 22, 0.18)', color: '#FFEDD5', border: '1px solid rgba(249, 115, 22, 0.35)' },
      gray: { background: 'rgba(255, 255, 255, 0.06)', color: '#95A0AD', border: '1px solid rgba(255, 255, 255, 0.12)' },
    },
  },

  // Progress bar
  progress: {
    trackHeight: 2,
    trackBackground: 'rgba(255,255,255,0.05)',
    trackBorderRadius: 9999,
    fillBackground: '#E2A45B',
    fillBorderRadius: 9999,
    transition: 'width 500ms cubic-bezier(0.2, 0.7, 0.2, 1)',
  },

  // Focus ring
  focusRing: {
    width: 2,
    offset: 2,
    color: 'var(--hub-accent)',
  },
} as const;

// ============================================================================
// 3D SCENE CONFIGURATION
// ============================================================================

export const cinematic3D = {
  // Renderer defaults
  renderer: {
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
    toneMapping: 'ACESFilmic',
    toneMappingExposure: 1.04,
    localClippingEnabled: true,
  },

  // Camera defaults
  camera: {
    fov: 42,
    near: 0.1,
    far: 80,
  },

  // Orbit controls
  orbit: {
    enableDamping: true,
    dampingFactor: 0.065,
    minDistance: 1.3,
    maxDistance: 14.5,
    maxPolarAngle: Math.PI * 0.485,
    autoRotate: true,
    autoRotateSpeed: 1.1,
  },

  // Environment
  environment: {
    intensity: 0.55,
    backgroundIntensity: 0.3,
  },

  // Fog
  fog: {
    cinema: { color: '#0C111B', density: 0.026, type: 'exp2' },
    turbine: { color: '#080C14', density: 0.022, type: 'exp2' },
    robotics: { color: '#0F141C', density: 0.024, type: 'exp2' },
    research: { color: '#0C111B', density: 0.026, type: 'exp2' },
    command: { color: '#070B14', density: 0.028, type: 'exp2' },
  },

  // Performance
  performance: {
    pixelRatioCap: { high: 2.0, medium: 1.5, low: 1.0 },
    renderScale: { high: 1.0, medium: 0.9, low: 0.8 },
    shadowMapSize: { high: 2048, medium: 1024, low: 512 },
    maxLights: { high: 8, medium: 4, low: 2 },
  },

  // Procedural detail
  procedural: {
    metalRoughnessRepeat: 3,
    metalBumpRepeat: 3,
    crystalRoughnessRepeat: 2,
    crystalBumpRepeat: 2,
    textureSize: 128,
  },
} as const;

// ============================================================================
// AUDIO (Ambient)
// ============================================================================

export const cinematicAudio = {
  // Ambient tones for stations
  stationTones: {
    overview: 392,  // G4
    about: 440,     // A4
    projects: 494,  // B4
    jarvis: 528,    // C5
    research: 587,  // D5
    robotics: 659,  // E5
    energy: 698,    // F5
    whiteboard: 784, // G5
    experiment: 880, // A5
    cube: 988,      // B5
  },

  // Default volume
  defaultVolume: 0.22,

  // Tone duration
  toneDuration: 0.08,

  // Ambient loops (paths to audio files)
  ambientLoops: {
    studio: '/audio/ambient-studio-loop.webm',
    turbine: '/audio/ambient-turbine-loop.webm',
    robotics: '/audio/ambient-robotics-loop.webm',
    research: '/audio/ambient-research-loop.webm',
    command: '/audio/ambient-command-loop.webm',
  },
} as const;

// ============================================================================
// EXPORT ALL AS DESIGN SYSTEM
// ============================================================================

export const designSystem = {
  colors: cinematicColors,
  materials: cinematicMaterials,
  lighting: cinematicLighting,
  camera: cinematicCamera,
  motion: cinematicMotion,
  spacing: cinematicSpacing,
  typography: cinematicTypography,
  postFX: cinematicPostFX,
  components: cinematicComponents,
  three: cinematic3D,
  audio: cinematicAudio,
} as const;

export type DesignSystem = typeof designSystem;

// Helper to get CSS custom property name
export function cssVar(path: string): string {
  return `var(--${path.replace(/\./g, '-')})`;
}

// Helper to generate CSS custom properties from design system
export function generateCSSVariables(): string {
  const vars: string[] = [];

  // Colors
  Object.entries(cinematicColors.bg).forEach(([key, value]) => {
    vars.push(`  --hub-bg-${key}: ${value};`);
  });
  Object.entries(cinematicColors.metallic).forEach(([key, value]) => {
    vars.push(`  --hub-metallic-${key}: ${value};`);
  });
  Object.entries(cinematicColors.light).forEach(([key, value]) => {
    vars.push(`  --hub-light-${key}: ${value};`);
  });
  Object.entries(cinematicColors.text).forEach(([key, value]) => {
    vars.push(`  --hub-text-${key}: ${value};`);
  });
  Object.entries(cinematicColors.border).forEach(([key, value]) => {
    vars.push(`  --hub-border-${key}: ${value};`);
  });
  Object.entries(cinematicColors.shadow).forEach(([key, value]) => {
    vars.push(`  --hub-shadow-${key}: ${value};`);
  });
  Object.entries(cinematicColors.gradient).forEach(([key, value]) => {
    vars.push(`  --hub-gradient-${key}: ${value};`);
  });

  // Spacing
  Object.entries(cinematicSpacing.component).forEach(([key, value]) => {
    vars.push(`  --hub-spacing-${key}: ${value}px;`);
  });
  Object.entries(cinematicSpacing.radius).forEach(([key, value]) => {
    vars.push(`  --hub-radius-${key}: ${value}px;`);
  });

  // Typography
  Object.entries(cinematicTypography.fontFamily).forEach(([key, value]) => {
    vars.push(`  --hub-font-${key}: ${value};`);
  });
  Object.entries(cinematicTypography.scale).forEach(([key, value]) => {
    vars.push(`  --hub-text-${key}: ${value};`);
  });
  Object.entries(cinematicTypography.lineHeight).forEach(([key, value]) => {
    vars.push(`  --hub-line-height-${key}: ${value};`);
  });
  Object.entries(cinematicTypography.letterSpacing).forEach(([key, value]) => {
    vars.push(`  --hub-letter-spacing-${key}: ${value};`);
  });

  // Motion
  Object.entries(cinematicMotion.duration).forEach(([key, value]) => {
    vars.push(`  --hub-duration-${key}: ${value};`);
  });
  Object.entries(cinematicMotion.easing).forEach(([key, value]) => {
    vars.push(`  --hub-easing-${key}: ${value};`);
  });

  return vars.join('\n');
}