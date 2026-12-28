import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  getJetpackById,
  getRebirthMultiplier,
  getRebirthPowerBonus,
  getSuitById,
  getZoneById,
  getZoneForAltitude,
  MILESTONES,
  SKY_ZONES,
} from './data';
import {
  buildBird,
  buildCloudCluster,
  buildCollectibleMesh,
  buildFloatingIsland,
  buildLaunchpadPlatform,
  buildObstacleMesh,
  buildPilotModel,
  createGlowTexture,
  PilotRig,
  updatePilotAppearance,
} from './models';
import { soundEngine } from './sound';
import {
  CelebrationBanner,
  FlightResult,
  FlightTelemetry,
  GameMode,
  JetpackConfig,
  JetpackId,
  MilestoneConfig,
  PowerUpType,
  SkyZoneConfig,
  SkyZoneId,
  SuitCosmeticId,
} from './types';

interface CollectibleItem {
  mesh: THREE.Group;
  type: PowerUpType;
  y: number;
  x: number;
  z: number;
  collected: boolean;
  phase: number;
}

interface ObstacleItem {
  mesh: THREE.Group;
  x: number;
  y: number;
  vx: number;
  hit: boolean;
  isSpace: boolean;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
  active: boolean;
}

interface BirdEntity {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  angle: number;
  radius: number;
  speed: number;
  baseY: number;
  flapPhase: number;
}

interface EngineCallbacks {
  onTelemetry: (t: FlightTelemetry) => void;
  onBanner: (b: CelebrationBanner) => void;
  onFlightEnd: (res: FlightResult) => void;
  onWebGLStatus: (ok: boolean, message?: string) => void;
}

const _vecA = new THREE.Vector3();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorC = new THREE.Color();
const _targetTop = new THREE.Color();
const _targetMid = new THREE.Color();
const _targetHorizon = new THREE.Color();
const _targetFog = new THREE.Color();
const _targetCloud = new THREE.Color();

const X_LIMIT = 10.5;
const PLAY_Z = 0;

