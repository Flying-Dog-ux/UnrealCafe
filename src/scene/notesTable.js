import * as THREE from 'three';
import './notes.css';

const BOOK_NODES = ['BookCover', 'BookPage_0', 'BookPage_1', 'Bookmark'];
const CUP_NODES = ['TableCup_body', 'TableCup_rim', 'TableSaucer'];
const TABLE_NODE = 'TblTop';

const NOTE_META = {
  notebook: {
    target: 'notebook',
    route: '/notebook',
    index: '01',
    en: 'NOTEBOOK',
    zh: '笔记本',
    sub: 'THE ADDRESS BOOK',
    desc: '朋友们的地址，都写在这一页。',
    go: '翻开',
    aria: '笔记本：朋友们的地址。打开友邻录',
  },
  coffee: {
    target: 'coffee',
    route: '/coffee',
    index: '02',
    en: 'COFFEE',
    zh: '咖啡',
    sub: 'THE JOURNAL',
    desc: '一杯接一杯的日志，存在旧机器里。',
    go: '调出终端',
    aria: '咖啡：咖啡馆日志。进入咖啡终端',
  },
};

/**
 * The third table, seen from above: an open notebook and a cup that is still
 * warm. Two raycast targets, two docked annotations, one top-down camera.
 *
 * Nothing here changes the café model — the props are the ones already in
 * cafe.glb (`BookPage_0`, `TableCup_body`, …). If those names ever change the
 * module falls back to the table centre rather than throwing.
 */
export class NotesTable {
  constructor({
    scene,
    camera,
    model,
    rig,
    reducedMotion = false,
    onOpen = () => {},
    onHover = () => {},
    onActiveChange = () => {},
  } = {}) {
    this.scene = scene;
    this.camera = camera;
    this.model = model;
    this.rig = rig;
    this.reducedMotion = reducedMotion;
    this.onOpen = onOpen;
    this.onHover = onHover;
    this.onActiveChange = onActiveChange;

    this.active = false;
    this.suppressed = false;
    this.ready = false;
    this.hovered = null;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDirty = false;
    this._timers = new Set();
    this._labelRects = null;

    this.anchors = {
      notebook: new THREE.Vector3(),
      coffee: new THREE.Vector3(),
    };
    this.screen = {
      notebook: new THREE.Vector2(),
      coffee: new THREE.Vector2(),
    };
    this._projected = new THREE.Vector3();
    this._lightTarget = 0;
  }

  init() {
    this.model.updateWorldMatrix(true, true);
    this.scene.updateMatrixWorld(true);
    this._measureProps();
    this._buildLayer();
    this._buildHitboxes();
    this._buildTableDetails();
    this._buildLight();
    this.ready = true;
    return this;
  }

  /* ── Geometry ─────────────────────────────────────────────────────── */

  _boxFor(names) {
    const box = new THREE.Box3();
    let found = false;
    for (const name of names) {
      const object = this.model.getObjectByName(name);
      if (!object) continue;
      box.union(new THREE.Box3().setFromObject(object));
      found = true;
    }
    return found ? box : null;
  }

  _measureProps() {
    const table = this.model.getObjectByName(TABLE_NODE);
    const tableBox = table ? new THREE.Box3().setFromObject(table) : new THREE.Box3(
      new THREE.Vector3(-1.97, 0.7, -1.36),
      new THREE.Vector3(-1.13, 0.75, -0.53),
    );
    this.tableBox = tableBox;
    this.tableCenter = tableBox.getCenter(new THREE.Vector3());
    this.tableTop = tableBox.max.y;

    const bookBox = this._boxFor(BOOK_NODES) ?? new THREE.Box3(
      new THREE.Vector3(-1.66, 0.76, -1.13),
      new THREE.Vector3(-1.26, 0.79, -0.66),
    );
    const cupBox = this._boxFor(CUP_NODES) ?? new THREE.Box3(
      new THREE.Vector3(-1.8, 0.76, -1.14),
      new THREE.Vector3(-1.64, 0.85, -0.98),
    );
    this.bookBox = bookBox;
    this.cupBox = cupBox;

    const bookCenter = bookBox.getCenter(new THREE.Vector3());
    this.anchors.notebook.set(bookCenter.x, bookBox.max.y + 0.02, bookCenter.z);
    const cupCenter = cupBox.getCenter(new THREE.Vector3());
    this.anchors.coffee.set(cupCenter.x, cupBox.max.y + 0.025, cupCenter.z);

    // 命中盒只需要覆盖桌面上的投影，不要做成高高的立柱：俯视机位离桌面很近，
    // 0.2 米高的盒子在屏幕上会膨胀到半张桌子，空白处的点击会被误判成笔记本。
    this.hitSizes = {
      notebook: new THREE.Vector3(
        Math.max(0.16, bookBox.max.x - bookBox.min.x + 0.08),
        0.06,
        Math.max(0.16, bookBox.max.z - bookBox.min.z + 0.08),
      ),
      coffee: new THREE.Vector3(
        Math.max(0.14, cupBox.max.x - cupBox.min.x + 0.1),
        0.08,
        Math.max(0.14, cupBox.max.z - cupBox.min.z + 0.1),
      ),
    };
  }

