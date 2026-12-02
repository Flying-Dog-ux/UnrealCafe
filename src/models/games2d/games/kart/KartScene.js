/**
 * 蛋壳卡丁车 · 场景
 *
 * 一条向右无限延伸的沙丘赛道。W/S 油门与刹车，A/D 控制车身方向
 * （在地面是压车头 / 抬车头，在空中就是翻腾），空格跳跃。
 * 三个检查点、一个终点、无数杯咖啡豆；跑完还有下一关。
 */

import { Scene } from '../../PaintingGameTo2D.js';
import { clamp, damp, angleDelta, TAU, formatTime } from '../../utils.js';
import { keyLabel } from '../../keymap.js';
import { createStage } from './track.js';
import * as art from './art.js';
import worldUrl from '../../assets/world-sunset.svg?url';
import kartBodyUrl from '../../assets/kart-body.svg?url';

const DESIGN_WIDTH = 720;
const DESIGN_HEIGHT = 960;

const ACCEL = 760;
const BRAKE = 1320;
const MAX_SPEED = 590;
const MAX_REVERSE = 185;
const GRAVITY = 1780;
const JUMP_V = 660;
const ROT_SPEED = 3.15;
const COYOTE = 0.12;
const JUMP_BUFFER = 0.14;
const START_X = 170; // fallback; the real start is chosen per-stage on flat ground
const KART_HALF_WIDTH = 58;
const KART_HEIGHT = 124;

export class KartScene extends Scene {
  constructor({ host = null } = {}) {
    super();
    this.name = 'kart';
    this.designWidth = DESIGN_WIDTH;
    this.designHeight = DESIGN_HEIGHT;
    this.host = host;
    this.images = {};

    this.stage = 1;
    this.track = createStage(1, { baseY: DESIGN_HEIGHT * 0.69 });
    this.score = 0;
    this.stageStartScore = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.flips = 0;
    this.crashes = 0;
    this.checkpointsPassed = 0;
    this.startX = this.track.startX ?? START_X;
    this.lastCheckpointX = this.startX;
    this.raceTime = 0;
    this.totalTime = 0;
    this.countdown = 3.2;
    this.goFlash = 0;
    this.state = 'idle';
    this.crashTimer = 0;
    this.finishDelay = 0;
    this.reported = false;
    this.shake = 0;
    this.camX = 0;
    this.trail = [];
    this.trailTimer = 0;
    this.particles = [];
    this.floaters = [];
    this.banner = null;
    this.controlHint = '';
    this.best = null;
    this.engine = null;

    this.kart = this._makeKart();
  }

  /* ── 生命周期 ──────────────────────────────────────────────────────── */

  async preload(engine) {
    this.engine = engine;
    this.images = await engine.loadImages({ world: worldUrl, kart: kartBodyUrl });
    return this;
  }

  enter(engine) {
    this.engine = engine;
    this.designWidth = engine.designWidth;
    this.designHeight = engine.designHeight;
    this.refreshControlHint(engine);
    this.startStage(1, { resetScore: true });
  }

  exit() {
    this.particles.length = 0;
    this.floaters.length = 0;
    this.trail.length = 0;
  }

  resize() {}

  refreshControlHint(engine = this.engine) {
    if (!engine) return;
    const label = (action) => engine.input.codesFor(action).map(keyLabel).join('/') || '—';
    this.controlHint = `${label('throttle')} 油门 · ${label('brake')} 刹车 · ${label('leanBack')} / ${label('leanForward')} 车身 · ${label('jump')} 跳跃`;
  }

  /* ── 关卡 ──────────────────────────────────────────────────────────── */

