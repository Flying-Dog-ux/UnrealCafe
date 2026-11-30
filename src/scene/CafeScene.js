import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CameraRig } from './cameraRig.js';
import { CupMenu } from './menuPanel.js';
import { dressCafe } from './materials.js';
import { createAtmosphere } from './atmosphere.js';
import { SECTIONS_FALLBACK } from '../data/sections.js';

const MODEL_URL = '/models/cafe.glb';

/** Horizontal field of view of the authored reference viewpoint (degrees). */
const OVERVIEW_HFOV = 63.0;

/** The calibrated main-view camera: low, left of the bar, looking across it. */
const OVERVIEW_POSITION = new THREE.Vector3(-0.72, 1.68, 2.05);
const OVERVIEW_TARGET = new THREE.Vector3(0.7, 1.32, -2.05);

/**
 * Owns the WebGL café, the four cup hotspots, the camera choreography and the
 * CSS3D floating menu.
 */
export class CafeScene {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.options = options;
    this.sections = options.sections ?? SECTIONS_FALLBACK;
    this.reducedMotion = Boolean(options.reducedMotion);
    this.onProgress = options.onProgress ?? (() => {});
    this.onHover = options.onHover ?? (() => {});
    this.onFocus = options.onFocus ?? (() => {});
    this.onBlur = options.onBlur ?? (() => {});
    this.onMenuNavigate = options.onMenuNavigate ?? (() => {});
    this.onStatus = options.onStatus ?? (() => {});

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#cdbca8');
    this.overviewHfov = OVERVIEW_HFOV;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDirty = false;
    this.hoveredCup = -1;
    this.focusedCup = -1;
    this.suspended = false;
    this.ready = false;

    this.cups = [];
    this.hitTargets = [];
    this.menu = null;
    this.atmosphere = null;
    this.shadowPrerender = true;

    this.clock = null;
    this._looping = false;    this._lastFrameTime = 0;
    this._elapsedTime = 0;
    this._menuTimer = 0;
    this._boundAnimate = () => this._animate();
    this._boundResize = () => this.resize();
    this._boundKeyDown = (event) => this._onKeyDown(event);
    this._boundVisibility = () => {
      if (document.hidden) this._stopLoop();
      else if (this.resumeLoopOnVisibility !== false) this._startLoop();
    };

