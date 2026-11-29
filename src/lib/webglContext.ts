/**
 * Shared WebGL lifecycle helpers.
 *
 * Browsers cap the number of live WebGL contexts (mobile Chrome/Safari can be as
 * low as 8, and older Android GPUs lower). `renderer.dispose()` frees GPU
 * resources but does NOT release the context itself, so every scene that
 * mounts/unmounts while navigating leaks one context until GC — eventually the
 * browser kills the oldest context, which blanks whatever scene is on screen.
 *
 * Every Three.js scene in the hub should:
 *   1. call `isWebGLAvailable()` before downloading three.js at all,
 *   2. call `watchContextLoss()` after creating the renderer,
 *   3. call `releaseRenderer()` in its cleanup instead of `renderer.dispose()`.
 */

type MinimalRenderer = {
  dispose: () => void;
  forceContextLoss: () => void;
  domElement: HTMLCanvasElement;
};

let cachedAvailability: boolean | null = null;

/** Cheap probe that never touches three.js. Result is cached per page load. */
export function isWebGLAvailable(): boolean {
  if (cachedAvailability !== null) return cachedAvailability;
  if (typeof document === 'undefined') return (cachedAvailability = false);
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return (cachedAvailability = false);
    // Release the probe context immediately so it does not count against the cap.
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return (cachedAvailability = true);
  } catch {
    return (cachedAvailability = false);
  }
}

/** Test hook: lets unit tests reset the cache. */
export function __resetWebGLAvailabilityCache(): void {
  cachedAvailability = null;
}

/**
 * Dispose GPU resources, actively release the context, and detach the canvas.
 * Safe to call more than once.
 */
export function releaseRenderer(renderer: MinimalRenderer | null | undefined): void {
  if (!renderer) return;
  try {
    renderer.dispose();
  } catch {
    /* already disposed */
  }
  // Mark as intentional so watchContextLoss() does not treat it as a crash.
  renderer.domElement.dataset.webglReleasing = '1';
  try {
    renderer.forceContextLoss();
  } catch {
    /* context already lost */
  }
  try {
    renderer.domElement.remove();
  } catch {
    /* detached */
  }
}

/**
 * Listen for the browser dropping our context (GPU reset, too many contexts,
 * driver crash). Calls `onLost` once so the caller can switch to its 2D
 * fallback instead of showing a frozen black canvas. Returns an unsubscribe.
 */
export function watchContextLoss(canvas: HTMLCanvasElement, onLost: () => void): () => void {
  let fired = false;
  const handler = (ev: Event) => {
    ev.preventDefault();
    if (fired || canvas.dataset.webglReleasing === '1') return;
    fired = true;
    onLost();
  };
  canvas.addEventListener('webglcontextlost', handler, false);
  return () => canvas.removeEventListener('webglcontextlost', handler, false);
}
