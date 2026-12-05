import React, { Suspense, useRef, useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import * as THREE from 'three';
import { isWebGLAvailable, releaseRenderer, watchContextLoss } from '../../lib/webglContext';
import { Wind, RotateCcw, Expand, Layers, Download, Box, HelpCircle } from 'lucide-react';
import { cinematicLighting, cinematicCamera, cinematicMotion, cinematic3D, designSystem } from '../../lib/designSystem';

interface PawanShaktiLabProps {
  onClose?: () => void;
  fullscreen?: boolean;
}

const GEAR_SPECS = {
  sun: { teeth: 12, pitchRadius: 0.07, toothDepth: 0.022, thickness: 0.15, boreRadius: 0.022 },
  planet: { teeth: 12, pitchRadius: 0.07, toothDepth: 0.022, thickness: 0.13, boreRadius: 0.018 },
  ring: { teeth: 36, innerPitchRadius: 0.21, outerRadius: 0.255, toothDepth: 0.022, thickness: 0.14 },
} as const;

function createGearGeometry(
  THREE: typeof import('three'),
  opts: { teeth: number; pitchRadius: number; toothDepth: number; thickness: number; boreRadius: number }
): THREE.ExtrudeGeometry {
  const { teeth, pitchRadius, toothDepth, thickness, boreRadius } = opts;
  const shape = new THREE.Shape();
  const rootR = pitchRadius - toothDepth * 0.55;
  const tipR = pitchRadius + toothDepth * 0.45;
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.54;
    const a4 = a0 + step * 0.68;

    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * tipR, Math.sin(a2) * tipR);
    shape.lineTo(Math.cos(a3) * tipR, Math.sin(a3) * tipR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  if (boreRadius > 0.004) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, boreRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

function createRingGearGeometry(
  THREE: typeof import('three'),
  opts: { teeth: number; innerPitchRadius: number; outerRadius: number; toothDepth: number; thickness: number }
): THREE.ExtrudeGeometry {
  const { teeth, innerPitchRadius, outerRadius, toothDepth, thickness } = opts;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);

  const hole = new THREE.Path();
  const rootR = innerPitchRadius + toothDepth * 0.5;
  const tipR = innerPitchRadius - toothDepth * 0.5;
  const step = (Math.PI * 2) / teeth;

  for (let i = teeth - 1; i >= 0; i--) {
    const a0 = i * step;
    const a4 = a0 + step * 0.68;
    const a3 = a0 + step * 0.54;
    const a2 = a0 + step * 0.32;
    const a1 = a0 + step * 0.18;

    const pEndx = Math.cos(a0 + step) * rootR;
    const pEndy = Math.sin(a0 + step) * rootR;
    if (i === teeth - 1) hole.moveTo(pEndx, pEndy);
    else hole.lineTo(pEndx, pEndy);

    hole.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
    hole.lineTo(Math.cos(a3) * tipR, Math.sin(a3) * tipR);
    hole.lineTo(Math.cos(a2) * tipR, Math.sin(a2) * tipR);
    hole.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

export const PawanShaktiLab: React.FC<PawanShaktiLabProps> = ({
  onClose,
  fullscreen = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglStatus, setWebglStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [windSpeed, setWindSpeed] = useState(6.5);
  const [showAirflow, setShowAirflow] = useState(true);
  const [lighting, setLighting] = useState<'cinema' | 'workshop' | 'lab'>('cinema');
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<'iso' | 'front' | 'top' | 'side'>('iso');
  const [exploded, setExploded] = useState(0);
  const [cutawayEnabled, setCutawayEnabled] = useState(false);
  const [cutawayY, setCutawayY] = useState(1.25);
  const [showUI, setShowUI] = useState(true);
  const prefersReduced = useRef(false);
  const rafRef = useRef<number>(0);
  const lastTimeRef = useRef(0);
  const startTimeRef = useRef(performance.now());

  useEffect(() => {
    prefersReduced.current =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }, []);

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

        let renderer: THREE.WebGLRenderer;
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
        const unwatchContextLoss = watchContextLoss(canvas, () => {
          if (mounted) setWebglStatus('fallback');
        });

        const width = Math.max(280, mount.clientWidth || 520);
        const height = Math.max(240, mount.clientHeight || 380);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(width, height, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
        renderer.localClippingEnabled = true;
        mount.innerHTML = '';
        mount.appendChild(canvas);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(cinematicLighting.turbine.bg);
        scene.fog = new THREE.FogExp2(cinematicLighting.turbine.fog, 0.022);

        const pmrem = new THREE.PMREMGenerator(renderer);
        const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTex;
        scene.environmentIntensity = cinematicLighting.turbine.envIntensity;

        const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
        camera.position.set(3.2, 2.25, 3.6);

        const orbit = new OrbitControls(camera, canvas);
        orbit.enableDamping = true;
        orbit.dampingFactor = 0.08;
        orbit.target.set(0, 0.65, 0);
        orbit.minDistance = 1.3;
        orbit.maxDistance = 12;

        const camPresets = [
          { id: 'iso' as const, label: 'Iso', pos: [3.2, 2.25, 3.6], target: [0, 0.65, 0] },
          { id: 'front' as const, label: 'Front', pos: [0, 0.85, 4.35], target: [0, 0.72, 0] },
          { id: 'top' as const, label: 'Top', pos: [0, 4.75, 0.02], target: [0, 0.65, 0] },
          { id: 'side' as const, label: 'Side', pos: [4.35, 0.85, 0], target: [0, 0.72, 0] },
        ];

        const applyCamPreset = (presetId: 'iso' | 'front' | 'top' | 'side') => {
          const specCam = camPresets.find((c) => c.id === presetId) ?? camPresets[0];
          camera.position.set(specCam.pos[0], specCam.pos[1], specCam.pos[2]);
          orbit.target.set(specCam.target[0], specCam.target[1], specCam.target[2]);
          orbit.update();
        };

        // Lighting - Turbine Lab preset
        const ambLight = new THREE.HemisphereLight(
          cinematicLighting.turbine.fillSky,
          cinematicLighting.turbine.fillGround,
          cinematicLighting.turbine.fillIntensity
        );

        const keyLight = new THREE.DirectionalLight(
          cinematicLighting.turbine.keyColor,
          cinematicLighting.turbine.keyIntensity
        );
        keyLight.position.set(...cinematicLighting.turbine.keyPos);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;

        const rimLight = new THREE.DirectionalLight(
          cinematicLighting.turbine.rimColor,
          cinematicLighting.turbine.rimIntensity
        );
        rimLight.position.set(...cinematicLighting.turbine.rimPos);

        const coreLight = new THREE.PointLight(
          cinematicLighting.turbine.coreColor,
          cinematicLighting.turbine.coreIntensity,
          0,
          cinematicLighting.turbine.coreDecay
        );
        coreLight.position.set(...cinematicLighting.turbine.corePos);
        coreLight.castShadow = true;

        scene.add(ambLight, keyLight, rimLight, coreLight);

        // Ground grid
        const grid = new THREE.GridHelper(8, 24, '#C6A46B', '#1E293B');
        scene.add(grid);

        const rootGroup = new THREE.Group();
        scene.add(rootGroup);

        // Procedural PBR maps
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

        const makeMat = (hex: string, metal = 0.55, rough = 0.3, emissive = '#000000', emissiveIntensity = 0) =>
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

        const managedMaterials: THREE.MeshStandardMaterial[] = [];

        const trackMat = (mat: THREE.MeshStandardMaterial) => {
          managedMaterials.push(mat);
          return mat;
        };

        const makeTrackedMat = (hex: string, metal = 0.55, rough = 0.3, emissive = '#000000', emissiveIntensity = 0) =>
          trackMat(new THREE.MeshStandardMaterial({
            color: hex,
            metalness: metal,
            roughness: rough,
            roughnessMap: pbrMaps.metalRoughness,
            bumpMap: pbrMaps.metalBump,
            bumpScale: 0.008,
            emissive,
            emissiveIntensity,
          }));

        // ===== BUILD PAWAN SHAKTI TURBINE =====
        const registerPart = (id: string, group: THREE.Object3D, explodeVec: THREE.Vector3) => {
          rootGroup.add(group);
          partNodes.set(id, { group, basePos: group.position.clone(), explodeVec });
        };

        const partNodes = new Map<string, { group: THREE.Object3D; basePos: THREE.Vector3; explodeVec: THREE.Vector3 }>();

        // Nacelle & mast
        const nacelle = new THREE.Group();
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.115, 1.35, 28), makeTrackedMat('#334155', 0.8, 0.25));
        mast.position.y = 0.675;
        const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.08, 28), makeTrackedMat('#C6A46B', 0.85, 0.22));
        baseCollar.position.y = 0.04;
        const shroud = new THREE.Mesh(
          new THREE.LatheGeometry([
            new THREE.Vector2(0.02, -0.42),
            new THREE.Vector2(0.18, -0.38),
            new THREE.Vector2(0.25, -0.05),
            new THREE.Vector2(0.24, 0.28),
            new THREE.Vector2(0.16, 0.42),
          ], 28),
          makeTrackedMat('#1E293B', 0.78, 0.28)
        );
        shroud.rotation.x = Math.PI / 2;
        shroud.position.set(0, 1.32, -0.15);
        nacelle.add(mast, baseCollar, shroud);
        nacelle.traverse((o) => (o.userData.partId = 'nacelle'));
        registerPart('nacelle', nacelle, new THREE.Vector3(0, -0.35, -0.45));

        // Generator stator
        const generator = new THREE.Group();
        const stator = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 16, 36), makeTrackedMat('#C6A46B', 0.85, 0.22, '#78552B'));
        stator.position.set(0, 1.32, 0.16);
        generator.add(stator);
        generator.traverse((o) => (o.userData.partId = 'generator'));
        registerPart('generator', generator, new THREE.Vector3(0, 0, -0.1));

        // Planetary Gearbox
        const gearbox = new THREE.Group();
        gearbox.position.set(0, 1.32, 0.34);

        const ringGeo = createRingGearGeometry(THREE, {
          teeth: GEAR_SPECS.ring.teeth,
          innerPitchRadius: GEAR_SPECS.ring.innerPitchRadius,
          outerRadius: GEAR_SPECS.ring.outerRadius,
          toothDepth: GEAR_SPECS.ring.toothDepth,
          thickness: GEAR_SPECS.ring.thickness,
        });
        const ringMesh = new THREE.Mesh(ringGeo, makeTrackedMat('#8BA8C8', 0.85, 0.24));
        gearbox.add(ringMesh);

        const sunGeo = createGearGeometry(THREE, {
          teeth: GEAR_SPECS.sun.teeth,
          pitchRadius: GEAR_SPECS.sun.pitchRadius,
          toothDepth: GEAR_SPECS.sun.toothDepth,
          thickness: GEAR_SPECS.sun.thickness,
          boreRadius: GEAR_SPECS.sun.boreRadius,
        });
        const sunGearMesh = new THREE.Mesh(sunGeo, makeTrackedMat('#2dd4bf', 0.82, 0.22, '#0f766e'));
        gearbox.add(sunGearMesh);

        const planetCarrier = new THREE.Group();
        const planetGeo = createGearGeometry(THREE, {
          teeth: GEAR_SPECS.planet.teeth,
          pitchRadius: GEAR_SPECS.planet.pitchRadius,
          toothDepth: GEAR_SPECS.planet.toothDepth,
          thickness: GEAR_SPECS.planet.thickness,
          boreRadius: GEAR_SPECS.planet.boreRadius,
        });
        const planetMat = makeTrackedMat('#F59E0B', 0.8, 0.25);
        const planetMeshes: THREE.Mesh[] = [];
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3;
          const planet = new THREE.Mesh(planetGeo, planetMat);
          planet.position.set(Math.cos(ang) * 0.14, Math.sin(ang) * 0.14, 0);
          planetMeshes.push(planet);
          planetCarrier.add(planet);
        }
        gearbox.add(planetCarrier);
        gearbox.traverse((o) => (o.userData.partId = 'gearbox'));
        registerPart('gearbox', gearbox, new THREE.Vector3(0, 0, 0.32));

        // 3D Airflow Streamlines
        const streamCount = 180;
        const airflowPositions = new Float32Array(streamCount * 3);
        for (let i = 0; i < streamCount; i++) {
          const angle = (i * 2.39996) % (Math.PI * 2);
          const r = 0.18 + ((i * 37) % 100) / 100 * 1.05;
          airflowPositions[i * 3] = Math.cos(angle) * r;
          airflowPositions[i * 3 + 1] = 1.32 + Math.sin(angle) * r;
          airflowPositions[i * 3 + 2] = 2.1 - ((i / streamCount) * 3.8);
        }
        const airflowGeo = new THREE.BufferGeometry();
        airflowGeo.setAttribute('position', new THREE.BufferAttribute(airflowPositions, 3));
        const airflowMat = new THREE.PointsMaterial({
          color: '#5ce3e8',
          size: 0.032,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        });
        const airflowPoints = new THREE.Points(airflowGeo, airflowMat);
        rootGroup.add(airflowPoints);

        // Hub nosecone
        const hub = new THREE.Group();
        const cone = new THREE.Mesh(
          new THREE.LatheGeometry([
            new THREE.Vector2(0.0, 0.24),
            new THREE.Vector2(0.1, 0.13),
            new THREE.Vector2(0.175, -0.02),
            new THREE.Vector2(0.18, -0.1),
          ], 28),
          makeTrackedMat('#E2E8F0', 0.82, 0.2)
        );
        cone.rotation.x = Math.PI / 2;
        cone.position.set(0, 1.32, 0.68);
        hub.add(cone);
        hub.traverse((o) => (o.userData.partId = 'hub'));
        registerPart('hub', hub, new THREE.Vector3(0, 0, 0.85));

        // Archimedes helical blades x3
        const rotorSpinner = new THREE.Group();
        rotorSpinner.position.set(0, 1.32, 0.56);
        const bladeMat = makeTrackedMat('#34D399', 0.45, 0.32, '#065F46');
        for (let i = 0; i < 3; i++) {
          const pts: THREE.Vector3[] = [];
          for (let s = 0; s <= 14; s++) {
            const u = s / 14;
            const r = 0.14 + u * 0.86;
            const twist = u * 1.45;
            pts.push(new THREE.Vector3(Math.cos(twist) * r * 0.25, u * 0.92, -u * 0.38));
          }
          const curve = new THREE.CatmullRomCurve3(pts);
          const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.085, 10, false), bladeMat);
          tube.scale.set(1.75, 1, 0.42);
          const holder = new THREE.Group();
          holder.rotation.z = (i * Math.PI * 2) / 3;
          holder.add(tube);
          rotorSpinner.add(holder);
        }
        rotorSpinner.traverse((o) => (o.userData.partId = 'blades'));
        registerPart('blades', rotorSpinner, new THREE.Vector3(0, 0, 0.6));

        // Cutaway plane
        const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.25);
        const sliceRing = new THREE.Group();
        const sliceRingGeo = new THREE.TorusGeometry(1.06, 0.014, 12, 56);
        const sliceRingMat = new THREE.MeshBasicMaterial({ color: '#3BE8FF', transparent: true, opacity: 0.85 });
        const sliceRingMesh = new THREE.Mesh(sliceRingGeo, sliceRingMat);
        sliceRingMesh.rotation.x = Math.PI / 2;
        const slicePlaneDisc = new THREE.Mesh(
          new THREE.RingGeometry(0.18, 1.05, 48),
          new THREE.MeshBasicMaterial({
            color: '#3BE8FF',
            transparent: true,
            opacity: 0.08,
            side: THREE.DoubleSide,
          })
        );
        slicePlaneDisc.rotation.x = Math.PI / 2;
        sliceRing.add(sliceRingMesh, slicePlaneDisc);
        sliceRing.visible = false;
        scene.add(sliceRing);

        // Resize handler
        const resizeObs = new ResizeObserver(() => {
          if (!mount || !mounted) return;
          const w = Math.max(280, mount.clientWidth);
          const h = Math.max(240, mount.clientHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        });
        resizeObs.observe(mount);

        if (mounted) setWebglStatus('ready');

        // Animation loop
        const animate = (now: number) => {
          rafRef.current = requestAnimationFrame(animate);
          if (document.hidden) return;
          const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
          lastTimeRef.current = now;

          const c = {
            windSpeedMs: windSpeed,
            showAirflow,
            wireframe,
            autoRotate,
            lighting,
            exploded,
            cutawayEnabled,
            cutawayY,
          };

          orbit.autoRotate = c.autoRotate;
          orbit.autoRotateSpeed = 1.1;
          orbit.update();

          // Lighting presets
          if (c.lighting === 'lab') {
            scene.background = new THREE.Color(cinematicLighting.lab.bg);
            keyLight.intensity = cinematicLighting.lab.keyIntensity;
            rimLight.intensity = cinematicLighting.lab.rimIntensity;
          } else if (c.lighting === 'workshop') {
            scene.background = new THREE.Color(cinematicLighting.workshop.bg);
            keyLight.intensity = cinematicLighting.workshop.keyIntensity;
            rimLight.intensity = cinematicLighting.workshop.rimIntensity;
          } else {
            scene.background = new THREE.Color(cinematicLighting.turbine.bg);
            keyLight.intensity = cinematicLighting.turbine.keyIntensity;
            rimLight.intensity = cinematicLighting.turbine.rimIntensity;
          }

          clipPlane.constant = c.cutawayY;
          sliceRing.visible = c.cutawayEnabled;
          sliceRing.position.y = c.cutawayY;

          for (const mat of managedMaterials) {
            mat.wireframe = c.wireframe || c.lighting === 'lab';
            mat.clippingPlanes = c.cutawayEnabled ? [clipPlane] : null;
            mat.side = c.cutawayEnabled ? THREE.DoubleSide : THREE.FrontSide;
          }

          for (const [pid, node] of partNodes.entries()) {
            node.group.visible = true;
            node.group.position.copy(node.basePos).addScaledVector(node.explodeVec, c.exploded);
          }

          if (rotorSpinner && !prefersReduced.current) {
            const omegaCarrier = c.windSpeedMs * 0.32;
            const dTheta = dt * omegaCarrier;
            rotorSpinner.rotation.z -= dTheta;
            if (planetCarrier && sunGearMesh) {
              planetCarrier.rotation.z -= dTheta;
              sunGearMesh.rotation.z -= dTheta * 4;
              for (const pm of planetMeshes) {
                pm.rotation.z += dTheta * 3;
              }
            }
          }

          if (airflowPoints && airflowPositions) {
            airflowPoints.visible = c.showAirflow && !prefersReduced.current && c.windSpeedMs > 0.2;
            if (airflowPoints.visible) {
              const flowVel = c.windSpeedMs * 0.45;
              for (let i = 0; i < airflowPositions.length; i += 3) {
                let z = airflowPositions[i + 2] - dt * flowVel;
                if (z < -1.7) z = 2.1;
                airflowPositions[i + 2] = z;
                if (z < 0.56) {
                  const x = airflowPositions[i];
                  const y = airflowPositions[i + 1] - 1.32;
                  const swirl = dt * c.windSpeedMs * 0.11;
                  const cosS = Math.cos(swirl);
                  const sinS = Math.sin(swirl);
                  airflowPositions[i] = x * cosS - y * sinS;
                  airflowPositions[i + 1] = 1.32 + x * sinS + y * cosS;
                }
              }
              airflowPoints.geometry.attributes.position.needsUpdate = true;
            }
          }

          renderer.render(scene, camera);
        };

        // Render first frame
        renderer.render(scene, camera);
        rafRef.current = requestAnimationFrame(animate);

        cleanup = () => {
          cancelAnimationFrame(rafRef.current);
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
        console.error('[PawanShaktiLab] WebGL init failed:', err);
        if (mounted) setWebglStatus('fallback');
      }
    })();

    return () => {
      mounted = false;
      cleanup();
    };
  }, [windSpeed, showAirflow, wireframe, autoRotate, lighting, exploded, cutawayEnabled, cutawayY]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose?.();
    if (e.key === ' ') {
      e.preventDefault();
      setAutoRotate(prev => !prev);
    }
    if (e.key === 'w' || e.key === 'W') setWireframe(prev => !prev);
    if (e.key === 'a' || e.key === 'A') setShowAirflow(prev => !prev);
    if (e.key === 'l' || e.key === 'L') {
      const modes: ('cinema' | 'workshop' | 'lab')[] = ['cinema', 'workshop', 'lab'];
      setLighting(prev => modes[(modes.indexOf(prev) + 1) % modes.length]);
    }
  };

  if (webglStatus === 'loading') {
    return (
      <div
        ref={mountRef}
        className="relative w-full h-full bg-[#06080E] flex items-center justify-center"
      >
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-2 border-[#C6A46B]/30 border-t-[#C6A46B] rounded-full animate-spin mx-auto" />
          <p className="font-mono text-sm text-slate-400">Initializing Wind Energy Lab...</p>
        </div>
      </div>
    );
  }

  if (webglStatus === 'fallback') {
    return (
      <div
        ref={mountRef}
        className="relative w-full h-full bg-[#06080E] flex flex-col items-center justify-center p-8"
      >
        <div className="text-center space-y-6 max-w-xl">
          <Wind className="w-16 h-16 text-[#C6A46B]/60 mx-auto" />
          <h2 className="font-serif text-3xl font-bold text-[#F5F3EF]">PAWAN SHAKTI</h2>
          <p className="text-slate-300">WebGL unavailable - 2D reference view shown</p>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="font-bold text-[#C6A46B]">12S / 12P / 36R</div>
              <div className="text-slate-400">Planetary Gear Teeth</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="font-bold text-[#34D399]">{Math.round(windSpeed * 18)} rpm</div>
              <div className="text-slate-400">Rotor RPM</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="font-bold text-[#3BE8FF]">{Math.round(windSpeed * 72)} rpm</div>
              <div className="text-slate-400">Sun Gear (4:1)</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="font-bold text-[#F59E0B]">{Math.round(0.5 * 1.225 * 0.785 * 0.34 * Math.pow(windSpeed, 3))} W</div>
              <div className="text-slate-400">Sim Aero Power</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`relative w-full h-full bg-[#06080E] overflow-hidden ${
        fullscreen ? 'fixed inset-0 z-50' : ''
      }`}
      onKeyDown={(e) => handleKeyDown(e)}
      tabIndex={0}
    >
      <canvas className="absolute inset-0 w-full h-full block" aria-hidden="true" />

      {/* Vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{ background: 'radial-gradient(circle at 50% 50%, transparent 52%, rgba(5, 7, 10, 0.72) 100%)' }}
      />

      {/* UI Overlay */}
      {showUI && (
        <div className="relative z-20 flex flex-col h-full">
          {/* Top Header */}
          <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-black/50 backdrop-blur-sm">
            <div className="flex items-center gap-3 min-w-0">
              <Wind className="w-5 h-5 text-[#C6A46B]" />
              <div>
                <h3 className="font-bold font-heading text-[#F5F3EF]">PAWAN SHAKTI</h3>
                <p className="font-mono text-[10px] text-[#8BA8C8]">Wind Energy Laboratory</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setWireframe(w => !w)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  wireframe ? 'bg-[#C6A46B] text-[#050608] border-[#C6A46B]' : 'border-white/15 text-slate-300 hover:text-white'
                }`}
                title="Toggle Wireframe (W)"
              >
                <Layers className="w-3.5 h-3.5" />
                Wireframe
              </button>

              <button
                onClick={() => setShowAirflow(v => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  showAirflow ? 'bg-[#34D399]/20 border-[#34D399] text-[#34D399]' : 'border-white/15 text-slate-300 hover:text-white'
                }`}
                title="Toggle Airflow (A)"
              >
                <Wind className="w-3.5 h-3.5" />
                {showAirflow ? 'Airflow: ON' : 'Airflow: OFF'}
              </button>

              <button
                onClick={() => {
                  const modes: ('cinema' | 'workshop' | 'lab')[] = ['cinema', 'workshop', 'lab'];
                  setLighting(prev => modes[(modes.indexOf(prev) + 1) % modes.length]);
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-white/15 text-slate-300 hover:text-white cursor-pointer capitalize"
                title="Cycle Lighting (L)"
              >
                {lighting}
              </button>

              <button
                onClick={() => setAutoRotate(r => !r)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  autoRotate ? 'bg-[#C6A46B]/15 border-[#C6A46B] text-[#C6A46B]' : 'border-white/15 text-slate-300'
                }`}
                title="Toggle Auto-Rotate (Space)"
              >
                {autoRotate ? 'Motion On' : 'Paused'}
              </button>

              <button
                onClick={() => {
                  const presets: ('iso' | 'front' | 'top' | 'side')[] = ['iso', 'front', 'top', 'side'];
                  setCameraPreset(prev => presets[(presets.indexOf(prev) + 1) % presets.length]);
                }}
                className="p-1.5 rounded-lg border border-white/15 text-slate-300 hover:text-white cursor-pointer"
                title="Cycle Camera"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => {
                  if (onClose) onClose();
                }}
                className="p-1.5 rounded-lg border border-white/15 text-slate-300 hover:text-white hover:border-[#F59E0B] cursor-pointer"
                title="Close (Esc)"
              >
                <Box className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* Bottom Controls */}
          <footer className="absolute bottom-0 left-0 right-0 p-4 border-t border-white/10 bg-black/50 backdrop-blur-sm">
            {/* Wind Speed & Telemetry */}
            <div className="space-y-3 max-w-4xl mx-auto">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-[#F5F3EF]">Wind Speed</span>
                  <span className="font-mono text-[#C6A46B] w-16 text-right">{windSpeed.toFixed(1)} m/s</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
                  <span>Rotor: {Math.round(windSpeed * 18)} rpm</span>
                  <span>•</span>
                  <span>Sun (4:1): {Math.round(windSpeed * 72)} rpm</span>
                  <span>•</span>
                  <span>Power: {Math.round(0.5 * 1.225 * 0.785 * 0.34 * Math.pow(windSpeed, 3))} W</span>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={14}
                step={0.5}
                value={windSpeed}
                onChange={(e) => setWindSpeed(Number(e.target.value))}
                className="w-full accent-[#C6A46B] h-1.5"
                aria-label="Wind speed in m/s"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Cut-In', v: 3.8 },
                    { label: 'Rated', v: 8.5 },
                    { label: 'Peak', v: 14.0 },
                  ].map(p => (
                    <button
                      key={p.label}
                      onClick={() => setWindSpeed(p.v)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        Math.abs(windSpeed - p.v) < 0.3
                          ? 'bg-[#34D399]/20 border-[#34D399] text-[#34D399]'
                          : 'bg-white/5 border border-white/10 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <kbd className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded">W</kbd> Wireframe
                  <kbd className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded">A</kbd> Airflow
                  <kbd className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded">L</kbd> Lighting
                  <kbd className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded">Space</kbd> Pause
                  <kbd className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded">Esc</kbd> Close
                </div>
              </div>
            </div>
          </footer>
        </div>
      )}
    </div>
  );
};