    this.focusSettings = {
      fov: 40,
      variations: [
        { side: 0.1, up: 0.245, forward: 0.405, fov: 40 },
        { side: -0.1, up: 0.225, forward: 0.425, fov: 41 },
        { side: 0.09, up: 0.255, forward: 0.39, fov: 39 },
        { side: -0.115, up: 0.235, forward: 0.415, fov: 41 },
      ],
    };
  }

  async init() {
    this._createRenderer();
    this._createCameraPlaceholder();
    const disablePost = new URLSearchParams(window.location.search).has('nopost');
    if (!disablePost) this._createComposer();
    this._createEnvironment();
    this._createLights();
    await this._loadModel();
    this._setupInteractions();
    this.ready = true;
    this.resize();
    this._startLoop();
    this.shadowPrerender = true;
    return this;
  }

  /* ── Setup ────────────────────────────────────────────────────────── */

  _createRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // The set is static; bake the shadow maps once, then stop re-rendering them.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
  }

  _createCameraPlaceholder() {
    this.camera = new THREE.PerspectiveCamera(42.5, window.innerWidth / window.innerHeight, 0.05, 100);
    this.rig = new CameraRig(this.camera, { reducedMotion: this.reducedMotion });
    this.scene.add(this.camera);
  }

  _createComposer() {
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      this.gtaoPass = new GTAOPass(this.scene, this.camera, window.innerWidth, window.innerHeight);
      this.gtaoPass.output = GTAOPass.OUTPUT.Default;
      this.gtaoPass.blendIntensity = 0.9;
      this.gtaoPass.updateGtaoMaterial({
        radius: 0.7,
        distanceExponent: 1.1,
        thickness: 0.6,
        scale: 1.0,
        samples: 12,
      });
      this.composer.addPass(this.gtaoPass);
      this.composer.addPass(new OutputPass());
    } catch (error) {
      console.warn('[uc] post-processing unavailable, using direct rendering', error);
      this.composer = null;
    }
  }

  /**
   * GTAO renders its own normal/depth prepass. Billboards, particles and
   * transparent planes (steam, light pools, glass, sun patches) must not
   * participate in that pass or they produce large rectangular artefacts.
   * Hide them for the duration of the AO pass only.
   */
  _installAoExclusions() {
    if (!this.gtaoPass) return;
    const excluded = [];
    this.scene.traverse((object) => {
      if (object.isSprite || object.isPoints) {
        excluded.push(object);
        return;
      }
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      if (materials.some((material) => material?.transparent)) excluded.push(object);
    });
    this._aoExcluded = excluded;
    const originalRender = this.gtaoPass.render.bind(this.gtaoPass);
    this.gtaoPass.render = (...args) => {
      const visibility = excluded.map((object) => object.visible);
      excluded.forEach((object) => {
        object.visible = false;
      });
      try {
        originalRender(...args);
      } finally {
        excluded.forEach((object, index) => {
          object.visible = visibility[index];
        });
      }
    };
  }

  _createEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.environmentTexture = pmrem.fromScene(room, 0.04).texture;
    this.scene.environment = this.environmentTexture;
    this.scene.environmentIntensity = 0.42;
    room.dispose?.();
    pmrem.dispose();
  }

  _createLights() {
    RectAreaLightUniformsLib.init();

    this.lights = new THREE.Group();
    this.lights.name = 'CinematicLights';

    const hemi = new THREE.HemisphereLight('#fff4e4', '#3c2c20', 0.24);
    this.lights.add(hemi);

    // Warm morning key raking in from the open café front.
    const key = new THREE.DirectionalLight('#ffe2c2', 4.0);
    key.position.set(-3.6, 4.2, 2.2);
    key.target.position.set(1.4, 0.9, -0.8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 20;
    key.shadow.camera.left = -6.5;
    key.shadow.camera.right = 6.5;
    key.shadow.camera.top = 6.5;
    key.shadow.camera.bottom = -6.5;
    key.shadow.bias = -0.00045;
    key.shadow.normalBias = 0.022;
    key.shadow.radius = 3;
    this.lights.add(key, key.target);
    this.keyLight = key;

    const fill = new THREE.DirectionalLight('#ffe9d6', 0.3);
    fill.position.set(4.6, 3.2, 5.2);
    fill.target.position.set(0, 1, -1);
    this.lights.add(fill, fill.target);

    // Soft boxes recreate the two Blender area fills that glTF cannot carry.
    const windowFill = new THREE.RectAreaLight('#ffe4bd', 0.9, 1.5, 1.9);
    windowFill.position.set(-1.62, 1.95, -2.7);
    windowFill.lookAt(-0.6, 1.2, 0);
    this.lights.add(windowFill);

    const frontFill = new THREE.RectAreaLight('#fff0df', 0.9, 4.4, 2.6);
    frontFill.position.set(0.8, 2.6, 3.1);
    frontFill.lookAt(0.4, 1.2, -2);
    this.lights.add(frontFill);

    // Soft sunlight wash on the upper back wall, like the reference frame.
    const wallWash = new THREE.SpotLight('#ffe3ba', 18, 12, Math.PI * 0.31, 1.0, 1.1);
    wallWash.position.set(-2.2, 3.2, 1.6);
    wallWash.target.position.set(1.45, 2.25, -2.8);
    wallWash.castShadow = false;
    this.lights.add(wallWash, wallWash.target);

    // Pendant spots, matched to the exported lamp positions.
    this.pendantLights = [];
    for (let i = 0; i <= 2; i++) {
      const spot = new THREE.SpotLight('#ffc98f', 8.5, 6.2, Math.PI * 0.3, 0.85, 1.55);
      spot.position.set(0.45 + i * 0.9, 2.02, -2.12);
      spot.target.position.set(0.45 + i * 0.9, 0.55, -2.12);
      if (i === 1) {
        spot.castShadow = true;
        spot.shadow.mapSize.set(1024, 1024);
        spot.shadow.bias = -0.001;
        spot.shadow.normalBias = 0.03;
        spot.shadow.camera.near = 0.2;
        spot.shadow.camera.far = 8;
      }
      this.lights.add(spot, spot.target);
      this.pendantLights.push(spot);
    }

    const sconce = new THREE.PointLight('#ffb772', 1.6, 3.8, 1.7);
    sconce.position.set(-2.62, 2.25, -2.62);
    this.lights.add(sconce);

    this.scene.add(this.lights);
  }

  async _loadModel() {
    this.onProgress(0.04, 'WARMING THE MACHINE');
    const loader = new GLTFLoader();
    const gltf = await new Promise((resolve, reject) => {
      loader.load(
        MODEL_URL,
        resolve,
        (event) => {
          if (event.total) {
            const progress = Math.min(0.92, 0.08 + (event.loaded / event.total) * 0.8);
            this.onProgress(progress, 'POURING THE SCENE');
          }
        },
        reject,
      );
    });

    this.gltf = gltf;
    const model = gltf.scene;
    model.name = 'Cafe';

    // Drop the imported lights and camera helper from the visual graph; we
    // re-light the room and drive our own camera. Keep their transforms.
    const toRemove = [];
    model.traverse((object) => {
      if (object.isLight) toRemove.push(object);
      if (object.isCamera) {
        this._captureAuthoredCamera(object);
        toRemove.push(object);
      }
    });
    toRemove.forEach((object) => object.parent?.remove(object));

    this.scene.add(model);
    this.model = model;
    this.onProgress(0.94, 'ARRANGING THE CUPS');

    this._addCeiling();
    this._addSunPatches();
    dressCafe(model, this.renderer);
    this._collectCups(model);
    this._addCoffeeToCups();
    this._addContactShadows();

    this.atmosphere = createAtmosphere(this.scene, {
      cups: this.cups.map((cup) => ({ position: cup.position, accent: cup.accent })),
      reducedMotion: this.reducedMotion,
    });

    this.menu = new CupMenu({
      container: document.getElementById('css3d-root'),
      camera: this.camera,
      sections: this.sections,
      cups: this.cups,
      onNavigate: (slug, event) => this.onMenuNavigate(slug, event),
    });

    this.cupHitboxes = this._makeHitboxes(model);
    this._installAoExclusions();
    this.resize();
    this.renderer.shadowMap.needsUpdate = true;
    this.onProgress(1, 'READY TO SIP');
  }

  _captureAuthoredCamera(cameraObject) {
    cameraObject.updateWorldMatrix(true, false);
    const position = new THREE.Vector3().setFromMatrixPosition(cameraObject.matrixWorld);
    const direction = new THREE.Vector3();
    cameraObject.getWorldDirection(direction);
    const target = position.clone().addScaledVector(direction, 3.15);
    const fov = Number.isFinite(cameraObject.fov) ? cameraObject.fov : 42.5;
    this.authoredPose = { position, target, fov };
    this._applyOverviewFraming(true);
  }

  _applyOverviewFraming(snap = false) {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const pose = overviewPoseForAspect(aspect);
    this.rig.setBasePose(pose.position.clone(), pose.target.clone(), pose.fov);
    if (snap) {
      this.rig.snapToOverview();
    }
  }

  _addCeiling() {
    // The Blender scene is modelled without a ceiling; without this the top of
    // the frame falls off into a void. A soft plaster lid closes the room.
    const geometry = new THREE.PlaneGeometry(7.4, 7.2);
    const material = new THREE.MeshStandardMaterial({
      color: '#eadfce',
      roughness: 0.95,
      metalness: 0,
      envMapIntensity: 0.2,
      emissive: '#e6d9c5',
      emissiveIntensity: 0.85,
    });
    const ceiling = new THREE.Mesh(geometry, material);
    ceiling.name = 'CeilingInfill';
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 3.42, 0);
    ceiling.receiveShadow = false;
    this.scene.add(ceiling);
    this.ceiling = ceiling;
  }

  _addSunPatches() {
    const makePatch = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 1024, 512);

      const glow = ctx.createLinearGradient(80, 0, 980, 470);
      glow.addColorStop(0, 'rgba(255, 236, 198, 0)');
      glow.addColorStop(0.25, 'rgba(255, 233, 189, 0.55)');
      glow.addColorStop(0.62, 'rgba(255, 238, 207, 0.72)');
      glow.addColorStop(1, 'rgba(255, 245, 221, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(1024, 0);
      ctx.lineTo(1024, 512);
      ctx.lineTo(470, 512);
      ctx.lineTo(650, 0);
      ctx.closePath();
      ctx.fill();

      // Soften the hard diagonal edge.
      ctx.globalCompositeOperation = 'destination-out';
      const feather = ctx.createLinearGradient(380, 0, 680, 0);
      feather.addColorStop(0, 'rgba(0,0,0,0.9)');
      feather.addColorStop(0.35, 'rgba(0,0,0,0.25)');
      feather.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = feather;
      ctx.fillRect(350, 0, 330, 512);
      ctx.globalCompositeOperation = 'source-over';

      // A hint of the window's shadow bars inside the light.
      ctx.strokeStyle = 'rgba(96, 70, 44, 0.08)';
      ctx.lineWidth = 7;
      for (let i = -2; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(220 + i * 230, 0);
        ctx.lineTo(490 + i * 230, 512);
        ctx.stroke();
      }

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    };

    const texture = makePatch();
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      toneMapped: true,
      side: THREE.DoubleSide,
    });

    const back = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.5), material);
    back.position.set(1.55, 2.55, -2.748);
    back.name = 'SunPatchBack';
    this.scene.add(back);

    const side = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.35), material.clone());
    side.material.opacity = 0.55;
    side.rotation.y = -Math.PI / 2;
    side.position.set(2.997, 2.55, -0.35);
    side.name = 'SunPatchRight';
    this.scene.add(side);

    this.sunPatchTexture = texture;
  }

  _collectCups(model) {
    this.cups = [];
    const found = [];
    model.traverse((object) => {
      if (!object.isMesh) return;
      const match = /^BarCup_(\d)_body$/.exec(object.name);
      if (match) found.push({ object, index: Number(match[1]) });
    });
    found.sort((a, b) => a.index - b.index);

    for (const { object, index } of found) {
      const position = new THREE.Vector3();
      object.getWorldPosition(position);
      const section = this.sections[index] ?? this.sections[0];
      this.cups.push({
        index,
        position,
        accent: section?.accent ?? '#d9ad6c',
        section,
        label: section?.title ?? `房间 ${index + 1}`,
      });
    }
  }

  _addCoffeeToCups() {
    const coffeeMaterial = new THREE.MeshPhysicalMaterial({
      color: '#1e0d05',
      roughness: 0.08,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.4,
    });
    this.cupCoffee = new THREE.Group();
    this.cupCoffee.name = 'CupCoffee';
    for (const cup of this.cups) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.0335, 32), coffeeMaterial);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(cup.position.x, cup.position.y + 0.029, cup.position.z);
      disc.receiveShadow = false;
      this.cupCoffee.add(disc);
    }
    this.scene.add(this.cupCoffee);
  }

  _addContactShadows() {
    // Cheap grounding: soft dark pools baked into a canvas. Real-time shadow
    // maps alone leave these small props floating at this exposure.
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(25, 14, 7, 0.82)');
    gradient.addColorStop(0.42, 'rgba(25, 14, 7, 0.45)');
    gradient.addColorStop(1, 'rgba(25, 14, 7, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.contactShadowTexture = texture;

    const geometry = new THREE.PlaneGeometry(1, 1);
    const group = new THREE.Group();
    group.name = 'ContactShadows';

    const pools = [
      { x: 1.3, z: -1.52, w: 3.5, h: 0.72, o: 0.3 },
      { x: 0.5, z: -1.46, w: 0.54, h: 0.44, o: 0.42 },
      { x: 1.4, z: -1.46, w: 0.54, h: 0.44, o: 0.42 },
      { x: 2.3, z: -1.46, w: 0.54, h: 0.44, o: 0.42 },
      { x: -1.55, z: -0.95, w: 1.5, h: 1.35, o: 0.26 },
      { x: -2.25, z: 0.95, w: 0.6, h: 0.6, o: 0.28 },
      { x: -1.55, z: 1.63, w: 0.6, h: 0.6, o: 0.28 },
      { x: 2.22, z: -2.16, w: 1.0, h: 0.65, o: 0.28 },
      { x: 1.25, z: -2.28, w: 1.0, h: 0.46, o: 0.2 },
    ];

    for (const pool of pools) {
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: pool.o,
        depthWrite: false,
        toneMapped: true,
        color: '#3b2415',
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(pool.x, 0.006, pool.z);
      mesh.scale.set(pool.w, pool.h, 1);
      mesh.renderOrder = 1;
      group.add(mesh);
    }

    this.scene.add(group);
    this.contactShadows = group;
  }

  _makeHitboxes(model) {
    const group = new THREE.Group();
    group.name = 'CupHitboxes';
    const material = new THREE.MeshBasicMaterial({ visible: false, transparent: true, opacity: 0, depthWrite: false });
    const geometry = new THREE.CylinderGeometry(0.13, 0.13, 0.28, 12);
    const targets = [];
    for (const cup of this.cups) {
      const hit = new THREE.Mesh(geometry, material);
      hit.position.set(cup.position.x, cup.position.y + 0.035, cup.position.z);
      hit.userData.cupIndex = cup.index;
      hit.name = `CupHit_${cup.index}`;
      group.add(hit);
      targets.push(hit);
    }
    this.scene.add(group);
    this.hitTargetGroup = group;
    return targets;
  }

  _setupInteractions() {
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'application');
    this.canvas.setAttribute(
      'aria-label',
      '虚幻咖啡馆 3D 场景。按数字键 1 到 4，或点击吧台上的咖啡杯，打开房间菜单。',
    );
    this.canvas.style.touchAction = 'manipulation';

    this.canvas.addEventListener('pointermove', (event) => {
      if (this.suspended) return;
      this._updatePointer(event);
    });
    this.canvas.addEventListener('pointerleave', () => {
      this.pointerDirty = false;
      this._setHover(-1);
      this.canvas.style.cursor = 'default';
    });
    this.canvas.addEventListener('click', (event) => this._onCanvasClick(event));
    window.addEventListener('keydown', this._boundKeyDown);
    window.addEventListener('resize', this._boundResize);
    document.addEventListener('visibilitychange', this._boundVisibility);
  }

  _updatePointer(event) {
    this.pointer.set((event.clientX / window.innerWidth) * 2 - 1, -((event.clientY / window.innerHeight) * 2 - 1));
    this.pointerDirty = true;
  }

  _onKeyDown(event) {
    if (this.suspended) return;
    const target = event.target;
    if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (event.key === 'Escape') {
      if (this.focusedCup >= 0) {
        event.preventDefault();
        this.clearFocus();
      }
      return;
    }
    if (this.focusedCup >= 0) {
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        event.preventDefault();
        this.focusAdjacent(1);
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        event.preventDefault();
        this.focusAdjacent(-1);
        return;
      }
    }
    if (/^[1-4]$/.test(event.key)) {
      const index = Number(event.key) - 1;
      if (this.cups[index]) {
        event.preventDefault();
        this.focusCup(index);
      }
    }
  }

  focusAdjacent(direction) {
    const count = this.cups.length;
    if (!count) return;
    if (this.focusedCup < 0) {
      this.focusCup(direction > 0 ? 0 : count - 1);
      return;
    }
    const next = (this.focusedCup + direction + count) % count;
    this.focusCup(next);
  }

  _onCanvasClick(event) {
    if (this.suspended || !this.ready) return;
    this._updatePointer(event);
    const index = this._pickCup();
    if (index >= 0) {
      this.focusCup(index);
      return;
    }
    if (this.focusedCup >= 0) this.clearFocus();
  }

  _pickCup() {
    if (!this.cupHitboxes?.length) return -1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.cupHitboxes, false);
    if (!hits.length) return -1;

    // Overlapping forgiving hitboxes: choose the cup whose centre is closest
    // to the ray, not just the first shell it happens to cross.
    let best = -1;
    let bestDistance = Infinity;
    const checked = new Set();
    for (const hit of hits) {
      const index = hit.object.userData.cupIndex;
      if (checked.has(index)) continue;
      checked.add(index);
      const cup = this.cups[index];
      if (!cup) continue;
      const centre = cup.position.clone();
      centre.y += 0.045;
      const distance = this.raycaster.ray.distanceToPoint(centre);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    return best;
  }

  /* ── Interaction API ──────────────────────────────────────────────── */

  focusCup(index, { openMenu = true } = {}) {
    const cup = this.cups[index];
    if (!cup) return;
    this.focusedCup = index;
    this._setHover(-1);
    this.canvas.style.cursor = 'default';
    this.atmosphere?.setCupState(index, 2);
    this.sections.forEach((_, i) => {
      if (i !== index) this.atmosphere?.setCupState(i, 0);
    });

    this.menu.setContent?.(index);
    const pose = this._computeFocusPose(cup);
    this.rig.focus(pose, this.reducedMotion ? 0.2 : 1.3);
    this.onFocus(index, cup.section);

    window.clearTimeout(this._menuTimer);
    if (!openMenu) return;
    if (this.menu.isOpen()) {
      this.menu.switchTo(index);
    } else {
      this._menuTimer = window.setTimeout(() => {
        if (this.focusedCup !== index) return;
        this.menu.open({ cupIndex: index });
      }, this.reducedMotion ? 0 : 520);
    }
  }

  clearFocus() {
    if (this.focusedCup < 0 && !this.menu?.isOpen()) return;
    window.clearTimeout(this._menuTimer);
    this.focusedCup = -1;
    this.menu?.close();
    this.atmosphere?.setCupState(0, 0);
    this.rig.unfocus(this.reducedMotion ? 0.2 : 1.1);
    this.onBlur();
    this.canvas.focus?.({ preventScroll: true });
  }

  focusFirstCup() {
    this.focusCup(0);
  }

  _cupRowCenter() {
    if (!this.cups.length) return new THREE.Vector3(1.5875, 1.118, -2.06);
    const center = new THREE.Vector3();
    for (const cup of this.cups) center.add(cup.position);
    return center.divideScalar(this.cups.length);
  }

  _computeFocusPose(cup) {
    const { variations } = this.focusSettings;
    const variation = variations[cup.index % variations.length];
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    // A slightly longer shot on portrait screens keeps the floating name in frame.
    const distanceScale = Math.max(1, 1.18 / aspect);
    const position = new THREE.Vector3(
      cup.position.x + variation.side * distanceScale,
      cup.position.y + variation.up * distanceScale,
      cup.position.z + variation.forward * distanceScale,
    );
    const target = new THREE.Vector3(
      cup.position.x + variation.side * 0.035,
      cup.position.y + 0.085,
      cup.position.z - 0.012,
    );
    const responsiveFov = aspect < 0.95 ? Math.max(46, variation.fov + 5) : variation.fov;
    return { position, target, fov: responsiveFov };
  }

  _setHover(index) {
    if (index === this.hoveredCup) return;
    if (this.hoveredCup >= 0 && this.hoveredCup !== this.focusedCup) {
      this.atmosphere?.setCupState(this.hoveredCup, 0);
    }
    this.hoveredCup = index;
    if (index >= 0) {
      this.canvas.style.cursor = 'pointer';
      if (index !== this.focusedCup) this.atmosphere?.setCupState(index, 1);
    } else {
      this.canvas.style.cursor = 'default';
    }
    this.onHover(index, index >= 0 ? this.cups[index]?.section : null);
  }

  /* ── Frame loop ───────────────────────────────────────────────────── */

  _startLoop() {
    if (this._looping) return;
    this._looping = true;
    this._lastFrameTime = performance.now();
    this.renderer.setAnimationLoop(this._boundAnimate);
  }

  _stopLoop() {
    this._looping = false;
    this.renderer.setAnimationLoop(null);
  }

  _animate() {
    if (this.suspended) return;
    const now = performance.now();
    const dt = Math.min((now - this._lastFrameTime) / 1000, 0.05);
    this._lastFrameTime = now;
    this._elapsedTime += dt;
    const elapsed = this._elapsedTime;

    if (this.pointerDirty) {
      this.pointerDirty = false;
      this._setHover(this._pickCup());
    }

    this.rig.update(dt);
    this.atmosphere?.update(dt, elapsed);
    if (this.menu?.isOpen()) this.menu.update();

    if (this.composer) {
      try {
        this.composer.render(dt);
      } catch (error) {
        // Post-processing can fail on unusual drivers/minifiers. Never let that
        // take the whole café down — fall back to direct rendering.
        console.warn('[uc] post-processing failed, falling back to direct render', error);
        this.composer.dispose?.();
        this.composer = null;
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    if (this.shadowPrerender) {
      // A single extra frame guarantees both cascaded lights are up to date
      // before we freeze the static shadow maps.
      this.shadowPrerender = false;
    }
  }

  /* ── Public lifecycle ─────────────────────────────────────────────── */

  playIntro() {
    this.rig.intro();
  }

  setSuspended(suspended) {
    this.suspended = suspended;
    if (suspended) {
      this._stopLoop();
    } else {
      this._lastFrameTime = performance.now();
      this._startLoop();
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  setSections(sections) {
    if (!sections?.length) return;
    this.sections = sections;
    this.cups.forEach((cup, index) => {
      cup.section = sections[index] ?? cup.section;
      cup.label = cup.section?.title ?? cup.label;
      cup.accent = cup.section?.accent ?? cup.accent;
    });
    this.menu?.setSections(sections);
  }

  resize() {
    if (!this.renderer) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.composer?.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.menu?.resize();

    const overviewPose = overviewPoseForAspect(this.camera.aspect);
    this.rig.basePosition.copy(overviewPose.position);
    this.rig.baseTarget.copy(overviewPose.target);
    this.rig.baseFov = overviewPose.fov;
    if (this.focusedCup >= 0) {
      const cup = this.cups[this.focusedCup];
      if (cup) this.rig.focus(this._computeFocusPose(cup), 0.3);
    } else if (!this.rig.tween) {
      this.rig.snapToOverview();
    }
    this.rig.update(0);
  }

  getCamera() {
    return this.camera;
  }

  dispose() {
    this._stopLoop();
    window.removeEventListener('keydown', this._boundKeyDown);
    window.removeEventListener('resize', this._boundResize);
    document.removeEventListener('visibilitychange', this._boundVisibility);
    this.rig.dispose();
    this.menu?.dispose();
    this.atmosphere?.dispose();
    this.composer?.dispose?.();
    this.scene.traverse((object) => {
      if (object.isMesh) {
        object.geometry?.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material?.dispose());
      }
    });
    this.renderer.dispose();
  }
}

/** A portrait composition keeps the bar and all four cups in view. */
const PORTRAIT_POSITION = new THREE.Vector3(1.9, 1.72, 1.0);
const PORTRAIT_TARGET = new THREE.Vector3(1.35, 1.22, -2.0);

function overviewPoseForAspect(aspect) {
  if (aspect < 1.05) {
    return { position: PORTRAIT_POSITION, target: PORTRAIT_TARGET, fov: 56 };
  }
  if (aspect < 1.4) {
    return { position: OVERVIEW_POSITION, target: OVERVIEW_TARGET, fov: 44 };
  }
  return { position: OVERVIEW_POSITION, target: OVERVIEW_TARGET, fov: 42 };
}

function verticalFovForHorizontal(hfovDeg, aspect) {
  const hfov = THREE.MathUtils.degToRad(hfovDeg);
  const vfov = 2 * Math.atan(Math.tan(hfov / 2) / Math.max(0.35, aspect));
  return THREE.MathUtils.radToDeg(vfov);
}