  _buildHitboxes() {
    this.hitboxes = [];
    const material = new THREE.MeshBasicMaterial({
      visible: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.hitMaterial = material;

    const make = (target, box, size) => {
      const hit = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), material);
      const center = box.getCenter(new THREE.Vector3());
      hit.position.set(center.x, box.max.y + size.y * 0.28, center.z);
      hit.name = `NotesHit_${target}`;
      hit.userData.note = target;
      this.scene.add(hit);
      this.hitboxes.push(hit);
    };

    make('notebook', this.bookBox, this.hitSizes.notebook);
    make('coffee', this.cupBox, this.hitSizes.coffee);

    // A forgiving target for the whole little table in the overview. The
    // notebook itself is only ~200 px wide at the reference framing, so the
    // target covers the book plus the cup and a little air around them.
    const overviewSize = new THREE.Vector3(
      Math.max(0.42, this.bookBox.max.x - this.bookBox.min.x + 0.26),
      0.32,
      Math.max(0.5, this.bookBox.max.z - this.bookBox.min.z + 0.3),
    );
    const tableCenter = this.bookBox.getCenter(new THREE.Vector3());
    const overview = new THREE.Mesh(new THREE.BoxGeometry(overviewSize.x, overviewSize.y, overviewSize.z), material);
    overview.name = 'NotesHit_Overview';
    overview.userData.note = 'overview';
    overview.position.set(tableCenter.x, this.bookBox.max.y + 0.12, tableCenter.z);
    this.scene.add(overview);
    this.overviewHit = overview;
  }

  _buildLight() {
    const light = new THREE.SpotLight('#ffe4bd', 0, 5.2, Math.PI * 0.34, 1, 1.35);
    light.position.set(this.tableCenter.x, this.tableTop + 1.25, this.tableCenter.z - 0.12);
    light.target.position.set(this.tableCenter.x, this.tableTop, this.tableCenter.z);
    light.castShadow = false;
    this.scene.add(light, light.target);
    this.light = light;
  }