  startStage(stage = 1, { resetScore = false, keepScore = null } = {}) {
    const nextStage = Math.max(1, Math.floor(stage));
    this.stage = nextStage;
    this.track = createStage(nextStage, { reducedMotion: false, baseY: this.designHeight * 0.69 });
    if (resetScore) this.score = 0;
    if (keepScore != null) this.score = keepScore;
    this.stageStartScore = this.score;

    this.camX = 0;
    this.startX = this.track.startX ?? START_X;
    this.raceTime = 0;
    this.totalTime += 0;
    this.countdown = 3.15;
    this.goFlash = 0;
    this.state = 'countdown';
    this.crashTimer = 0;
    this.finishDelay = 0;
    this.reported = false;
    this.shake = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.flips = 0;
    this.crashes = 0;
    this.checkpointsPassed = 0;
    this.lastCheckpointX = this.startX;
    this.banner = null;
    this.particles.length = 0;
    this.floaters.length = 0;
    this.trail.length = 0;
    this.trailTimer = 0;
    this.kart = this._makeKart();
    this.refreshControlHint();
  }

  restartStage() {
    this.startStage(this.stage, { keepScore: this.stageStartScore });
  }

  startNextStage() {
    this.startStage(this.stage + 1, { keepScore: this.score });
  }

  _makeKart() {
    const x = this.track.startX ?? START_X;
    const ground = this.track.terrainY(x);
    const slope = this.track.slopeAt(x);
    return {
      x,
      y: ground,
      groundY: ground,
      vx: 0,
      vy: 0,
      angle: Math.atan(slope),
      wheelSpin: 0,
      grounded: true,
      coyote: COYOTE,
      jumpBuffer: 0,
      airRotation: 0,
      airTime: 0,
      invuln: 1,
      squash: 0,
      lastGround: ground,
    };
  }

  /* ── 更新 ──────────────────────────────────────────────────────────── */

  update(dt, engine) {
    this._updateEffects(dt);

    if (this.state === 'countdown') {
      this.countdown -= dt;
      this._settleOnGround();
      this._updateCamera(dt);
      if (this.countdown <= 0) {
        this.state = 'race';
        this.goFlash = 0.7;
      }
      return;
    }

    if (this.state === 'crashed') {
      this.crashTimer -= dt;
      this.shake = Math.max(0, this.shake - dt * 22);
      this._updateCamera(dt);
      if (this.crashTimer <= 0) this._respawn();
      return;
    }

    if (this.state === 'finish') {
      this._coast(dt);
      this.finishDelay -= dt;
      this.raceTime += dt;
      this._updateCamera(dt);
      if (this.finishDelay <= 0 && !this.reported) {
        this.reported = true;
        this._reportFinish(engine);
      }
      return;
    }

    if (this.state !== 'race') return;

    const input = engine.input;
    if (input.pressed('restart')) {
      this.restartStage();
      return;
    }

    this.raceTime += dt;
    this.goFlash = Math.max(0, this.goFlash - dt);
    this.shake = Math.max(0, this.shake - dt * 22);
    this.kart.invuln = Math.max(0, this.kart.invuln - dt);
    this.kart.squash *= Math.exp(-8 * dt);
    this.kart.lastGround = this.kart.groundY;

    this._drive(dt, input);
    this._collectCoins();
    this._hitBottles();
    this._checkProgress(engine);
    this._updateTrail(dt);
    this._emitDust(dt, input);
    this._updateCamera(dt);
  }

  _settleOnGround() {
    this.kart.groundY = this.track.terrainY(this.kart.x);
    this.kart.y = this.kart.groundY;
    this.kart.angle = Math.atan(this.track.slopeAt(this.kart.x));
    this.kart.grounded = true;
  }