export class JetpackEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private pilot!: PilotRig;
  private launchpad!: THREE.Group;
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;
  private skyMat!: THREE.ShaderMaterial;
  private starPoints!: THREE.Points;
  private starMat!: THREE.PointsMaterial;
  private sunMesh!: THREE.Mesh;
  private planetMesh!: THREE.Mesh;
  private nebulaRing!: THREE.Mesh;

  private clouds: THREE.Group[] = [];
  private islands: THREE.Group[] = [];
  private birds: BirdEntity[] = [];
  private collectibles: CollectibleItem[] = [];
  private obstacles: ObstacleItem[] = [];
  private speedLines!: THREE.LineSegments;
  private speedLinePositions!: Float32Array;
  private speedLineMeta: { x: number; y: number; z: number; len: number; speed: number }[] = [];

  private particleGeo!: THREE.BufferGeometry;
  private particlePoints!: THREE.Points;
  private particles: Particle[] = [];
  private particlePositions!: Float32Array;
  private particleColors!: Float32Array;
  private particleCount = 260;

  private mode: GameMode = 'home';
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;

  // Player progression inputs synced from React
  private equippedJetpack: JetpackConfig = getJetpackById('rookie');
  private equippedSuitId: SuitCosmeticId = 'standard';
  private baseZoneId: SkyZoneId = 'blue_sky';
  private rebirths = 0;
  private bestAltitude = 0;
  private claimedMilestones = new Set<number>();
  private upgrades = { tank: 0, power: 0, pull: 0, landing: 0, lucky: 0 };
  private settings = {
    graphics: 'high' as 'low' | 'med' | 'high',
    vsync120: true,
    touchMode: 'auto' as 'auto' | 'always' | 'hide',
    shake: true,
    speedLines: true,
    particles: true,
    showFps: false,
  };
  private bestLineMesh!: THREE.Mesh;

  // Live 3D Hangar / Shop Showroom state
  private shopPreviewActive = false;
  private previewJetpackId: JetpackId | null = null;
  private previewSuitId: SuitCosmeticId | null = null;
  private displayedJetpackId: JetpackId = 'rookie';
  private displayedSuitId: SuitCosmeticId = 'standard';
  private previewYaw = Math.PI * 0.8;
  private previewTargetYaw = Math.PI * 0.8;
  private previewAutoSpin = false;
  private previewFlameFlare = 0;
  private previewMobileLayout = false;
  private thrusterLight!: THREE.PointLight;
  private sunGlow!: THREE.Sprite;
  private smoothCamRoll = 0;

  // Flight physics state
  private px = 0;
  private py = 0.65;
  private vx = 0;
  private vy = 0;
  private fuel = 100;
  private maxFuel = 100;
  private boost = 100;
  private maxBoost = 100;
  private maxAltitude = 0;
  private distanceEarnings = 0;
  private coinEarnings = 0;
  private moneyBagBonus = 0;
  private milestoneBonus = 0;
  private milestonesHit: MilestoneConfig[] = [];
  private hitMilestoneAlts = new Set<number>();
  private coinsCollected = 0;
  private powerUpsCollected = 0;
  private shieldActive = false;
  private speedTimer = 0;
  private magnetTimer = 0;
  private windSpeed = 0;
  private shakeIntensity = 0;
  private activeZone: SkyZoneConfig = SKY_ZONES[0];
  private highestZoneId: SkyZoneId = 'blue_sky';
  private reachedZonesThisFlight = new Set<SkyZoneId>();
  private nextSpawnY = 24;
  private nextObstacleY = 140;
  private lastTelemetryTime = 0;
  private flightEndedOnce = false;
  private beatBestPopupFired = false;
  private nextBestPopupAlt = 250;
  private startedFromBest = false;
  private targetPointerX: number | null = null;
  private smoothSkyTop = new THREE.Color('#1d6fe8');
  private smoothSkyMid = new THREE.Color('#5aa7f8');
  private smoothSkyHorizon = new THREE.Color('#c5e6ff');

  // Fixed-step VSync & FPS tracking
  private accumulator = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  private currentFps = 60;

  // Input flags
  private inputLeft = false;
  private inputRight = false;
  private inputBoost = false;
  private inputCoast = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    try {
      this.initScene();
      this.bindEvents();
      this.callbacks.onWebGLStatus(true);
      this.lastTime = performance.now();
      this.tick();
    } catch (err) {
      this.callbacks.onWebGLStatus(
        false,
        err instanceof Error ? err.message : 'Unable to initialize 3D WebGL renderer.'
      );
    }
  }

  private initScene(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#a8d8ff', 0.0085);
    this.scene.fog = this.fog;

    // Studio environment map for crisp metallic jetpacks & visors
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.2, 420);
    this.camera.position.set(0, 4.2, 11.5);

    // 3-point warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight('#93c5fd', '#3b82f6', 1.15);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff5d6', 2.2);
    this.keyLight.position.set(16, 26, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 80;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    const rimLight = new THREE.DirectionalLight('#60a5fa', 0.9);
    rimLight.position.set(-14, 10, -16);
    this.scene.add(rimLight);

    // Dynamic atmospheric sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#1d6fe8') },
        midColor: { value: new THREE.Color('#5aa7f8') },
        horizonColor: { value: new THREE.Color('#c5e6ff') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos - cameraPosition).y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.32, 0.62, h));
          col = mix(col, topColor, smoothstep(0.58, 0.95, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), this.skyMat);
    skyDome.frustumCulled = false;
    this.scene.add(skyDome);

    // Sun disc with luminous soft corona glow
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(18, 20, 16),
      new THREE.MeshBasicMaterial({ color: '#fff5d6', fog: false })
    );
    this.scene.add(this.sunMesh);

    const sunGlowTex = createGlowTexture('rgba(255,248,220,0.9)', 'rgba(255,214,140,0.28)');
    this.sunGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunGlowTex,
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sunGlow.scale.set(95, 95, 1);
    this.scene.add(this.sunGlow);

    // Real-time flickering thruster firelight reflecting off pilot & launchpad
    this.thrusterLight = new THREE.PointLight('#fb923c', 1.6, 16, 1.5);
    this.thrusterLight.position.set(0, 0.8, -0.5);
    this.scene.add(this.thrusterLight);

    // Space / Galaxy planet curve below horizon
    this.planetMesh = new THREE.Mesh(
      new THREE.SphereGeometry(140, 28, 20),
      new THREE.MeshStandardMaterial({
        color: '#1d4ed8',
        emissive: '#0c4a6e',
        emissiveIntensity: 0.45,
        roughness: 0.85,
        fog: false,
      })
    );
    this.planetMesh.visible = false;
    this.scene.add(this.planetMesh);

    // Galaxy nebula ring
    this.nebulaRing = new THREE.Mesh(
      new THREE.TorusGeometry(95, 10, 8, 48),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.22,
        fog: false,
      })
    );
    this.nebulaRing.rotation.x = Math.PI * 0.42;
    this.nebulaRing.visible = false;
    this.scene.add(this.nebulaRing);

    // Instanced starfield (moves with camera)
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 110 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: '#ffffff',
      size: 1.9,
      transparent: true,
      opacity: 0,
      fog: false,
      sizeAttenuation: true,
    });
    this.starPoints = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.starPoints);

    // Launchpad island
    this.launchpad = buildLaunchpadPlatform(this.renderer.capabilities.getMaxAnisotropy());
    this.scene.add(this.launchpad);

    // Hero Pilot
    this.pilot = buildPilotModel(this.equippedJetpack, getSuitById(this.equippedSuitId));
    this.pilot.root.position.set(0, 0.65, PLAY_Z);
    this.scene.add(this.pilot.root);

    // Ambient decorative clouds
    for (let i = 0; i < 24; i++) {
      const c = buildCloudCluster();
      const side = i % 2 === 0 ? -1 : 1;
      c.position.set(
        side * (12 + Math.random() * 34) + (Math.random() - 0.5) * 14,
        -6 + i * 7.5,
        -18 - Math.random() * 44
      );
      const s = 0.8 + Math.random() * 1.65;
      c.scale.setScalar(s);
      this.clouds.push(c);
      this.scene.add(c);
    }

    // Floating scenic islands
    for (let i = 0; i < 7; i++) {
      const island = buildFloatingIsland(i % 2 === 0 ? 'blue_sky' : 'cloud_kingdom');
      const side = i % 2 === 0 ? -1 : 1;
      island.position.set(
        side * (20 + Math.random() * 20),
        14 + i * 24,
        -28 - Math.random() * 28
      );
      island.scale.setScalar(0.8 + Math.random() * 0.7);
      this.islands.push(island);
      this.scene.add(island);
    }

    // Soaring birds
    for (let i = 0; i < 8; i++) {
      const bird = buildBird();
      const b: BirdEntity = {
        ...bird,
        angle: Math.random() * Math.PI * 2,
        radius: 12 + Math.random() * 18,
        speed: 0.45 + Math.random() * 0.35,
        baseY: 6 + Math.random() * 32,
        flapPhase: Math.random() * Math.PI * 2,
      };
      this.birds.push(b);
      this.scene.add(b.group);
    }

    // Particle pool
    this.particlePositions = new Float32Array(this.particleCount * 3);
    this.particleColors = new Float32Array(this.particleCount * 3);
    for (let i = 0; i < this.particleCount; i++) {
      this.particles.push({
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: new THREE.Color('#ffffff'),
        active: false,
      });
      this.particlePositions[i * 3 + 1] = -999;
    }
    this.particleGeo = new THREE.BufferGeometry();
    this.particleGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.particlePositions, 3)
    );
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const glowTex = createGlowTexture('rgba(255,255,255,1)', 'rgba(255,240,200,0.6)');
    this.particlePoints = new THREE.Points(
      this.particleGeo,
      new THREE.PointsMaterial({
        size: 0.95,
        map: glowTex,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // Speed / wind lines
    const lineCount = 44;
    this.speedLinePositions = new Float32Array(lineCount * 6);
    for (let i = 0; i < lineCount; i++) {
      this.speedLineMeta.push({
        x: (Math.random() - 0.5) * 30,
        y: Math.random() * 40,
        z: -2 - Math.random() * 18,
        len: 2.2 + Math.random() * 3.8,
        speed: 1 + Math.random() * 0.8,
      });
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(this.speedLinePositions, 3));
    this.speedLines = new THREE.LineSegments(
      lineGeo,
      new THREE.LineBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.speedLines.frustumCulled = false;
    this.scene.add(this.speedLines);

    // Golden 3D Best Altitude marker ring in the sky
    this.bestLineMesh = new THREE.Mesh(
      new THREE.TorusGeometry(13, 0.22, 8, 48),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.72,
      })
    );
    this.bestLineMesh.rotation.x = Math.PI / 2;
    this.bestLineMesh.visible = false;
    this.scene.add(this.bestLineMesh);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public syncPlayerConfig(params: {
    jetpackId: JetpackId;
    suitId: SuitCosmeticId;
    selectedZoneId: SkyZoneId;
    rebirths: number;
    bestAltitude: number;
    claimedMilestones: number[];
    upgrades?: { tank: number; power: number; pull: number; landing: number; lucky: number };
    settings?: {
      graphics: 'low' | 'med' | 'high';
      vsync120: boolean;
      touchMode: 'auto' | 'always' | 'hide';
      shake: boolean;
      speedLines: boolean;
      particles: boolean;
      showFps: boolean;
    };
  }): void {
    this.equippedJetpack = getJetpackById(params.jetpackId);
    this.equippedSuitId = params.suitId;
    this.baseZoneId = params.selectedZoneId;
    this.rebirths = params.rebirths;
    this.bestAltitude = params.bestAltitude;
    this.claimedMilestones = new Set(params.claimedMilestones);
    if (params.upgrades) this.upgrades = { ...params.upgrades };
    if (params.settings) {
      this.settings = { ...params.settings };
      if (this.renderer && !this.isSoftwareGl) {
        const cap =
          this.settings.graphics === 'low' ? 1 : this.settings.graphics === 'med' ? 1.5 : 2;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
      }
    }

    const targetJpId =
      this.shopPreviewActive && this.previewJetpackId
        ? this.previewJetpackId
        : this.equippedJetpack.id;
    const targetSuitId =
      this.shopPreviewActive && this.previewSuitId
        ? this.previewSuitId
        : this.equippedSuitId;

    if (this.displayedJetpackId !== targetJpId || this.displayedSuitId !== targetSuitId) {
      this.displayedJetpackId = targetJpId;
      this.displayedSuitId = targetSuitId;
      updatePilotAppearance(
        this.pilot,
        getJetpackById(targetJpId),
        getSuitById(targetSuitId)
      );
    }

    if (this.mode === 'home') {
      this.activeZone = getZoneById(this.baseZoneId);
      soundEngine.setZone(this.activeZone.id);
    }
  }

  public setShopPreview(
    active: boolean,
    jetpackId?: JetpackId | null,
    suitId?: SuitCosmeticId | null,
    isMobileLayout = false
  ): void {
    const wasActive = this.shopPreviewActive;
    this.shopPreviewActive = active;
    this.previewMobileLayout = isMobileLayout;
    if (!active) {
      this.previewJetpackId = null;
      this.previewSuitId = null;
      this.previewAutoSpin = false;
    } else {
      if (jetpackId !== undefined) this.previewJetpackId = jetpackId;
      if (suitId !== undefined) this.previewSuitId = suitId;
      if (!wasActive) {
        // Default to rear-3/4 view so the player clearly sees the jetpack on the character's back
        this.previewTargetYaw = Math.PI * 0.8;
        this.previewYaw = Math.PI * 0.6;
        this.previewAutoSpin = false;
      }
    }

    const nextJpId =
      this.shopPreviewActive && this.previewJetpackId
        ? this.previewJetpackId
        : this.equippedJetpack.id;
    const nextSuitId =
      this.shopPreviewActive && this.previewSuitId
        ? this.previewSuitId
        : this.equippedSuitId;

    const changed = nextJpId !== this.displayedJetpackId || nextSuitId !== this.displayedSuitId;
    if (changed) {
      this.displayedJetpackId = nextJpId;
      this.displayedSuitId = nextSuitId;
      const jpConfig = getJetpackById(nextJpId);
      updatePilotAppearance(this.pilot, jpConfig, getSuitById(nextSuitId));
      if (active) {
        this.previewFlameFlare = 1.05;
        this.emitBurst(0, 1.45, -0.35, jpConfig.flameColor, 18, 6.5);
        this.emitBurst(0, 1.45, -0.35, jpConfig.accentColor, 12, 5.0);
      }
    }
  }

  public setShopPreviewAngle(preset: 'back' | 'three_quarter' | 'front' | 'spin'): void {
    if (preset === 'spin') {
      this.previewAutoSpin = !this.previewAutoSpin;
      return;
    }
    this.previewAutoSpin = false;
    if (preset === 'back') this.previewTargetYaw = Math.PI;
    else if (preset === 'three_quarter') this.previewTargetYaw = Math.PI * 0.8;
    else if (preset === 'front') this.previewTargetYaw = 0.22;
  }

  public rotateShopPreview(deltaRadians: number): void {
    this.previewAutoSpin = false;
    this.previewTargetYaw += deltaRadians;
  }

  public pulsePreviewBurst(colorHex?: string): void {
    const jp = getJetpackById(this.displayedJetpackId);
    const col = colorHex || jp.flameColor;
    this.previewFlameFlare = 1.45;
    this.emitBurst(0, 1.4, -0.35, col, 28, 9.0);
    this.emitBurst(0, 1.65, -0.25, '#fde047', 16, 6.5);
  }

  public clearInputs = (): void => {
    this.inputLeft = false;
    this.inputRight = false;
    this.inputBoost = false;
    this.inputCoast = false;
    this.targetPointerX = null;
  };

  public setControls(controls: {
    left?: boolean;
    right?: boolean;
    boost?: boolean;
    coast?: boolean;
  }): void {
    if (controls.left !== undefined) this.inputLeft = controls.left;
    if (controls.right !== undefined) this.inputRight = controls.right;
    if (controls.boost !== undefined) this.inputBoost = controls.boost;
    if (controls.coast !== undefined) this.inputCoast = controls.coast;
  }

  public startFlight(launchFromBest = false): void {
    soundEngine.playLaunch();
    this.clearInputs();
    this.setShopPreview(false);
    this.mode = 'flying';
    this.flightEndedOnce = false;
    this.startedFromBest = launchFromBest && this.bestAltitude >= 20;
    const startY = this.startedFromBest ? this.bestAltitude : 0.65;
    this.px = 0;
    this.py = startY;
    this.vx = 0;
    this.vy = 16 + this.equippedJetpack.power * 5;
    const powerBonus = getRebirthPowerBonus(this.rebirths);
    const tankBonus = 1 + this.upgrades.tank * 0.18;
    this.maxFuel = Math.round(
      this.equippedJetpack.fuelCapacity * (1 + (powerBonus - 1) * 0.7) * tankBonus
    );
    this.fuel = this.maxFuel;
    this.maxBoost = 100;
    this.boost = 100;
    this.maxAltitude = this.startedFromBest ? this.bestAltitude : 0;
    this.distanceEarnings = 0;
    this.coinEarnings = 0;
    this.moneyBagBonus = 0;
    this.milestoneBonus = 0;
    this.milestonesHit = [];
    this.hitMilestoneAlts.clear();
    this.coinsCollected = 0;
    this.powerUpsCollected = 0;
    this.shieldActive = false;
    this.speedTimer = 0;
    this.magnetTimer = 0;
    this.windSpeed = 0;
    this.shakeIntensity = 0.35;
    this.beatBestPopupFired = false;
    this.nextBestPopupAlt = Math.ceil((this.bestAltitude + 1) / 250) * 250;
    this.activeZone = getZoneById(this.baseZoneId);
    this.highestZoneId = this.activeZone.id;
    this.reachedZonesThisFlight = new Set([this.activeZone.id]);
    soundEngine.setZone(this.activeZone.id);
    this.targetPointerX = null;

    this.clearDynamicEntities();
    this.nextSpawnY = startY + 20;
    this.nextObstacleY = startY + 95;
    this.spawnAhead(startY + 160);

    if (this.bestLineMesh) {
      this.bestLineMesh.visible = this.bestAltitude > 10;
      this.bestLineMesh.position.set(0, this.bestAltitude, PLAY_Z);
    }

    if (this.startedFromBest) {
      this.callbacks.onBanner({
        id: `start_best_${Date.now()}`,
        title: `Launched at ${Math.floor(this.bestAltitude).toLocaleString('en-US')} m`,
        subtitle: 'Best height jump activated',
        accent: '#38bdf8',
      });
    }

    this.emitBurst(0, startY + 0.2, 0, this.equippedJetpack.flameColor, 26, 9);
    this.emitTelemetry(true);
  }

  public triggerManualLand(): void {
    if (this.mode !== 'flying' || this.flightEndedOnce) return;
    this.endFlight('manual_land');
  }

  public returnHome(): void {
    this.mode = 'home';
    this.clearDynamicEntities();
    this.px = 0;
    this.py = 0.65;
    this.vx = 0;
    this.vy = 0;
    this.shieldActive = false;
    this.speedTimer = 0;
    this.magnetTimer = 0;
    this.pilot.root.position.set(0, 0.65, PLAY_Z);
    this.pilot.root.rotation.set(0, 0, 0);
    this.pilot.body.rotation.set(0, 0, 0);
    this.pilot.shieldDome.visible = false;
    this.pilot.magnetRing.visible = false;
    this.activeZone = getZoneById(this.baseZoneId);
    soundEngine.setZone(this.activeZone.id);
    soundEngine.updateEngine(false, false, 1);
  }

  public spawnRebirthBurst(): void {
    this.emitBurst(this.px, this.py + 1.5, 0, '#fde047', 45, 14);
    this.emitBurst(this.px, this.py + 1.5, 0, '#a855f7', 35, 11);
    this.shakeIntensity = 0.6;
  }

  private clearDynamicEntities(): void {
    for (const c of this.collectibles) {
      this.scene.remove(c.mesh);
    }
    this.collectibles = [];
    for (const o of this.obstacles) {
      this.scene.remove(o.mesh);
    }
    this.obstacles = [];
  }

  private spawnAhead(targetTopY: number): void {
    while (this.nextSpawnY < targetTopY) {
      const y = this.nextSpawnY;
      // Guaranteed satisfying coin arc every slice
      const arcStartX = (Math.random() - 0.5) * 14;
      const coinCount = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < coinCount; i++) {
        const cx = THREE.MathUtils.clamp(arcStartX + Math.sin(i * 0.9) * 2.4, -X_LIMIT + 1.5, X_LIMIT - 1.5);
        const cy = y + i * 3.8;
        const mesh = buildCollectibleMesh('coin');
        mesh.position.set(cx, cy, PLAY_Z);
        this.scene.add(mesh);
        this.collectibles.push({
          mesh,
          type: 'coin',
          x: cx,
          y: cy,
          z: PLAY_Z,
          collected: false,
          phase: Math.random() * Math.PI * 2,
        });
      }

      // Chance for a power-up collectible!
      const roll = Math.random();
      let powerType: PowerUpType | null = null;
      if (roll < 0.34) powerType = 'fuel';
      else if (roll < 0.56) powerType = 'money_bag';
      else if (roll < 0.72) powerType = 'speed';
      else if (roll < 0.85) powerType = 'shield';
      else if (roll < 0.96) powerType = 'magnet';

      if (powerType) {
        const px = (Math.random() - 0.5) * (X_LIMIT * 1.6);
        const py = y + 8 + Math.random() * 6;
        const mesh = buildCollectibleMesh(powerType);
        mesh.position.set(px, py, PLAY_Z);
        this.scene.add(mesh);
        this.collectibles.push({
          mesh,
          type: powerType,
          x: px,
          y: py,
          z: PLAY_Z,
          collected: false,
          phase: Math.random() * Math.PI * 2,
        });
      }

      this.nextSpawnY += 22 + Math.random() * 10;
    }

    // Obstacles scale gently higher up so early flights feel exhilarating
    const currentAlt = Math.max(0, this.py + this.activeZone.unlockAltitude);
    while (this.nextObstacleY < targetTopY) {
      if (currentAlt > 120 || this.nextObstacleY > 120) {
        const isSpace = this.nextObstacleY + this.activeZone.unlockAltitude > 6500;
        const ox = (Math.random() - 0.5) * (X_LIMIT * 1.5);
        const mesh = buildObstacleMesh(isSpace);
        mesh.position.set(ox, this.nextObstacleY, PLAY_Z);
        this.scene.add(mesh);
        this.obstacles.push({
          mesh,
          x: ox,
          y: this.nextObstacleY,
          vx: (Math.random() > 0.5 ? 1 : -1) * (1.8 + Math.random() * 2.5),
          hit: false,
          isSpace,
          phase: Math.random() * Math.PI * 2,
        });
      }
      this.nextObstacleY += Math.max(38, 72 - Math.min(28, this.maxAltitude / 400));
    }
  }

  private emitParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    hex: string,
    maxLife: number
  ): void {
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.life = 0;
        p.maxLife = maxLife;
        p.color.set(hex);
        return;
      }
    }
  }

  private emitBurst(
    x: number,
    y: number,
    z: number,
    hex: string,
    count: number,
    spread: number
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.35) * Math.PI;
      const spd = spread * (0.4 + Math.random() * 0.8);
      this.emitParticle(
        x,
        y,
        z,
        Math.cos(a) * Math.cos(e) * spd,
        Math.sin(e) * spd,
        Math.sin(a) * Math.cos(e) * spd * 0.5,
        hex,
        0.35 + Math.random() * 0.45
      );
    }
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.inputLeft = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.inputRight = true;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (this.mode === 'flying') e.preventDefault();
      this.inputBoost = true;
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') this.inputCoast = true;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.inputLeft = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.inputRight = false;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.inputBoost = false;
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') this.inputCoast = false;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.mode !== 'flying' || e.buttons === 0) return;
    const rect = this.container.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    this.targetPointerX = THREE.MathUtils.clamp(nx * (X_LIMIT + 1), -X_LIMIT, X_LIMIT);
  };

  private handlePointerUp = (): void => {
    this.targetPointerX = null;
  };

  private handleResize = (): void => {
    if (this.disposed || !this.renderer || !this.camera) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebGLStatus(false, '3D graphics context was interrupted. Waiting to restore…');
  };

  private handleContextRestored = (): void => {
    this.callbacks.onWebGLStatus(true);
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) this.clearInputs();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('blur', this.clearInputs);
    window.addEventListener('touchcancel', this.clearInputs);
    window.addEventListener('pointercancel', this.clearInputs);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private endFlight(reason: 'fuel_empty' | 'manual_land' | 'crash'): void {
    if (this.flightEndedOnce) return;
    this.flightEndedOnce = true;
    this.clearInputs();
    this.mode = 'results';
    soundEngine.updateEngine(false, false, 1);

    if (reason === 'crash') {
      soundEngine.playBump();
      this.shakeIntensity = 1.05;
      // Billowing smoke & fire debris burst in 3D!
      this.emitBurst(this.px, this.py + 1.0, 0, '#64748b', 34, 10);
      this.emitBurst(this.px, this.py + 1.0, 0, '#94a3b8', 22, 8);
      this.emitBurst(this.px, this.py + 1.0, 0, '#f97316', 24, 12);
    } else {
      soundEngine.playLand();
    }

    const multiplierUsed = getRebirthMultiplier(this.rebirths);
    const luckyMult = 1 + this.upgrades.lucky * 0.18;
    const safeLandingFactor =
      reason === 'crash'
        ? 1 - Math.max(0.08, 0.3 - this.upgrades.landing * 0.03)
        : 1 + this.upgrades.landing * 0.06;
    const countedMeters = Math.max(
      0,
      this.maxAltitude - (this.startedFromBest ? this.bestAltitude * 0.25 : 0)
    );
    const baseDistEarnings = Math.floor(
      countedMeters * multiplierUsed * luckyMult * safeLandingFactor
    );
    this.distanceEarnings = baseDistEarnings;

    const totalEarned =
      this.distanceEarnings + this.coinEarnings + this.moneyBagBonus + this.milestoneBonus;
    const isNewBest = this.maxAltitude > this.bestAltitude;
    const newlyUnlockedZones = SKY_ZONES.filter(
      (z) => z.unlockAltitude > this.bestAltitude && z.unlockAltitude <= this.maxAltitude
    );

    this.callbacks.onFlightEnd({
      maxAltitude: Math.floor(this.maxAltitude),
      distanceEarnings: this.distanceEarnings,
      coinEarnings: this.coinEarnings,
      moneyBagBonus: this.moneyBagBonus,
      milestoneBonus: this.milestoneBonus,
      milestonesHit: this.milestonesHit,
      newlyUnlockedZones,
      totalEarned,
      collectiblesCount: this.coinsCollected + this.powerUpsCollected,
      powerUpsCollected: this.powerUpsCollected,
      coinsCollected: this.coinsCollected,
      isNewBest,
      previousBest: this.bestAltitude,
      highestZone: this.highestZoneId,
      multiplierUsed,
      landedReason: reason,
    });
  }

  private updateAtmosphere(dt: number, effectiveAlt: number): void {
    const newZone = getZoneForAltitude(effectiveAlt, this.baseZoneId);
    if (newZone.id !== this.activeZone.id) {
      this.activeZone = newZone;
      soundEngine.setZone(newZone.id);
      if (this.mode === 'flying' && !this.reachedZonesThisFlight.has(newZone.id)) {
        this.reachedZonesThisFlight.add(newZone.id);
        const curHigh = getZoneById(this.highestZoneId);
        if (newZone.unlockAltitude > curHigh.unlockAltitude) {
          this.highestZoneId = newZone.id;
        }
        soundEngine.playMilestone();
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.3);
        this.emitBurst(this.px, this.py + 1.4, 0, newZone.accentHex, 28, 12);
        this.emitBurst(this.px, this.py + 1.6, 0, '#fde047', 22, 10);
        this.emitBurst(this.px, this.py + 1.2, 0, '#ffffff', 16, 8.5);
        this.callbacks.onBanner({
          id: `zone_${newZone.id}_${Date.now()}`,
          title: newZone.name,
          subtitle: 'You made it to the next area!',
          accent: newZone.accentHex,
          variant: 'zone',
          sprinkles: true,
          palette: [newZone.accentHex, newZone.sunColor, '#fde047', '#ffffff', '#fb7185', newZone.cloudColor],
        });
      }
    }

    _targetTop.set(this.activeZone.skyTop);
    _targetMid.set(this.activeZone.skyMid);
    _targetHorizon.set(this.activeZone.skyHorizon);
    _targetFog.set(this.activeZone.fogColor);
    _targetCloud.set(this.activeZone.cloudColor);

    const k = Math.min(1, dt * 1.4);
    this.smoothSkyTop.lerp(_targetTop, k);
    this.smoothSkyMid.lerp(_targetMid, k);
    this.smoothSkyHorizon.lerp(_targetHorizon, k);

    this.skyMat.uniforms.topColor.value.copy(this.smoothSkyTop);
    this.skyMat.uniforms.midColor.value.copy(this.smoothSkyMid);
    this.skyMat.uniforms.horizonColor.value.copy(this.smoothSkyHorizon);
    this.fog.color.lerp(_targetFog, k);
    this.fog.density =
      this.activeZone.id === 'space' || this.activeZone.id === 'galaxy' ? 0.003 : 0.0075;

    _colorA.set(this.activeZone.sunColor);
    (this.sunMesh.material as THREE.MeshBasicMaterial).color.lerp(_colorA, k);
    this.sunMesh.position.set(
      this.px + 65,
      this.py + (this.activeZone.id === 'sunset_zone' ? 18 : 68),
      -190
    );
    this.sunGlow.position.copy(this.sunMesh.position);
    (this.sunGlow.material as THREE.SpriteMaterial).color.lerp(_colorA, k);
    const showSun = this.activeZone.id !== 'space' && this.activeZone.id !== 'galaxy';
    this.sunGlow.visible = showSun;

    _colorB.set(this.activeZone.ambientSky);
    _colorC.set(this.activeZone.ambientGround);
    this.hemiLight.color.lerp(_colorB, k);
    this.hemiLight.groundColor.lerp(_colorC, k);
    this.keyLight.color.lerp(_colorA, k);
    this.keyLight.position.set(this.px + 18, this.py + 28, 20);
    this.keyLight.target.position.set(this.px, this.py, 0);
    this.keyLight.target.updateMatrixWorld();

    // Stars & Space planet visibility
    const starTarget =
      this.activeZone.id === 'galaxy'
        ? 1.0
        : this.activeZone.id === 'space'
          ? 0.92
          : this.activeZone.id === 'sunset_zone'
            ? 0.25
            : 0;
    this.starMat.opacity = THREE.MathUtils.damp(this.starMat.opacity, starTarget, 1.5, dt);
    this.starPoints.position.set(this.px, this.py, 0);
    this.starPoints.rotation.y += dt * 0.015;

    const showPlanet = this.activeZone.id === 'space' || this.activeZone.id === 'galaxy';
    this.planetMesh.visible = showPlanet;
    if (showPlanet) {
      this.planetMesh.position.set(this.px, this.py - 165, -45);
      (this.planetMesh.material as THREE.MeshStandardMaterial).color.set(
        this.activeZone.id === 'galaxy' ? '#312e81' : '#1d4ed8'
      );
    }
    this.nebulaRing.visible = this.activeZone.id === 'galaxy';
    if (this.nebulaRing.visible) {
      this.nebulaRing.position.set(this.px, this.py + 24, -85);
      this.nebulaRing.rotation.z += dt * 0.08;
    }

    // Tint clouds gently to zone
    for (const c of this.clouds) {
      const first = c.children[0] as THREE.Mesh | undefined;
      if (first?.material instanceof THREE.MeshStandardMaterial) {
        first.material.color.lerp(_targetCloud, k * 0.5);
      }
      c.visible = !showPlanet;
    }
  }

  private emitTelemetry(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastTelemetryTime < 60) return;
    this.lastTelemetryTime = now;
    const multiplier = getRebirthMultiplier(this.rebirths);
    const luckyMult = 1 + this.upgrades.lucky * 0.18;
    const estMeters = Math.max(
      0,
      this.maxAltitude - (this.startedFromBest ? this.bestAltitude * 0.25 : 0)
    );
    this.callbacks.onTelemetry({
      altitude: Math.max(0, Math.floor(this.py)),
      maxAltitude: Math.floor(this.maxAltitude),
      speed: Math.round(this.vy),
      fuel: Math.max(0, this.fuel),
      maxFuel: this.maxFuel,
      boost: Math.max(0, this.boost),
      maxBoost: this.maxBoost,
      windSpeed: Math.round(this.windSpeed),
      earnings: Math.floor(estMeters * multiplier * luckyMult) + this.coinEarnings,
      bonusEarnings: this.moneyBagBonus + this.milestoneBonus,
      collectiblesCount: this.coinsCollected + this.powerUpsCollected,
      coinsCollected: this.coinsCollected,
      powerUpsCollected: this.powerUpsCollected,
      activeZone: this.activeZone.id,
      shieldActive: this.shieldActive,
      speedTimer: Math.max(0, this.speedTimer),
      magnetTimer: Math.max(0, this.magnetTimer),
      isBoosting: this.inputBoost && this.boost > 2 && this.fuel > 0,
      isThrusting: this.fuel > 0 && !this.inputCoast,
      isRecovering: this.vy < 0 && this.fuel > 0,
      fps: this.currentFps,
    });
  }

  private updateParticles(dt: number): void {
    if (!this.settings.particles) {
      this.particlePoints.visible = false;
      return;
    }
    this.particlePoints.visible = true;
    for (let i = 0; i < this.particleCount; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.particlePositions[i * 3 + 1] = -999;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const fade = 1 - p.life / p.maxLife;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;
      this.particleColors[i * 3] = p.color.r * fade;
      this.particleColors[i * 3 + 1] = p.color.g * fade;
      this.particleColors[i * 3 + 2] = p.color.b * fade;
    }
    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.color.needsUpdate = true;
  }

  private updateSpeedLines(dt: number, intensity: number): void {
    const mat = this.speedLines.material as THREE.LineBasicMaterial;
    if (!this.settings.speedLines) {
      mat.opacity = 0;
      return;
    }
    mat.opacity = THREE.MathUtils.damp(mat.opacity, intensity * 0.58, 5, dt);
    if (mat.opacity < 0.02) return;

    const fallSpeed = 28 + Math.max(0, this.vy) * 1.4;
    for (let i = 0; i < this.speedLineMeta.length; i++) {
      const m = this.speedLineMeta[i];
      m.y -= fallSpeed * m.speed * dt;
      if (m.y < -18) {
        m.y = 24 + Math.random() * 14;
        m.x = (Math.random() - 0.5) * 32;
      }
      const idx = i * 6;
      const worldX = this.px + m.x + this.windSpeed * 0.04;
      const worldY = this.py + m.y;
      this.speedLinePositions[idx] = worldX;
      this.speedLinePositions[idx + 1] = worldY;
      this.speedLinePositions[idx + 2] = m.z;
      this.speedLinePositions[idx + 3] = worldX - this.windSpeed * 0.04;
      this.speedLinePositions[idx + 4] = worldY + m.len;
      this.speedLinePositions[idx + 5] = m.z;
    }
    this.speedLines.geometry.attributes.position.needsUpdate = true;
  }

  private updateFlames(intensity: number, boosting: boolean): void {
    for (const f of this.pilot.jetpack.flames) {
      const flicker = 0.85 + Math.random() * 0.35;
      const lenScale = Math.max(0.08, intensity * (boosting ? 1.85 : 1.0) * flicker * f.baseScale);
      const radScale = Math.max(0.25, (0.75 + intensity * 0.45) * (boosting ? 1.25 : 1.0));
      f.outer.scale.set(radScale, lenScale, radScale);
      f.inner.scale.set(radScale * 0.85, lenScale * 0.9, radScale * 0.85);
      f.outer.visible = intensity > 0.05;
      f.inner.visible = intensity > 0.05;
    }
    for (const part of this.pilot.jetpack.spinParts) {
      part.rotation.z += 0.04 + intensity * 0.08;
      part.rotation.y += 0.02 + intensity * 0.05;
    }
    if (this.thrusterLight) {
      const activeJp = getJetpackById(this.displayedJetpackId);
      this.thrusterLight.color.set(activeJp.flameColor);
      const flicker = 0.88 + Math.random() * 0.28;
      this.thrusterLight.intensity =
        intensity > 0.05 ? intensity * (boosting ? 4.8 : 2.6) * flicker : 0;
      this.thrusterLight.position.set(
        this.pilot.root.position.x,
        this.pilot.root.position.y + 0.35,
        this.pilot.root.position.z - 0.55
      );
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;

    // Birds circle lazily in lower skies
    for (const b of this.birds) {
      b.angle += b.speed * dt;
      b.flapPhase += dt * 7.5;
      b.group.position.set(
        Math.cos(b.angle) * b.radius,
        b.baseY + Math.sin(this.elapsed + b.flapPhase * 0.2) * 1.4,
        Math.sin(b.angle) * b.radius - 10
      );
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(b.flapPhase) * 0.48;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
      b.group.visible = this.py < 480;
    }

    if (this.mode === 'home' || this.mode === 'results') {
      const hover = Math.sin(this.elapsed * 2.2) * (this.shopPreviewActive ? 0.1 : 0.14);

      if (this.shopPreviewActive) {
        this.pilot.root.position.set(0, 1.2 + hover, PLAY_Z);
        if (this.previewAutoSpin) {
          this.previewTargetYaw += dt * 0.95;
        }
        this.previewYaw = THREE.MathUtils.damp(this.previewYaw, this.previewTargetYaw, 8.5, dt);
        this.previewFlameFlare = THREE.MathUtils.damp(this.previewFlameFlare, 0, 3.2, dt);

        this.pilot.body.rotation.y = this.previewYaw;
        this.pilot.body.rotation.x = 0.06;
        this.pilot.body.rotation.z = Math.sin(this.elapsed * 1.4) * 0.025;
        this.pilot.leftArm.rotation.z = -0.28 + Math.sin(this.elapsed * 2.1) * 0.04;
        this.pilot.rightArm.rotation.z = 0.28 - Math.sin(this.elapsed * 2.1) * 0.04;
        this.pilot.leftLeg.rotation.x = 0.14;
        this.pilot.rightLeg.rotation.x = -0.1;
        this.pilot.shieldDome.visible = false;
        this.pilot.magnetRing.visible = false;

        const flameIntensity = 0.55 + this.previewFlameFlare * 0.85;
        this.updateFlames(flameIntensity, this.previewFlameFlare > 0.35);

        const activeJp = getJetpackById(this.displayedJetpackId);
        if (Math.random() < 0.55 + this.previewFlameFlare * 0.4) {
          this.emitParticle(
            (Math.random() - 0.5) * 0.65,
            1.15,
            -0.25,
            (Math.random() - 0.5) * 0.9,
            -3.0 - Math.random() * (1.8 + this.previewFlameFlare * 2.4),
            (Math.random() - 0.5) * 0.9,
            activeJp.flameColor,
            0.34
          );
        }

        this.updateAtmosphere(dt, getZoneById(this.baseZoneId).unlockAltitude);
        this.updateSpeedLines(dt, 0);
        this.updateParticles(dt);

        // Frame pilot clearly in unobstructed showcase area left (desktop) or top (mobile)
        const targetCamX = this.previewMobileLayout ? 0 : 1.7;
        const targetCamY = this.previewMobileLayout ? 2.1 : 2.65;
        const targetCamZ = this.previewMobileLayout ? 7.6 : 6.15;
        const lookX = this.previewMobileLayout ? 0 : 1.65;
        const lookY = this.previewMobileLayout ? 0.55 : 2.05;

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 5.2, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 5.2, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 5.2, dt);
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 48, 4.5, dt);
        this.camera.updateProjectionMatrix();
        this.camera.lookAt(lookX, lookY, 0);
        return;
      }

      // Standard Launchpad idle / Results showcase
      const showY = this.mode === 'results' ? Math.max(0.65, this.py) : 0.65;
      this.pilot.root.position.set(0, showY + (this.mode === 'home' ? 0.55 + hover : 0), PLAY_Z);
      this.previewFlameFlare = 0;
      this.pilot.body.rotation.y = Math.sin(this.elapsed * 0.42) * 0.6 + (this.mode === 'home' ? Math.PI * 0.12 : 0);
      this.pilot.body.rotation.x = 0.08;
      this.pilot.body.rotation.z = Math.sin(this.elapsed * 1.1) * 0.04;
      this.pilot.leftArm.rotation.z = -0.22 + Math.sin(this.elapsed * 2) * 0.06;
      this.pilot.rightArm.rotation.z = 0.22 - Math.sin(this.elapsed * 2) * 0.06;
      this.pilot.leftLeg.rotation.x = 0.18;
      this.pilot.rightLeg.rotation.x = -0.12;
      this.pilot.shieldDome.visible = false;
      this.pilot.magnetRing.visible = false;
      this.updateFlames(this.mode === 'home' ? 0.5 : 0, false);

      if (this.mode === 'home' && Math.random() < 0.45) {
        this.emitParticle(
          (Math.random() - 0.5) * 0.55,
          1.2,
          -0.35,
          (Math.random() - 0.5) * 0.6,
          -3.2 - Math.random() * 1.4,
          (Math.random() - 0.5) * 0.5,
          this.equippedJetpack.flameColor,
          0.32
        );
      }

      this.updateAtmosphere(dt, getZoneById(this.baseZoneId).unlockAltitude);
      this.updateSpeedLines(dt, 0);
      this.updateParticles(dt);

      // Gentle orbiting hero camera showing pilot & jetpack on launchpad
      const targetCamX = this.mode === 'home' ? Math.sin(this.elapsed * 0.28) * 3.4 : 2.8;
      const targetCamY = this.mode === 'home' ? 3.5 + Math.sin(this.elapsed * 0.5) * 0.25 : showY + 3.2;
      const targetCamZ = this.mode === 'home' ? 8.2 : 10.5;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 2.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 2.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 2.2, dt);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 3, dt);
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(0, (this.mode === 'home' ? 1.85 : showY + 1.5), -0.4);
      return;
    }

    // --- ACTIVE FLIGHT PHYSICS (with 5 upgrades & mid-fall recovery!) ---
    const powerBonus = getRebirthPowerBonus(this.rebirths);
    const upgradePower = 1 + this.upgrades.power * 0.14;
    const baseClimbSpeed = (19 + this.equippedJetpack.power * 8.5) * powerBonus * upgradePower;
    const isSpeedOrb = this.speedTimer > 0;
    const isBoosting = (this.inputBoost || isSpeedOrb) && this.fuel > 0 && (this.boost > 2 || isSpeedOrb);
    const isThrusting = this.fuel > 0 && !this.inputCoast;

    if (this.speedTimer > 0) this.speedTimer = Math.max(0, this.speedTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);

    // Increasing wind with altitude
    const effectiveAlt = Math.max(0, this.py + this.activeZone.unlockAltitude);
    const targetWind =
      Math.min(58, Math.pow(effectiveAlt / 260, 0.72) * 8) *
      Math.sin(this.elapsed * 0.55 + effectiveAlt * 0.002);
    this.windSpeed = THREE.MathUtils.damp(this.windSpeed, Math.abs(targetWind), 1.5, dt);
    const windPush = targetWind * 0.055;

    // Horizontal steering
    let steer = 0;
    if (this.inputLeft) steer -= 1;
    if (this.inputRight) steer += 1;
    if (this.targetPointerX !== null && steer === 0) {
      const diff = this.targetPointerX - this.px;
      steer = THREE.MathUtils.clamp(diff * 0.45, -1, 1);
    }
    const targetVx = steer * 15.5 + windPush;
    this.vx = THREE.MathUtils.damp(this.vx, targetVx, 8.5, dt);
    this.px = THREE.MathUtils.clamp(this.px + this.vx * dt, -X_LIMIT, X_LIMIT);

    // Vertical climb / mid-fall recovery
    if (isThrusting) {
      const boostFactor = isBoosting
        ? 1.48 + this.equippedJetpack.boostSpeed * 0.14 + (isSpeedOrb ? 0.5 : 0)
        : 1.0;
      const targetVy = baseClimbSpeed * boostFactor;
      const recoverRate = this.vy < 0 ? 9.5 : 5.2; // snappy recovery pull when falling!
      this.vy = THREE.MathUtils.damp(this.vy, targetVy, recoverRate, dt);

      const fuelDrainRate = isBoosting && !isSpeedOrb ? 11.2 : 7.8;
      this.fuel = Math.max(0, this.fuel - fuelDrainRate * dt);

      if (isBoosting && !isSpeedOrb) {
        this.boost = Math.max(0, this.boost - 34 * dt);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.11);
      } else {
        this.boost = Math.min(this.maxBoost, this.boost + 18 * dt);
      }
    } else {
      // Gliding down / out of fuel
      this.vy -= 26 * dt;
      this.vy = Math.max(-32, this.vy);
      this.boost = Math.min(this.maxBoost, this.boost + 14 * dt);
    }

    this.py += this.vy * dt;

    if (this.py > this.maxAltitude) {
      this.maxAltitude = this.py;
    }

    // Live popup when beating Best Height!
    if (this.bestAltitude > 0 && this.maxAltitude > this.bestAltitude && !this.beatBestPopupFired) {
      this.beatBestPopupFired = true;
      soundEngine.playMilestone();
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
      this.emitBurst(this.px, this.py + 1.2, 0, '#fde047', 30, 12);
      this.callbacks.onBanner({
        id: `best_${Date.now()}`,
        title: `NEW BEST: ${Math.floor(this.maxAltitude).toLocaleString('en-US')} m!`,
        subtitle: `You beat your old best of ${Math.floor(this.bestAltitude).toLocaleString('en-US')} m`,
        accent: '#fde047',
      });
    } else if (
      this.bestAltitude > 0 &&
      this.beatBestPopupFired &&
      this.maxAltitude >= this.nextBestPopupAlt
    ) {
      this.nextBestPopupAlt += 250;
      this.callbacks.onBanner({
        id: `best_step_${this.nextBestPopupAlt}`,
        title: `${Math.floor(this.maxAltitude).toLocaleString('en-US')} m!`,
        subtitle: 'Keep going higher!',
        accent: '#fde047',
      });
    }

    // Check altitude milestones (one-time per milestone per player)
    for (const ms of MILESTONES) {
      if (
        this.maxAltitude >= ms.altitude &&
        !this.claimedMilestones.has(ms.altitude) &&
        !this.hitMilestoneAlts.has(ms.altitude)
      ) {
        this.hitMilestoneAlts.add(ms.altitude);
        this.milestonesHit.push(ms);
        this.milestoneBonus += ms.reward;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
        this.emitBurst(this.px, this.py + 1.2, 0, '#fde047', 28, 12);
        soundEngine.playMilestone();
        this.callbacks.onBanner({
          id: `ms_${ms.altitude}`,
          title: `+$${ms.reward.toLocaleString('en-US')} Bonus!`,
          subtitle: `${ms.label} reached`,
          accent: '#facc15',
        });
      }
    }

    // Check end of flight
    if (this.fuel <= 0 && this.vy < -6) {
      this.endFlight('fuel_empty');
      return;
    }
    if (this.py < 0.65) {
      this.py = 0.65;
      if (this.fuel <= 0) {
        this.endFlight(this.vy < -18 ? 'crash' : 'fuel_empty');
        return;
      }
    }

    // Sound engine update
    soundEngine.updateEngine(isThrusting, isBoosting, this.equippedJetpack.power);

    // Animate pilot pose dynamically
    this.pilot.root.position.set(this.px, this.py, PLAY_Z);
    this.pilot.body.rotation.z = THREE.MathUtils.damp(
      this.pilot.body.rotation.z,
      -this.vx * 0.032,
      8,
      dt
    );
    this.pilot.body.rotation.x = THREE.MathUtils.damp(
      this.pilot.body.rotation.x,
      isBoosting ? 0.24 : 0.1,
      6,
      dt
    );
    this.pilot.body.rotation.y = THREE.MathUtils.damp(
      this.pilot.body.rotation.y,
      this.vx * 0.035,
      7,
      dt
    );
    this.pilot.leftArm.rotation.z = -0.2 - (isBoosting ? 0.25 : 0);
    this.pilot.rightArm.rotation.z = 0.2 + (isBoosting ? 0.25 : 0);
    this.pilot.leftLeg.rotation.x = Math.sin(this.elapsed * 12) * 0.12 + 0.22;
    this.pilot.rightLeg.rotation.x = -Math.sin(this.elapsed * 12) * 0.12 + 0.18;

    this.pilot.shieldDome.visible = this.shieldActive;
    if (this.shieldActive) {
      this.pilot.shieldDome.rotation.y += dt * 1.4;
      this.pilot.shieldDome.rotation.x += dt * 0.7;
    }
    this.pilot.magnetRing.visible = this.magnetTimer > 0;
    if (this.magnetTimer > 0) {
      this.pilot.magnetRing.rotation.z += dt * 4.5;
      const pulse = 1 + Math.sin(this.elapsed * 10) * 0.08;
      this.pilot.magnetRing.scale.setScalar(pulse);
    }

    this.updateFlames(isThrusting ? 1.0 : 0, isBoosting);

    // Realistic exhaust fire + drifting soft smoke trail
    if (isThrusting) {
      const count = isBoosting ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const nozX = this.px + (i % 2 === 0 ? 0.27 : -0.27) + (Math.random() - 0.5) * 0.14;
        this.emitParticle(
          nozX,
          this.py + 0.52,
          PLAY_Z - 0.36,
          -this.vx * 0.24 + (Math.random() - 0.5) * 1.6,
          -9.5 - Math.random() * 6.5,
          (Math.random() - 0.5) * 1.1,
          i === 0 && isBoosting ? this.equippedJetpack.flameCoreColor : this.equippedJetpack.flameColor,
          0.26 + Math.random() * 0.18
        );
      }
      // White/grey rocket smoke puff drifting behind the flame
      if (Math.random() < (isBoosting ? 0.85 : 0.55)) {
        this.emitParticle(
          this.px + (Math.random() - 0.5) * 0.72,
          this.py - 0.15,
          PLAY_Z - 0.42,
          -this.vx * 0.3 + (Math.random() - 0.5) * 2.2,
          -4.5 - Math.random() * 3.5,
          (Math.random() - 0.5) * 1.4,
          '#e2e8f0',
          0.55 + Math.random() * 0.32
        );
      }
    }

    // Recycle clouds & floating islands upward with player!
    for (const c of this.clouds) {
      if (c.position.y < this.py - 38) {
        c.position.y = this.py + 88 + Math.random() * 56;
        const side = Math.random() > 0.5 ? 1 : -1;
        c.position.x = this.px + side * (12 + Math.random() * 28);
      }
    }
    for (const island of this.islands) {
      if (island.position.y < this.py - 46) {
        island.position.y = this.py + 100 + Math.random() * 55;
        const side = Math.random() > 0.5 ? 1 : -1;
        island.position.x = this.px + side * (19 + Math.random() * 22);
      }
    }

    // Spawn new collectibles & obstacles ahead
    this.spawnAhead(this.py + 150);

    // Update collectibles & magnet attraction
    const multiplier = getRebirthMultiplier(this.rebirths);
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const item = this.collectibles[i];
      if (item.collected || item.y < this.py - 28) {
        this.scene.remove(item.mesh);
        this.collectibles.splice(i, 1);
        continue;
      }
      item.phase += dt * 3.2;
      item.mesh.rotation.y += dt * (item.type === 'coin' ? 2.8 : 1.9);
      item.mesh.position.y = item.y + Math.sin(item.phase) * 0.25;

      const dx = this.px - item.x;
      const dy = this.py + 1.2 - item.y;
      const dist = Math.hypot(dx, dy);

      const pullRadius = 2.6 + this.upgrades.pull * 2.2 + (this.magnetTimer > 0 ? 11.5 : 0);
      const luckyMult = 1 + this.upgrades.lucky * 0.18;

      if (
        (this.magnetTimer > 0 || this.upgrades.pull > 0) &&
        (item.type === 'coin' || item.type === 'money_bag') &&
        dist < pullRadius
      ) {
        const pullSpd = this.magnetTimer > 0 ? 28 : 16;
        item.x += (dx / Math.max(dist, 0.1)) * pullSpd * dt;
        item.y += (dy / Math.max(dist, 0.1)) * pullSpd * dt;
        item.mesh.position.x = item.x;
        item.mesh.position.y = item.y;
      }

      if (dist < 1.85) {
        item.collected = true;
        soundEngine.playPickup(item.type);
        if (item.type === 'coin') {
          this.coinsCollected++;
          this.coinEarnings += Math.round((12 + Math.floor(this.maxAltitude / 180) * 6) * multiplier * luckyMult);
          this.emitBurst(item.x, item.y, 0, '#facc15', 8, 5);
        } else if (item.type === 'fuel') {
          this.powerUpsCollected++;
          this.fuel = Math.min(this.maxFuel, this.fuel + this.maxFuel * 0.34);
          this.emitBurst(item.x, item.y, 0, '#ef4444', 14, 7);
          this.callbacks.onBanner({
            id: `pu_${Date.now()}`,
            title: '+34% Fuel',
            subtitle: 'Tank filled up',
            accent: '#f87171',
          });
        } else if (item.type === 'money_bag') {
          this.powerUpsCollected++;
          const bonus = Math.round((115 + Math.floor(this.maxAltitude / 50) * 20) * multiplier * luckyMult);
          this.moneyBagBonus += bonus;
          this.emitBurst(item.x, item.y, 0, '#10b981', 16, 7);
          this.callbacks.onBanner({
            id: `bag_${Date.now()}`,
            title: `+$${bonus.toLocaleString('en-US')}`,
            subtitle: 'Bonus cash!',
            accent: '#34d399',
          });
        } else if (item.type === 'speed') {
          this.powerUpsCollected++;
          this.speedTimer = 5.5;
          this.boost = this.maxBoost;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
          this.emitBurst(item.x, item.y, 0, '#22d3ee', 18, 9);
          this.callbacks.onBanner({
            id: `spd_${Date.now()}`,
            title: 'Fast Boost!',
            subtitle: '5.5s extra speed',
            accent: '#22d3ee',
          });
        } else if (item.type === 'shield') {
          this.powerUpsCollected++;
          this.shieldActive = true;
          this.emitBurst(item.x, item.y, 0, '#60a5fa', 16, 7);
          this.callbacks.onBanner({
            id: `shd_${Date.now()}`,
            title: 'Shield On',
            subtitle: 'Stops 1 hit',
            accent: '#60a5fa',
          });
        } else if (item.type === 'magnet') {
          this.powerUpsCollected++;
          this.magnetTimer = 8.5;
          this.emitBurst(item.x, item.y, 0, '#fb7185', 16, 7);
          this.callbacks.onBanner({
            id: `mag_${Date.now()}`,
            title: 'Magnet On',
            subtitle: 'Pulling coins to you',
            accent: '#fb7185',
          });
        }
      }
    }

    // Update obstacles
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      if (obs.hit || obs.y < this.py - 28) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
        continue;
      }
      obs.phase += dt * 2.5;
      obs.x += obs.vx * dt;
      if (obs.x > X_LIMIT - 1 || obs.x < -X_LIMIT + 1) obs.vx *= -1;
      obs.mesh.position.x = obs.x;
      obs.mesh.rotation.y += dt * (obs.isSpace ? 0.8 : 2.2);
      obs.mesh.rotation.z += dt * (obs.isSpace ? 0.5 : 0.3);

      const dist = Math.hypot(this.px - obs.x, this.py + 1.2 - obs.y);
      if (dist < 1.95) {
        obs.hit = true;
        if (this.shieldActive) {
          this.shieldActive = false;
          soundEngine.playShieldBreak();
          this.shakeIntensity = 0.38;
          this.emitBurst(obs.x, obs.y, 0, '#60a5fa', 22, 10);
          this.callbacks.onBanner({
            id: `brk_${Date.now()}`,
            title: 'Shield Saved You!',
            subtitle: 'Keep flying!',
            accent: '#60a5fa',
          });
        } else {
          // Crash with smoke & shake!
          this.endFlight('crash');
          return;
        }
      }
    }

    this.updateAtmosphere(dt, effectiveAlt);
    const speedIntensity = THREE.MathUtils.clamp((this.vy - 18) / 48, 0, 1);
    this.updateSpeedLines(dt, speedIntensity);
    this.updateParticles(dt);

    // Silky-smooth camera follow + gentle turn banking + dynamic FOV + exponential shake decay
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 5.2, dt);
    const shakeMag = this.settings.shake ? this.shakeIntensity * 0.55 : 0;
    const shakeX = (Math.random() - 0.5) * shakeMag;
    const shakeY = (Math.random() - 0.5) * shakeMag;

    const targetCamX = this.px * 0.6 + this.vx * 0.08;
    const targetCamY = this.py + 0.9 - Math.min(3.4, this.vy * 0.042);
    const targetCamZ = 12.0 + (isBoosting ? 2.2 : 0) + (isSpeedOrb ? 1.3 : 0);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetCamX, 6.2, dt) + shakeX;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetCamY, 6.8, dt) + shakeY;
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetCamZ, 4.4, dt);

    const targetFov = isBoosting ? 72 : 59 + speedIntensity * 5.5;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4.2, dt);
    this.camera.updateProjectionMatrix();

    _vecA.set(this.px * 0.78 + this.vx * 0.12, this.py + 4.0, PLAY_Z);
    this.camera.lookAt(_vecA);
    this.smoothCamRoll = THREE.MathUtils.damp(this.smoothCamRoll, -this.vx * 0.0038, 6.5, dt);
    this.camera.rotation.z += this.smoothCamRoll;

    this.emitTelemetry(false);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.settings.vsync120) {
      const fixed = 1 / 120;
      this.accumulator += rawDt;
      let guard = 0;
      while (this.accumulator >= fixed && guard < 8) {
        this.stepSimulation(fixed);
        this.accumulator -= fixed;
        guard++;
      }
    } else {
      this.stepSimulation(rawDt);
    }

    this.fpsFrames++;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('blur', this.clearInputs);
    window.removeEventListener('touchcancel', this.clearInputs);
    window.removeEventListener('pointercancel', this.clearInputs);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
      this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerMove);
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }
    this.clearDynamicEntities();
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
    }
    soundEngine.updateEngine(false, false, 1);
  }
}
