import * as THREE from 'three';
import { SHELF_DECKS, SHELF_ITEMS, SHELF_KEYMAP, noteName, noteHz } from '../data/shelf.js';
import { pickDanmaku } from '../data/danmaku.js';
import { createShelfAudio } from './shelfAudio.js';
import './shelf.css';

/**
 * 置物柜 · THE SHELF
 *
 * 把二层架子上那排瓶瓶罐罐变成一台可以弹的乐器：
 *
 * 1. 全景里点一下架子的任何位置 → 相机推到「图示角度」（正面、略高、长焦），
 *    两层架子的东西全部进画；
 * 2. 左下角浮出一张键位映射表；两排琴键 = 两层架子；
 * 3. 按下任何一个键，镜头中心附近飞出一条弹幕，砸向对应的瓶罐；砸中时
 *    瓶罐绕瓶底轻轻摇一下（合成弹簧，底座被抬起避免穿模）、播放合成音色、
 *    同时闪一圈光；
 * 4. 有概率“打偏”到旁边的另一件器物上（弹幕本来就是乱砸的），但同一件
 *    器物不会同时被两条弹幕追着打——弹幕会先把目标“占住”。
 *
 * 这个类只管「置物柜」这一件事，其它一切（杯子、菜单、灯光）都还在
 * CafeScene 里；它通过 4 个方法接入场景：init / resize / update / dispose，
 * 以及 isActive / handleKey / updateHover / strikeAtPointer。
 */

const UP = new THREE.Vector3(0, 1, 0);
const TEMP = new THREE.Vector3();
const TEMP_B = new THREE.Vector3();
const CAM_FORWARD = new THREE.Vector3();
const CAM_RIGHT = new THREE.Vector3();
const CAM_UP = new THREE.Vector3();
const SCREEN = { x: 0, y: 0, behind: false };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

/** 取景参数：屏幕越窄，镜头越近、需要跟着被敲的那一下微微横移。 */
const VIEW_BANDS = [
  { minAspect: 1.55, fov: 37, pitch: 14.5, maxDistance: 4.6, aim: 0.02 },
  { minAspect: 1.2, fov: 41, pitch: 14, maxDistance: 4.4, aim: 0.02 },
  { minAspect: 0.95, fov: 45, pitch: 12.5, maxDistance: 4.1, aim: 0.02 },
  // 竖屏：把取景中心压到架子下方，让架子落在画面上半（下半留给键位表），
  // 不然中间一条细带上面全是墙。
  { minAspect: 0, fov: 52, pitch: 11, maxDistance: 3.2, aim: -0.34 },
];

const SHELF_BOARD_NAMES = [
  'Shelf_0',
  'Shelf_1',
  'ShelfLip_0',
  'ShelfLip_1',
  'ShelfSide_-0.16',
  'ShelfSide_2.66',
];

/**
 * glTFLoader 会把节点名里的 `[ ] . : /` 去掉（BtlBody.004 → BtlBody004），
 * 所以两边都试一次：配置表按 Blender 里的原名写，运行时名字也能认。
 */
function findPart(model, name) {
  return model.getObjectByName(name) ?? model.getObjectByName(name.replace(/[[\].:/]/g, ''));
}

/* ── 贴图（只生成一次） ──────────────────────────────────────────────── */

function makeRingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.translate(64, 64);

  const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 62);
  glow.addColorStop(0, 'rgba(255, 244, 222, 0.55)');
  glow.addColorStop(0.45, 'rgba(255, 226, 178, 0.12)');
  glow.addColorStop(1, 'rgba(255, 226, 178, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 250, 238, 0.95)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 236, 200, 0.35)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  gradient.addColorStop(0.4, 'rgba(255, 246, 230, 0.24)');
  gradient.addColorStop(1, 'rgba(255, 246, 230, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** 命中时那颗「砰」：一圈长短不一的白热星芒。 */
function makeBurstTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(size / 2, size / 2);

  const spikes = 13;
  for (let i = 0; i < spikes; i += 1) {
    const angle = (i / spikes) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
    const inner = 12 + Math.random() * 12;
    const outer = 88 + Math.random() * 30;
    const width = 0.05 + Math.random() * 0.04;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle - width) * inner, Math.sin(angle - width) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    ctx.lineTo(Math.cos(angle + width) * inner, Math.sin(angle + width) * inner);
    ctx.closePath();
    ctx.fillStyle = `rgba(255, 246, 226, ${(0.55 + Math.random() * 0.4).toFixed(2)})`;
    ctx.fill();
  }

  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 48);
  core.addColorStop(0, 'rgba(255, 253, 246, 0.98)');
  core.addColorStop(0.42, 'rgba(255, 238, 205, 0.52)');
  core.addColorStop(1, 'rgba(255, 238, 205, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ── 主体 ────────────────────────────────────────────────────────────── */

export class ShelfInstrument {
  constructor({
    scene,
    camera,
    model,
    rig,
    container,
    reducedMotion = false,
    onEnter,
    onExit,
    onHover,
    onStatus,
  } = {}) {
    this.scene = scene;
    this.camera = camera;
    this.model = model;
    this.rig = rig;
    this.container = container ?? document.getElementById('app') ?? document.body;
    this.reducedMotion = Boolean(reducedMotion);
    this.onEnter = onEnter ?? (() => {});
    this.onExit = onExit ?? (() => {});
    this.onHover = onHover ?? (() => {});
    this.onStatus = onStatus ?? (() => {});

    this.active = false;
    this.ready = false;
    /** 弹幕「打偏」的概率（键盘敲才有；鼠标点/点键位表是肯定的）。 */
    this.wanderChance = 0.16;
    /** 最近一次被弹幕砸中的那一件（调试与验收用）。 */
    this.lastStrike = null;
    this.props = [];
    this.bounds = null;
    this.hoverIndex = -1;
    this.history = [];
    this.bullets = [];
    this.badges = [];
    this.shards = [];
    this.audio = null;
    this.pose = null;
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(0, 0);
  }

  /* ── 搭建 ────────────────────────────────────────────────────────── */

  init() {
    if (this.ready) return this;
    this._collect();
    if (!this.props.length) {
      console.warn('[uc] shelf instrument found no props — check the node names in src/data/shelf.js');
      return this;
    }
    this._buildHitboxes();
    this._buildFx();
    this._buildDom();
    this.audio = createShelfAudio({ reducedMotion: this.reducedMotion });
    this._restoreMuted();
    this.ready = true;
    return this;
  }

  _collect() {
    this.model.updateMatrixWorld(true);

    const boardBox = new THREE.Box3();
    SHELF_BOARD_NAMES.forEach((name) => {
      const object = findPart(this.model, name);
      if (object) boardBox.expandByObject(object);
    });

    const props = [];
    const propBox = new THREE.Box3();

    for (const item of SHELF_ITEMS) {
      const meshes = [];
      for (const name of item.parts) {
        const object = findPart(this.model, name);
        if (object) meshes.push(object);
        else console.warn(`[uc] shelf prop part missing: ${name}`);
      }
      if (!meshes.length) continue;

      const box = new THREE.Box3();
      meshes.forEach((mesh) => box.expandByObject(mesh));
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());

      // 以「瓶底中心」为轴挂一个小转轴：摇晃时底座不动，顶端摆一点点。
      const pivot = new THREE.Group();
      pivot.name = `ShelfPivot_${item.id}`;
      pivot.position.set(center.x, box.min.y, center.z);
      this.scene.add(pivot);
      this.scene.updateMatrixWorld(true);
      meshes.forEach((mesh) => pivot.attach(mesh));

      const prop = {
        ...item,
        index: props.length,
        meshes,
        pivot,
        box,
        center,
        size,
        base: pivot.position.clone(),
        baseY: box.min.y,
        hitPoint: new THREE.Vector3(center.x, box.max.y - size.y * 0.3, box.max.z + 0.016),
        freq: noteHz(item.note),
        wobble: {
          t: 1,
          duration: 0.82,
          freq: 2.35,
          amp: 0,
          axis: new THREE.Vector3(1, 0, 0),
        },
        hoverScale: 1,
      };
      props.push(prop);
      propBox.union(box);
    }

    // 顺序就是配置表里的顺序（每层都按左→右写好），键位表直接用这个下标。
    this.props = props;
    this.propBounds = propBox;
    this.boardBounds = boardBox;
    this.bounds = boardBox.isEmpty() ? propBox.clone() : boardBox.clone();
    this.bounds.expandByVector(new THREE.Vector3(0.02, 0.015, 0.03));
  }

  _buildHitboxes() {
    this.hitGroup = new THREE.Group();
    this.hitGroup.name = 'ShelfHitboxes';
    const material = new THREE.MeshBasicMaterial({
      visible: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.hitMaterial = material;

    this.propHitboxes = this.props.map((prop) => {
      const radius = Math.max(prop.size.x, prop.size.z) * 0.62;
      const geometry = new THREE.CylinderGeometry(radius, radius, Math.max(0.06, prop.size.y * 1.06), 10);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(prop.center);
      mesh.userData.propIndex = prop.index;
      mesh.name = `ShelfHit_${prop.id}`;
      this.hitGroup.add(mesh);
      return mesh;
    });

    // 整个架子一个“点击区”：全景里点任何位置都能进演奏模式。
    const size = this.bounds.getSize(new THREE.Vector3());
    const center = this.bounds.getCenter(new THREE.Vector3());
    this.regionHitbox = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), material);
    this.regionHitbox.position.copy(center);
    this.regionHitbox.name = 'ShelfRegionHit';
    this.hitGroup.add(this.regionHitbox);

    this.scene.add(this.hitGroup);
  }

  _buildFx() {
    this.fxGroup = new THREE.Group();
    this.fxGroup.name = 'ShelfImpact';
    this.scene.add(this.fxGroup);

    const ringTexture = makeRingTexture();
    const glowTexture = makeGlowTexture();
    const burstTexture = makeBurstTexture();
    this.fxTextures = [ringTexture, glowTexture, burstTexture];

    this.impactPool = [];
    for (let i = 0; i < 8; i += 1) {
      const ring = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: ringTexture,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: true,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      );
      ring.visible = false;
      ring.renderOrder = 6;

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: true,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      );
      glow.visible = false;
      glow.renderOrder = 5;

      const burst = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: burstTexture,
          color: '#fff1d2',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          // 命中闪光是「贴在画面上」的，故意不做深度测试：
          // 万一那件器物正好在吊灯后面，这一下也得看得见。
          depthTest: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      );
      burst.visible = false;
      burst.renderOrder = 7;

      this.fxGroup.add(ring, glow, burst);
      this.impactPool.push({ ring, glow, burst, t: 1, active: false, tint: new THREE.Color('#ffffff') });
    }
    this.impactCursor = 0;
  }

  _buildDom() {
    const layer = document.createElement('div');
    layer.className = 'shelf-barrage';
    layer.setAttribute('aria-hidden', 'true');
    this.container.append(layer);
    this.barrageLayer = layer;

    const panel = document.createElement('aside');
    panel.className = 'shelf-keys';
    panel.setAttribute('aria-label', '置物柜琴键 · 键位映射表');
    panel.inert = true;

    const head = document.createElement('div');
    head.className = 'shelf-keys__head';
    const mark = document.createElement('span');
    mark.className = 'shelf-keys__mark';
    mark.textContent = 'THE SHELF';
    const title = document.createElement('span');
    title.className = 'shelf-keys__title';
    title.textContent = '置物柜琴键';
    const count = document.createElement('span');
    count.className = 'shelf-keys__count';
    count.textContent = `${this.props.length} 件 · 两排`;
    head.append(mark, title, count);

    const decks = document.createElement('div');
    decks.className = 'shelf-keys__decks';

    for (const deck of SHELF_DECKS) {
      const items = this.props.filter((prop) => prop.deck === deck.id);
      if (!items.length) continue;

      const row = document.createElement('div');
      row.className = 'shelf-keys__deck';

      const tag = document.createElement('span');
      tag.className = 'shelf-keys__tag';
      const tagZh = document.createElement('b');
      tagZh.textContent = deck.title;
      const tagEn = document.createElement('i');
      tagEn.textContent = deck.latin;
      tag.append(tagZh, tagEn);

      const keys = document.createElement('div');
      keys.className = 'shelf-keys__row';

      for (const prop of items) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'shelf-key';
        button.dataset.keyCode = prop.code;
        button.style.setProperty('--tint', prop.tint);
        button.setAttribute('aria-label', `敲响${prop.name}（${prop.key} 键）`);
        button.setAttribute('aria-keyshortcuts', prop.key);
        button.title = `${prop.id} · ${prop.name} · ${noteName(prop.note)}`;

        const cap = document.createElement('span');
        cap.className = 'shelf-key__cap';
        cap.textContent = prop.key;
        const dot = document.createElement('i');
        dot.className = 'shelf-key__dot';
        button.append(cap, dot);

        button.addEventListener('pointerenter', () => this._setHoverProp(prop));
        button.addEventListener('focus', () => this._setHoverProp(prop));
        button.addEventListener('pointerleave', () => this._setHoverProp(null));
        button.addEventListener('click', () => {
          this._strike(prop, { source: 'ui' });
          button.blur();
        });

        prop.keyEl = button;
        keys.append(button);
      }

      row.append(tag, keys);
      decks.append(row);
    }

    const caption = document.createElement('p');
    caption.className = 'shelf-keys__caption';
    caption.textContent = '按键盘弹奏 · 也可以用鼠标点瓶罐 · 弹幕偶尔会砸偏';

    const foot = document.createElement('div');
    foot.className = 'shelf-keys__foot';

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'shelf-keys__back';
    const backText = document.createElement('span');
    backText.textContent = '← 返回全景';
    const backKbd = document.createElement('kbd');
    backKbd.textContent = 'ESC';
    back.append(backText, backKbd);
    back.addEventListener('click', () => this.exit());

    const sound = document.createElement('button');
    sound.type = 'button';
    sound.className = 'shelf-keys__sound';
    sound.setAttribute('aria-pressed', 'false');
    sound.addEventListener('click', () => this._toggleMute());
    this.soundEl = sound;

    foot.append(back, sound);
    panel.append(head, decks, caption, foot);
    this.container.append(panel);

    this.panel = panel;
    this.captionEl = caption;
    this._renderSound();
    this._setCaption(null);
  }

  /* ── 进入 / 退出 ─────────────────────────────────────────────────── */

  isActive() {
    return this.active;
  }

  enter() {
    if (!this.ready || this.active) return;
    this.active = true;
    this._setHoverProp(null);
    this._applyPose(1.45);
    this.panel.inert = false;
    this.panel.classList.add('is-open');
    this.audio?.resume();
    this.onEnter();
    this.onStatus('置物柜琴键已就绪。按 Q 到 U 敲上层，A 到分号敲下层，Esc 返回全景。');
  }

  exit({ instant = false } = {}) {
    if (!this.active) return;
    this.active = false;
    this._setHoverProp(null);
    this._clearBullets();
    this.panel.classList.remove('is-open');
    this.panel.inert = true;
    this.rig.unfocus(instant || this.reducedMotion ? 0.2 : 1.15);
    this.props.forEach((prop) => {
      prop.wobble.t = prop.wobble.duration;
      prop.pivot.quaternion.identity();
      prop.pivot.position.y = prop.baseY;
    });
    this.onExit();
    this.onStatus('已离开置物柜，回到咖啡馆全景。');
  }

  /* ── 相机 ────────────────────────────────────────────────────────── */

  _viewBand() {
    const aspect = this.camera.aspect || (this.width / Math.max(1, this.height));
    return VIEW_BANDS.find((band) => aspect >= band.minAspect) ?? VIEW_BANDS[VIEW_BANDS.length - 1];
  }

  /**
   * 正面、略高、长焦的「看架子」机位。
   * 相机高度取在两层之间偏上，视线略向下——这样吊灯灯罩正好落在两层之间的
   * 空档里，上下两层的东西都不会被它挡住。
   */
  _computePose(centerX = null) {
    const band = this._viewBand();
    const aspect = Math.max(0.35, this.camera.aspect || 1);
    const propBounds = this.propBounds ?? this.bounds;
    const center = propBounds.getCenter(new THREE.Vector3());
    const size = propBounds.getSize(new THREE.Vector3());

    const framedWidth = Math.min(3.3, size.x + 0.62);
    const framedHeight = size.y + 0.78;
    // 架子右侧（黄铜秤右边）比左侧空，取景中心稍微偏右一点，两面留白才齐。
    const frameOffset = 0.06;

    const halfH = Math.tan(THREE.MathUtils.degToRad(band.fov) / 2);
    const halfW = halfH * aspect;

    const fitWidth = framedWidth / 2 / halfW;
    const fitHeight = framedHeight / 2 / halfH;
    const distance = Math.min(band.maxDistance, Math.max(fitWidth, fitHeight, 1.5));

    const coveredWidth = 2 * distance * halfW;
    let targetX = center.x + frameOffset;
    if (centerX != null && coveredWidth < framedWidth) {
      const half = coveredWidth / 2;
      const lo = propBounds.min.x + half;
      const hi = propBounds.max.x - half;
      const wanted = centerX + frameOffset;
      targetX = lo <= hi ? clamp(wanted, lo, hi) : center.x + frameOffset;
    }

    const pitch = THREE.MathUtils.degToRad(band.pitch);
    const target = new THREE.Vector3(targetX, center.y + (band.aim ?? 0.02), center.z);
    const position = new THREE.Vector3(
      target.x + 0.03,
      target.y + Math.sin(pitch) * distance,
      target.z + Math.cos(pitch) * distance,
    );

    return { position, target, fov: band.fov, distance, coveredWidth, framedWidth };
  }

  _applyPose(duration = 1.2, centerX = null) {
    if (!this.rig) return;
    const pose = this._computePose(centerX);
    this.pose = pose;
    this.rig.hold(pose, this.reducedMotion ? 0.2 : duration);
  }

  /** 窄屏放不下整排时，让镜头跟着正在被敲的那一件走。 */
  _maybePanTo(prop) {
    if (!this.pose || !this.active) return;
    if (this.pose.coveredWidth >= this.pose.framedWidth - 0.02) return;
    const current = this.pose.target.x;
    if (Math.abs(prop.center.x - current) <= this.pose.coveredWidth * 0.28) return;
    this._applyPose(this.reducedMotion ? 0.2 : 0.85, prop.center.x);
  }

  /* ── 敲击 ────────────────────────────────────────────────────────── */

  _strike(prop, { source = 'key' } = {}) {
    if (!this.active || !prop) return false;

    // 偶尔“打偏”：弹幕本来就是乱砸的。但要避开正在被追的那一件。
    let target = prop;
    if (source === 'key' && Math.random() < this.wanderChance) {
      const busy = new Set(this.bullets.map((bullet) => bullet.prop.index));
      const candidates = this.props.filter((item) => item.index !== prop.index && !busy.has(item.index));
      if (candidates.length) target = candidates[Math.floor(Math.random() * candidates.length)];
    }

    const { text } = pickDanmaku(target.material, { history: this.history });
    this.history.push(text);
    if (this.history.length > 7) this.history.shift();

    this.lastStrike = target;
    this._spawnBullet(target, text);
    this._flashKey(target);
    this._maybePanTo(target);
    this.audio?.whoosh({ pan: this._panFor(target) });

    this._setCaption(target);
    this.onHover(target.index, target);
    return true;
  }

  _panFor(prop) {
    if (!this.pose) return 0;
    const span = Math.max(0.4, this.pose.coveredWidth);
    return clamp((prop.center.x - this.pose.target.x) / (span / 2), -1, 1) * 0.62;
  }

  _spawnBullet(prop, text) {
    // 一条弹幕 = 一行字 + 三道拖影 + 弹头火花，从镜头中心射出去；
    // 字顺着弹道倾斜，砸中时闪成金色再炸开。
    const el = document.createElement('div');
    el.className = 'shelf-bullet';

    const pop = document.createElement('div');
    pop.className = 'shelf-bullet__pop';

    const inner = document.createElement('div');
    inner.className = 'shelf-bullet__inner';

    const trail = document.createElement('span');
    trail.className = 'shelf-bullet__trail';
    trail.innerHTML = '<i></i><i></i><i></i>';

    // 一层「墨」（粗描边）垫底 + 一层奶油色字，去掉底板也压得住任何背景。
    const ink = document.createElement('i');
    ink.className = 'shelf-bullet__ink';
    ink.setAttribute('aria-hidden', 'true');
    ink.textContent = text;

    const label = document.createElement('span');
    label.className = 'shelf-bullet__text';
    label.textContent = text;

    const spark = document.createElement('i');
    spark.className = 'shelf-bullet__spark';

    inner.append(trail, ink, spark, label);
    pop.append(inner);
    el.append(pop);
    this.barrageLayer.append(el);

    // 拖影与火花要贴着招牌的两端，宽度得等它进 DOM 才量得到。
    const plateWidth = label.offsetWidth || 180;
    trail.style.left = `${(-plateWidth / 2 - 10).toFixed(0)}px`;
    spark.style.left = `${(plateWidth / 2 - 3).toFixed(0)}px`;

    const camera = this.camera;
    camera.updateMatrixWorld();
    CAM_RIGHT.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    CAM_UP.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    camera.getWorldDirection(CAM_FORWARD);

    const from = camera.position.clone().addScaledVector(CAM_FORWARD, 0.42);
    from.addScaledVector(CAM_RIGHT, (Math.random() - 0.5) * 0.3);
    from.addScaledVector(CAM_UP, (Math.random() - 0.5) * 0.18);

    const to = prop.hitPoint.clone();
    const distance = from.distanceTo(to);
    const duration = this.reducedMotion ? 0.16 : clamp(0.24 + distance * 0.045, 0.28, 0.42);

    // 整条弹幕的朝向 = 起点到目标的屏幕方向（超过 ±90° 翻面，永远不倒着读）。
    const startScreen = this._project(from);
    const startX = startScreen.x;
    const startY = startScreen.y;
    const endScreen = this._project(to);
    let heading = Math.atan2(endScreen.y - startY, endScreen.x - startX) * (180 / Math.PI);
    if (heading > 90) heading -= 180;
    if (heading < -90) heading += 180;
    heading = clamp(heading, -55, 55);

    const bullet = {
      el,
      pop,
      inner,
      trail,
      label,
      prop,
      from,
      to,
      startedAt: performance.now(),
      duration,
      arc: this.reducedMotion ? 0 : (Math.random() - 0.5) * 0.12,
      arcDir: CAM_RIGHT.clone(),
      heading,
      angle: heading,
      done: false,
    };
    this.bullets.push(bullet);
    this._placeBullet(bullet, 0);
  }

  _project(point) {
    TEMP.copy(point).project(this.camera);
    SCREEN.x = (TEMP.x * 0.5 + 0.5) * this.width;
    SCREEN.y = (-TEMP.y * 0.5 + 0.5) * this.height;
    SCREEN.behind = TEMP.z > 1;
    return SCREEN;
  }

  _placeBullet(bullet, progress) {
    const t = clamp(progress, 0, 1);
    // 加速飞出去：起手慢、临近加速，像被弹出去一样。
    const eased = t * t;
    TEMP.lerpVectors(bullet.from, bullet.to, eased);
    if (bullet.arc) {
      TEMP.addScaledVector(bullet.arcDir, Math.sin(Math.PI * t) * bullet.arc);
      TEMP.y += Math.sin(Math.PI * t) * Math.abs(bullet.arc) * 0.4;
    }
    const screen = this._project(TEMP);
    if (screen.behind) {
      bullet.el.style.opacity = '0';
      return;
    }

    bullet.angle += (bullet.heading - bullet.angle) * 0.3;

    // 越飞越大（漫画透视：它是冲着你甩过来的），落地前再张一下。
    const scale = (this.reducedMotion ? 1 : 0.7 + easeOutCubic(Math.min(1, t * 1.15)) * 0.45) * (1 + t * 0.06);

    bullet.el.style.transform = `translate3d(${screen.x.toFixed(2)}px, ${screen.y.toFixed(2)}px, 0)`;
    bullet.inner.style.setProperty('--s', scale.toFixed(3));
    bullet.inner.style.setProperty('--r', `${bullet.angle.toFixed(2)}deg`);
    bullet.trail.style.setProperty('--trail', (0.35 + t * 0.65).toFixed(2));
    bullet.el.style.opacity = t < 0.08 ? String(t / 0.08) : '1';
  }

  _clearBullets() {
    this.bullets.forEach((bullet) => bullet.el.remove());
    this.bullets.length = 0;
    this.badges?.forEach((badge) => badge.el.remove());
    this.badges?.splice(0);
    this.shards?.forEach((shard) => shard.el.remove());
    this.shards?.splice(0);
  }

  _hit(bullet) {
    const prop = bullet.prop;
    const wobble = prop.wobble;

    TEMP.subVectors(prop.center, this.camera.position);
    TEMP.y = 0;
    if (TEMP.lengthSq() < 1e-5) TEMP.set(0, 0, -1);
    TEMP.normalize();
    // 顶端朝“被推的方向”倒：axis = UP × pushDir。
    wobble.axis.copy(UP).cross(TEMP).normalize();
    wobble.amp = clamp(0.016 / Math.max(0.1, prop.size.y), 0.018, 0.045) * (0.8 + prop.strike * 0.3);
    wobble.t = 0;
    // 底座半对角线：倾斜时抬升这么多，保证底边缘不会切进木板。
    prop.baseRadius = 0.5 * Math.hypot(prop.size.x, prop.size.z);

    this.audio?.strike({
      note: prop.note,
      material: prop.material,
      gain: 0.85 + prop.strike * 0.35,
      pan: this._panFor(prop),
    });

    this._spawnImpact(prop);
    this._spawnBadge(prop, bullet);
    this._spawnShards(prop);
    this.rig?.kick?.(0.012 + prop.strike * 0.01);
    this._flashKey(prop, 340);
    this._setCaption(prop);

    // 弹幕本体：在命中点「炸开」并消失。
    if (bullet.inner) {
      bullet.el.classList.add('is-hit');
      bullet.inner.style.setProperty('--s', '0.08');
    }
  }

  _spawnImpact(prop) {
    const slot = this.impactPool[this.impactCursor % this.impactPool.length];
    this.impactCursor += 1;
    slot.t = 0;
    slot.active = true;
    slot.tint.set(prop.tint);
    slot.ring.position.copy(prop.hitPoint);
    slot.glow.position.copy(prop.hitPoint);
    slot.burst.position.copy(prop.hitPoint);
    slot.burst.material.rotation = Math.random() * Math.PI * 2;
    slot.ring.material.color.copy(slot.tint).lerp(new THREE.Color('#fff6e6'), 0.55);
    slot.glow.material.color.copy(slot.tint).lerp(new THREE.Color('#ffe6bd'), 0.4);
    slot.ring.material.opacity = 0.95;
    slot.glow.material.opacity = 0.65;
    slot.burst.material.opacity = 1;
    slot.ring.visible = true;
    slot.glow.visible = true;
    slot.burst.visible = true;
  }

  /** 命中点上的「砰」：一块带键位的圆牌，跟着缩一下再淡掉。 */
  _spawnBadge(prop, bullet) {
    const screen = this._project(prop.hitPoint);
    if (screen.behind) return;
    const el = document.createElement('div');
    el.className = 'shelf-badge';
    el.style.transform = `translate3d(${screen.x.toFixed(1)}px, ${(screen.y - 30).toFixed(1)}px, 0)`;
    el.style.setProperty('--r', `${(Math.random() * 18 - 9).toFixed(1)}deg`);
    const cap = document.createElement('span');
    cap.className = 'shelf-badge__cap';
    cap.textContent = prop.key;
    el.append(cap);
    this.barrageLayer.append(el);
    this.badges.push({ el });
    window.setTimeout(() => {
      el.remove();
      const index = this.badges.findIndex((badge) => badge.el === el);
      if (index >= 0) this.badges.splice(index, 1);
    }, 760);
  }

  /** 碎片：从命中点朝四周溅出去的小碎块（纯 DOM，便宜又脆）。 */
  _spawnShards(prop) {
    if (this.reducedMotion) return;
    const screen = this._project(prop.hitPoint);
    if (screen.behind) return;
    for (let i = 0; i < 6; i += 1) {
      const el = document.createElement('i');
      el.className = 'shelf-shard';
      const angle = (i / 6) * Math.PI * 2 + Math.random() * 0.7;
      const distance = 46 + Math.random() * 52;
      el.style.setProperty('--dx', `${(Math.cos(angle) * distance).toFixed(1)}px`);
      el.style.setProperty('--dy', `${(Math.sin(angle) * distance * 0.62 - 22).toFixed(1)}px`);
      el.style.setProperty('--rot', `${(Math.random() * 180 - 90).toFixed(0)}deg`);
      el.style.setProperty('--len', `${(10 + Math.random() * 16).toFixed(0)}px`);
      el.style.left = `${screen.x.toFixed(1)}px`;
      el.style.top = `${screen.y.toFixed(1)}px`;
      this.barrageLayer.append(el);
      this.shards.push({ el });
      window.setTimeout(() => {
        el.remove();
        const index = this.shards.findIndex((shard) => shard.el === el);
        if (index >= 0) this.shards.splice(index, 1);
      }, 640);
    }
  }

  _updateImpact(dt) {
    for (const slot of this.impactPool) {
      if (!slot.active) continue;
      slot.t += dt / 0.44;
      if (slot.t >= 1) {
        slot.active = false;
        slot.ring.visible = false;
        slot.glow.visible = false;
        slot.burst.visible = false;
        continue;
      }
      const k = slot.t;
      const ringScale = THREE.MathUtils.lerp(0.06, 0.34, Math.pow(k, 0.6));
      slot.ring.scale.setScalar(ringScale);
      slot.ring.material.opacity = 0.95 * Math.pow(1 - k, 1.7);
      const glowScale = THREE.MathUtils.lerp(0.09, 0.4, Math.pow(k, 0.5));
      slot.glow.scale.setScalar(glowScale);
      slot.glow.material.opacity = 0.6 * Math.pow(1 - k, 2.2);
      // 星芒：先极快地撑开，再缩着淡掉。
      const pop = k < 0.22 ? easeOutCubic(k / 0.22) : 1;
      const burstScale = THREE.MathUtils.lerp(0.09, 0.7, pop) * (1 - 0.16 * Math.max(0, k - 0.22));
      slot.burst.scale.setScalar(burstScale);
      slot.burst.material.opacity = k < 0.22 ? 1 : Math.max(0, 1 - (k - 0.22) / 0.55);
    }
  }

  _updateWobble(dt) {
    for (const prop of this.props) {
      const wobble = prop.wobble;
      if (wobble.t >= wobble.duration) {
        if (prop.pivot.quaternion.w !== 1 || prop.pivot.quaternion.x || prop.pivot.quaternion.y || prop.pivot.quaternion.z) {
          prop.pivot.quaternion.identity();
          prop.pivot.position.y = prop.baseY;
        }
        continue;
      }
      wobble.t = Math.min(wobble.duration, wobble.t + dt);
      const k = wobble.t / wobble.duration;
      const angle = wobble.amp * Math.exp(-3.1 * k) * Math.sin(k * Math.PI * 2 * wobble.freq);
      prop.pivot.quaternion.setFromAxisAngle(wobble.axis, angle);
      // 倾斜时把器物整体抬一点点，保证底座不会切进木板里。
      prop.pivot.position.y = prop.baseY + Math.abs(Math.sin(angle)) * (prop.baseRadius ?? prop.size.x * 0.5);
    }
  }

  _updateHoverScale(dt) {
    const damp = 1 - Math.exp(-9 * dt);
    for (const prop of this.props) {
      const target = prop.index === this.hoverIndex ? 1.035 : 1;
      if (Math.abs(prop.hoverScale - target) < 0.0005) continue;
      prop.hoverScale += (target - prop.hoverScale) * damp;
      prop.pivot.scale.setScalar(prop.hoverScale);
    }
  }

  /* ── 悬停 / 点击 ─────────────────────────────────────────────────── */

  setPointer(ndcX, ndcY) {
    this.pointer.set(ndcX, ndcY);
  }

  _pickProp() {
    if (!this.propHitboxes?.length) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.propHitboxes, false);
    if (!hits.length) return null;
    const index = hits[0].object.userData.propIndex;
    return this.props[index] ?? null;
  }

  updateHover() {
    if (!this.active) return null;
    const prop = this._pickProp();
    this._setHoverProp(prop);
    return prop;
  }

  _setHoverProp(prop) {
    const index = prop ? prop.index : -1;
    if (index === this.hoverIndex) return;
    this.hoverIndex = index;
    this.onHover(index, prop);
    if (prop) this._setCaption(prop);
  }

  strikeAtPointer() {
    const prop = this._pickProp();
    if (prop) this._strike(prop, { source: 'pointer' });
    return Boolean(prop);
  }

  pickRegion() {
    if (!this.regionHitbox) return false;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.intersectObject(this.regionHitbox, false).length > 0;
  }

  /* ── 键盘 ────────────────────────────────────────────────────────── */

  handleKey(event) {
    if (!this.active) return false;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.exit();
      return true;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return false;

    let index = SHELF_KEYMAP[event.code];
    if (index == null) {
      const key = String(event.key ?? '').toLowerCase();
      index = this.props.findIndex((prop) => prop.key.toLowerCase() === key);
    }
    if (index == null || index < 0) return false;

    event.preventDefault();
    if (event.repeat) return true;

    const prop = this.props[index];
    if (!prop) return false;
    this.audio?.resume();
    this._strike(prop, { source: 'key' });
    return true;
  }

  /* ── 面板细节 ────────────────────────────────────────────────────── */

  _setCaption(prop) {
    if (!this.captionEl) return;
    if (!prop) {
      this.captionEl.textContent = '按键盘弹奏 · 也可以用鼠标点瓶罐 · 弹幕偶尔会砸偏';
      this.captionEl.removeAttribute('data-tone');
      return;
    }
    const deck = prop.deck === 'upper' ? '上层' : '下层';
    const parts = [
      prop.id,
      `${deck} · ${prop.name}`,
      prop.en,
      `${noteName(prop.note)} · ${Math.round(prop.freq)}Hz`,
    ];
    this.captionEl.textContent = parts.join('  ·  ');
    this.captionEl.dataset.tone = prop.material;
    this.captionEl.style.setProperty('--tint', prop.tint);
  }

  _flashKey(prop, ms = 240) {
    const el = prop?.keyEl;
    if (!el) return;
    el.classList.add('is-hot');
    window.clearTimeout(prop._hotTimer);
    prop._hotTimer = window.setTimeout(() => el.classList.remove('is-hot'), ms);
  }

  _toggleMute() {
    const muted = !this.audio.isMuted();
    this.audio.setMuted(muted);
    this._renderSound();
    try {
      window.localStorage.setItem('uc-shelf-muted', muted ? '1' : '0');
    } catch {
      /* private mode */
    }
  }

  _renderSound() {
    if (!this.soundEl) return;
    const muted = this.audio?.isMuted() ?? false;
    this.soundEl.setAttribute('aria-pressed', muted ? 'true' : 'false');
    this.soundEl.dataset.off = muted ? 'true' : 'false';
    this.soundEl.innerHTML = muted
      ? '<span aria-hidden="true">♪</span> 声音 关'
      : '<span aria-hidden="true">♪</span> 声音 开';
  }

  _restoreMuted() {
    try {
      if (window.localStorage.getItem('uc-shelf-muted') === '1') this.audio?.setMuted(true);
    } catch {
      /* private mode */
    }
    this._renderSound();
  }

  /* ── 每帧 ────────────────────────────────────────────────────────── */

  update(dt) {
    if (!this.ready) return;

    if (this.bullets.length) {
      const now = performance.now();
      for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
        const bullet = this.bullets[i];
        const t = (now - bullet.startedAt) / (bullet.duration * 1000);
        if (t >= 1) {
          if (!bullet.done) {
            bullet.done = true;
            this._hit(bullet);
            bullet.el.classList.add('is-hit');
            window.setTimeout(() => bullet.el.remove(), 260);
          }
          this.bullets.splice(i, 1);
          continue;
        }
        this._placeBullet(bullet, t);
      }
    }

    this._updateWobble(dt);
    this._updateHoverScale(dt);
    this._updateImpact(dt);
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    if (!this.ready) return;
    if (this.active) this._applyPose(this.reducedMotion ? 0.15 : 0.5);
  }

  dispose() {
    this._clearBullets();
    this.panel?.remove();
    this.barrageLayer?.remove();
    this.audio?.dispose();
    this.impactPool?.forEach((slot) => {
      slot.ring.material.dispose();
      slot.glow.material.dispose();
      slot.burst.material.dispose();
    });
    this.fxTextures?.forEach((texture) => texture.dispose());
    this.scene.remove(this.fxGroup);
    this.scene.remove(this.hitGroup);
    // 几何体与材质属于 glTF 场景本身，这里只把转轴拆掉，不做 dispose。
    this.props.forEach((prop) => this.scene.remove(prop.pivot));
    this.props = [];
    this.ready = false;
  }
}