  _drive(dt, input) {
    const kart = this.kart;
    const throttle = input.isDown('throttle');
    const brake = input.isDown('brake');
    const steer = input.axis('leanBack', 'leanForward');

    if (input.pressed('jump')) kart.jumpBuffer = JUMP_BUFFER;
    kart.jumpBuffer = Math.max(0, kart.jumpBuffer - dt);
    kart.coyote = Math.max(0, kart.coyote - dt);

    const slope = this.track.slopeAt(kart.x);
    const angle = Math.atan(slope);
    const maxSpeed = MAX_SPEED * this.track.speedScale;
    const parking = !throttle && !brake && Math.abs(kart.vx) < 26;

    if (kart.grounded) {
      if (throttle) kart.vx += ACCEL * dt;
      if (brake) {
        if (kart.vx > 18) kart.vx -= BRAKE * dt;
        else kart.vx -= ACCEL * 0.5 * dt;
      }
      if (!throttle && !brake) kart.vx -= kart.vx * 1.35 * dt;
      // 上坡减速、下坡加速：这是坡道的手感来源。
      // 停住时拉手刹，避免起跑线上一松手就往后溜。
      if (!parking) kart.vx += GRAVITY * Math.sin(angle) * 0.32 * dt;
      else kart.vx = 0;
    } else {
      if (throttle) kart.vx += ACCEL * 0.22 * dt;
      if (brake) kart.vx -= BRAKE * 0.16 * dt;
      kart.vx -= kart.vx * 0.12 * dt;
      kart.angle += steer * ROT_SPEED * dt;
      kart.airRotation += steer * ROT_SPEED * dt;
      kart.airTime += dt;
    }

    kart.vx = clamp(kart.vx, -MAX_REVERSE, maxSpeed);
    if (Math.abs(kart.vx) < 0.7 && !throttle && !brake) kart.vx = 0;

    // 起跳：有一点点土狼时间，手感更宽容
    if (kart.jumpBuffer > 0 && (kart.grounded || kart.coyote > 0)) {
      kart.vy = -JUMP_V - Math.min(90, Math.abs(kart.vx) * 0.12);
      kart.grounded = false;
      kart.coyote = 0;
      kart.jumpBuffer = 0;
      kart.airRotation = 0;
      kart.airTime = 0;
      this._jumpDust();
    }

    // 水平移动
    kart.x += kart.vx * dt;
    if (kart.x < 24) {
      kart.x = 24;
      kart.vx = Math.max(0, kart.vx);
    }

    const wasGrounded = kart.grounded;
    kart.groundY = this.track.terrainY(kart.x);

    // 垂直：一直受重力，落地时贴地
    kart.vy += GRAVITY * dt;
    kart.y += kart.vy * dt;

    if (kart.y >= kart.groundY) {
      const impact = kart.vy;
      kart.y = kart.groundY;
      kart.vy = 0;
      if (!wasGrounded) this._land(impact);
      kart.grounded = true;
      kart.coyote = COYOTE;
    } else {
      kart.grounded = false;
      if (wasGrounded) {
        // 刚离开地面：如果是在上坡尽头起飞，把爬坡的垂直速度带上去
        const launchSlope = this.track.slopeAt(kart.x - kart.vx * dt * 0.5);
        if (launchSlope < -0.06 && Math.abs(kart.vx) > 90) {
          kart.vy = Math.min(kart.vy, kart.vx * launchSlope * 0.85);
        }
        kart.airRotation = 0;
        kart.airTime = 0;
      }
    }

    if (kart.grounded) {
      const groundAngle = Math.atan(this.track.slopeAt(kart.x));
      const lean = steer * 0.13;
      kart.angle = damp(kart.angle, groundAngle + lean, 13, dt);
      kart.airRotation = 0;
      kart.airTime = 0;
    }

    kart.wheelSpin += (kart.vx * dt) / 33;
    if (kart.wheelSpin > TAU * 1000) kart.wheelSpin -= TAU * 1000;
  }

  _coast(dt) {
    const kart = this.kart;
    kart.vx -= kart.vx * 2.2 * dt;
    kart.x += kart.vx * dt;
    kart.groundY = this.track.terrainY(kart.x);
    kart.vy += GRAVITY * dt;
    kart.y += kart.vy * dt;
    if (kart.y >= kart.groundY) {
      kart.y = kart.groundY;
      kart.vy = 0;
      kart.grounded = true;
    }
    kart.wheelSpin += (kart.vx * dt) / 33;
    kart.angle = damp(kart.angle, Math.atan(this.track.slopeAt(kart.x)), 10, dt);
    kart.squash *= Math.exp(-8 * dt);
    if (this.state === 'finish') {
      this._emitDust(dt, { isDown: () => false });
    }
  }

