import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { releaseRenderer, watchContextLoss } from '../lib/webglContext';

export type ScrollTideChapterId =
  | 'hero'
  | 'engineering'
  | 'energy'
  | 'ai'
  | 'research'
  | 'projects'
  | 'command';

export interface ScrollTideChapterSpec {
  id: ScrollTideChapterId;
  index: number;
  shortLabel: string;
  eyebrow: string;
  title: string;
  summary: string;
  align: 'left' | 'right';
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  telemetry: Array<{ label: string; value: string; tone?: 'amber' | 'cyan' | 'green' }>;
  details: {
    overview: string;
    specs: string[];
    hubTab?:
      | 'universe'
      | 'robotics-lab'
      | 'startup-command'
      | 'buddy'
      | 'research-feed'
      | 'projects'
      | 'dashboard';
    hubLabel?: string;
  };
}

export const SCROLLTIDE_CHAPTERS: ScrollTideChapterSpec[] = [
  {
    id: 'hero',
    index: 0,
    shortLabel: 'Core',
    eyebrow: '01 · HERO CORE',
    title: 'Engineering the Future, One System at a Time.',
    summary:
      'I build intelligent systems at the intersection of robotics, AI, embedded engineering, and renewable energy. Scroll to glide through the 3D universe or drag to orbit.',
    align: 'left',
    cameraPos: [0.6, 1.15, 6.2],
    cameraTarget: [0, 0.25, 0],
    telemetry: [
      { label: 'EDUCATION', value: 'VNIT MME · 2026', tone: 'amber' },
      { label: 'RENDER', value: '60 FPS · WebGL2', tone: 'green' },
    ],
    details: {
      overview:
        'Yashwanth Koyaneni — VNIT B.Tech in Metallurgical and Materials Engineering (2026). This Scrolltide stage couples vertical momentum to damped Three.js camera splines and Sylva-Glass telemetry.',
      specs: [
        'Multi-layer gyroscopic core with counter-rotating gimbals',
        'Frame-rate-independent exponential camera damping',
        'Zero-leak WebGL context lifecycle & 2D Bento fallback',
      ],
      hubTab: 'universe',
      hubLabel: 'Explore 3D Universe',
    },
  },
  {
    id: 'engineering',
    index: 1,
    shortLabel: 'Robotics',
    eyebrow: '02 · ROBOTICS LABORATORY',
    title: '6-DOF Articulated Arm',
    summary:
      'ROS / ROS 2 manipulation, TurtleBot SLAM, OpenCV & ArUco vision, and Jetson embedded control. Scrub the joint sweep slider to articulate the rig in real time.',
    align: 'right',
    cameraPos: [-13.8, 1.9, -1.6],
    cameraTarget: [-18.0, 0.7, -6.0],
    telemetry: [
      { label: 'STACK', value: 'ROS 2 · OpenCV', tone: 'cyan' },
      { label: 'SOLVER', value: '6-DOF Pose', tone: 'amber' },
    ],
    details: {
      overview:
        'Models the PiPER 6-DOF manipulator bench alongside autonomous robotics workflows built with ROS 2, SLAM localization, OpenCV/ArUco fiducials, and Jetson compute.',
      specs: [
        'Machined turret base, dual servo housings & gripper jaws',
        'Live pose sweep slider bound directly to Three.js transforms',
        'Synced with Robotics Lab & 3D Studio CAD pipeline',
      ],
      hubTab: 'robotics-lab',
      hubLabel: 'Open Robotics Lab',
    },
  },
  {
    id: 'energy',
    index: 2,
    shortLabel: 'Pawan Shakti',
    eyebrow: '03 · PAWAN SHAKTI',
    title: 'Low-Wind Turbine System',
    summary:
      'Three-blade rotor assembly with planetary & magnetic gear ring and aerodynamic airflow streams. Note: RPM & airflow visuals are conceptual interactive models.',
    align: 'left',
    cameraPos: [22.2, 2.2, -1.5],
    cameraTarget: [18.0, 1.35, -6.0],
    telemetry: [
      { label: 'PROGRAM', value: 'TRL 4 → 6 Path', tone: 'amber' },
      { label: 'MODEL', value: 'Conceptual Sim', tone: 'cyan' },
    ],
    details: {
      overview:
        'Pawan Shakti low-wind-speed turbine R&D covering rotor/blade geometry, planetary & magnetic gear concepts, generator integration, structural design, and validation gates.',
      specs: [
        'Live rotor RPM multiplier (0.0× to 4.0×) — visual model',
        'Tapered tower, nacelle cowling, gear cutaway ring & 3 airfoil blades',
        'Connected to Startup Command telemetry & V3F gates',
      ],
      hubTab: 'startup-command',
      hubLabel: 'Open Startup Command',
    },
  },
  {
    id: 'ai',
    index: 3,
    shortLabel: 'JARVIS',
    eyebrow: '04 · AI & JARVIS CORE',
    title: 'JARVIS 5.0 Neural Workforce',
    summary:
      'Multi-provider AI orchestration (Gemini, Claude, OpenAI, OpenRouter, Ollama) with voice STT/TTS, tool execution, and persistent Dexie/Supabase state.',
    align: 'right',
    cameraPos: [3.8, 2.4, -17.5],
    cameraTarget: [0.0, 0.8, -22.0],
    telemetry: [
      { label: 'ROUTER', value: 'Multi-AI Live', tone: 'cyan' },
      { label: 'VOICE', value: 'STT + TTS Ready', tone: 'green' },
    ],
    details: {
      overview:
        'JARVIS connects natural-language commands, project-aware reasoning, document drafting, and specialist agent routing across cloud and local Ollama models.',
      specs: [
        'Nested geodesic lattice with fiber-optic node pathways',
        'Emissive neural core intensity control',
        'Direct bridge to JARVIS Buddy & Chief of Staff',
      ],
      hubTab: 'buddy',
      hubLabel: 'Launch JARVIS Companion',
    },
  },
  {
    id: 'research',
    index: 4,
    shortLabel: 'Research',
    eyebrow: '05 · RESEARCH STUDIO',
    title: 'AI Biosensor & Materials Lab',
    summary:
      'Exploring AI-assisted biosensor data analysis, metallurgical materials engineering, and live OpenAlex scientific literature indexing.',
    align: 'left',
    cameraPos: [-12.2, 1.9, -20.0],
    cameraTarget: [-16.0, 0.45, -24.0],
    telemetry: [
      { label: 'DOMAIN', value: 'Biosensors · MME', tone: 'amber' },
      { label: 'INDEX', value: 'OpenAlex Live', tone: 'cyan' },
    ],
    details: {
      overview:
        'Combines VNIT Metallurgical & Materials Engineering foundations with AI biosensor experimentation and live scholarly literature synthesis inside Research Intelligence.',
      specs: [
        'Optical breadboard, microfluidic plate & gold electrode array',
        'Direct bridge to OpenAlex Research Intelligence feed',
        'Knowledge Graph linking papers to active projects',
      ],
      hubTab: 'research-feed',
      hubLabel: 'Open Research Studio',
    },
  },
  {
    id: 'projects',
    index: 5,
    shortLabel: 'Rover',
    eyebrow: '06 · SELECTED PROJECTS & ROVER',
    title: 'Autonomous Rover & Portfolio',
    summary:
      '4-wheel rocker-bogie rover with stereo camera mast, spinning LiDAR scan ring, and trajectory arc alongside exploded system layers.',
    align: 'right',
    cameraPos: [20.4, 1.9, -20.0],
    cameraTarget: [16.9, 0.25, -24.0],
    telemetry: [
      { label: 'LIDAR', value: '360° Scan Ring', tone: 'cyan' },
      { label: 'EXPLODE', value: 'Layer View', tone: 'amber' },
    ],
    details: {
      overview:
        'Showcases verified engineering projects — Pawan Shakti, Autonomous Rover / ROS 2 stack, AI Biosensor Research, and Yashwanth Hub — with live layer separation.',
      specs: [
        '4-wheel rover chassis, stereo mast, LiDAR puck & scan ring',
        'Exploded layer separation slider on central core',
        'Direct deep link to full Projects Portfolio',
      ],
      hubTab: 'projects',
      hubLabel: 'Open Projects Portfolio',
    },
  },
  {
    id: 'command',
    index: 6,
    shortLabel: 'Command',
    eyebrow: '07 · PERSONAL COMMAND CENTER',
    title: 'Enter the Engineering OS',
    summary:
      'Elevated constellation overview uniting all engineering labs, projects, tasks, and JARVIS into one connected universe.',
    align: 'left',
    cameraPos: [2.5, 14.5, 17.5],
    cameraTarget: [-2.2, 0.0, -11.0],
    telemetry: [
      { label: 'STATIONS', value: '7 Chapters Live', tone: 'green' },
      { label: 'STATUS', value: 'Local-First OS', tone: 'amber' },
    ],
    details: {
      overview:
        'Yashwanth Hub unifies daily execution (Dexie + Supabase Realtime + Google Workspace) with 3D engineering visualization and real AI tooling.',
      specs: [
        '31 canonical workspace routes & 40 Dexie tables',
        '12 Vercel serverless functions + local Python Ollama agent',
        'One-click return to Home Command Center',
      ],
      hubTab: 'dashboard',
      hubLabel: 'Enter Hub Command Center',
    },
  },
];

