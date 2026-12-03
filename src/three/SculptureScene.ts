import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  createBrushedMetalTexture,
  createChapterDialTexture,
  createContactShadowTexture,
  createFloorReticleTexture,
} from './proceduralTextures';

export type StudioAtmosphere = 'obsidian' | 'glacier' | 'amber';

export interface SceneControlState {
  scrollProgress: number; // 0 -> 1 across full document
  atmosphere: StudioAtmosphere;
  manualExplode: number; // 0 -> 1 additive user override
  zenMode: boolean;
  reducedMotion: boolean;
}

interface AtmospherePalette {
  bg: number;
  fog: number;
  keyColor: number;
  keyIntensity: number;
  hemiSky: number;
  hemiGround: number;
  rimColor: number;
  rimIntensity: number;
  crystalAttenuation: number;
  accentTint: number;
  softboxA: number;
  softboxB: number;
}

const ATMOSPHERES: Record<StudioAtmosphere, AtmospherePalette> = {
  obsidian: {
    bg: 0x07090f,
    fog: 0x07090f,
    keyColor: 0xfff0d8,
    keyIntensity: 2.35,
    hemiSky: 0x90b6ff,
    hemiGround: 0x0a0e1a,
    rimColor: 0x76a4ff,
    rimIntensity: 1.7,
    crystalAttenuation: 0x7da4ff,
    accentTint: 0xe3c898,
    softboxA: 0xc2d8ff,
    softboxB: 0xf7dfba,
  },
  glacier: {
    bg: 0x060b14,
    fog: 0x060b14,
    keyColor: 0xe6f2ff,
    keyIntensity: 2.4,
    hemiSky: 0x9de0ff,
    hemiGround: 0x091321,
    rimColor: 0x62d4f0,
    rimIntensity: 1.9,
    crystalAttenuation: 0x7be0f5,
    accentTint: 0xcbe3ff,
    softboxA: 0x9ee5ff,
    softboxB: 0xd9ecff,
  },
  amber: {
    bg: 0x0b090d,
    fog: 0x0b090d,
    keyColor: 0xffe4bc,
    keyIntensity: 2.45,
    hemiSky: 0xbab8df,
    hemiGround: 0x161015,
    rimColor: 0xe5b278,
    rimIntensity: 1.65,
    crystalAttenuation: 0xe6c38c,
    accentTint: 0xf0c988,
    softboxA: 0xffd7a3,
    softboxB: 0xc5cff7,
  },
};

// Module-scoped scratch helpers — zero per-frame allocations inside render loop
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Helper to create a precision chamfered annular ring using ExtrudeGeometry.
 */
function createChamferedRingGeometry(
  outerRadius: number,
  innerRadius: number,
  depth: number,
  bevelSize = 0.025,
  curveSegments = 72,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerRadius, 0, Math.PI * 2, false);

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerRadius, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 3,
    curveSegments,
  });
  geo.center();
  return geo;
}

/**
 * Helper to create a tapered architectural blade / counterweight vane via ExtrudeGeometry.
 */
function createTaperedBladeGeometry(
  length: number,
  baseWidth: number,
  tipWidth: number,
  thickness: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-baseWidth * 0.5, 0);
  shape.lineTo(baseWidth * 0.5, 0);
  shape.lineTo(tipWidth * 0.5, length);
  shape.lineTo(0, length + tipWidth * 0.45);
  shape.lineTo(-tipWidth * 0.5, length);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

interface PrismOrbitSeed {
  radius: number;
  elevation: number;
  speed: number;
  phase: number;
  tilt: number;
  baseScale: number;
  rotSpeedX: number;
  rotSpeedY: number;
}