  _land(impact) {
    const kart = this.kart;
    const groundAngle = Math.atan(this.track.slopeAt(kart.x));
    const difference = Math.abs(angleDelta(kart.angle, groundAngle));

    if (difference > 1.12 && impact > 160) {
      this._crash();
      return;
    }

    const fullFlips = Math.floor(Math.abs(kart.airRotation) / (TAU * 0.82));
    if (fullFlips > 0 && impact > 90) {
      this.flips += fullFlips;
      const points = 130 * fullFlips;
      this.score += points;
      this._floater(`+${points}`, kart.x, kart.y - 160, '#f3d391', '700 26px "Cormorant Garamond", Georgia, serif');
      this._burst(kart.x, kart.y - 20, 16, ['#f3d391', '#f8eccf', '#d8ab5c'], 160);
      this.shake = Math.max(this.shake, 4);
    }

    kart.squash = clamp(Math.abs(impact) / 900, 0.08, 0.4);
    kart.angle = groundAngle;
    kart.airRotation = 0;
    kart.airTime = 0;
    this._landDust(impact);
  }

  _crash() {
    if (this.state !== 'race') return;
    this.state = 'crashed';
    this.crashTimer = 1.15;
    this.crashes += 1;
    this.combo = 0;
    this.shake = 16;
    this.kart.vx = 0;
    this.kart.vy = 0;
    this.kart.angle += (Math.random() - 0.5) * 0.6;
    this._burst(this.kart.x, this.kart.y - 40, 26, ['#f8eccf', '#d8ab5c', '#b46b5e', '#9fb9b0'], 260);
    this._floater('翻车了', this.kart.x, this.kart.y - 170, '#f2b5a0', '700 24px "Songti SC", "SimSun", serif');
  }

  _respawn() {
    const x = Math.max(this.startX + 20, this.lastCheckpointX - 150);
    const ground = this.track.terrainY(x);
    this.kart = {
      ...this._makeKart(),
      x,
      y: ground,
      groundY: ground,
      angle: Math.atan(this.track.slopeAt(x)),
    };
    this.state = 'race';
    this.camX = Math.max(0, x - this.designWidth * 0.34);
    this._burst(x, ground - 30, 18, ['#f8eccf', '#d8ab5c'], 160);
  }

  _checkProgress(engine) {
    for (const checkpoint of this.track.checkpoints) {
      if (checkpoint.passed) continue;
      if (this.kart.x >= checkpoint.x) {
        checkpoint.passed = true;
        this.checkpointsPassed += 1;
        this.lastCheckpointX = checkpoint.x;
        this.score += 150;
        this.banner = {
          text: `CHECKPOINT ${String(checkpoint.index).padStart(2, '0')} / 03`,
          life: 2.4,
          maxLife: 2.4,
          color: '#f3d391',
        };
        this.shake = Math.max(this.shake, 3);
        this._burst(checkpoint.x, this.track.terrainY(checkpoint.x) - 120, 20, ['#f3d391', '#f8eccf', '#9fb9b0'], 200);
      }
    }

    if (this.kart.x >= this.track.finishX && this.state === 'race') {
      this.state = 'finish';
      this.finishDelay = 1.25;
      this.score += 500;
      this.banner = null;
      this.shake = 6;
      this._burst(this.track.finishX, this.track.terrainY(this.track.finishX) - 80, 34, ['#f3d391', '#f8eccf', '#d8ab5c', '#b46b5e'], 300);
    }
  }

