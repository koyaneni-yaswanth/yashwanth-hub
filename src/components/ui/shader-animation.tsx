'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { isWebGLAvailable, releaseRenderer, watchContextLoss } from '../../lib/webglContext';

interface ShaderAnimationProps {
  className?: string;
  /** Pause the shader loop on demand (e.g. when covered or inactive). */
  paused?: boolean;
  /** Mark the canvas container decorative for assistive tech (default true). */
  ariaHidden?: boolean;
}

export function ShaderAnimation({
  className = 'w-full h-screen',
  paused = false,
  ariaHidden = true,
}: ShaderAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());
  const pausedRef = useRef(paused);
  const sceneRef = useRef<{
    camera: THREE.Camera;
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    uniforms: { time: { value: number }; resolution: { value: THREE.Vector2 } };
    animationId: number;
    syncLoop?: () => void;
  } | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
    sceneRef.current?.syncLoop?.();
  }, [paused]);

  useEffect(() => {
    if (!containerRef.current || !isWebGLAvailable()) return;

    const container = containerRef.current;
    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let reducedMotion = Boolean(motionQuery?.matches);
    let inView = true;
    let tabVisible = typeof document === 'undefined' || document.visibilityState !== 'hidden';
    let disposed = false;

    const vertexShader = `
      void main() {
        gl_Position = vec4( position, 1.0 );
      }
    `;

    const fragmentShader = `
      #define TWO_PI 6.2831853072
      #define PI 3.14159265359

      precision highp float;
      uniform vec2 resolution;
      uniform float time;

      void main(void) {
        vec2 uv = (gl_FragCoord.xy * 2.0 - resolution.xy) / min(resolution.x, resolution.y);
        float t = time*0.05;
        float lineWidth = 0.002;

        vec3 color = vec3(0.0);
        for(int j = 0; j < 3; j++){
          for(int i=0; i < 5; i++){
            color[j] += lineWidth*float(i*i) / abs(fract(t - 0.01*float(j)+float(i)*0.01)*5.0 - length(uv) + mod(uv.x+uv.y, 0.2));
          }
        }
        
        gl_FragColor = vec4(color[0],color[1],color[2],1.0);
      }
    `;

    const camera = new THREE.Camera();
    camera.position.z = 1;

    const scene = new THREE.Scene();
    const geometry = new THREE.PlaneGeometry(2, 2);

    const uniforms = {
      time: { value: 1.0 },
      resolution: { value: new THREE.Vector2() },
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
    });

    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const unwatchLoss = watchContextLoss(renderer.domElement, () => {
      setWebglFailed(true);
    });

    const onResize = () => {
      const width = Math.max(container.clientWidth, 1);
      const height = Math.max(container.clientHeight, 1);
      renderer.setSize(width, height, false);
      uniforms.resolution.value.x = renderer.domElement.width;
      uniforms.resolution.value.y = renderer.domElement.height;
      if (reducedMotion || pausedRef.current) {
        renderer.render(scene, camera);
      }
    };

    onResize();
    window.addEventListener('resize', onResize, false);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);

    const renderFrame = () => {
      renderer.render(scene, camera);
    };

    const tick = () => {
      if (disposed || reducedMotion || pausedRef.current || !inView || !tabVisible) {
        if (sceneRef.current) sceneRef.current.animationId = 0;
        return;
      }
      uniforms.time.value += 0.05;
      renderFrame();
      if (sceneRef.current) {
        sceneRef.current.animationId = requestAnimationFrame(tick);
      }
    };

    const syncLoop = () => {
      if (disposed || !sceneRef.current) return;
      const shouldRun = !reducedMotion && !pausedRef.current && inView && tabVisible;
      if (shouldRun && sceneRef.current.animationId === 0) {
        sceneRef.current.animationId = requestAnimationFrame(tick);
      } else if (!shouldRun && sceneRef.current.animationId !== 0) {
        cancelAnimationFrame(sceneRef.current.animationId);
        sceneRef.current.animationId = 0;
      }
    };

    sceneRef.current = {
      camera,
      scene,
      renderer,
      uniforms,
      animationId: 0,
      syncLoop,
    };

    // Always draw an initial frame (preserves static state when reduced motion is active).
    renderFrame();
    syncLoop();

    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      if (reducedMotion) renderFrame();
      syncLoop();
    };
    motionQuery?.addEventListener?.('change', onMotionChange);

    const onVisibilityChange = () => {
      tabVisible = document.visibilityState !== 'hidden';
      syncLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((entry) => entry.isIntersecting);
              syncLoop();
            },
            { threshold: 0.01 }
          )
        : null;
    intersectionObserver?.observe(container);

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      motionQuery?.removeEventListener?.('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      unwatchLoss();

      if (sceneRef.current && sceneRef.current.animationId !== 0) {
        cancelAnimationFrame(sceneRef.current.animationId);
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      releaseRenderer(renderer);
      sceneRef.current = null;
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        className={className}
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(226,164,91,0.18), rgba(92,227,232,0.08) 45%, #0d1014 80%)',
        }}
        aria-hidden={ariaHidden}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={className}
      aria-hidden={ariaHidden}
      style={{
        background: '#000',
        overflow: 'hidden',
      }}
    />
  );
}