export class SculptureSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  // Lights
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private softboxA: THREE.RectAreaLight | null = null;
  private softboxB: THREE.RectAreaLight | null = null;

  // Sculpture hierarchy (composite multi-part architectural astrolabe)
  private sculptureRoot = new THREE.Group();
  private coreGroup = new THREE.Group();
  private innerRingGroup = new THREE.Group();
  private midRingGroup = new THREE.Group();
  private outerRingGroup = new THREE.Group();
  private bladesGroup = new THREE.Group();
  private bladePivots: THREE.Group[] = [];
  private arcsGroup = new THREE.Group();
  private prismInstanced!: THREE.InstancedMesh;
  private prismSeeds: PrismOrbitSeed[] = [];
  private floorGroup = new THREE.Group();

  // Dynamic materials for atmosphere transitions
  private crystalShellMat!: THREE.MeshPhysicalMaterial;
  private goldAccentMat!: THREE.MeshPhysicalMaterial;
  private bgColor = new THREE.Color(ATMOSPHERES.obsidian.bg);
  private fogColor = new THREE.Color(ATMOSPHERES.obsidian.fog);

  // Resource tracking for clean disposal
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  // Runtime state & smooth damped targets
  private state: SceneControlState = {
    scrollProgress: 0,
    atmosphere: 'obsidian',
    manualExplode: 0,
    zenMode: false,
    reducedMotion: false,
  };
  private dampedScroll = 0;
  private dampedExplode = 0;
  private pointerTarget = { x: 0, y: 0 };
  private pointerCurrent = { x: 0, y: 0 };
  private zenCameraSettling = false;
  private zenUserInteracted = false;

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private contextLost = false;
  private lastTime = 0;
  private elapsedTime = 0;

  // Event handler refs
  private onResizeBound: () => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(container: HTMLElement, initialState: Partial<SceneControlState> = {}) {
    this.container = container;
    this.state = { ...this.state, ...initialState };
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);

    this.scene = new THREE.Scene();
    const initialPalette = ATMOSPHERES[this.state.atmosphere];
    this.bgColor.setHex(initialPalette.bg);
    this.fogColor.setHex(initialPalette.fog);
    this.scene.background = this.bgColor;
    this.scene.fog = new THREE.FogExp2(initialPalette.fog, 0.048);

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    this.camera.position.set(0, 0.4, 8.2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    this.container.appendChild(canvas);

    // Mandatory RoomEnvironment IBL for realistic PBR metallic & glass sheen on every device
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // OrbitControls — disabled until Zen Inspection Mode is activated
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 12.5;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.minPolarAngle = Math.PI * 0.18;
    this.controls.enabled = false;
    this.controls.addEventListener('start', () => {
      this.zenUserInteracted = true;
      this.zenCameraSettling = false;
    });

    this.setupLighting(initialPalette);
    this.buildCompositeSculpture(initialPalette);
    this.buildStudioFloor();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
    this.onResizeBound = this.handleResize.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      this.cancelScheduledFrame();
    };
    this.onContextRestoredBound = () => {
      this.contextLost = false;
      this.lastTime = performance.now();
      this.scheduleNextFrame();
    };

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
    canvas.addEventListener('webglcontextlost', this.onContextLostBound);
    canvas.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.lastTime = performance.now();
    this.tick();
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private trackTex<T extends THREE.Texture>(tex: T): T {
    this.textures.push(tex);
    return tex;
  }

  private setupLighting(palette: AtmospherePalette): void {
    // 1. Warm Directional Key Light with tight shadow frustum
    this.keyLight = new THREE.DirectionalLight(palette.keyColor, palette.keyIntensity);
    this.keyLight.position.set(5.5, 7.5, 6.0);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 1024;
      this.keyLight.shadow.mapSize.height = 1024;
      const d = 5.5;
      this.keyLight.shadow.camera.left = -d;
      this.keyLight.shadow.camera.right = d;
      this.keyLight.shadow.camera.top = d;
      this.keyLight.shadow.camera.bottom = -d;
      this.keyLight.shadow.camera.near = 1;
      this.keyLight.shadow.camera.far = 22;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.02;
      this.keyLight.shadow.radius = 3;
    }
    this.scene.add(this.keyLight);

    // 2. Cool Sky/Ground Hemisphere Fill
    this.hemiLight = new THREE.HemisphereLight(palette.hemiSky, palette.hemiGround, 0.85);
    this.scene.add(this.hemiLight);

    // 3. Architectural Rim Backlight
    this.rimLight = new THREE.DirectionalLight(palette.rimColor, palette.rimIntensity);
    this.rimLight.position.set(-6.0, 3.2, -5.5);
    this.scene.add(this.rimLight);

    // 4. Studio Softboxes (RectAreaLight) for elongated specular highlights on GPU devices
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();

      this.softboxA = new THREE.RectAreaLight(palette.softboxA, 3.4, 5.5, 1.6);
      this.softboxA.position.set(-4.8, 4.2, 4.2);
      this.softboxA.lookAt(0, 0, 0);
      this.scene.add(this.softboxA);

      this.softboxB = new THREE.RectAreaLight(palette.softboxB, 2.6, 4.2, 1.4);
      this.softboxB.position.set(5.2, -1.2, 3.8);
      this.softboxB.lookAt(0, 0, 0);
      this.scene.add(this.softboxB);
    }
  }

  private buildCompositeSculpture(palette: AtmospherePalette): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const brushedTex = this.trackTex(createBrushedMetalTexture(maxAniso));
    const dialTex = this.trackTex(createChapterDialTexture(maxAniso));

    // Curated PBR material library with deliberate roughness/metalness separation (>= 0.25 contrast)
    const brushedTitaniumMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd2dcef,
        metalness: 0.92,
        roughness: 0.24,
        roughnessMap: brushedTex,
        bumpMap: brushedTex,
        bumpScale: 0.006,
        anisotropy: 0.72,
        anisotropyRotation: Math.PI * 0.25,
        clearcoat: 0.2,
        clearcoatRoughness: 0.3,
      }),
    );

    const obsidianCeramicMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161c2b,
        metalness: 0.14,
        roughness: 0.68,
      }),
    );

    const anodizedCobaltMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x3b4f78,
        metalness: 0.86,
        roughness: 0.2,
        roughnessMap: brushedTex,
        clearcoat: 0.45,
        clearcoatRoughness: 0.18,
      }),
    );

    this.goldAccentMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: palette.accentTint,
        metalness: 0.95,
        roughness: 0.16,
        anisotropy: 0.65,
        clearcoat: 0.35,
      }),
    );

    this.crystalShellMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xeaf2ff,
        metalness: 0.05,
        roughness: 0.06,
        transmission: this.isSoftwareGl ? 0 : 0.92,
        transparent: true,
        opacity: this.isSoftwareGl ? 0.34 : 1.0,
        ior: 1.85,
        thickness: 1.5,
        attenuationDistance: 2.2,
        attenuationColor: new THREE.Color(palette.crystalAttenuation),
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        depthWrite: false,
      }),
    );

    const dialFaceMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: dialTex,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

    // ──────────────────────────────────────────────────────────────────────────
    // PART 1: Composite Faceted Optical Core (inner core + lathe collar + finials + crystal shell)
    // ──────────────────────────────────────────────────────────────────────────
    const innerCoreGeo = this.trackGeo(new THREE.OctahedronGeometry(0.46, 0));
    const innerCoreMesh = new THREE.Mesh(innerCoreGeo, this.goldAccentMat);
    innerCoreMesh.castShadow = !this.isSoftwareGl;
    this.coreGroup.add(innerCoreMesh);

    // Subtle dark architectural cage around the inner core
    const innerEdgeGeo = this.trackGeo(new THREE.EdgesGeometry(innerCoreGeo, 1));
    const innerEdgeMat = this.trackMat(
      new THREE.LineBasicMaterial({ color: 0xf4e3c1, transparent: true, opacity: 0.55 }),
    );
    const innerWire = new THREE.LineSegments(innerEdgeGeo, innerEdgeMat);
    innerWire.scale.setScalar(1.06);
    this.coreGroup.add(innerWire);

    // Precision lathe-turned equatorial bezel collar
    const collarProfile = [
      new THREE.Vector2(0.56, -0.09),
      new THREE.Vector2(0.68, -0.065),
      new THREE.Vector2(0.71, -0.025),
      new THREE.Vector2(0.69, 0.0),
      new THREE.Vector2(0.71, 0.025),
      new THREE.Vector2(0.68, 0.065),
      new THREE.Vector2(0.56, 0.09),
      new THREE.Vector2(0.54, 0.05),
      new THREE.Vector2(0.54, -0.05),
      new THREE.Vector2(0.56, -0.09),
    ];
    const collarGeo = this.trackGeo(new THREE.LatheGeometry(collarProfile, 64));
    const collarMesh = new THREE.Mesh(collarGeo, brushedTitaniumMat);
    collarMesh.castShadow = !this.isSoftwareGl;
    collarMesh.receiveShadow = !this.isSoftwareGl;
    this.coreGroup.add(collarMesh);

    // Turned axial finials (north & south)
    const finialProfile = [
      new THREE.Vector2(0.0, 0.88),
      new THREE.Vector2(0.032, 0.82),
      new THREE.Vector2(0.055, 0.68),
      new THREE.Vector2(0.085, 0.64),
      new THREE.Vector2(0.06, 0.54),
      new THREE.Vector2(0.0, 0.54),
    ];
    const finialGeo = this.trackGeo(new THREE.LatheGeometry(finialProfile, 32));
    const northFinial = new THREE.Mesh(finialGeo, this.goldAccentMat);
    const southFinial = new THREE.Mesh(finialGeo, this.goldAccentMat);
    southFinial.rotation.x = Math.PI;
    this.coreGroup.add(northFinial, southFinial);

    // Outer optical faceted crystal shell
    const crystalGeo = this.trackGeo(new THREE.IcosahedronGeometry(0.64, 0));
    const crystalMesh = new THREE.Mesh(crystalGeo, this.crystalShellMat);
    crystalMesh.renderOrder = 6;
    this.coreGroup.add(crystalMesh);

    this.sculptureRoot.add(this.coreGroup);

    // ──────────────────────────────────────────────────────────────────────────
    // PART 2: Inner Precision Titanium Gimbal Ring + Chapter Dial + Lugs
    // ──────────────────────────────────────────────────────────────────────────
    const innerRingGeo = this.trackGeo(createChamferedRingGeometry(1.18, 1.02, 0.1, 0.02));
    const innerRingMesh = new THREE.Mesh(innerRingGeo, brushedTitaniumMat);
    innerRingMesh.castShadow = !this.isSoftwareGl;
    innerRingMesh.receiveShadow = !this.isSoftwareGl;
    this.innerRingGroup.add(innerRingMesh);

    // Engraved chapter dial overlay flush on both sides of the inner ring
    const dialGeo = this.trackGeo(new THREE.RingGeometry(0.95, 1.24, 72));
    const dialFront = new THREE.Mesh(dialGeo, dialFaceMat);
    dialFront.position.z = 0.072;
    const dialBack = new THREE.Mesh(dialGeo, dialFaceMat);
    dialBack.position.z = -0.072;
    this.innerRingGroup.add(dialFront, dialBack);

    // 4 machined mounting bridges on inner ring
    const lugGeo = this.trackGeo(createTaperedBladeGeometry(0.22, 0.12, 0.06, 0.09));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const lug = new THREE.Mesh(lugGeo, this.goldAccentMat);
      lug.position.set(Math.cos(a) * 0.94, Math.sin(a) * 0.94, 0);
      lug.rotation.z = a - Math.PI / 2;
      this.innerRingGroup.add(lug);
    }

    this.sculptureRoot.add(this.innerRingGroup);

    // ──────────────────────────────────────────────────────────────────────────
    // PART 3: Middle Matte Obsidian Ceramic Ring + Gold Tube Inlays + Pins
    // ──────────────────────────────────────────────────────────────────────────
    const midRingGeo = this.trackGeo(createChamferedRingGeometry(1.62, 1.42, 0.13, 0.025));
    const midRingMesh = new THREE.Mesh(midRingGeo, obsidianCeramicMat);
    midRingMesh.castShadow = !this.isSoftwareGl;
    midRingMesh.receiveShadow = !this.isSoftwareGl;
    this.midRingGroup.add(midRingMesh);

    // Twin sweeping champagne-gold inlay arcs using TubeGeometry
    for (let side = 0; side < 2; side++) {
      const arcPoints: THREE.Vector3[] = [];
      const startA = side * Math.PI + 0.25;
      const endA = startA + Math.PI * 0.65;
      for (let s = 0; s <= 28; s++) {
        const t = startA + (s / 28) * (endA - startA);
        arcPoints.push(new THREE.Vector3(Math.cos(t) * 1.52, Math.sin(t) * 1.52, 0.086));
      }
      const arcCurve = new THREE.CatmullRomCurve3(arcPoints);
      const arcGeo = this.trackGeo(new THREE.TubeGeometry(arcCurve, 36, 0.018, 10, false));
      const frontArc = new THREE.Mesh(arcGeo, this.goldAccentMat);
      const backArc = new THREE.Mesh(arcGeo, this.goldAccentMat);
      backArc.position.z = -0.172;
      this.midRingGroup.add(frontArc, backArc);
    }

    // 8 machined perimeter index pins
    const pinGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.19, 12));
    pinGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pin = new THREE.Mesh(pinGeo, brushedTitaniumMat);
      pin.position.set(Math.cos(a) * 1.52, Math.sin(a) * 1.52, 0);
      this.midRingGroup.add(pin);
    }

    this.midRingGroup.rotation.set(0.55, 0.42, 0);
    this.sculptureRoot.add(this.midRingGroup);

    // ──────────────────────────────────────────────────────────────────────────
    // PART 4: Outer Anodized Cobalt Gyro Ring + 4 Counterweight Architectural Vanes
    // ──────────────────────────────────────────────────────────────────────────
    const outerRingGeo = this.trackGeo(createChamferedRingGeometry(2.14, 1.97, 0.085, 0.02, 84));
    const outerRingMesh = new THREE.Mesh(outerRingGeo, anodizedCobaltMat);
    outerRingMesh.castShadow = !this.isSoftwareGl;
    outerRingMesh.receiveShadow = !this.isSoftwareGl;
    this.outerRingGroup.add(outerRingMesh);

    const vaneGeo = this.trackGeo(createTaperedBladeGeometry(0.36, 0.16, 0.04, 0.055));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const vane = new THREE.Mesh(vaneGeo, i % 2 === 0 ? brushedTitaniumMat : this.goldAccentMat);
      vane.position.set(Math.cos(a) * 2.08, Math.sin(a) * 2.08, 0);
      vane.rotation.z = a - Math.PI / 2;
      vane.castShadow = !this.isSoftwareGl;
      this.outerRingGroup.add(vane);
    }

    this.outerRingGroup.rotation.set(-0.48, 0.65, 0.18);
    this.sculptureRoot.add(this.outerRingGroup);

    // ──────────────────────────────────────────────────────────────────────────
    // PART 5: 12 Radial Kinetic Architectural Blades (fan open on scroll / explode)
    // ──────────────────────────────────────────────────────────────────────────
    const kineticBladeGeo = this.trackGeo(createTaperedBladeGeometry(0.46, 0.11, 0.032, 0.028));
    const bladeCapGeo = this.trackGeo(new THREE.BoxGeometry(0.055, 0.09, 0.048));
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const pivot = new THREE.Group();
      pivot.rotation.z = angle;

      const bladeMesh = new THREE.Mesh(
        kineticBladeGeo,
        i % 3 === 0 ? brushedTitaniumMat : obsidianCeramicMat,
      );
      bladeMesh.position.set(0, 0.72, 0);
      bladeMesh.castShadow = !this.isSoftwareGl;

      const capMesh = new THREE.Mesh(bladeCapGeo, this.goldAccentMat);
      capMesh.position.set(0, 0.74, 0);

      pivot.add(bladeMesh, capMesh);
      this.bladePivots.push(pivot);
      this.bladesGroup.add(pivot);
    }
    this.sculptureRoot.add(this.bladesGroup);

    // ──────────────────────────────────────────────────────────────────────────
    // PART 6: 3 Sweeping Sculptural Orbital Guide Arcs (TubeGeometry)
    // ──────────────────────────────────────────────────────────────────────────
    const arcConfigs = [
      { rx: 2.55, ry: 2.25, tiltX: 1.05, tiltY: 0.3, tiltZ: 0.22 },
      { rx: 2.72, ry: 2.38, tiltX: -0.92, tiltY: 0.78, tiltZ: -0.35 },
      { rx: 2.42, ry: 2.42, tiltX: 0.35, tiltY: -1.15, tiltZ: 0.62 },
    ];
    arcConfigs.forEach((cfg) => {
      const pts: THREE.Vector3[] = [];
      const segments = 64;
      for (let i = 0; i < segments; i++) {
        const t = (i / segments) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(t) * cfg.rx, Math.sin(t) * cfg.ry, 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const tubeGeo = this.trackGeo(new THREE.TubeGeometry(curve, 96, 0.0085, 8, true));
      const tubeMesh = new THREE.Mesh(tubeGeo, brushedTitaniumMat);
      tubeMesh.rotation.set(cfg.tiltX, cfg.tiltY, cfg.tiltZ);
      this.arcsGroup.add(tubeMesh);
    });
    this.sculptureRoot.add(this.arcsGroup);

    // ──────────────────────────────────────────────────────────────────────────
    // PART 7: Instanced Micro-Prism Constellation (144 metallic motes)
    // ──────────────────────────────────────────────────────────────────────────
    const prismCount = 144;
    const prismGeo = this.trackGeo(new THREE.OctahedronGeometry(0.036, 0));
    const prismMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.9,
        roughness: 0.22,
      }),
    );

    this.prismInstanced = new THREE.InstancedMesh(prismGeo, prismMat, prismCount);
    this.prismInstanced.frustumCulled = false;

    const paletteSwatches = [0xdbe6ff, 0x91b4ff, 0xe8cfa0, 0x8ea4cb];
    for (let i = 0; i < prismCount; i++) {
      const band = i % 3;
      const radius = 2.6 + band * 0.72 + ((i * 19) % 100) / 95;
      const seed: PrismOrbitSeed = {
        radius,
        elevation: (Math.sin(i * 1.73) * 0.5 + Math.cos(i * 0.87) * 0.5) * 1.55,
        speed: (0.08 + (i % 7) * 0.018) * (i % 2 === 0 ? 1 : -1),
        phase: (i / prismCount) * Math.PI * 2 + band * 0.9,
        tilt: ((i % 9) - 4) * 0.14,
        baseScale: 0.7 + ((i * 13) % 30) / 100, // ±15% natural variation
        rotSpeedX: 0.4 + (i % 5) * 0.18,
        rotSpeedY: 0.3 + (i % 4) * 0.22,
      };
      this.prismSeeds.push(seed);

      _colorA.setHex(paletteSwatches[i % paletteSwatches.length]);
      this.prismInstanced.setColorAt(i, _colorA);
    }
    if (this.prismInstanced.instanceColor) {
      this.prismInstanced.instanceColor.needsUpdate = true;
    }
    this.sculptureRoot.add(this.prismInstanced);

    this.scene.add(this.sculptureRoot);
  }

  private buildStudioFloor(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const reticleTex = this.trackTex(createFloorReticleTexture(maxAniso));
    const shadowTex = this.trackTex(createContactShadowTexture());

    // Seamless studio floor plane extending into horizon fog
    const floorGeo = this.trackGeo(new THREE.CircleGeometry(36, 64));
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0a0e18,
        metalness: 0.26,
        roughness: 0.62,
      }),
    );
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -2.85;
    floorMesh.receiveShadow = !this.isSoftwareGl;
    this.floorGroup.add(floorMesh);

    // Subtle engraved architectural floor coordinate ring (offset by +0.02 to prevent Z-fighting)
    const reticleGeo = this.trackGeo(new THREE.PlaneGeometry(8.6, 8.6));
    reticleGeo.rotateX(-Math.PI / 2);
    const reticleMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: reticleTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const reticleMesh = new THREE.Mesh(reticleGeo, reticleMat);
    reticleMesh.position.y = -2.83;
    this.floorGroup.add(reticleMesh);

    // Soft radial contact grounding shadow directly beneath the sculpture (+0.025 offset)
    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(5.6, 5.6));
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    );
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = -2.81;
    this.floorGroup.add(shadowMesh);

    this.scene.add(this.floorGroup);
  }

  public updateState(partial: Partial<SceneControlState>): void {
    const prevZen = this.state.zenMode;
    this.state = { ...this.state, ...partial };

    if (partial.zenMode !== undefined && partial.zenMode !== prevZen) {
      this.controls.enabled = this.state.zenMode;
      if (this.state.zenMode) {
        this.zenCameraSettling = true;
        this.zenUserInteracted = false;
      } else {
        this.zenCameraSettling = false;
        this.zenUserInteracted = false;
      }
    }
  }

  public resetCamera(): void {
    if (this.state.zenMode) {
      this.zenUserInteracted = false;
      this.zenCameraSettling = true;
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.state.zenMode) return;
    const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
    this.pointerTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
    this.pointerTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
  }

  private cancelScheduledFrame(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.frameId = 0;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || this.contextLost) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.contextLost) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  /**
   * Smoothly computes target sculpture & camera choreography across 5 scroll acts.
   */
  private computeScrollChoreography(
    p: number,
    isNarrow: boolean,
    outCamPos: THREE.Vector3,
    outLookAt: THREE.Vector3,
    outSculpturePos: THREE.Vector3,
  ): { scrollExplode: number; sculptureScale: number } {
    const rightOffset = isNarrow ? 0.0 : 1.78;
    const teamOffset = isNarrow ? 0.0 : 1.65;

    // Piecewise smooth hermite blending between 5 scroll landmarks
    // 0.00 -> Hero (#about): Sculpture poised on right flank
    // 0.28 -> Pure Visual Interlude I: Center stage, close-up exploded architectural bloom
    // 0.56 -> Projects (#projects): Calm deep background framing
    // 0.78 -> Pure Visual Interlude II: Poetic low-angle harmonic eclipse
    // 1.00 -> Team (#members): Serene wide right-hand accent framing
    if (p < 0.28) {
      const t = THREE.MathUtils.smootherstep(p, 0.0, 0.28);
      outSculpturePos.set(
        THREE.MathUtils.lerp(rightOffset, 0, t),
        THREE.MathUtils.lerp(isNarrow ? 0.65 : 0.05, 0.05, t),
        THREE.MathUtils.lerp(0, 0.25, t),
      );
      outCamPos.set(
        THREE.MathUtils.lerp(0, 0.35, t),
        THREE.MathUtils.lerp(0.35, 0.55, t),
        THREE.MathUtils.lerp(isNarrow ? 9.6 : 8.1, isNarrow ? 7.8 : 6.1, t),
      );
      outLookAt.set(0, 0, 0);
      return {
        scrollExplode: t * 0.85,
        sculptureScale: THREE.MathUtils.lerp(isNarrow ? 0.85 : 1.0, 1.06, t),
      };
    } else if (p < 0.56) {
      const t = THREE.MathUtils.smootherstep(p, 0.28, 0.56);
      outSculpturePos.set(
        THREE.MathUtils.lerp(0, isNarrow ? 0 : -0.2, t),
        THREE.MathUtils.lerp(0.05, 0.4, t),
        THREE.MathUtils.lerp(0.25, -1.6, t),
      );
      outCamPos.set(
        THREE.MathUtils.lerp(0.35, -0.5, t),
        THREE.MathUtils.lerp(0.55, 0.95, t),
        THREE.MathUtils.lerp(isNarrow ? 7.8 : 6.1, isNarrow ? 10.6 : 9.4, t),
      );
      outLookAt.set(0, THREE.MathUtils.lerp(0, 0.15, t), 0);
      return {
        scrollExplode: THREE.MathUtils.lerp(0.85, 0.22, t),
        sculptureScale: THREE.MathUtils.lerp(1.06, 0.92, t),
      };
    } else if (p < 0.78) {
      const t = THREE.MathUtils.smootherstep(p, 0.56, 0.78);
      outSculpturePos.set(
        THREE.MathUtils.lerp(isNarrow ? 0 : -0.2, 0, t),
        THREE.MathUtils.lerp(0.4, -0.06, t),
        THREE.MathUtils.lerp(-1.6, 0.2, t),
      );
      outCamPos.set(
        THREE.MathUtils.lerp(-0.5, -0.35, t),
        THREE.MathUtils.lerp(0.95, -0.52, t),
        THREE.MathUtils.lerp(isNarrow ? 10.6 : 9.4, isNarrow ? 8.0 : 6.4, t),
      );
      outLookAt.set(0, THREE.MathUtils.lerp(0.15, -0.1, t), 0);
      return {
        scrollExplode: THREE.MathUtils.lerp(0.22, 0.48, t),
        sculptureScale: THREE.MathUtils.lerp(0.92, 1.04, t),
      };
    } else {
      const t = THREE.MathUtils.smootherstep(p, 0.78, 1.0);
      outSculpturePos.set(
        0,
        THREE.MathUtils.lerp(-0.06, 1.35, t),
        THREE.MathUtils.lerp(0.2, -0.9, t),
      );
      outCamPos.set(
        THREE.MathUtils.lerp(-0.35, 0, t),
        THREE.MathUtils.lerp(-0.52, 0.65, t),
        THREE.MathUtils.lerp(isNarrow ? 8.0 : 6.4, isNarrow ? 9.6 : 8.6, t),
      );
      outLookAt.set(0, THREE.MathUtils.lerp(-0.1, 0.45, t), 0);
      return {
        scrollExplode: THREE.MathUtils.lerp(0.48, 0.12, t),
        sculptureScale: THREE.MathUtils.lerp(1.04, 0.88, t),
      };
    }
  }

  private tick(): void {
    if (this.disposed || this.contextLost) return;

    const now = performance.now();
    const rawDt = Math.min((now - this.lastTime) / 1000, 0.1);
    const dt = rawDt > 0 ? rawDt : 0.016;
    this.lastTime = now;

    const motionScale = this.state.reducedMotion ? 0.14 : 1.0;
    this.elapsedTime += dt * motionScale;

    // 1. Exponentially damp scroll progress, pointer parallax, and atmosphere palette
    this.dampedScroll = THREE.MathUtils.damp(
      this.dampedScroll,
      this.state.scrollProgress,
      5.2,
      dt,
    );
    this.pointerCurrent.x = THREE.MathUtils.damp(
      this.pointerCurrent.x,
      this.pointerTarget.x,
      3.5,
      dt,
    );
    this.pointerCurrent.y = THREE.MathUtils.damp(
      this.pointerCurrent.y,
      this.pointerTarget.y,
      3.5,
      dt,
    );

    const palette = ATMOSPHERES[this.state.atmosphere];
    const colorLerp = 1 - Math.exp(-4.0 * dt);

    _colorB.setHex(palette.bg);
    this.bgColor.lerp(_colorB, colorLerp);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.bgColor);
    }

    _colorB.setHex(palette.keyColor);
    this.keyLight.color.lerp(_colorB, colorLerp);
    this.keyLight.intensity = THREE.MathUtils.damp(
      this.keyLight.intensity,
      palette.keyIntensity,
      4,
      dt,
    );

    _colorB.setHex(palette.hemiSky);
    this.hemiLight.color.lerp(_colorB, colorLerp);
    _colorB.setHex(palette.hemiGround);
    this.hemiLight.groundColor.lerp(_colorB, colorLerp);

    _colorB.setHex(palette.rimColor);
    this.rimLight.color.lerp(_colorB, colorLerp);
    this.rimLight.intensity = THREE.MathUtils.damp(
      this.rimLight.intensity,
      palette.rimIntensity,
      4,
      dt,
    );

    _colorB.setHex(palette.crystalAttenuation);
    this.crystalShellMat.attenuationColor.lerp(_colorB, colorLerp);

    _colorB.setHex(palette.accentTint);
    this.goldAccentMat.color.lerp(_colorB, colorLerp);

    if (this.softboxA && this.softboxB) {
      _colorB.setHex(palette.softboxA);
      this.softboxA.color.lerp(_colorB, colorLerp);
      _colorB.setHex(palette.softboxB);
      this.softboxB.color.lerp(_colorB, colorLerp);
    }

    // 2. Compute scroll choreography vs Zen inspection mode
    const isNarrow = this.container.clientWidth < 900;
    const { scrollExplode, sculptureScale } = this.computeScrollChoreography(
      this.dampedScroll,
      isNarrow,
      _vec3A, // targetCamPos
      _vec3B, // targetLookAt
      _vec3C, // targetSculpturePos
    );

    const targetExplode = this.state.zenMode
      ? this.state.manualExplode
      : Math.min(1, Math.max(scrollExplode, this.state.manualExplode));
    this.dampedExplode = THREE.MathUtils.damp(this.dampedExplode, targetExplode, 4.6, dt);

    if (this.state.zenMode) {
      // Center sculpture cleanly for 360° inspection
      this.sculptureRoot.position.x = THREE.MathUtils.damp(this.sculptureRoot.position.x, 0, 5, dt);
      this.sculptureRoot.position.y = THREE.MathUtils.damp(this.sculptureRoot.position.y, 0.1, 5, dt);
      this.sculptureRoot.position.z = THREE.MathUtils.damp(this.sculptureRoot.position.z, 0, 5, dt);
      const s = THREE.MathUtils.damp(this.sculptureRoot.scale.x, 1.05, 5, dt);
      this.sculptureRoot.scale.setScalar(s);

      if (this.zenCameraSettling && !this.zenUserInteracted) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, 0.4, 4.5, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 0.55, 4.5, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 6.6, 4.5, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, 0, 5, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, 0.05, 5, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, 0, 5, dt);

        if (
          Math.abs(this.camera.position.z - 6.6) < 0.03 &&
          Math.abs(this.camera.position.x - 0.4) < 0.03
        ) {
          this.zenCameraSettling = false;
        }
      }
      this.controls.update();
    } else {
      // Smoothly follow scroll choreography + subtle pointer parallax
      const parallaxX = this.pointerCurrent.x * 0.28;
      const parallaxY = -this.pointerCurrent.y * 0.18;

      this.sculptureRoot.position.x = THREE.MathUtils.damp(
        this.sculptureRoot.position.x,
        _vec3C.x,
        5.5,
        dt,
      );
      this.sculptureRoot.position.y = THREE.MathUtils.damp(
        this.sculptureRoot.position.y,
        _vec3C.y + Math.sin(this.elapsedTime * 0.7) * 0.08,
        5.5,
        dt,
      );
      this.sculptureRoot.position.z = THREE.MathUtils.damp(
        this.sculptureRoot.position.z,
        _vec3C.z,
        5.5,
        dt,
      );

      const s = THREE.MathUtils.damp(this.sculptureRoot.scale.x, sculptureScale, 5, dt);
      this.sculptureRoot.scale.setScalar(s);

      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _vec3A.x + parallaxX,
        4.8,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _vec3A.y + parallaxY,
        4.8,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _vec3A.z, 4.8, dt);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _vec3B.x, 5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _vec3B.y, 5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _vec3B.z, 5, dt);
      this.camera.lookAt(this.controls.target);
    }

    // Ground reticle follows sculpture X/Z subtly so contact shadow stays grounded underneath
    this.floorGroup.position.x = this.sculptureRoot.position.x * 0.92;
    this.floorGroup.position.z = this.sculptureRoot.position.z * 0.92;

    // 3. Mechanical & Horological Kinetic Articulation driven by elapsedTime + scroll + explode
    const t = this.elapsedTime;
    const sp = this.dampedScroll;
    const ex = this.dampedExplode;

    // Whole assembly subtle architectural rotation driven by scroll
    this.sculptureRoot.rotation.y = sp * Math.PI * 2.4 + t * 0.08;
    this.sculptureRoot.rotation.x = Math.sin(sp * Math.PI * 2.0) * 0.16;

    // Core spins cleanly on its axis
    this.coreGroup.rotation.y = t * 0.42 + sp * 4.2;
    this.coreGroup.rotation.x = Math.sin(t * 0.35) * 0.22;

    // Nested gimbal rings articulate in counter-rotating horological harmony
    this.innerRingGroup.rotation.x = 0.25 + t * 0.22 + sp * 2.1 + ex * 0.5;
    this.innerRingGroup.rotation.y = t * 0.16 - sp * 1.4;
    this.innerRingGroup.position.z = ex * 0.35;

    this.midRingGroup.rotation.x = 0.55 - t * 0.14 + sp * 1.6;
    this.midRingGroup.rotation.y = 0.42 + t * 0.24 - sp * 2.8;
    this.midRingGroup.rotation.z = ex * 0.4;
    this.midRingGroup.position.z = -ex * 0.25;

    this.outerRingGroup.rotation.x = -0.48 + t * 0.11 - sp * 1.9;
    this.outerRingGroup.rotation.y = 0.65 - t * 0.12 + sp * 2.4;
    this.outerRingGroup.rotation.z = 0.18 + Math.sin(t * 0.2) * 0.12;
    this.outerRingGroup.scale.setScalar(1 + ex * 0.14);

    // 12 radial kinetic blades bloom outward & twist into a sculptural helix during Interlude I / explode
    this.bladesGroup.rotation.z = -t * 0.15 + sp * 3.1;
    this.bladesGroup.rotation.x = 0.32 + ex * 0.45;
    for (let i = 0; i < this.bladePivots.length; i++) {
      const pivot = this.bladePivots[i];
      const baseAngle = (i / this.bladePivots.length) * Math.PI * 2;
      const radialPush = ex * 0.72 + Math.sin(t * 0.9 + i * 0.52) * 0.04;
      pivot.position.set(
        Math.cos(baseAngle) * radialPush,
        Math.sin(baseAngle) * radialPush,
        Math.sin(baseAngle * 2 + sp * Math.PI * 2) * ex * 0.32,
      );
      pivot.rotation.y = ex * 0.65 * (i % 2 === 0 ? 1 : -1);
    }

    // Sweeping orbital guide arcs drift calmly
    this.arcsGroup.rotation.y = -t * 0.09 + sp * 1.4;
    this.arcsGroup.rotation.z = Math.cos(t * 0.14) * 0.14;
    this.arcsGroup.scale.setScalar(1 + ex * 0.12);

    // Instanced micro-prism constellation orbits gracefully (zero allocations)
    const spread = 1 + ex * 0.34;
    for (let i = 0; i < this.prismSeeds.length; i++) {
      const seed = this.prismSeeds[i];
      const theta = seed.phase + t * seed.speed + sp * 1.8 * (i % 2 === 0 ? 1 : -1);
      const r = seed.radius * spread;
      const px = Math.cos(theta) * r;
      const pz = Math.sin(theta) * r;
      const py =
        seed.elevation * (0.85 + ex * 0.4) +
        Math.sin(theta * 2.0 + seed.tilt) * 0.28;

      _dummy.position.set(px, py, pz);
      _dummy.rotation.set(t * seed.rotSpeedX + seed.phase, t * seed.rotSpeedY, seed.tilt);
      const pulseScale = seed.baseScale * (0.9 + ex * 0.25);
      _dummy.scale.setScalar(pulseScale);
      _dummy.updateMatrix();
      this.prismInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.prismInstanced.instanceMatrix.needsUpdate = true;

    // 4. Render frame
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelScheduledFrame();

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.onContextRestoredBound,
    );

    this.controls.dispose();
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }

    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