  _reportFinish(engine) {
    let best = null;
    try {
      const stored = window.localStorage.getItem('uc.kart.best.v1');
      if (stored) best = JSON.parse(stored);
    } catch {
      /* ignore */
    }
    const time = this.raceTime;
    const isBest = !best || time < best.time;
    if (isBest) {
      try {
        window.localStorage.setItem('uc.kart.best.v1', JSON.stringify({ time, stage: this.stage, score: this.score }));
      } catch {
        /* ignore */
      }
    }

    const detail = {
      game: 'kart',
      stage: this.stage,
      time,
      timeLabel: formatTime(time),
      score: this.score,
      stageScore: this.score - this.stageStartScore,
      distance: Math.round((this.kart.x - this.startX) / 10),
      flips: this.flips,
      crashes: this.crashes,
      checkpoints: this.checkpointsPassed,
      bestCombo: this.bestCombo,
      isBest,
      bestTime: best?.time ?? null,
      hasNext: true,
    };
    engine.events?.dispatchEvent(new CustomEvent('game:stage-clear', { detail }));
  }

  /* ── 碰撞 / 道具 ───────────────────────────────────────────────────── */

  _collectCoins() {
    const kart = this.kart;
    const centerY = kart.y - 78;
    for (const coin of this.track.coins) {
      if (coin.taken) continue;
      if (Math.abs(coin.x - kart.x) > 58) continue;
      if (Math.hypot(coin.x - kart.x, coin.y - centerY) > 56) continue;
      coin.taken = true;
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      const value = this.track.coinValue + Math.min(80, this.combo * 4);
      this.score += value;
      this._floater(`+${value}`, coin.x, coin.y - 10, '#f3d391', '700 20px "Cormorant Garamond", Georgia, serif');
      this._burst(coin.x, coin.y, 7, ['#ffe8a6', '#e7b34f', '#f8eccf'], 120, 'spark');
    }
  }

  _hitBottles() {
    const kart = this.kart;
    if (kart.invuln > 0) return;
    const left = kart.x - KART_HALF_WIDTH;
    const right = kart.x + KART_HALF_WIDTH;
    const top = kart.y - KART_HEIGHT;
    const bottom = kart.y - 4;

    for (const bottle of this.track.bottles) {
      if (bottle.hit) continue;
      const bottleLeft = bottle.x - 16;
      const bottleRight = bottle.x + 16;
      const bottleTop = bottle.y - 58;
      const bottleBottom = bottle.y - 2;
      if (right < bottleLeft || left > bottleRight || bottom < bottleTop || top > bottleBottom) continue;

      bottle.hit = true;
      kart.invuln = 0.9;
      kart.vx *= 0.46;
      kart.squash = 0.25;
      this.combo = 0;
      this.score = Math.max(0, this.score - 15);
      this.shake = 9;
      this._floater('叮！', bottle.x, bottle.y - 80, '#f2b5a0', '700 22px "Songti SC", "SimSun", serif');
      this._burst(bottle.x, bottle.y - 30, 18, ['#81be9e', '#f8eccf', '#cfe4d5'], 220, 'spark');
    }
  }

  /* ── 相机 / 轨迹 ───────────────────────────────────────────────────── */

  _updateCamera(dt) {
    const target = Math.max(0, this.kart.x - this.designWidth * 0.34);
    this.camX = damp(this.camX, target, 7.2, dt);
    if (this.camX < 0.5) this.camX = 0;
  }

  _updateTrail(dt) {
    this.trailTimer -= dt;
    if (this.kart.grounded && Math.abs(this.kart.vx) > 50 && this.trailTimer <= 0) {
      this.trail.push({ x: this.kart.x, y: this.kart.groundY });
      if (this.trail.length > 100) this.trail.shift();
      this.trailTimer = 0.05;
    }
  }

  /* ── 粒子 / 特效 ───────────────────────────────────────────────────── */

  _particle(x, y, vx, vy, life, size, color, shape = 'dot') {
    if (this.particles.length > 220) this.particles.shift();
    this.particles.push({
      x,
      y,
      vx,
      vy,
      life,
      maxLife: life,
      size,
      color,
      shape,
      rotation: Math.random() * TAU,
      gravity: shape === 'spark' ? 620 : 140,
    });
  }

