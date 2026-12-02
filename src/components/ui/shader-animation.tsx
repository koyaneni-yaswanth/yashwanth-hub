'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { isWebGLAvailable, releaseRenderer, watchContextLoss } from '../../lib/webglContext';

interface ShaderAnimationProps {
  className?: string;
}

export function ShaderAnimation({ className = 'w-full h-screen' }: ShaderAnimationProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(() => !isWebGLAvailable());
  const sceneRef = useRef<{
    camera: THREE.Camera;
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    uniforms: { time: { value: number }; resolution: { value: THREE.Vector2 } };
    animationId: number;
  } | null>(null);

  useEffect(() => {
    if (!containerRef.current || !isWebGLAvailable()) return;

    const container = containerRef.current;
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    container.appendChild(renderer.domElement);

    const unwatchLoss = watchContextLoss(renderer.domElement, () => {
      setWebglFailed(true);
    });

    const onWindowResize = () => {
      const width = Math.max(container.clientWidth, 1);
      const height = Math.max(container.clientHeight, 1);
      renderer.setSize(width, height);
      uniforms.resolution.value.x = renderer.domElement.width;
      uniforms.resolution.value.y = renderer.domElement.height;
    };

    onWindowResize();
    window.addEventListener('resize', onWindowResize, false);

    sceneRef.current = {
      camera,
      scene,
      renderer,
      uniforms,
      animationId: 0,
    };

    const animate = () => {
      const animationId = requestAnimationFrame(animate);
      uniforms.time.value += reducedMotion ? 0 : 0.05;
      renderer.render(scene, camera);

      if (sceneRef.current) {
        sceneRef.current.animationId = animationId;
      }
    };

    animate();

    return () => {
      window.removeEventListener('resize', onWindowResize);
      unwatchLoss();

      if (sceneRef.current) {
        cancelAnimationFrame(sceneRef.current.animationId);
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
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        background: '#000',
        overflow: 'hidden',
      }}
    />
  );
}
