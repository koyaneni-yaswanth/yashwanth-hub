import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { releaseRenderer, watchContextLoss } from '../lib/webglContext';

export type ScrollTideChapterId = 'hero' | 'engineering' | 'energy' | 'ai' | 'projects';

export interface ScrollTideChapterSpec {
  id: ScrollTideChapterId;
  index: number;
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
    hubTab?: 'universe' | 'robotics-lab' | 'startup-command' | 'buddy' | 'projects';
    hubLabel?: string;
  };
}

export const SCROLLTIDE_CHAPTERS: ScrollTideChapterSpec[] = [
  {
    id: 'hero',
    index: 0,
    eyebrow: '01 · SCROLLTIDE CORE',
    title: 'Sylva-Glass Spatial Engine',
    summary:
      'A scroll-driven 3D command canvas where vertical momentum glides the camera across live engineering assemblies. Drag anywhere to orbit freely.',
    align: 'left',
    cameraPos: [0, 1.3, 7.2],
    cameraTarget: [0, 0.25, 0],
    telemetry: [
      { label: 'RENDER', value: '60 FPS · WebGL2', tone: 'green' },
      { label: 'THEME', value: 'Sylva-Glass', tone: 'amber' },
    ],
    details: {
      overview:
        'The Scrolltide engine couples normalized page scroll progress to damped Three.js camera splines, reactive shader illumination, and frosted-glass story chapters.',
      specs: [
        'Frame-rate-independent exponential camera damping',
        'Automatic OrbitControls yield on pointer drag',
        'Zero-leak WebGL context lifecycle & 2D Bento fallback',
      ],
      hubTab: 'universe',
      hubLabel: 'Open Full 3D Studio',
    },
  },
  {
    id: 'engineering',
    index: 1,
    eyebrow: '02 · ROBOTICS RIG',
    title: '6-DOF Articulated Arm',
    summary:
      'Precision kinematics bench with live joint sweep control and amber-lit structural framing. Scrub the joint slider to articulate the rig in real time.',
    align: 'right',
    cameraPos: [-4.4, 2.0, 4.4],
    cameraTarget: [-2.4, 0.45, -0.4],
    telemetry: [
      { label: 'DOF', value: '6-Axis Kinematics', tone: 'cyan' },
      { label: 'SOLVER', value: 'Real-time Pose', tone: 'amber' },
    ],
    details: {
      overview:
        'Inspired by the PiPER 6-DOF manipulator bench, this station models articulated base yaw, shoulder pitch, elbow reach, and end-effector alignment.',
      specs: [
        'Base + shoulder + elbow kinematic chain',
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
    eyebrow: '03 · PAWAN SHAKTI',
    title: 'Wind Turbine Aerodynamics',
    summary:
      'Three-blade horizontal rotor assembly with dynamic RPM control and luminous cyan airflow rings. Adjust wind velocity to spin up the rotor.',
    align: 'left',
    cameraPos: [4.5, 2.2, 4.6],
    cameraTarget: [2.4, 0.7, -0.4],
    telemetry: [
      { label: 'TRL GATE', value: '4 → 6 Active', tone: 'amber' },
      { label: 'AIRFLOW', value: 'Laminar Stream', tone: 'cyan' },
    ],
    details: {
      overview:
        'Models the PAWAN SHAKTI wind-turbine testbed with live rotor angular velocity, nacelle alignment, and aerodynamic streamline rings.',
      specs: [
        'Live rotor RPM multiplier (0.0× to 4.0×)',
        'Nacelle + 3-blade hub + tower structural mesh',
        'Connected to Startup Command telemetry & V3F gates',
      ],
      hubTab: 'startup-command',
      hubLabel: 'Open Startup Command',
    },
  },
  {
    id: 'ai',
    index: 3,
    eyebrow: '04 · JARVIS 5.0',
    title: 'Neural Telemetry Lattice',
    summary:
      'Multi-provider AI orchestration core surrounded by orbiting cyan memory nodes. Tune neural intensity to pulse the inference lattice.',
    align: 'right',
    cameraPos: [0.4, 2.9, 3.8],
    cameraTarget: [0, 1.15, -2.6],
    telemetry: [
      { label: 'ROUTER', value: 'Multi-AI Active', tone: 'cyan' },
      { label: 'VOICE', value: 'STT + TTS Ready', tone: 'green' },
    ],
    details: {
      overview:
        'Represents the JARVIS 5.0 AI Chief of Staff & Companion core, uniting Gemini, OpenRouter, Anthropic, OpenAI, Hugging Face, and local Ollama.',
      specs: [
        'Orbiting satellite telemetry nodes',
        'Emissive neural core intensity control',
        'Direct bridge to JARVIS Buddy & Voice Assistant',
      ],
      hubTab: 'buddy',
      hubLabel: 'Launch JARVIS Companion',
    },
  },
  {
    id: 'projects',
    index: 4,
    eyebrow: '05 · CONSTELLATION',
    title: 'Exploded Systems & Projects',
    summary:
      'Overview of all active engineering pillars in a single orbital constellation. Expand the assembly to inspect individual layers.',
    align: 'left',
    cameraPos: [-1.8, 3.8, 7.6],
    cameraTarget: [0, 0.35, -0.6],
    telemetry: [
      { label: 'STATIONS', value: '5 Chapters Live', tone: 'green' },
      { label: 'EXPLODE', value: 'Interactive', tone: 'amber' },
    ],
    details: {
      overview:
        'Pulls the camera out to an architectural wide shot of the entire Scrolltide workshop, letting you explode the central monolith layers and jump to any Hub project.',
      specs: [
        'Full constellation wide-angle camera framing',
        'Exploded layer separation slider',
        'One-click deep link into Projects & 2D Bento view',
      ],
      hubTab: 'projects',
      hubLabel: 'Open Projects Board',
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
  private lastTime = 0;
  private elapsed = 0;

  private scrollProgress = 0;
  private userOrbiting = false;
  private targetPos = new THREE.Vector3(...SCROLLTIDE_CHAPTERS[0].cameraPos);
  private targetLook = new THREE.Vector3(...SCROLLTIDE_CHAPTERS[0].cameraTarget);
  private params: ScrollTideParams = { ...DEFAULT_SCROLLTIDE_PARAMS };

  // Scene objects animated on each frame
  private heroCore!: THREE.Mesh;
  private heroRingA!: THREE.Mesh;
  private heroRingB!: THREE.Mesh;
  private heroSlices: THREE.Mesh[] = [];
  private particlePoints!: THREE.Points;
  private armBase!: THREE.Group;
  private armShoulder!: THREE.Group;
  private armElbow!: THREE.Group;
  private turbineRotor!: THREE.Group;
  private neuralGroup!: THREE.Group;
  private neuralCoreMat!: THREE.MeshStandardMaterial;

  private disposableGeometries: THREE.BufferGeometry[] = [];
  private disposableMaterials: THREE.Material[] = [];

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
    renderer.toneMappingExposure = 1.15;
    this.renderer = renderer;

    this.unwatchLoss = watchContextLoss(this.canvas, () => {
      this.onContextLost();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0d1014');
    this.scene.fog = new THREE.FogExp2('#0d1014', 0.045);

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 80);
    this.camera.position.copy(this.targetPos);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    // Let wheel scroll drive the story smoothly instead of zooming the canvas
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.target.copy(this.targetLook);
    this.controls.addEventListener('start', () => {
      this.userOrbiting = true;
    });

    this.buildLights();
    this.buildGridAndParticles();
    this.buildHeroCore();
    this.buildRoboticsRig();
    this.buildWindTurbine();
    this.buildNeuralLattice();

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
    const ambient = new THREE.AmbientLight('#b5c0cc', 0.65);
    this.scene.add(ambient);

    const amberKey = new THREE.DirectionalLight('#e2a45b', 2.2);
    amberKey.position.set(5, 7, 5);
    this.scene.add(amberKey);

    const cyanRim = new THREE.PointLight('#5ce3e8', 3.2, 22);
    cyanRim.position.set(-4, 3.5, -3);
    this.scene.add(cyanRim);

    const warmFill = new THREE.PointLight('#e2a45b', 2.0, 18);
    warmFill.position.set(3, 1.5, 4);
    this.scene.add(warmFill);
  }

  private buildGridAndParticles(): void {
    const grid = new THREE.GridHelper(26, 36, '#2a3340', '#161c24');
    grid.position.y = -1.2;
    this.scene.add(grid);

    const count = 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.sin(i * 12.9898) * 0.5) * 18;
      positions[i * 3 + 1] = ((i % 19) / 19) * 6.5 - 0.8;
      positions[i * 3 + 2] = (Math.cos(i * 78.233) * 0.5) * 18;
    }
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = this.trackMat(
      new THREE.PointsMaterial({
        color: '#e2a45b',
        size: 0.055,
        transparent: true,
        opacity: 0.65,
      })
    );
    this.particlePoints = new THREE.Points(geo, mat);
    this.scene.add(this.particlePoints);
  }

  private buildHeroCore(): void {
    const group = new THREE.Group();
    group.position.set(0, 0.25, 0);

    const coreGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.85, 1));
    const coreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#141a22',
        emissive: '#e2a45b',
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.85,
        wireframe: true,
      })
    );
    this.heroCore = new THREE.Mesh(coreGeo, coreMat);
    group.add(this.heroCore);

    const ringGeo = this.trackGeo(new THREE.TorusGeometry(1.35, 0.025, 16, 96));
    const ringMatA = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e2a45b',
        emissive: '#e2a45b',
        emissiveIntensity: 0.8,
        roughness: 0.2,
      })
    );
    this.heroRingA = new THREE.Mesh(ringGeo, ringMatA);
    this.heroRingA.rotation.x = Math.PI / 3;
    group.add(this.heroRingA);

    const ringMatB = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#5ce3e8',
        emissive: '#5ce3e8',
        emissiveIntensity: 0.7,
        roughness: 0.2,
      })
    );
    this.heroRingB = new THREE.Mesh(ringGeo, ringMatB);
    this.heroRingB.rotation.y = Math.PI / 3;
    group.add(this.heroRingB);

    // Explodable constellation layers
    const sliceGeo = this.trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 24));
    const sliceMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1c2430',
        metalness: 0.7,
        roughness: 0.25,
        transparent: true,
        opacity: 0.85,
      })
    );
    for (let i = -1; i <= 1; i++) {
      const slice = new THREE.Mesh(sliceGeo, sliceMat);
      slice.position.y = i * 0.25;
      slice.userData.baseY = i * 0.25;
      slice.userData.dir = i;
      this.heroSlices.push(slice);
      group.add(slice);
    }

    this.scene.add(group);
  }

  private buildRoboticsRig(): void {
    const metalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#222b38', metalness: 0.8, roughness: 0.28 })
    );
    const amberJointMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e2a45b',
        emissive: '#e2a45b',
        emissiveIntensity: 0.45,
        metalness: 0.5,
        roughness: 0.3,
      })
    );

    this.armBase = new THREE.Group();
    this.armBase.position.set(-2.4, -1.2, -0.4);

    const pedestal = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 0.35, 24)), metalMat);
    pedestal.position.y = 0.175;
    this.armBase.add(pedestal);

    this.armShoulder = new THREE.Group();
    this.armShoulder.position.y = 0.38;
    const shoulderJoint = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.18, 20, 20)), amberJointMat);
    this.armShoulder.add(shoulderJoint);

    const lowerArm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 1.15, 0.18)), metalMat);
    lowerArm.position.y = 0.58;
    this.armShoulder.add(lowerArm);

    this.armElbow = new THREE.Group();
    this.armElbow.position.y = 1.15;
    const elbowJoint = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.15, 20, 20)), amberJointMat);
    this.armElbow.add(elbowJoint);

    const upperArm = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.14, 0.95, 0.14)), metalMat);
    upperArm.position.set(0, 0.48, 0);
    this.armElbow.add(upperArm);

    const tip = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.11, 0.24, 16)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#5ce3e8', emissive: '#5ce3e8', emissiveIntensity: 0.8 })
      )
    );
    tip.position.y = 1.05;
    this.armElbow.add(tip);

    this.armShoulder.add(this.armElbow);
    this.armBase.add(this.armShoulder);
    this.scene.add(this.armBase);
  }

  private buildWindTurbine(): void {
    const root = new THREE.Group();
    root.position.set(2.4, -1.2, -0.4);

    const towerMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#b5c0cc', metalness: 0.55, roughness: 0.35 })
    );
    const tower = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.08, 0.16, 2.2, 20)), towerMat);
    tower.position.y = 1.1;
    root.add(tower);

    const nacelle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.26, 0.22, 0.44)), towerMat);
    nacelle.position.set(0, 2.2, 0.05);
    root.add(nacelle);

    this.turbineRotor = new THREE.Group();
    this.turbineRotor.position.set(0, 2.2, 0.28);

    const hub = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.12, 16, 16)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#e2a45b', emissive: '#e2a45b', emissiveIntensity: 0.5 }))
    );
    this.turbineRotor.add(hub);

    const bladeGeo = this.trackGeo(new THREE.BoxGeometry(0.09, 1.05, 0.025));
    const bladeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#f5f3ec', metalness: 0.3, roughness: 0.25 })
    );
    for (let i = 0; i < 3; i++) {
      const holder = new THREE.Group();
      holder.rotation.z = (i * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.y = 0.55;
      holder.add(blade);
      this.turbineRotor.add(holder);
    }

    // Cyan aerodynamic ring
    const aeroRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.18, 0.014, 12, 72)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#5ce3e8',
          emissive: '#5ce3e8',
          emissiveIntensity: 0.65,
          transparent: true,
          opacity: 0.7,
        })
      )
    );
    this.turbineRotor.add(aeroRing);

    root.add(this.turbineRotor);
    this.scene.add(root);
  }

  private buildNeuralLattice(): void {
    this.neuralGroup = new THREE.Group();
    this.neuralGroup.position.set(0, 1.15, -2.6);

    this.neuralCoreMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#5ce3e8',
        emissive: '#5ce3e8',
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.6,
      })
    );
    const center = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.42, 1)), this.neuralCoreMat);
    this.neuralGroup.add(center);

    const nodeGeo = this.trackGeo(new THREE.SphereGeometry(0.09, 16, 16));
    const nodeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#e2a45b', emissive: '#e2a45b', emissiveIntensity: 0.75 })
    );
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI * 2) / 6;
      const sat = new THREE.Mesh(nodeGeo, nodeMat);
      sat.position.set(Math.cos(angle) * 1.1, Math.sin(angle * 2) * 0.28, Math.sin(angle) * 1.1);
      this.neuralGroup.add(sat);
    }

    this.scene.add(this.neuralGroup);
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

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    // Smooth camera interpolation unless user is dragging OrbitControls
    if (!this.userOrbiting) {
      const alpha = 1 - Math.exp(-5.5 * dt);
      const driftX = this.params.autoDrift ? Math.sin(this.elapsed * 0.45) * 0.14 : 0;
      const driftY = this.params.autoDrift ? Math.cos(this.elapsed * 0.35) * 0.08 : 0;
      this.camera.position.lerp(
        new THREE.Vector3(this.targetPos.x + driftX, this.targetPos.y + driftY, this.targetPos.z),
        alpha
      );
      this.controls.target.lerp(this.targetLook, alpha);
    }
    this.controls.update();

    // Animate Hero Core + Rings + Exploded Layers
    const pulse = this.params.corePulseSpeed;
    this.heroCore.rotation.y += dt * 0.45 * pulse;
    this.heroCore.rotation.x += dt * 0.2 * pulse;
    this.heroRingA.rotation.z += dt * 0.55 * pulse;
    this.heroRingB.rotation.z -= dt * 0.42 * pulse;
    for (const slice of this.heroSlices) {
      const baseY = slice.userData.baseY as number;
      const dir = slice.userData.dir as number;
      slice.position.y = baseY + dir * this.params.explodeFactor * 0.65;
    }

    // Animate Particle Halo
    this.particlePoints.rotation.y = this.elapsed * 0.04 + this.scrollProgress * 0.8;

    // Animate 6-DOF Robotics Rig
    this.armBase.rotation.y = this.params.armSweep * 1.1;
    this.armShoulder.rotation.z = Math.sin(this.elapsed * 0.8) * 0.12 + this.params.armSweep * 0.35;
    this.armElbow.rotation.z = -0.55 + Math.cos(this.elapsed * 0.9) * 0.14;

    // Animate Wind Turbine Rotor
    this.turbineRotor.rotation.z -= dt * this.params.turbineRpm * 1.9;

    // Animate Neural Lattice
    this.neuralGroup.rotation.y += dt * 0.5;
    this.neuralCoreMat.emissiveIntensity = 0.5 + this.params.neuralGlow * 0.85;

    this.renderer?.render(this.scene, this.camera);
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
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

    const renderer = this.renderer;
    this.renderer = null;
    releaseRenderer(renderer);
  }
}