  _burst(x, y, count, colors, speed, shape = 'dot') {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU;
      const velocity = speed * (0.3 + Math.random() * 0.8);
      this._particle(
        x,
        y,
        Math.cos(angle) * velocity,
        Math.sin(angle) * velocity - 60,
        0.5 + Math.random() * 0.6,
        2 + Math.random() * 3.5,
        colors[Math.floor(Math.random() * colors.length)],
        shape,
      );
    }
  }

  _landDust(impact) {
    const strength = clamp(Math.abs(impact) / 700, 0.15, 1);
    for (let i = 0; i < 8 + strength * 10; i += 1) {
      this._particle(
        this.kart.x + (Math.random() - 0.5) * 70,
        this.kart.groundY - 2,
        -this.kart.vx * 0.16 + (Math.random() - 0.5) * 90,
        -20 - Math.random() * 70,
        0.35 + Math.random() * 0.4,
        2 + Math.random() * 4,
        'rgba(216, 184, 133, .7)',
      );
    }
  }

  _jumpDust() {
    for (let i = 0; i < 12; i += 1) {
      this._particle(
        this.kart.x + (Math.random() - 0.5) * 50,
        this.kart.groundY - 4,
        (Math.random() - 0.65) * 150,
        -30 - Math.random() * 90,
        0.3 + Math.random() * 0.3,
        2 + Math.random() * 4,
        'rgba(226, 197, 148, .8)',
      );
    }
  }

  _emitDust(dt, input) {
    const kart = this.kart;
    if (!kart.grounded || Math.abs(kart.vx) < 70) return;
    if (Math.random() > Math.abs(kart.vx) / 520) return;
    const back = kart.x - Math.sign(kart.vx) * 62;
    this._particle(
      back,
      kart.groundY - 3,
      -Math.sign(kart.vx) * (20 + Math.random() * 40),
      -10 - Math.random() * 30,
      0.28 + Math.random() * 0.3,
      2 + Math.random() * 4,
      'rgba(214, 181, 129, .6)',
    );
  }

  _floater(text, x, y, color = '#f3d391', font = null) {
    this.floaters.push({ text, x, y, color, font, life: 1.25, maxLife: 1.25 });
    if (this.floaters.length > 18) this.floaters.shift();
  }

  _updateEffects(dt) {
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += (particle.gravity ?? 140) * dt;
      particle.rotation += dt * 3;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);

    for (const floater of this.floaters) {
      floater.life -= dt;
    }
    this.floaters = this.floaters.filter((floater) => floater.life > 0);

    if (this.banner) {
      this.banner.life -= dt;
      if (this.banner.life <= 0) this.banner = null;
    }
  }

  /* ── 渲染 ──────────────────────────────────────────────────────────── */

  render(ctx, engine) {
    const width = this.designWidth;
    const height = this.designHeight;
    const time = this.raceTime + this.stage * 10;

    ctx.save();
    if (this.shake > 0.1) {
      const amount = this.shake;
      ctx.translate((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
    }

    art.drawWorldBackdrop(ctx, this.images.world, this.camX, width, height);
    art.drawParallaxHills(ctx, this.camX, width, height, time);
    art.drawTerrain(ctx, this.track, this.camX, width, height, time);
    art.drawMarkers(ctx, this.track, this.camX, width, time);
    art.drawCheckpointGates(ctx, this.track, this.camX, width, time);
    art.drawFinishGate(ctx, this.track, this.camX, width, time);
    art.drawCoins(ctx, this.track, this.camX, width, time);

    for (const bottle of this.track.bottles) {
      if (bottle.x - this.camX < -50 || bottle.x - this.camX > width + 50) continue;
      art.drawBottle(ctx, bottle, this.camX, time);
    }

    art.drawTrail(ctx, this.trail, this.camX);
    art.drawKart(ctx, this.images.kart, this.kart, this.camX, time);
    art.drawParticles(ctx, this.particles, this.camX);
    art.drawFloaters(ctx, this.floaters, this.camX);
    art.drawSpeedFx(ctx, this.kart, width, height, time);

    ctx.restore();

    art.drawVignette(ctx, width, height);
    art.drawHud(ctx, this);
  }
}
