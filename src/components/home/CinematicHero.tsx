import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import { isWebGLAvailable, releaseRenderer, watchContextLoss } from '../../lib/webglContext';
import { ArrowDown, Sparkles, Cpu, Wind, Brain, Atom } from 'lucide-react';
import { cinematicColors, cinematicLighting, cinematicCamera, cinematicMotion, cinematic3D, designSystem } from '../../lib/designSystem';

interface CinematicHeroProps {
  onEnterStudio?: () => void;
  onScrollToNext?: () => void;
}

const HERO_TAGLINES = [
  'Engineering Intelligence.',
  'Building Autonomous Systems.',
  'Creating Tomorrow.',
] as const;

const HERO_STATS = [
  { label: 'TRL 4 → 5', value: '90-Day Gate', accent: 'gold' },
  { label: 'ROS 2 Humble', value: 'PiPER 6-DOF', accent: 'steel' },
  { label: 'Multi-AI', value: 'JARVIS 5.0', accent: 'cyan' },
  { label: 'VNIT 2026', value: 'MME', accent: 'amber' },
] as const;

export const CinematicHero: React.FC<CinematicHeroProps> = ({
  onEnterStudio,
  onScrollToNext,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglStatus, setWebglStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [entered, setEntered] = useState(false);
  const [taglineIndex, setTaglineIndex] = useState(0);
  const [showStats, setShowStats] = useState(false);
  const enteredRef = useRef(false);
  const mousePosRef = useRef({ x: 0.5, y: 0.5 });
  const prefersReduced = useRef(false);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef(0);
  const startTimeRef = useRef(performance.now());

  useEffect(() => {
    enteredRef.current = entered;
  }, [entered]);

  // Check reduced motion preference
  useEffect(() => {
    prefersReduced.current =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Initialize Three.js scene
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let mounted = true;
    let cleanup = () => {};

    (async () => {
      try {
        if (!isWebGLAvailable()) {
          if (mounted) setWebglStatus('fallback');
          return;
        }

        const THREE = await import('three');
        const [{ OrbitControls }, { RoomEnvironment }] = await Promise.all([
          import('three/examples/jsm/controls/OrbitControls.js'),
          import('three/examples/jsm/environments/RoomEnvironment.js'),
        ]);

        if (!mounted || !mount) return;

        let renderer: import('three').WebGLRenderer;
        try {
          renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
          });
        } catch {
          if (mounted) setWebglStatus('fallback');
          return;
        }

        const canvas = renderer.domElement;
        canvas.className = 'w-full h-full block';
        canvas.setAttribute('aria-hidden', 'true');

        const unwatchContextLoss = watchContextLoss(canvas, () => {
          if (mounted) setWebglStatus('fallback');
        });

        const width = mount.clientWidth || window.innerWidth;
        const height = mount.clientHeight || window.innerHeight;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.04;

        mount.replaceChildren(canvas);
        if (mounted) setWebglStatus('ready');

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(cinematicLighting.cinema.bg);
        scene.fog = new THREE.FogExp2(cinematicLighting.cinema.fog, 0.026);

        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTex;
        scene.environmentIntensity = cinematicLighting.cinema.envIntensity;

        const camera = new THREE.PerspectiveCamera(
          cinematic3D.camera.fov,
          width / height,
          cinematic3D.camera.near,
          cinematic3D.camera.far
        );

        // Start further back for intro dolly
        const startDolly = cinematicCamera.studio.overview.pos;
        const targetPos = cinematicCamera.studio.overview.target;
        camera.position.set(
          startDolly[0] * (1 + cinematicLighting.cinema.introDolly * 0.5),
          startDolly[1] * (1 + cinematicLighting.cinema.introDolly * 0.3),
          startDolly[2] * (1 + cinematicLighting.cinema.introDolly)
        );

        const orbit = new OrbitControls(camera, canvas);
        orbit.enableDamping = true;
        orbit.dampingFactor = 0.065;
        orbit.minDistance = 3;
        orbit.maxDistance = 20;
        orbit.maxPolarAngle = Math.PI * 0.45;
        orbit.target.set(...targetPos);
        orbit.autoRotate = true;
        orbit.autoRotateSpeed = 0.3;

        // Lighting - Cinematic three-point
        const ambLight = new THREE.HemisphereLight(
          cinematicLighting.cinema.fillSky,
          cinematicLighting.cinema.fillGround,
          cinematicLighting.cinema.fillIntensity
        );

        const keyLight = new THREE.DirectionalLight(
          cinematicLighting.cinema.keyColor,
          cinematicLighting.cinema.keyIntensity
        );
        keyLight.position.set(...cinematicLighting.cinema.keyPos);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 50;
        keyLight.shadow.camera.left = -15;
        keyLight.shadow.camera.right = 15;
        keyLight.shadow.camera.top = 15;
        keyLight.shadow.camera.bottom = -15;

        const rimLight = new THREE.DirectionalLight(
          cinematicLighting.cinema.rimColor,
          cinematicLighting.cinema.rimIntensity
        );
        rimLight.position.set(...cinematicLighting.cinema.rimPos);

        // Core practical light
        const coreLight = new THREE.PointLight(
          cinematicLighting.cinema.coreColor,
          cinematicLighting.cinema.coreIntensity,
          0,
          cinematicLighting.cinema.coreDecay
        );
        coreLight.position.set(...cinematicLighting.cinema.corePos);
        coreLight.castShadow = true;

        scene.add(ambLight, keyLight, rimLight, coreLight);

        // Ground plane with subtle grid
        const grid = new THREE.GridHelper(40, 40, '#C6A46B', '#1E293B');
        grid.position.y = -2;
        scene.add(grid);

        // Hero Core Assembly - Multi-layer gyroscopic structure
        const heroGroup = new THREE.Group();
        scene.add(heroGroup);

        // Create procedural detail maps
        const createProceduralMaps = (THREE: typeof import('three')) => {
          const size = 128;
          const buildGray = (sampler: (x: number, y: number) => number, repeat = 3) => {
            const data = new Uint8Array(size * size * 4);
            for (let y = 0; y < size; y++) {
              for (let x = 0; x < size; x++) {
                const v = Math.max(0, Math.min(255, Math.round(sampler(x, y) * 255)));
                const idx = (y * size + x) * 4;
                data[idx] = data[idx + 1] = data[idx + 2] = v;
                data[idx + 3] = 255;
              }
            }
            const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(repeat, repeat);
            tex.generateMipmaps = true;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.needsUpdate = true;
            return tex;
          };

          const hash2d = (x: number, y: number) => {
            const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
            return n - Math.floor(n);
          };

          return {
            metalRoughness: buildGray((x, y) => 0.72 + hash2d(Math.floor(x / 6), y) * 0.18 + (hash2d(x, y) - 0.5) * 0.08),
            metalBump: buildGray((x, y) => 0.5 + Math.sin((y / size) * Math.PI * 32) * 0.12 + (hash2d(Math.floor(x / 8), y) - 0.5) * 0.35),
            crystalRoughness: buildGray((x, y) => 0.78 + hash2d(Math.floor(x / 4), Math.floor(y / 4)) * 0.14 + (hash2d(x, y) - 0.5) * 0.06, 2),
            crystalBump: buildGray((x, y) => 0.42 + hash2d(Math.floor(x / 4), Math.floor(y / 4)) * 0.25, 2),
          };
        };

        const pbrMaps = createProceduralMaps(THREE);

        // Materials
        const makeMat = (hex: string, metal = 0.6, rough = 0.25, emissive = '#000000', emissiveIntensity = 0) =>
          new THREE.MeshStandardMaterial({
            color: hex,
            metalness: metal,
            roughness: rough,
            roughnessMap: pbrMaps.metalRoughness,
            bumpMap: pbrMaps.metalBump,
            bumpScale: 0.008,
            emissive,
            emissiveIntensity,
          });

        const obsidianMat = makeMat('#111621', 0.45, 0.42);
        const titaniumMat = makeMat('#2A3446', 0.88, 0.24);
        const brassMat = makeMat('#C6A46B', 0.92, 0.20, '#4A3615', 0.22);
        const steelMat = makeMat('#8BA8C8', 0.85, 0.22);
        const cyanEmitMat = makeMat('#3BE8FF', 0.3, 0.2, '#3BE8FF', 1.3);
        const goldEmitMat = makeMat('#E6C48A', 0.65, 0.18, '#E6C48A', 2.5);

        // ===== CENTRAL CORE =====
        const coreGroup = new THREE.Group();
        coreGroup.position.y = 1.2;
        heroGroup.add(coreGroup);

        // Inner core - icosahedron with emissive gold
        const innerCoreGeo = new THREE.IcosahedronGeometry(0.6, 3);
        const innerCore = new THREE.Mesh(innerCoreGeo, goldEmitMat);
        coreGroup.add(innerCore);

        // Outer core - wireframe icosahedron
        const outerCoreGeo = new THREE.IcosahedronGeometry(0.95, 1);
        const outerCore = new THREE.Mesh(outerCoreGeo, makeMat('#C6A46B', 0.6, 0.2, '#C6A46B', 0.6));
        outerCore.material.wireframe = true;
        coreGroup.add(outerCore);

        // Three counter-rotating gimbal rings
        const ringConfigs = [
          { radius: 1.4, thickness: 0.025, rotX: Math.PI / 3, rotY: 0, speed: 0.4, color: '#C6A46B', emissive: 0.7 },
          { radius: 1.7, thickness: 0.018, rotX: 0, rotY: Math.PI / 3, speed: -0.3, color: '#3BE8FF', emissive: 0.75 },
          { radius: 2.0, thickness: 0.014, rotX: -Math.PI / 4, rotY: 0, speed: 0.25, color: '#8BA8C8', emissive: 0 },
        ];

        const rings: THREE.Mesh[] = [];
        ringConfigs.forEach(cfg => {
          const ringGeo = new THREE.TorusGeometry(cfg.radius, cfg.thickness, 16, 96);
          const ringMat = new THREE.MeshStandardMaterial({
            color: cfg.color,
            emissive: cfg.emissive > 0 ? cfg.color : '#000000',
            emissiveIntensity: cfg.emissive,
            metalness: cfg.emissive > 0 ? 0.3 : 0.85,
            roughness: cfg.emissive > 0 ? 0.2 : 0.22,
          });
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.rotation.x = cfg.rotX;
          ring.rotation.y = cfg.rotY;
          ring.userData.speed = cfg.speed;
          rings.push(ring);
          coreGroup.add(ring);
        });

        // Floating geometric slices through core
        const sliceGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.08, 32);
        const sliceMat = new THREE.MeshStandardMaterial({
          color: '#222B38',
          metalness: 0.75,
          roughness: 0.22,
          transparent: true,
          opacity: 0.8,
        });
        for (let i = -1; i <= 1; i++) {
          const slice = new THREE.Mesh(sliceGeo, sliceMat);
          slice.position.y = i * 0.3;
          slice.userData.baseY = i * 0.3;
          slice.userData.dir = i;
          coreGroup.add(slice);
        }

        // ===== ORBITING SATELLITE NODES =====
        const satelliteGroup = new THREE.Group();
        heroGroup.add(satelliteGroup);

        const satelliteData = [
          { name: 'Robotics', color: '#38BDF8', angle: 0, distance: 4.5, height: 0.5, icon: Cpu },
          { name: 'Energy', color: '#34D399', angle: 2.1, distance: 4.2, height: -0.2, icon: Wind },
          { name: 'AI Core', color: '#3BE8FF', angle: 4.2, distance: 4.8, height: 0.8, icon: Brain },
          { name: 'Research', color: '#A78BFA', angle: 5.8, distance: 4.0, height: -0.5, icon: Atom },
        ];

        const satelliteNodes: Array<{ group: THREE.Group; data: typeof satelliteData[0]; baseAngle: number }> = [];

        satelliteData.forEach((data, idx) => {
          const satGroup = new THREE.Group();

          // Orbital path ring
          const orbitRingGeo = new THREE.TorusGeometry(data.distance, 0.006, 8, 128);
          const orbitRingMat = new THREE.MeshBasicMaterial({
            color: data.color,
            transparent: true,
            opacity: 0.15
          });
          const orbitRing = new THREE.Mesh(orbitRingGeo, orbitRingMat);
          orbitRing.rotation.x = -Math.PI / 2;
          satelliteGroup.add(orbitRing);

          // Satellite body
          const bodyGeo = new THREE.OctahedronGeometry(0.25, 1);
          const bodyMat = makeMat(data.color, 0.7, 0.22, data.color, 0.6);
          const body = new THREE.Mesh(bodyGeo, bodyMat);
          satGroup.add(body);

          // Emissive ring
          const emitRingGeo = new THREE.TorusGeometry(0.38, 0.01, 10, 48);
          const emitRingMat = makeMat(data.color, 0.3, 0.2, data.color, 1.0);
          const emitRing = new THREE.Mesh(emitRingGeo, emitRingMat);
          emitRing.rotation.x = Math.PI / 3;
          satGroup.add(emitRing);

          // Position on orbital path
          satGroup.position.set(
            Math.cos(data.angle) * data.distance,
            data.height,
            Math.sin(data.angle) * data.distance
          );

          satelliteGroup.add(satGroup);
          satelliteNodes.push({ group: satGroup, data, baseAngle: data.angle });
        });

        // ===== AMBIENT PARTICLES =====
        const particleCount = 300;
        const particlePositions = new Float32Array(particleCount * 3);
        for (let i = 0; i < particleCount; i++) {
          const radius = 8 + Math.random() * 12;
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1) * 0.6; // Flattened sphere
          particlePositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
          particlePositions[i * 3 + 1] = radius * Math.cos(phi) * 0.5;
          particlePositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
        }
        const particleGeo = new THREE.BufferGeometry();
        particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
        const particleMat = new THREE.PointsMaterial({
          color: '#C6A46B',
          size: 0.04,
          transparent: true,
          opacity: 0.35,
          sizeAttenuation: true,
        });
        const particles = new THREE.Points(particleGeo, particleMat);
        heroGroup.add(particles);

        // ===== VOLUMETRIC LIGHT BEAMS =====
        const beamGroup = new THREE.Group();
        scene.add(beamGroup);

        const beamGeo = new THREE.CylinderGeometry(0.1, 1.5, 25, 16, 1, true);
        const beamMat = new THREE.MeshBasicMaterial({
          color: '#C6A46B',
          transparent: true,
          opacity: 0.03,
          side: THREE.DoubleSide,
          depthWrite: false,
        });

        for (let i = 0; i < 3; i++) {
          const beam = new THREE.Mesh(beamGeo, beamMat);
          beam.position.set(
            (i - 1) * 8,
            10,
            -5
          );
          beam.rotation.x = -Math.PI / 2 + 0.3;
          beam.rotation.z = (i - 1) * 0.15;
          beam.userData.index = i;
          beamGroup.add(beam);
        }

        // Resize handler
        const resizeObs = new ResizeObserver(() => {
          if (!mount || !mounted) return;
          const w = mount.clientWidth;
          const h = mount.clientHeight;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        });
        resizeObs.observe(mount);

        if (mounted) setWebglStatus('ready');

        // Animation loop (pauses when off-screen or hidden)
        let isOnScreen = true;
        const visObs =
          typeof IntersectionObserver !== 'undefined'
            ? new IntersectionObserver(
                (entries) => {
                  const visibleNow = entries.some((e) => e.isIntersecting);
                  if (visibleNow && !isOnScreen) {
                    lastTimeRef.current = performance.now();
                  }
                  isOnScreen = visibleNow;
                },
                { threshold: 0.05 }
              )
            : null;
        visObs?.observe(mount);

        const animate = (now: number) => {
          rafRef.current = requestAnimationFrame(animate);
          if (document.hidden || !isOnScreen) return;

          const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
          lastTimeRef.current = now;
          const elapsed = (now - startTimeRef.current) / 1000;

          // Intro dolly transition
          if (elapsed < cinematicLighting.cinema.introSeconds) {
            const progress = elapsed / cinematicLighting.cinema.introSeconds;
            const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
            const dollyAmount = cinematicLighting.cinema.introDolly * (1 - eased);

            camera.position.lerp(
              new THREE.Vector3(
                startDolly[0] * (1 + dollyAmount * 0.5),
                startDolly[1] * (1 + dollyAmount * 0.3),
                startDolly[2] * (1 + dollyAmount)
              ),
              0.02
            );
          }

          // Orbit controls
          orbit.update();

          // Core group slow rotation
          coreGroup.rotation.y += dt * 0.08;
          coreGroup.rotation.x += dt * 0.02;

          // Counter-rotating rings
          rings.forEach((ring, i) => {
            ring.rotation.z += dt * ring.userData.speed;
            ring.rotation.y += dt * ring.userData.speed * 0.3;
          });

          // Floating slices
          coreGroup.children.forEach(child => {
            if (child.userData.baseY !== undefined) {
              child.position.y = child.userData.baseY + child.userData.dir * Math.sin(elapsed * 0.7) * 0.12;
            }
          });

          // Satellite orbital motion
          satelliteNodes.forEach(({ group, data, baseAngle }) => {
            const angle = baseAngle + elapsed * 0.15;
            group.position.x = Math.cos(angle) * data.distance;
            group.position.z = Math.sin(angle) * data.distance;
            group.rotation.y += dt * 0.5;
            group.rotation.x = Math.sin(elapsed * 0.8) * 0.15;
          });

          // Particle field slow rotation
          particles.rotation.y += dt * 0.005;

          // Volumetric beams subtle pulse
          beamGroup.children.forEach((beam, i) => {
            if (beam instanceof THREE.Mesh) {
              const pulse = 0.03 + Math.sin(elapsed * 0.8 + i) * 0.005;
              beam.material.opacity = pulse;
              beam.scale.y = 1 + Math.sin(elapsed * 0.6 + i) * 0.05;
            }
          });

          // Mouse parallax
          if (enteredRef.current) {
            const parallaxX = (mousePosRef.current.x - 0.5) * 0.4;
            const parallaxY = (mousePosRef.current.y - 0.5) * 0.3;
            camera.position.x += (parallaxX - camera.position.x + startDolly[0]) * 0.02;
            camera.position.y += (parallaxY - camera.position.y + startDolly[1]) * 0.02;
          }

          renderer.render(scene, camera);
        };

        // Render first frame
        renderer.render(scene, camera);
        rafRef.current = requestAnimationFrame(animate);

        cleanup = () => {
          cancelAnimationFrame(rafRef.current);
          visObs?.disconnect();
          resizeObs.disconnect();
          unwatchContextLoss();
          orbit.dispose();
          envTex.dispose();
          pmrem.dispose();
          Object.values(pbrMaps).forEach(t => t.dispose());
          scene.traverse(obj => {
            if (obj instanceof THREE.Mesh) {
              if (obj.geometry) obj.geometry.dispose();
              if (obj.material) {
                if (Array.isArray(obj.material)) {
                  obj.material.forEach((m: THREE.Material) => m.dispose());
                } else {
                  obj.material.dispose();
                }
              }
            }
          });
          releaseRenderer(renderer);
        };
      } catch (err) {
        console.error('[CinematicHero] WebGL init failed:', err);
        if (mounted) setWebglStatus('fallback');
      }
    })();

    return () => {
      mounted = false;
      cleanup();
    };
  }, []);

  // Tagline rotation
  useEffect(() => {
    if (prefersReduced.current) return;
    const interval = setInterval(() => {
      setTaglineIndex(prev => (prev + 1) % HERO_TAGLINES.length);
    }, 3500);
    return () => clearInterval(interval);
  }, []);

  // Show stats after entrance
  useEffect(() => {
    if (entered) {
      const timer = setTimeout(() => setShowStats(true), 800);
      return () => clearTimeout(timer);
    }
  }, [entered]);

  // Mouse move for parallax
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mousePosRef.current = {
      x: (e.clientX - rect.left) / Math.max(1, rect.width),
      y: (e.clientY - rect.top) / Math.max(1, rect.height),
    };
  }, []);

  const handleEnter = () => {
    setEntered(true);
    onEnterStudio?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleEnter();
    }
  };

  return (
    <div
      className="relative w-full h-screen bg-[#050608] overflow-hidden"
      onMouseMove={handleMouseMove}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="region"
      aria-label="Cinematic hero experience"
    >
      {/* Dedicated empty Three.js mount container (React never manages children inside mountRef) */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      />

      {webglStatus === 'loading' && (
        <div className="absolute inset-0 z-30 bg-[#050608] flex items-center justify-center">
          <div className="text-center space-y-6">
            <div className="w-16 h-16 border-2 border-[#C6A46B]/30 border-t-[#C6A46B] rounded-full animate-spin mx-auto" />
            <p className="font-mono text-sm text-slate-400">Initializing Cinematic Engine...</p>
          </div>
        </div>
      )}

      {webglStatus === 'fallback' && (
        <div className="absolute inset-0 z-30 bg-[#050608] flex flex-col items-center justify-center p-8">
          <div className="text-center space-y-8 max-w-2xl">
            <div className="space-y-4">
              <p className="font-mono text-xs tracking-[0.3em] uppercase text-[#C6A46B]">
                Engineering · Robotics · AI
              </p>
              <h1 className="font-serif text-5xl sm:text-7xl font-bold text-[#F5F3EF] tracking-tight leading-[1.02]">
                Yashwanth
              </h1>
              <p className="text-lg text-slate-300 max-w-xl mx-auto">
                An interactive 3D studio for hardware engineering, JARVIS AI, and creative work.
              </p>
            </div>

            <button
              onClick={handleEnter}
              className="group relative w-36 h-36 rounded-full flex flex-col items-center justify-center gap-1 bg-gradient-to-b from-[#151D2C]/92 to-[#080B12]/95 border border-[#C6A46B]/80 text-xs font-bold tracking-[0.22em] text-[#F5F3EF] hover:scale-105 hover:border-[#E8D5B0] transition-all cursor-pointer shadow-[0_0_65px_rgba(198,164,107,0.34)]"
            >
              <svg
                viewBox="0 0 120 120"
                className="pointer-events-none absolute -inset-3 w-[calc(100%+1.5rem)] h-[calc(100%+1.5rem)] text-[#C6A46B]/45 group-hover:text-[#3BE8FF]/65 transition-colors"
                aria-hidden="true"
              >
                <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="10 8" />
                <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.55" />
              </svg>
              <Sparkles className="w-4 h-4 text-[#C6A46B] group-hover:text-[#3BE8FF] transition-colors" />
              <span>ENTER STUDIO</span>
            </button>

            <div className="flex items-center justify-center gap-6 text-sm text-slate-400">
              <button onClick={() => onEnterStudio?.()} className="hover:text-white underline cursor-pointer">Enter 2D Studio</button>
              <span>·</span>
              <button onClick={() => onEnterStudio?.()} className="hover:text-white underline cursor-pointer">Classic HUD</button>
            </div>
          </div>
        </div>
      )}

      {/* Vignette overlay */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background: 'radial-gradient(circle at 50% 50%, transparent 52%, rgba(5, 7, 10, 0.72) 100%)'
        }}
      />

      {/* Floating UI Layer */}
      <div className="relative z-20 flex flex-col h-full">
        {/* Top Brand */}
        <header className="flex items-center justify-between p-6 px-8">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#C6A46B] to-[#E8D5B0] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#050608]" />
            </div>
            <span className="font-mono text-xs tracking-[0.22em] uppercase text-[#C6A46B] font-bold hidden sm:block">
              Yashwanth Hub
            </span>
          </div>
          <nav className="flex items-center gap-6 hidden md:flex">
            {['Universe', 'Scrolltide', 'Robotics Lab', 'Energy Lab', 'JARVIS'].map((item, i) => (
              <button
                key={item}
                className="text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer px-2 py-1 rounded"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                {item}
              </button>
            ))}
          </nav>
        </header>

        {/* Center Hero Content */}
        <main className="flex-1 flex flex-col items-center justify-center px-6 text-center">
          {/* Animated Taglines */}
          <div
            className="mb-8 min-h-[80px] flex items-center justify-center"
            style={{ perspective: '1000px' }}
          >
            {HERO_TAGLINES.map((tagline, i) => (
              <motion.p
                key={tagline}
                className="absolute w-full text-center"
                style={{
                  opacity: taglineIndex === i ? 1 : 0,
                  transform: taglineIndex === i
                    ? 'translateY(0) rotateX(0)'
                    : taglineIndex > i
                      ? 'translateY(-30px) rotateX(-90deg)'
                      : 'translateY(30px) rotateX(90deg)',
                  transition: 'all 700ms cubic-bezier(0.2, 0.7, 0.2, 1)',
                  fontFamily: "'Bricolage Grotesque', sans-serif",
                  fontSize: 'clamp(2rem, 4vw, 4rem)',
                  fontWeight: 600,
                  letterSpacing: '-0.035em',
                  lineHeight: 1.15,
                  color: '#F5F3EF',
                  textShadow: '0 8px 32px rgba(0, 0, 0, 0.6)',
                }}
              >
                {tagline}
              </motion.p>
            ))}
          </div>

          {/* Main Title */}
          <h1 className="font-serif text-5xl sm:text-7xl md:text-8xl font-bold text-[#F5F3EF] tracking-tight leading-[1.02] mb-6" style={{ maxWidth: '900px' }}>
            Yashwanth
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-xl text-slate-300 max-w-3xl mx-auto mb-12 leading-relaxed">
            Engineering Intelligence. Building Autonomous Systems. Creating Tomorrow.
          </p>

          {/* Stats Row */}
          <div
            className="flex flex-wrap items-center justify-center gap-4 md:gap-8 mb-16"
            style={{ opacity: showStats ? 1 : 0, transform: showStats ? 'translateY(0)' : 'translateY(20px)', transition: 'all 800ms cubic-bezier(0.2, 0.7, 0.2, 1)' }}
          >
            {HERO_STATS.map((stat, i) => (
              <div
                key={stat.label}
                className="flex flex-col items-center gap-1 px-4 py-3 rounded-2xl border transition-all cursor-pointer group"
                style={{
                  borderColor: `rgba(${stat.accent === 'gold' ? '198, 164, 107' : stat.accent === 'steel' ? '139, 168, 200' : stat.accent === 'cyan' ? '59, 232, 255' : '245, 158, 11'}, 0.2)`,
                  background: `rgba(${stat.accent === 'gold' ? '198, 164, 107' : stat.accent === 'steel' ? '139, 168, 200' : stat.accent === 'cyan' ? '59, 232, 255' : '245, 158, 11'}, 0.06)`,
                  animationDelay: `${i * 120}ms`,
                }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs tracking-wider" style={{ color: stat.accent === 'gold' ? '#C6A46B' : stat.accent === 'steel' ? '#8BA8C8' : stat.accent === 'cyan' ? '#3BE8FF' : '#F59E0B' }}>
                    {stat.label}
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: stat.accent === 'gold' ? '#C6A46B' : stat.accent === 'steel' ? '#8BA8C8' : stat.accent === 'cyan' ? '#3BE8FF' : '#F59E0B' }} />
                </div>
                <span className="font-mono text-sm font-bold text-[#F5F3EF] group-hover:scale-110 transition-transform">
                  {stat.value}
                </span>
              </div>
            ))}
          </div>

          {/* Enter Button */}
          <button
            onClick={handleEnter}
            className="group relative w-40 h-40 md:w-48 md:h-48 rounded-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-b from-[#151D2C]/92 to-[#080B12]/95 border border-[#C6A46B]/80 text-xs font-bold tracking-[0.22em] text-[#F5F3EF] hover:scale-105 hover:border-[#E8D5B0] transition-all cursor-pointer shadow-[0_0_80px_rgba(198,164,107,0.4)]"
            style={{ animationDelay: showStats ? '200ms' : '0ms', opacity: showStats ? 1 : 0, transform: showStats ? 'scale(1)' : 'scale(0.9)', transition: 'all 800ms cubic-bezier(0.2, 0.7, 0.2, 1)' }}
          >
            <svg
              viewBox="0 0 120 120"
              className="pointer-events-none absolute -inset-4 w-[calc(100%+2rem)] h-[calc(100%+2rem)] text-[#C6A46B]/45 group-hover:text-[#3BE8FF]/65 transition-colors"
              aria-hidden="true"
            >
              <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="10 8" />
              <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.55" />
            </svg>
            <Sparkles className="w-5 h-5 md:w-6 md:h-6 text-[#C6A46B] group-hover:text-[#3BE8FF] transition-colors" />
            <span>ENTER STUDIO</span>
          </button>

          {/* Scroll Indicator */}
          <div className="mt-16 flex flex-col items-center gap-3 animate-bounce" style={{ animationDuration: '2.5s' }}>
            <ArrowDown className="w-6 h-6 text-[#C6A46B]/60" />
            <span className="font-mono text-xs text-slate-400 uppercase tracking-wider">Scroll to Explore</span>
          </div>
        </main>

        {/* Bottom Indicators */}
        <footer className="flex items-center justify-between p-6 px-8 border-t border-white/10">
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#C6A46B]" />
              WebGL 2.0
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#3BE8FF]" />
              60 FPS Target
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[#34D399]" />
              Prefers Reduced Motion: {prefersReduced.current ? 'Yes' : 'No'}
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-400">
            <kbd className="px-2 py-1 bg-white/5 border border-white/10 rounded">Enter</kbd>
            <span>Enter Studio</span>
            <kbd className="px-2 py-1 bg-white/5 border border-white/10 rounded">Space</kbd>
            <span>Orbit Camera</span>
          </div>
        </footer>
      </div>

      {/* Reduced motion style */}
      <style>{`
        @media (prefers-reduced-motion: reduce) {
          .animate-bounce { animation: none; }
          * { transition-duration: 1ms !important; animation-duration: 1ms !important; }
        }
      `}</style>
    </div>
  );
};