  /**
   * Two small scene details the Blender export could not carry: the faint
   * wavy grain on the tabletop (the glTF material is plain) and the coffee
   * that is actually in the cup. Both are optional and fail quietly.
   */
  _buildTableDetails() {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 1024, 1024);
      ctx.save();
      ctx.beginPath();
      ctx.arc(512, 512, 500, 0, Math.PI * 2);
      ctx.clip();
      for (let row = 0; row < 28; row += 1) {
        const baseY = 34 + row * 36;
        const amplitude = 4 + (row % 4) * 2.4;
        const phase = row * 1.73;
        const frequency = 0.011 + (row % 3) * 0.0022;
        ctx.beginPath();
        for (let x = 0; x <= 1024; x += 8) {
          const y =
            baseY +
            Math.sin(x * frequency + phase) * amplitude +
            Math.sin(x * 0.029 + phase * 2.1) * 1.1;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(92, 69, 43, ${0.13 + (row % 3) * 0.025})`;
        ctx.lineWidth = 1 + (row % 2) * 0.45;
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalCompositeOperation = 'destination-in';
      const fade = ctx.createRadialGradient(512, 512, 300, 512, 512, 505);
      fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
      fade.addColorStop(0.82, 'rgba(0, 0, 0, 0.72)');
      fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, 1024, 1024);
      ctx.globalCompositeOperation = 'source-over';

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      const material = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        toneMapped: true,
        side: THREE.DoubleSide,
      });
      const grain = new THREE.Mesh(new THREE.CircleGeometry(0.418, 72), material);
      grain.name = 'NotesTableGrain';
      grain.rotation.x = -Math.PI / 2;
      grain.position.set(this.tableCenter.x, this.tableTop + 0.0014, this.tableCenter.z);
      grain.renderOrder = 2;
      this.scene.add(grain);
      this.tableGrain = grain;
      this.tableGrainTexture = texture;
    } catch (error) {
      console.warn('[uc] tabletop grain skipped', error);
    }

    try {
      const rimObject = this.model.getObjectByName('TableCup_rim');
      const rimBox = rimObject ? new THREE.Box3().setFromObject(rimObject) : this.cupBox;
      const cupCenter = rimBox.getCenter(new THREE.Vector3());
      const radius = Math.max(
        0.022,
        Math.min(rimBox.max.x - rimBox.min.x, rimBox.max.z - rimBox.min.z) * 0.38,
      );
      const coffee = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 40),
        new THREE.MeshPhysicalMaterial({
          color: '#241007',
          roughness: 0.09,
          metalness: 0,
          clearcoat: 1,
          clearcoatRoughness: 0.03,
          envMapIntensity: 1.3,
        }),
      );
      coffee.name = 'NotesTableCoffee';
      coffee.rotation.x = -Math.PI / 2;
      // Sits a hair above the rim: the exported cup is closed at the top,
      // so the authored Coffee_Liquid mesh is hidden from this angle.
      coffee.position.set(cupCenter.x, rimBox.max.y + 0.0012, cupCenter.z);
      this.scene.add(coffee);
      this.tableCoffee = coffee;
    } catch (error) {
      console.warn('[uc] tabletop coffee skipped', error);
    }
  }

  /* ── DOM layer ────────────────────────────────────────────────────── */

  _buildLayer() {
    let layer = document.getElementById('notes-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'notes-layer';
      layer.className = 'notes-layer';
      document.getElementById('app')?.append(layer);
    }
    this.layer = layer;
    this.layer.setAttribute('aria-label', '三号桌上的两件东西');

    const spots = Object.values(NOTE_META)
      .map(
        (meta) => `
        <button class="note-spot note-spot--${meta.target}" type="button" data-note="${meta.target}"
                style="--note-accent:${meta.target === 'notebook' ? '#d08a6f' : '#d6a86a'}"
                aria-label="${meta.aria}">
          <span class="note-spot__index"><i aria-hidden="true">${meta.index}</i>${meta.en}</span>
          <span class="note-spot__zh">${meta.zh}</span>
          <span class="note-spot__en">${meta.sub}</span>
          <span class="note-spot__desc">${meta.desc}</span>
          <span class="note-spot__go">${meta.go} <i aria-hidden="true">→</i></span>
        </button>`,
      )
      .join('');

    layer.innerHTML = `
      <p class="notes-layer__caption" aria-hidden="true">三号桌 · THE THIRD TABLE</p>
      <svg class="notes-layer__leaders" aria-hidden="true">
        <path class="note-leader note-leader--notebook" data-leader="notebook" />
        <path class="note-leader note-leader--coffee" data-leader="coffee" />
        <circle class="note-dot note-dot--notebook" data-dot="notebook" r="3.4" />
        <circle class="note-dot note-dot--coffee" data-dot="coffee" r="3.4" />
      </svg>
      ${spots}`;

    this.buttons = {
      notebook: layer.querySelector('[data-note="notebook"]'),
      coffee: layer.querySelector('[data-note="coffee"]'),
    };
    this.dots = {
      notebook: layer.querySelector('[data-dot="notebook"]'),
      coffee: layer.querySelector('[data-dot="coffee"]'),
    };
    this.leaders = {
      notebook: layer.querySelector('[data-leader="notebook"]'),
      coffee: layer.querySelector('[data-leader="coffee"]'),
    };

    layer.hidden = true;
    layer.inert = true;

    for (const [target, button] of Object.entries(this.buttons)) {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        this.open(target);
      });
      button.addEventListener('pointerenter', () => this.setHovered(target));
      button.addEventListener('pointerleave', () => this.setHovered(null));
      button.addEventListener('focus', () => this.setHovered(target));
      button.addEventListener('blur', () => this.setHovered(null));
      button.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          this.exit();
        }
      });
    }
  }

  /* ── Camera pose ──────────────────────────────────────────────────── */

  pose() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const cx = this.tableCenter.x;
    const cz = this.tableCenter.z;
    const top = this.tableTop;

    if (aspect < 1.0) {
      return {
        position: new THREE.Vector3(cx, top + 1.75, cz - 1.05),
        target: new THREE.Vector3(cx, top + 0.06, cz + 0.02),
        fov: 47,
      };
    }
    if (aspect < 1.35) {
      return {
        position: new THREE.Vector3(cx, top + 1.28, cz - 0.86),
        target: new THREE.Vector3(cx, top + 0.06, cz),
        fov: 36,
      };
    }
    return {
      position: new THREE.Vector3(cx, top + 1.16, cz - 0.76),
      target: new THREE.Vector3(cx, top + 0.055, cz),
      fov: 33,
    };
  }

  /* ── Enter / exit ─────────────────────────────────────────────────── */

  isActive() {
    return this.active;
  }

  enter({ instant = false } = {}) {
    if (!this.ready || this.active) return;
    this.active = true;
    this.suppressed = false;
    this.hovered = null;
    this.layer.hidden = false;
    this.layer.inert = false;
    this._labelRects = null;

    const pose = this.pose();
    if (instant) this.rig.snapTo(pose);
    else this.rig.hold(pose, this.reducedMotion ? 0.2 : 1.6);

    requestAnimationFrame(() => {
      if (!this.active) return;
      this.layer.classList.add('is-active');
      this.layer.dataset.hover = '';
    });

    this._lightTarget = 2.1;
    this._measureLabelsSoon();
    // Wait for the camera to settle before showing the two annotations.
    const revealDelay = instant ? 160 : this.reducedMotion ? 320 : 1780;
    this._later(() => {
      if (!this.active || this.suppressed) return;
      this.layer.classList.add('is-revealed');
      this._measureLabels();
      this.buttons.notebook?.focus({ preventScroll: true });
    }, revealDelay);
    this.onActiveChange(true);
  }

  exit({ instant = false } = {}) {
    if (!this.active) return;
    this.active = false;
    this.suppressed = false;
    this.setHovered(null);
    this._hideAnnotations();
    this.layer.classList.remove('is-active', 'is-revealed');
    this.layer.inert = true;
    this._clearTimers();
    this._lightTarget = 0;
    this._later(() => {
      if (!this.active) this.layer.hidden = true;
    }, 520);
    this.rig.unfocus(this.reducedMotion ? 0.2 : 1.05);
    this.onActiveChange(false);
  }

  suppress() {
    if (!this.active) return;
    this.suppressed = true;
    this._hideAnnotations();
    this.layer.classList.remove('is-active', 'is-revealed');
    this.layer.inert = true;
    this._clearTimers();
    this._lightTarget = 0;
    this.setHovered(null);
  }

  _hideAnnotations() {
    for (const leader of Object.values(this.leaders ?? {})) leader.style.opacity = '0';
    for (const dot of Object.values(this.dots ?? {})) dot.style.opacity = '0';
  }

  resume({ instant = false } = {}) {
    if (!this.active) return false;
    this.suppressed = false;
    this.layer.hidden = false;
    this.layer.inert = false;
    this.layer.classList.remove('is-revealed');
    this._labelRects = null;
    // The viewport may have changed while the route page was open.
    if (instant) this.rig.snapTo(this.pose());
    else this.rig.hold(this.pose(), this.reducedMotion ? 0.1 : 0.4);
    requestAnimationFrame(() => {
      if (!this.active || this.suppressed) return;
      this.layer.classList.add('is-active');
    });
    this._lightTarget = 2.1;
    this._measureLabelsSoon();
    this._later(
      () => {
        if (!this.active || this.suppressed) return;
        this.layer.classList.add('is-revealed');
        this._measureLabels();
        this.buttons.notebook?.focus({ preventScroll: true });
      },
      instant ? 180 : 380,
    );
    this.onActiveChange(true);
    return true;
  }

  /* ── Pointer ──────────────────────────────────────────────────────── */

  setPointer(x, y) {
    this.pointer.set(x, y);
    this.pointerDirty = true;
  }

  pick() {
    if (!this.hitboxes?.length) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitboxes, false);
    return hits[0]?.object.userData.note ?? null;
  }

  /** True when the overview pointer is over the third table. */
  pickOverview() {
    if (!this.overviewHit || this.active) return false;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.intersectObject(this.overviewHit, false).length > 0;
  }

  updateHover() {
    if (!this.active || this.suppressed) return;
    this.pointerDirty = false;
    this.setHovered(this.pick());
  }

  setHovered(target) {
    if (target === this.hovered) return;
    this.hovered = target;
    for (const [key, button] of Object.entries(this.buttons ?? {})) {
      button?.classList.toggle('is-hover', key === target);
    }
    if (this.layer) this.layer.dataset.hover = target ?? '';
    this.onHover(target);
  }

  handleClick() {
    if (!this.active || this.suppressed) return false;
    const target = this.pick();
    if (!target) return false;
    this.open(target);
    return true;
  }

  open(target) {
    if (!this.active) return;
    this.setHovered(target);
    this.onOpen(target);
  }

  /* ── Per-frame ────────────────────────────────────────────────────── */

  update(dt) {
    if (this.light) {
      const rate = 1 - Math.exp(-3.2 * Math.max(0.001, dt));
      this.light.intensity += (this._lightTarget - this.light.intensity) * rate;
    }
    if (!this.active || this.suppressed || !this.layer) return;
    this._placeAnnotations();
  }

  _project(anchor) {
    this._projected.copy(anchor).project(this.camera);
    return {
      x: (this._projected.x * 0.5 + 0.5) * window.innerWidth,
      y: (-this._projected.y * 0.5 + 0.5) * window.innerHeight,
      visible: this._projected.z < 1,
    };
  }

  _measureLabels() {
    if (!this.buttons) return;
    this._labelRects = {};
    for (const [key, button] of Object.entries(this.buttons)) {
      const rect = button.getBoundingClientRect();
      this._labelRects[key] = {
        x: key === 'notebook' ? rect.right + 12 : rect.left - 12,
        y: rect.top + rect.height * 0.52,
        visible: rect.width > 0 && rect.height > 0,
      };
    }
  }

  _measureLabelsSoon() {
    this._later(() => this._measureLabels(), 40);
    this._later(() => {
      if (this.active && !this.suppressed) this._measureLabels();
    }, 900);
  }

  _placeAnnotations() {
    const landscape = window.innerWidth >= 1200;
    if (landscape && !this._labelRects) this._measureLabels();

    for (const key of Object.keys(this.anchors)) {
      const point = this._project(this.anchors[key]);
      const dot = this.dots?.[key];
      const leader = this.leaders?.[key];
      if (!dot || !leader) continue;

      const onScreen =
        point.visible && point.x > -80 && point.x < window.innerWidth + 80 && point.y > -80 && point.y < window.innerHeight + 80;

      dot.style.opacity = onScreen ? '1' : '0';
      leader.style.opacity = onScreen && landscape ? '1' : '0';
      if (!onScreen) continue;

      dot.setAttribute('cx', point.x.toFixed(1));
      dot.setAttribute('cy', point.y.toFixed(1));

      if (!landscape) continue;
      const label = this._labelRects?.[key];
      if (!label?.visible) {
        leader.style.opacity = '0';
        continue;
      }
      const midX = (point.x + label.x) * 0.5;
      leader.setAttribute(
        'd',
        `M ${point.x.toFixed(1)} ${point.y.toFixed(1)} L ${midX.toFixed(1)} ${label.y.toFixed(1)} L ${label.x.toFixed(1)} ${label.y.toFixed(1)}`,
      );
      leader.style.opacity = '1';
    }
  }

  resize() {
    this._labelRects = null;
    if (!this.active) return;
    if (this.suppressed) return;
    this.rig.hold(this.pose(), this.reducedMotion ? 0.1 : 0.35);
    this._measureLabelsSoon();
  }

  _later(fn, ms) {
    const id = window.setTimeout(() => {
      this._timers.delete(id);
      fn();
    }, ms);
    this._timers.add(id);
    return id;
  }

  _clearTimers() {
    for (const id of this._timers) window.clearTimeout(id);
    this._timers.clear();
  }

  dispose() {
    this._clearTimers();
    if (this.hitboxes?.length) {
      this.scene.remove(...this.hitboxes);
      this.hitboxes.forEach((hit) => hit.geometry?.dispose());
    }
    this.hitMaterial?.dispose();
    this.hitMaterial = null;
    if (this.overviewHit) {
      this.scene.remove(this.overviewHit);
      this.overviewHit.geometry?.dispose();
      this.overviewHit = null;
    }
    for (const object of [this.tableGrain, this.tableCoffee]) {
      if (!object) continue;
      this.scene.remove(object);
      object.geometry?.dispose();
      object.material?.map?.dispose();
      object.material?.dispose();
    }
    if (this.light) {
      this.scene.remove(this.light, this.light.target);
      this.light.dispose?.();
    }
    if (this.layer) {
      this.layer.classList.remove('is-active');
      this.layer.innerHTML = '';
      this.layer.hidden = true;
    }
    this.buttons = null;
    this.dots = null;
    this.leaders = null;
    this.ready = false;
  }
}