export interface ScrollTideParams {
  corePulseSpeed: number;
  turbineRpm: number;
  armSweep: number;
  neuralGlow: number;
  explodeFactor: number;
  autoDrift: boolean;
}

export const DEFAULT_SCROLLTIDE_PARAMS: ScrollTideParams = {
  corePulseSpeed: 1.0,
  turbineRpm: 1.4,
  armSweep: 0.2,
  neuralGlow: 1.0,
  explodeFactor: 0.15,
  autoDrift: true,
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class ScrollTideController {
  private canvas: HTMLCanvasElement;
  private onContextLost: () => void;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private unwatchLoss: (() => void) | null = null;

  private rafId = 0;
  private disposed = false;
  private isOnScreen = true;
  private visObs: IntersectionObserver | null = null;
  private lastTime = 0;
  private elapsed = 0;

  private scrollProgress = 0;
  private userOrbiting = false;
  private targetPos = new THREE.Vector3(...SCROLLTIDE_CHAPTERS[0].cameraPos);
  private targetLook = new THREE.Vector3(...SCROLLTIDE_CHAPTERS[0].cameraTarget);
  private params: ScrollTideParams = { ...DEFAULT_SCROLLTIDE_PARAMS };

  // Animated scene assemblies
  private heroCore!: THREE.Mesh;
  private heroInnerCore!: THREE.Mesh;
  private heroRingA!: THREE.Mesh;
  private heroRingB!: THREE.Mesh;
  private heroRingC!: THREE.Mesh;
  private heroSlices: THREE.Mesh[] = [];
  private particlePoints!: THREE.Points;

  private armBase!: THREE.Group;
  private armShoulder!: THREE.Group;
  private armElbow!: THREE.Group;
  private armWrist!: THREE.Group;
  private armJawL!: THREE.Mesh;
  private armJawR!: THREE.Mesh;

  private turbineRotor!: THREE.Group;
  private windRings: THREE.Mesh[] = [];

  private neuralGroup!: THREE.Group;
  private neuralOuterCage!: THREE.Mesh;
  private neuralCoreMat!: THREE.MeshStandardMaterial;

  private biosensorEmitterMat!: THREE.MeshStandardMaterial;
  private biosensorBeam!: THREE.Mesh;

  private roverLidarHead!: THREE.Group;
  private roverScanRing!: THREE.Mesh;
  private roverScanRingMat!: THREE.MeshBasicMaterial;
  private roverScanRingB!: THREE.Mesh;
  private roverScanRingBMat!: THREE.MeshBasicMaterial;
  private roverMastHead!: THREE.Group;
  private roverChassisGroup!: THREE.Group;
  private roverWheels: THREE.Group[] = [];
  private readonly scratchCamTarget = new THREE.Vector3();

  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  constructor(canvas: HTMLCanvasElement, onContextLost: () => void) {
    this.canvas = canvas;
    this.onContextLost = onContextLost;
  }

  public init(): void {
    const width = Math.max(this.canvas.clientWidth || window.innerWidth, 320);
    const height = Math.max(this.canvas.clientHeight || window.innerHeight, 240);

    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    this.renderer = renderer;

    if (typeof IntersectionObserver !== 'undefined') {
      this.visObs = new IntersectionObserver(
        (entries) => {
          const visibleNow = entries.some((e) => e.isIntersecting);
          if (visibleNow && !this.isOnScreen) {
            this.lastTime = performance.now();
          }
          this.isOnScreen = visibleNow;
        },
        { threshold: 0.05 }
      );
      this.visObs.observe(this.canvas);
    }

    this.unwatchLoss = watchContextLoss(this.canvas, () => {
      this.onContextLost();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0d1014');
    this.scene.fog = new THREE.FogExp2('#0d1014', 0.026);

    // Match /universe Studio HDR PBR reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 120);
    this.camera.position.copy(this.targetPos);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.target.copy(this.targetLook);
    this.controls.addEventListener('start', () => {
      this.userOrbiting = true;
    });

    this.buildLights();
    this.buildUniverseFloor();
    this.buildHeroCore();
    this.buildRoboticsRig();
    this.buildWindTurbine();
    this.buildNeuralLattice();
    this.buildResearchBench();
    this.buildAutonomousRover();

    this.lastTime = performance.now();
    this.animate(this.lastTime);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.disposableGeometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.disposableMaterials.push(mat);
    return mat;
  }

  private buildLights(): void {
    this.scene.add(new THREE.AmbientLight('#b5c0cc', 0.55));
    this.scene.add(new THREE.HemisphereLight('#5ce3e8', '#141a22', 0.45));

    const key = new THREE.DirectionalLight('#e2a45b', 2.4);
    key.position.set(12, 18, 10);
    this.scene.add(key);

    const cyanFill = new THREE.DirectionalLight('#5ce3e8', 1.2);
    cyanFill.position.set(-16, 10, -14);
    this.scene.add(cyanFill);
  }

  private buildUniverseFloor(): void {
    const grid = new THREE.GridHelper(70, 56, '#26303d', '#141a22');
    grid.position.set(0, -1.2, -12);
    this.scene.add(grid);

    const count = 420;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = Math.sin(i * 12.9898) * 28;
      positions[i * 3 + 1] = ((i % 23) / 23) * 11 - 1.0;
      positions[i * 3 + 2] = Math.cos(i * 78.233) * 28 - 12;
    }
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = this.trackMat(
      new THREE.PointsMaterial({
        color: '#e2a45b',
        size: 0.075,
        transparent: true,
        opacity: 0.55,
      })
    );
    this.particlePoints = new THREE.Points(geo, mat);
    this.scene.add(this.particlePoints);
  }

  private createStationPad(x: number, z: number, accent = '#e2a45b'): THREE.Group {
    const pad = new THREE.Group();
    pad.position.set(x, -1.2, z);

    const disc = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(2.1, 2.25, 0.12, 48)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#141a22', metalness: 0.75, roughness: 0.35 }))
    );
    disc.position.y = 0.06;
    pad.add(disc);

    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.RingGeometry(2.05, 2.12, 64)),
      this.trackMat(
        new THREE.MeshBasicMaterial({ color: accent, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
      )
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.13;
    pad.add(rim);

    const localLight = new THREE.PointLight(accent, 2.4, 9);
    localLight.position.set(0, 3.2, 1.5);
    pad.add(localLight);

    this.scene.add(pad);
    return pad;
  }

  private buildHeroCore(): void {
    const group = this.createStationPad(0, 0, '#e2a45b');
    const center = new THREE.Group();
    center.position.y = 1.45;
    group.add(center);

    this.heroInnerCore = new THREE.Mesh(
      this.trackGeo(new THREE.IcosahedronGeometry(0.56, 2)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#18202c',
          emissive: '#e2a45b',
          emissiveIntensity: 0.45,
          metalness: 0.9,
          roughness: 0.18,
        })
      )
    );
    center.add(this.heroInnerCore);

    this.heroCore = new THREE.Mesh(
      this.trackGeo(new THREE.IcosahedronGeometry(0.92, 1)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#e2a45b',
          emissive: '#e2a45b',
          emissiveIntensity: 0.65,
          wireframe: true,
        })
      )
    );
    center.add(this.heroCore);

    const ringGeoA = this.trackGeo(new THREE.TorusGeometry(1.38, 0.028, 16, 96));
    this.heroRingA = new THREE.Mesh(
      ringGeoA,
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2a45b', emissive: '#e2a45b', emissiveIntensity: 0.7 }))
    );
    this.heroRingA.rotation.x = Math.PI / 3;
    center.add(this.heroRingA);

    const ringGeoB = this.trackGeo(new THREE.TorusGeometry(1.62, 0.018, 16, 96));
    this.heroRingB = new THREE.Mesh(
      ringGeoB,
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#5ce3e8', emissive: '#5ce3e8', emissiveIntensity: 0.75 }))
    );
    this.heroRingB.rotation.y = Math.PI / 3;
    center.add(this.heroRingB);

    const ringGeoC = this.trackGeo(new THREE.TorusGeometry(1.86, 0.014, 12, 96));
    this.heroRingC = new THREE.Mesh(
      ringGeoC,
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#b5c0cc', metalness: 0.8, roughness: 0.25 }))
    );
    this.heroRingC.rotation.x = -Math.PI / 4;
    center.add(this.heroRingC);

    const sliceGeo = this.trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 32));
    const sliceMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#222b38', metalness: 0.75, roughness: 0.22, transparent: true, opacity: 0.8 })
    );
    for (let i = -1; i <= 1; i++) {
      const slice = new THREE.Mesh(sliceGeo, sliceMat);
      slice.position.y = i * 0.26;
      slice.userData.baseY = i * 0.26;
      slice.userData.dir = i;
      this.heroSlices.push(slice);
      center.add(slice);
    }
  }

  private buildRoboticsRig(): void {
    const pad = this.createStationPad(-18, -6, '#5ce3e8');
    const metalMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#242e3c', metalness: 0.85, roughness: 0.24 }));
    const darkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#10151c', metalness: 0.7, roughness: 0.4 }));
    const amberMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#e2a45b', emissive: '#e2a45b', emissiveIntensity: 0.4, metalness: 0.55, roughness: 0.25 })
    );
    const cyanMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5ce3e8', emissive: '#5ce3e8', emissiveIntensity: 0.8 }));

    this.armBase = new THREE.Group();
    this.armBase.position.y = 0.12;
    pad.add(this.armBase);

    const turret = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.46, 0.56, 0.38, 28)), darkMat);
    turret.position.y = 0.19;
    this.armBase.add(turret);

    const collar = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.49, 0.49, 0.07, 28)), amberMat);
    collar.position.y = 0.39;
    this.armBase.add(collar);

    this.armShoulder = new THREE.Group();
    this.armShoulder.position.y = 0.44;
    this.armBase.add(this.armShoulder);

    const servoA = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.44, 20)), amberMat);
    servoA.rotation.x = Math.PI / 2;
    this.armShoulder.add(servoA);

    const lowerLink = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.2, 1.25, 0.22)), metalMat);
    lowerLink.position.y = 0.64;
    this.armShoulder.add(lowerLink);

    const actuatorRod = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 12)), darkMat);
    actuatorRod.position.set(0.14, 0.58, 0);
    this.armShoulder.add(actuatorRod);

    this.armElbow = new THREE.Group();
    this.armElbow.position.y = 1.26;
    this.armShoulder.add(this.armElbow);

    const servoB = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 20)), amberMat);
    servoB.rotation.x = Math.PI / 2;
    this.armElbow.add(servoB);

    const upperLink = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.15, 1.05, 0.15)), metalMat);
    upperLink.position.y = 0.52;
    this.armElbow.add(upperLink);

    this.armWrist = new THREE.Group();
    this.armWrist.position.y = 1.06;
    this.armElbow.add(this.armWrist);

    const wristHub = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 16)), darkMat);
    this.armWrist.add(wristHub);

    // Dual gripper fingers (animated pinch)
    const jawGeo = this.trackGeo(new THREE.BoxGeometry(0.036, 0.24, 0.055));
    this.armJawL = new THREE.Mesh(jawGeo, cyanMat);
    this.armJawL.position.set(-0.08, 0.18, 0);
    this.armJawR = new THREE.Mesh(jawGeo, cyanMat);
    this.armJawR.position.set(0.08, 0.18, 0);
    const wristCollar = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.13, 0.018, 10, 24)), amberMat);
    wristCollar.rotation.x = Math.PI / 2;
    wristCollar.position.y = 0.08;
    this.armWrist.add(wristCollar, this.armJawL, this.armJawR);
  }

  private buildWindTurbine(): void {
    const pad = this.createStationPad(18, -6, '#e2a45b');
    const towerMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#d5dde6', metalness: 0.48, roughness: 0.28 }));
    const darkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1c2430', metalness: 0.78, roughness: 0.26 }));
    const amberMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#e2a45b', emissive: '#e2a45b', emissiveIntensity: 0.45, metalness: 0.6 })
    );
    const beaconMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#ff4d6d', emissive: '#ff4d6d', emissiveIntensity: 1.2 })
    );

    // Concrete/steel foundation collar & segmented tower flanges
    const foundation = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 0.22, 24)), darkMat);
    foundation.position.y = 0.21;
    pad.add(foundation);

    const tower = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.1, 0.22, 2.55, 28)), towerMat);
    tower.position.y = 1.38;
    pad.add(tower);

    for (const fy of [0.85, 1.65, 2.38]) {
      const r = THREE.MathUtils.lerp(0.225, 0.11, (fy - 0.1) / 2.55);
      const flange = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(r, 0.014, 10, 24)), darkMat);
      flange.rotation.x = Math.PI / 2;
      flange.position.y = fy;
      pad.add(flange);
    }

    const nacelle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, 0.3, 0.76)), darkMat);
    nacelle.position.set(0, 2.66, -0.06);
    pad.add(nacelle);

    // Rear anemometer mast + aviation warning beacon
    const anemoMast = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8)), towerMat);
    anemoMast.position.set(0, 2.92, -0.34);
    const beacon = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.036, 12, 12)), beaconMat);
    beacon.position.set(0, 3.04, -0.34);
    pad.add(anemoMast, beacon);

    // Visible planetary / magnetic gear cutaway ring inside nacelle front
    const gearRing = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.17, 0.035, 12, 24)), amberMat);
    gearRing.position.set(0, 2.66, 0.32);
    pad.add(gearRing);

    this.turbineRotor = new THREE.Group();
    this.turbineRotor.position.set(0, 2.66, 0.38);
    pad.add(this.turbineRotor);

    const noseCone = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.15, 0.38, 24)), amberMat);
    noseCone.rotation.x = Math.PI / 2;
    noseCone.position.z = 0.16;
    this.turbineRotor.add(noseCone);

    // Tapered airfoil blades with pitch root collars
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.075, 0);
    bladeShape.lineTo(0.075, 0);
    bladeShape.lineTo(0.022, 1.32);
    bladeShape.lineTo(-0.022, 1.32);
    bladeShape.closePath();

    const bladeGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(bladeShape, { depth: 0.025, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 })
    );
    const bladeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f5f3ec', metalness: 0.25, roughness: 0.22 }));
    const rootCollarGeo = this.trackGeo(new THREE.CylinderGeometry(0.058, 0.064, 0.08, 14));

    for (let i = 0; i < 3; i++) {
      const holder = new THREE.Group();
      holder.rotation.z = (i * Math.PI * 2) / 3;
      const rootCollar = new THREE.Mesh(rootCollarGeo, darkMat);
      rootCollar.position.y = 0.09;
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.y = 0.1;
      blade.rotation.y = 0.18;
      holder.add(rootCollar, blade);
      this.turbineRotor.add(holder);
    }

    // Laminar wind-stream rings
    for (let i = 0; i < 3; i++) {
      const wr = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(1.42 + i * 0.18, 0.012, 10, 64)),
        this.trackMat(
          new THREE.MeshBasicMaterial({ color: '#5ce3e8', transparent: true, opacity: 0.42 - i * 0.1 })
        )
      );
      wr.position.set(0, 2.66, 0.38 - i * 0.45);
      this.windRings.push(wr);
      pad.add(wr);
    }
  }

  private buildNeuralLattice(): void {
    const pad = this.createStationPad(0, -22, '#5ce3e8');
    this.neuralGroup = new THREE.Group();
    this.neuralGroup.position.y = 1.95;
    pad.add(this.neuralGroup);

    this.neuralCoreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#5ce3e8',
        emissive: '#5ce3e8',
        emissiveIntensity: 0.95,
        roughness: 0.18,
        metalness: 0.65,
      })
    );
    this.neuralGroup.add(new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.48, 2)), this.neuralCoreMat));

    this.neuralOuterCage = new THREE.Mesh(
      this.trackGeo(new THREE.IcosahedronGeometry(1.05, 1)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: '#5ce3e8', wireframe: true, transparent: true, opacity: 0.35 }))
    );
    this.neuralGroup.add(this.neuralOuterCage);

    const nodeGeo = this.trackGeo(new THREE.SphereGeometry(0.085, 16, 16));
    const nodeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2a45b', emissive: '#e2a45b', emissiveIntensity: 0.8 }));
    const linePoints: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const pos = new THREE.Vector3(Math.cos(a) * 1.4, Math.sin(a * 2) * 0.45, Math.sin(a) * 1.4);
      const sat = new THREE.Mesh(nodeGeo, nodeMat);
      sat.position.copy(pos);
      this.neuralGroup.add(sat);
      linePoints.push(new THREE.Vector3(0, 0, 0), pos);
    }
    const lineGeo = this.trackGeo(new THREE.BufferGeometry().setFromPoints(linePoints));
    this.neuralGroup.add(
      new THREE.LineSegments(
        lineGeo,
        this.trackMat(new THREE.LineBasicMaterial({ color: '#5ce3e8', transparent: true, opacity: 0.45 }))
      )
    );
  }

  private buildResearchBench(): void {
    const pad = this.createStationPad(-16, -24, '#e2a45b');

    const bench = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.1, 0.48, 1.2)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#1b232e', metalness: 0.8, roughness: 0.28 }))
    );
    bench.position.y = 0.36;
    pad.add(bench);

    // Glass microfluidic chip + gold electrode traces
    const chip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.1, 0.06, 0.56)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#5ce3e8', transparent: true, opacity: 0.55, roughness: 0.1 }))
    );
    chip.position.y = 0.64;
    pad.add(chip);

    const goldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2a45b', metalness: 0.9, roughness: 0.15 }));
    for (let i = -2; i <= 2; i++) {
      const trace = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 0.02, 0.42)), goldMat);
      trace.position.set(i * 0.16, 0.68, 0);
      pad.add(trace);
    }

    this.biosensorEmitterMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#e2a45b', emissive: '#e2a45b', emissiveIntensity: 0.9 })
    );
    const lensBarrel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 0.68, 20)), this.biosensorEmitterMat);
    lensBarrel.position.set(0.65, 1.0, 0);
    pad.add(lensBarrel);

    this.biosensorBeam = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.025, 0.18, 0.55, 16)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: '#5ce3e8', transparent: true, opacity: 0.42 }))
    );
    this.biosensorBeam.position.set(0.25, 0.92, 0);
    this.biosensorBeam.rotation.z = Math.PI / 4;
    pad.add(this.biosensorBeam);
  }

  private buildAutonomousRover(): void {
    const pad = this.createStationPad(16, -24, '#5ce3e8');
    const chassisMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e2734', metalness: 0.85, roughness: 0.26 }));
    const deckMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#384659', metalness: 0.78, roughness: 0.32 }));
    const strutMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#8ea0b8', metalness: 0.88, roughness: 0.24 }));
    const wheelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#11161e', roughness: 0.82, metalness: 0.2 }));
    const amberMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2a45b', emissive: '#e2a45b', emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.25 }));
    const cyanGlassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5ce3e8', emissive: '#5ce3e8', emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.3 }));
    const visorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#070b11', metalness: 0.92, roughness: 0.08 }));

    this.roverChassisGroup = new THREE.Group();
    pad.add(this.roverChassisGroup);

    // Lower armored skid frame + upper avionics deck
    const lowerHull = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.36, 0.16, 0.78)), chassisMat);
    lowerHull.position.y = 0.42;
    this.roverChassisGroup.add(lowerHull);

    const upperDeck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.18, 0.14, 0.68)), deckMat);
    upperDeck.position.set(-0.04, 0.56, 0);
    this.roverChassisGroup.add(upperDeck);

    // Rear solar / thermal radiator fins
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.04, 0.08, 0.54)), strutMat);
      fin.position.set(-0.56 + i * 0.09, 0.66, 0);
      this.roverChassisGroup.add(fin);
    }

    // Front bumper + dual LED headlights
    const bumper = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.74, 12)), strutMat);
    bumper.rotation.x = Math.PI / 2;
    bumper.position.set(0.7, 0.4, 0);
    this.roverChassisGroup.add(bumper);

    const headlightMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#dff8ff', emissiveIntensity: 1.4 }));
    for (const hz of [-0.22, 0.22]) {
      const lamp = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12)), headlightMat);
      lamp.rotation.z = Math.PI / 2;
      lamp.position.set(0.69, 0.46, hz);
      this.roverChassisGroup.add(lamp);
    }

    // Articulated Rocker-Bogie suspension struts + treaded wheels
    this.roverWheels = [];
    const tireGeo = this.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.15, 28));
    tireGeo.rotateX(Math.PI / 2);
    const rimGeo = this.trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 18));
    rimGeo.rotateX(Math.PI / 2);
    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 12));
    hubGeo.rotateX(Math.PI / 2);
    const lugGeo = this.trackGeo(new THREE.BoxGeometry(0.045, 0.025, 0.155));

    for (const [wx, wz] of [
      [-0.5, -0.52],
      [0.5, -0.52],
      [-0.5, 0.52],
      [0.5, 0.52],
    ]) {
      // Diagonal suspension strut from chassis pivot to wheel axle
      const strut = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.46, 10)), strutMat);
      strut.position.set(wx * 0.62, 0.41, wz * 0.78);
      strut.rotation.z = wx > 0 ? -0.42 : 0.42;
      strut.rotation.x = wz > 0 ? -0.35 : 0.35;
      this.roverChassisGroup.add(strut);

      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wx, 0.32, wz);
      wheelGroup.add(new THREE.Mesh(tireGeo, wheelMat));
      wheelGroup.add(new THREE.Mesh(rimGeo, strutMat));
      wheelGroup.add(new THREE.Mesh(hubGeo, amberMat));

      // 8 raised tire tread cleats
      for (let t = 0; t < 8; t++) {
        const ang = (t / 8) * Math.PI * 2;
        const lug = new THREE.Mesh(lugGeo, wheelMat);
        lug.position.set(Math.cos(ang) * 0.22, Math.sin(ang) * 0.22, 0);
        lug.rotation.z = ang + Math.PI / 2;
        wheelGroup.add(lug);
      }

      pad.add(wheelGroup);
      this.roverWheels.push(wheelGroup);
    }

    // Stereo camera mast + panning head with dual optical lenses
    const mastBase = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.065, 0.08, 0.08, 16)), strutMat);
    mastBase.position.set(0.36, 0.66, 0);
    this.roverChassisGroup.add(mastBase);

    const mast = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.034, 0.04, 0.48, 14)), chassisMat);
    mast.position.set(0.36, 0.92, 0);
    this.roverChassisGroup.add(mast);

    this.roverMastHead = new THREE.Group();
    this.roverMastHead.position.set(0.36, 1.18, 0);
    const camHousing = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 0.12, 0.38)), deckMat);
    this.roverMastHead.add(camHousing);
    for (const lz of [-0.11, 0.11]) {
      const bezel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 16)), strutMat);
      bezel.rotation.z = Math.PI / 2;
      bezel.position.set(0.1, 0, lz);
      this.roverMastHead.add(bezel);

      const lens = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.045, 16)), cyanGlassMat);
      lens.rotation.z = Math.PI / 2;
      lens.position.set(0.105, 0, lz);
      this.roverMastHead.add(lens);
    }
    this.roverChassisGroup.add(this.roverMastHead);

    // Multi-tier 360° LiDAR turret with optical visor band
    this.roverLidarHead = new THREE.Group();
    this.roverLidarHead.position.set(-0.08, 0.72, 0);
    const lidarCap = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 24)), strutMat);
    lidarCap.position.y = 0.07;
    const lidarVisor = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.09, 24)), visorMat);
    const lidarCore = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 16)), amberMat);
    const lidarBase = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.135, 0.145, 0.04, 24)), chassisMat);
    lidarBase.position.y = -0.06;
    this.roverLidarHead.add(lidarCap, lidarVisor, lidarCore, lidarBase);
    this.roverChassisGroup.add(this.roverLidarHead);

    // Dual phase-staggered LiDAR ground scan rings
    this.roverScanRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#5ce3e8', side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    this.roverScanRing = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(0.84, 0.9, 64)), this.roverScanRingMat);
    this.roverScanRing.rotation.x = -Math.PI / 2;
    this.roverScanRing.position.y = 0.13;
    pad.add(this.roverScanRing);

    this.roverScanRingBMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#e2a45b', side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    this.roverScanRingB = new THREE.Mesh(this.trackGeo(new THREE.RingGeometry(0.84, 0.88, 64)), this.roverScanRingBMat);
    this.roverScanRingB.rotation.x = -Math.PI / 2;
    this.roverScanRingB.position.y = 0.135;
    pad.add(this.roverScanRingB);
  }

  public setScrollProgress(progress: number): void {
    const clamped = Math.max(0, Math.min(1, progress));
    this.scrollProgress = clamped;
    this.userOrbiting = false;

    const maxIdx = SCROLLTIDE_CHAPTERS.length - 1;
    const scaled = clamped * maxIdx;
    const idx = Math.min(Math.floor(scaled), maxIdx - 1);
    const localT = easeInOutCubic(scaled - idx);

    const a = SCROLLTIDE_CHAPTERS[idx];
    const b = SCROLLTIDE_CHAPTERS[idx + 1];

    this.targetPos.set(
      THREE.MathUtils.lerp(a.cameraPos[0], b.cameraPos[0], localT),
      THREE.MathUtils.lerp(a.cameraPos[1], b.cameraPos[1], localT),
      THREE.MathUtils.lerp(a.cameraPos[2], b.cameraPos[2], localT)
    );
    this.targetLook.set(
      THREE.MathUtils.lerp(a.cameraTarget[0], b.cameraTarget[0], localT),
      THREE.MathUtils.lerp(a.cameraTarget[1], b.cameraTarget[1], localT),
      THREE.MathUtils.lerp(a.cameraTarget[2], b.cameraTarget[2], localT)
    );
  }

  public jumpToChapter(index: number): void {
    const chapter = SCROLLTIDE_CHAPTERS[Math.max(0, Math.min(SCROLLTIDE_CHAPTERS.length - 1, index))];
    this.userOrbiting = false;
    this.targetPos.set(...chapter.cameraPos);
    this.targetLook.set(...chapter.cameraTarget);
  }

  public setParams(next: Partial<ScrollTideParams>): void {
    this.params = { ...this.params, ...next };
  }

  public resize(): void {
    if (!this.renderer) return;
    const width = Math.max(this.canvas.clientWidth || window.innerWidth, 320);
    const height = Math.max(this.canvas.clientHeight || window.innerHeight, 240);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private animate = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    if (document.hidden || !this.isOnScreen) return;

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    if (!this.userOrbiting) {
      const alpha = 1 - Math.exp(-5.0 * dt);
      const driftX = this.params.autoDrift ? Math.sin(this.elapsed * 0.45) * 0.16 : 0;
      const driftY = this.params.autoDrift ? Math.cos(this.elapsed * 0.35) * 0.09 : 0;
      this.scratchCamTarget.set(this.targetPos.x + driftX, this.targetPos.y + driftY, this.targetPos.z);
      this.camera.position.lerp(this.scratchCamTarget, alpha);
      this.controls.target.lerp(this.targetLook, alpha);
    }
    this.controls.update();

    const pulse = this.params.corePulseSpeed;
    this.heroInnerCore.rotation.y -= dt * 0.3 * pulse;
    this.heroCore.rotation.y += dt * 0.45 * pulse;
    this.heroCore.rotation.x += dt * 0.2 * pulse;
    this.heroRingA.rotation.z += dt * 0.55 * pulse;
    this.heroRingB.rotation.z -= dt * 0.42 * pulse;
    this.heroRingC.rotation.y += dt * 0.35 * pulse;
    for (const slice of this.heroSlices) {
      const baseY = slice.userData.baseY as number;
      const dir = slice.userData.dir as number;
      slice.position.y = baseY + dir * this.params.explodeFactor * 0.7;
    }

    this.particlePoints.rotation.y = this.elapsed * 0.025 + this.scrollProgress * 0.5;

    this.armBase.rotation.y = this.params.armSweep * 1.15;
    this.armShoulder.rotation.z = Math.sin(this.elapsed * 0.8) * 0.14 + this.params.armSweep * 0.35;
    this.armElbow.rotation.z = -0.6 + Math.cos(this.elapsed * 0.9) * 0.15;
    this.armWrist.rotation.y = this.elapsed * 0.9;
    const jawOffset = 0.065 + Math.sin(this.elapsed * 1.4) * 0.025;
    this.armJawL.position.x = -jawOffset;
    this.armJawR.position.x = jawOffset;

    this.turbineRotor.rotation.z -= dt * this.params.turbineRpm * 2.1;
    this.windRings.forEach((wr, idx) => {
      wr.position.z = 0.45 - (((this.elapsed * 0.8 + idx * 0.33) % 1) * 1.5);
    });

    this.neuralGroup.rotation.y += dt * 0.45;
    this.neuralOuterCage.rotation.x -= dt * 0.22;
    this.neuralCoreMat.emissiveIntensity = 0.5 + this.params.neuralGlow * 0.85;

    this.biosensorEmitterMat.emissiveIntensity = 0.55 + Math.sin(this.elapsed * 2.4) * 0.35;
    this.biosensorBeam.rotation.y = this.elapsed * 1.4;

    this.roverLidarHead.rotation.y += dt * 4.2;
    this.roverMastHead.rotation.y = Math.sin(this.elapsed * 0.65) * 0.32;
    this.roverChassisGroup.position.y = Math.sin(this.elapsed * 2.1) * 0.008;
    for (const w of this.roverWheels) {
      w.rotation.z -= dt * 1.15;
    }

    const phaseA = (this.elapsed * 0.55) % 1;
    const scaleA = 0.72 + phaseA * 1.15;
    this.roverScanRing.scale.set(scaleA, scaleA, 1);
    this.roverScanRingMat.opacity = 0.55 * (1 - phaseA);

    const phaseB = (this.elapsed * 0.55 + 0.5) % 1;
    const scaleB = 0.72 + phaseB * 1.15;
    this.roverScanRingB.scale.set(scaleB, scaleB, 1);
    this.roverScanRingBMat.opacity = 0.4 * (1 - phaseB);

    this.renderer?.render(this.scene, this.camera);
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.visObs?.disconnect();
    this.visObs = null;
    this.unwatchLoss?.();
    this.controls?.dispose();

    for (const geo of this.disposableGeometries) {
      geo.dispose();
    }
    for (const mat of this.disposableMaterials) {
      mat.dispose();
    }
    this.disposableGeometries = [];
    this.disposableMaterials = [];
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;

    const renderer = this.renderer;
    this.renderer = null;
    releaseRenderer(renderer);
  }
}
