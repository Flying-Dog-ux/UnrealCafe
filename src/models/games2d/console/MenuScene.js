/**
 * 无风之地 · 卡带架（画中选单）
 *
 * 全部画在挂画自己的 canvas 上——不是 DOM 弹窗，也不占用画框外的像素。
 * 六盘黄色的「TV. GAME CARTRIDGE」排在架子上，方向键换卡，Enter 插入。
 * 画框比例由 3D 挂画本身决定，这里只负责把卡带和说明画进去。
 */

import { Scene } from '../PaintingGameTo2D.js';
import { clamp, TAU } from '../utils.js';
import paintingArtUrl from '../assets/painting-sunset.svg?url';

const CREAM = '#f7ecd6';
const BRASS = '#d8ab5c';
const BRASS_BRIGHT = '#f3d391';
const MUTED = 'rgba(247, 236, 214, .56)';
const FAINT = 'rgba(247, 236, 214, .3)';

const SERIF = '"Cormorant Garamond", "Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif';
const MONO = '"SFMono-Regular", "Cascadia Mono", "Consolas", "Liberation Mono", monospace';
const font = (size, weight = 400, family = SERIF) => `${weight} ${size}px ${family}`;

function spaced(ctx, text, x, y, spacing = 0) {
  ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function roundRect(ctx, x, y, w, h, r = 4) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}

export class ArcadeMenuScene extends Scene {
  constructor({ games = [], getKeymap = () => null, reducedMotion = false } = {}) {
    super();
    this.name = 'arcade-menu';
    this.games = games;
    this.getKeymap = getKeymap;
    this.reducedMotion = reducedMotion;
    this.selectedIndex = 0;
    this.selectedAt = 0;
    this.time = 0;
    this.boot = 0;
    this.pulse = 0;
    this.loadingTitle = '';
    this.art = null;
    this.scanPattern = null;
  }

  async preload(engine) {
    try {
      this.art = await engine.loadImage(paintingArtUrl);
    } catch (error) {
      console.warn('[arcade] painting menu background missing', error);
    }
    return this;
  }

  enter(engine) {
    this.engine = engine;
    this.boot = 0;
    this.pulse = 0;
    this.time = 0;
    this.selectedAt = 0;
  }

  setSelected(index) {
    const next = clamp(index, 0, Math.max(0, this.games.length - 1));
    if (next !== this.selectedIndex) this.selectedAt = this.time;
    this.selectedIndex = next;
    this.pulse = 1;
  }

  setLoading(title = '') {
    this.loadingTitle = title;
  }

  update(dt) {
    this.time += dt;
    this.boot += dt;
    this.pulse = Math.max(0, this.pulse - dt * 1.6);
  }

  /* ────────────────────────────────────────────────────────────────────────
     画面
     ──────────────────────────────────────────────────────────────────────── */

  render(ctx, engine) {
    const w = engine.designWidth;
    const h = engine.designHeight;
    const layout = this._layout(w, h);

    this._drawBackground(ctx, w, h, layout);
    this._drawShelf(ctx, layout);

    const alpha = this.reducedMotion ? 1 : clamp(this.boot / 0.6, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    this._drawHeader(ctx, w, h, layout);
    this._drawCarts(ctx, layout);
    this._drawDetail(ctx, w, h, layout);
    this._drawFooter(ctx, w, h, layout);
    ctx.restore();

    this._drawBootSweep(ctx, w, h);
    this._drawLoading(ctx, w, h, layout);
  }

  _layout(w, h) {
    const margin = Math.round(w * 0.06);
    const gapX = Math.round(w * 0.026);
    const cols = 3;
    // 6 盘以内是 3×2；以后加到 7、8、9 盘时自动长成第三排，
    // 卡带会稍微变矮，而不是压到底部的说明上。
    const rows = Math.max(2, Math.ceil(Math.max(1, this.games.length) / cols));
    const cartW = (w - margin * 2 - gapX * 2) / cols;
    const gridTop = Math.round(h * 0.205);
    const gapY = Math.round(h * 0.022);
    const maxGridBottom = Math.round(h * 0.79);
    let cartH = Math.min(Math.round(h * 0.24), Math.round(cartW * 1.22));
    const available = maxGridBottom - gridTop;
    if (rows * cartH + gapY * (rows - 1) > available) {
      cartH = Math.max(56, (available - gapY * (rows - 1)) / rows);
    }
    const gridBottom = gridTop + cartH * rows + gapY * (rows - 1);
    const detailTop = gridBottom + Math.round(h * 0.018);
    return { margin, gapX, gapY, cols, rows, cartW, cartH, gridTop, gridBottom, detailTop };
  }

  _drawBackground(ctx, w, h, layout) {
    if (this.art) ctx.drawImage(this.art, 0, 0, w, h);
    else {
      const fallback = ctx.createLinearGradient(0, 0, 0, h);
      fallback.addColorStop(0, '#8ea8b2');
      fallback.addColorStop(0.55, '#e2cdaa');
      fallback.addColorStop(1, '#a87b50');
      ctx.fillStyle = fallback;
      ctx.fillRect(0, 0, w, h);
    }

    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(12, 8, 4, .66)');
    shade.addColorStop(0.38, 'rgba(13, 9, 5, .6)');
    shade.addColorStop(0.72, 'rgba(13, 8, 4, .72)');
    shade.addColorStop(1, 'rgba(8, 5, 2, .84)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    const halo = ctx.createRadialGradient(w * 0.5, h * 0.12, 10, w * 0.5, h * 0.24, h * 0.6);
    halo.addColorStop(0, 'rgba(255, 218, 154, .14)');
    halo.addColorStop(1, 'rgba(255, 218, 154, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    if (!this.scanPattern) {
      const line = document.createElement('canvas');
      line.width = 1;
      line.height = 3;
      const lctx = line.getContext('2d');
      lctx.fillStyle = 'rgba(255, 247, 226, .05)';
      lctx.fillRect(0, 0, 1, 1);
      this.scanPattern = ctx.createPattern(line, 'repeat');
    }
    if (this.scanPattern) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = this.scanPattern;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 内侧细金框；外面的木框 / 金框仍然来自 3D 挂画
    ctx.strokeStyle = 'rgba(232, 196, 127, .5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(w * 0.026, w * 0.026, w * 0.948, h - w * 0.052);
    ctx.strokeStyle = 'rgba(232, 196, 127, .1)';
    ctx.strokeRect(w * 0.026 + 5, w * 0.026 + 5, w * 0.948 - 10, h - w * 0.052 - 10);
  }

  /** 两排暖木搁板，卡带真的“摆”在上面。 */
  _drawShelf(ctx, layout) {
    const { margin, cartW, cartH, gridTop, gapX, gapY } = layout;
    const boardY1 = gridTop + cartH + Math.round(gapY * 0.4);
    const boardY2 = gridTop + cartH * 2 + gapY + Math.round(cartH * 0.02);
    for (const y of [boardY1, boardY2]) {
      const x = margin - Math.round(gapX * 0.45);
      const width = cartW * 3 + gapX * 2 + Math.round(gapX * 0.9);
      const board = ctx.createLinearGradient(0, y, 0, y + 16);
      board.addColorStop(0, 'rgba(122, 78, 38, .8)');
      board.addColorStop(0.45, 'rgba(86, 52, 24, .86)');
      board.addColorStop(1, 'rgba(48, 28, 13, .9)');
      ctx.fillStyle = board;
      ctx.fillRect(x, y, width, 13);
      ctx.fillStyle = 'rgba(244, 214, 164, .18)';
      ctx.fillRect(x, y, width, 1);
      ctx.fillStyle = 'rgba(12, 7, 3, .35)';
      ctx.fillRect(x, y + 13, width, 5);
    }
  }

  _drawHeader(ctx, w, h, layout) {
    const left = layout.margin;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    ctx.fillStyle = 'rgba(243, 211, 145, .72)';
    ctx.font = font(Math.round(w * 0.0155), 400, MONO);
    spaced(ctx, 'NO. 01 — CARTRIDGE LIBRARY', left, Math.round(h * 0.05), 3);

    ctx.fillStyle = CREAM;
    ctx.font = font(Math.round(w * 0.075), 400, SERIF);
    spaced(ctx, '无风之地', left, Math.round(h * 0.108), Math.round(w * 0.005));

    const rule = ctx.createLinearGradient(left, 0, left + w * 0.4, 0);
    rule.addColorStop(0, 'rgba(232, 196, 127, .82)');
    rule.addColorStop(1, 'rgba(232, 196, 127, 0)');
    ctx.fillStyle = rule;
    ctx.fillRect(left, Math.round(h * 0.12), w * 0.28, 1);

    ctx.fillStyle = 'rgba(243, 211, 145, .54)';
    ctx.font = font(Math.round(w * 0.014), 400, MONO);
    spaced(ctx, 'WINDLESS CARTRIDGE SHELF', left, Math.round(h * 0.146), 2);

    ctx.fillStyle = MUTED;
    ctx.font = font(Math.round(w * 0.021), 400, SERIF);
    ctx.fillText('一幅挂画，一台游戏机。换一盘卡带，画里就是另一个世界。', left, Math.round(h * 0.178));

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(243, 211, 145, .38)';
    ctx.font = font(Math.round(w * 0.0135), 400, MONO);
    spaced(ctx, `${String(this.games.length).padStart(2, '0')} CARTS · 01 PLAYABLE`, w - layout.margin, Math.round(h * 0.05), 1.5);
    ctx.fillStyle = 'rgba(247, 236, 214, .28)';
    ctx.font = font(Math.round(w * 0.0115), 400, MONO);
    spaced(ctx, 'UNREAL CAFE / TV. GAME', w - layout.margin, Math.round(h * 0.146), 1.2);
  }

  _drawCarts(ctx, layout) {
    const { margin, gapX, gapY, cartW, cartH, gridTop } = layout;
    for (let index = 0; index < this.games.length; index += 1) {
      const col = index % layout.cols;
      const row = Math.floor(index / layout.cols);
      const x = margin + col * (cartW + gapX);
      const y = gridTop + row * (cartH + gapY);
      this._drawCart(ctx, x, y, cartW, cartH, this.games[index], index);
    }
  }

  _drawCart(ctx, x, y, w, h, game, index) {
    const selected = index === this.selectedIndex;
    const playable = game.status === 'playable';
    const since = this.time - (this.selectedAt || 0);
    const lift = selected ? Math.min(1, since * 5) * 7 + this.pulse * 3 : 0;
    const scale = selected ? 1.045 : 1;
    const tilt = selected ? -0.012 : (index % 2 ? 0.004 : -0.004);
    const alpha = selected ? 1 : playable ? 0.78 : 0.52;
    const cx = x + w / 2;
    const cy = y + h / 2;

    ctx.save();
    ctx.translate(cx, cy - lift);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
    ctx.globalAlpha = alpha;

    // 影子：选中时更长
    ctx.fillStyle = selected ? 'rgba(8, 5, 2, .5)' : 'rgba(8, 5, 2, .34)';
    ctx.beginPath();
    ctx.ellipse(cx, y + h + 7, w * (selected ? 0.54 : 0.48), 8, 0, 0, TAU);
    ctx.fill();

    this._drawCartShell(ctx, x, y, w, h, game, { selected, playable });

    if (selected) {
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.shadowColor = 'rgba(243, 211, 145, .5)';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = `rgba(243, 211, 145, ${0.78 + this.pulse * 0.22})`;
      ctx.lineWidth = 1.8;
      roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 10);
      ctx.stroke();
      ctx.restore();
      // 底边的金色卡扣，像把卡带推进去的那一下
      ctx.fillStyle = BRASS_BRIGHT;
      ctx.fillRect(x + w * 0.28, y + h - 5, w * 0.44, 2.5);
    }
    ctx.restore();
  }

  _drawCartShell(ctx, x, y, w, h, game, { selected, playable }) {
    const radius = 8;

    // 塑料外壳
    const shell = ctx.createLinearGradient(x, y, x + w, y + h);
    shell.addColorStop(0, playable ? '#f4c14d' : '#c8a24e');
    shell.addColorStop(0.22, playable ? '#eeae2c' : '#bd933e');
    shell.addColorStop(0.72, playable ? '#d9941a' : '#9c762c');
    shell.addColorStop(1, playable ? '#b97a10' : '#7f5c1e');
    ctx.fillStyle = shell;
    roundRect(ctx, x, y, w, h, radius);
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 31, 12, .62)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 顶面高光
    const topLight = ctx.createLinearGradient(0, y, 0, y + 22);
    topLight.addColorStop(0, 'rgba(255, 244, 197, .6)');
    topLight.addColorStop(1, 'rgba(255, 244, 197, 0)');
    ctx.fillStyle = topLight;
    roundRect(ctx, x + 1, y + 1, w - 2, 22, radius);
    ctx.fill();

    // 顶部凹陷的品牌刻字
    ctx.fillStyle = 'rgba(64, 37, 11, .58)';
    ctx.font = font(Math.round(w * 0.058), 500, MONO);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    spaced(ctx, 'TV. GAME CARTRIDGE', x + w / 2, y + 18, 1.2);
    ctx.fillStyle = 'rgba(255, 230, 160, .22)';
    spaced(ctx, 'TV. GAME CARTRIDGE', x + w / 2, y + 19, 1.2);

    // 侧面防滑纹
    ctx.strokeStyle = 'rgba(81, 49, 15, .35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const yy = y + 34 + i * 7;
      ctx.beginPath();
      ctx.moveTo(x + 4, yy);
      ctx.lineTo(x + 8, yy);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + w - 8, yy);
      ctx.lineTo(x + w - 4, yy);
      ctx.stroke();
    }

    // 标签
    const labelX = x + Math.round(w * 0.07);
    const labelY = y + Math.round(h * 0.145);
    const labelW = w - Math.round(w * 0.14);
    const labelH = Math.round(h * 0.58);
    ctx.fillStyle = 'rgba(248, 238, 213, .94)';
    ctx.fillRect(labelX, labelY, labelW, labelH);
    ctx.strokeStyle = 'rgba(82, 52, 21, .5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(labelX, labelY, labelW, labelH);

    const artH = Math.round(labelH * 0.72);
    this._drawLabelArt(ctx, game, labelX + 3, labelY + 3, labelW - 6, artH - 3);

    // 标签下方的黑条与标题
    ctx.fillStyle = '#1c120b';
    ctx.fillRect(labelX + 3, labelY + artH, labelW - 6, labelH - artH);
    let titleSize = Math.round(w * 0.086);
    ctx.fillStyle = '#f7ecd6';
    ctx.font = font(titleSize, 600, SERIF);
    while (titleSize > 10 && ctx.measureText(game.title).width > labelW - 16) {
      titleSize -= 1;
      ctx.font = font(titleSize, 600, SERIF);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.title, labelX + 8, labelY + artH + (labelH - artH) / 2 + 1);

    // 左下角编号
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 240, 196, .58)';
    ctx.font = font(Math.round(w * 0.05), 500, MONO);
    spaced(ctx, game.no ?? '', x + Math.round(w * 0.07), y + h - Math.round(h * 0.055), 1);

    // 底部握持槽
    for (let i = 0; i < 3; i += 1) {
      const yy = y + h - Math.round(h * 0.13) + i * 7;
      ctx.fillStyle = 'rgba(70, 40, 10, .22)';
      ctx.fillRect(x + w * 0.2, yy, w * 0.6, 2);
      ctx.fillStyle = 'rgba(255, 238, 186, .16)';
      ctx.fillRect(x + w * 0.2, yy + 2, w * 0.6, 1);
    }

    if (!playable) {
      // 未开放：压一层暗，贴一张“准备中”的纸带
      ctx.fillStyle = 'rgba(16, 10, 5, .46)';
      roundRect(ctx, x, y, w, h, radius);
      ctx.fill();
      ctx.save();
      ctx.translate(x + w / 2, y + h * 0.46);
      ctx.rotate(-0.12);
      ctx.fillStyle = 'rgba(40, 25, 13, .88)';
      ctx.fillRect(-w * 0.34, -12, w * 0.68, 24);
      ctx.strokeStyle = 'rgba(180, 99, 75, .7)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-w * 0.34, -12, w * 0.68, 24);
      ctx.fillStyle = 'rgba(242, 181, 160, .9)';
      ctx.font = font(Math.round(w * 0.052), 500, MONO);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      spaced(ctx, '准备中 · SOON', 0, 0, 1.4);
      ctx.restore();
    }

    if (selected && playable) {
      // 插入提示
      ctx.fillStyle = 'rgba(20, 13, 8, .62)';
      roundRect(ctx, x + w * 0.22, y + h - 20, w * 0.56, 16, 2);
      ctx.fill();
      ctx.fillStyle = BRASS_BRIGHT;
      ctx.font = font(Math.round(w * 0.036), 500, MONO);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      spaced(ctx, 'PRESS ENTER TO INSERT', x + w / 2, y + h - 11.5, 0.6);
    }
  }

  _drawLabelArt(ctx, game, x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    const kind = game.icon ?? 'kart';
    if (kind === 'kart') {
      const sky = ctx.createLinearGradient(0, y, 0, y + h);
      sky.addColorStop(0, '#88a4b1');
      sky.addColorStop(0.55, '#e8d3a5');
      sky.addColorStop(1, '#c08e58');
      ctx.fillStyle = sky;
      ctx.fillRect(x, y, w, h);
      const sun = ctx.createRadialGradient(x + w * 0.72, y + h * 0.58, 2, x + w * 0.72, y + h * 0.58, w * 0.32);
      sun.addColorStop(0, 'rgba(255, 246, 214, .95)');
      sun.addColorStop(1, 'rgba(255, 246, 214, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#c9a273';
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.76);
      ctx.quadraticCurveTo(x + w * 0.3, y + h * 0.62, x + w * 0.58, y + h * 0.78);
      ctx.quadraticCurveTo(x + w * 0.82, y + h * 0.9, x + w, y + h * 0.72);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      // 小小的蛋壳卡丁车
      ctx.save();
      ctx.translate(x + w * 0.44, y + h * 0.73);
      ctx.strokeStyle = '#6b411d';
      ctx.lineWidth = 2;
      ctx.fillStyle = '#f9eccb';
      ctx.beginPath();
      ctx.ellipse(0, -14, 18, 14, -0.1, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff8e8';
      ctx.beginPath();
      ctx.arc(7, -17, 6, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#241610';
      ctx.beginPath();
      ctx.arc(9, -17, 3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#efb632';
      ctx.beginPath();
      ctx.moveTo(17, -18);
      ctx.lineTo(26, -13);
      ctx.lineTo(16, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const wx of [-16, 17]) {
        ctx.fillStyle = '#f5e5bd';
        ctx.beginPath();
        ctx.arc(wx, 2, 9, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e8b43a';
        ctx.beginPath();
        ctx.arc(wx, 2, 4.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(247, 236, 214, .72)';
      ctx.font = font(Math.round(w * 0.055), 400, MONO);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      spaced(ctx, 'WIND-01', x + 6, y + 5, 1);
    } else if (kind === 'plane') {
      const sky = ctx.createLinearGradient(0, y, 0, y + h);
      sky.addColorStop(0, '#0d2530');
      sky.addColorStop(0.7, '#284c53');
      sky.addColorStop(1, '#b48258');
      ctx.fillStyle = sky;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255, 246, 220, .8)';
      for (let i = 0; i < 9; i += 1) {
        const sx = x + ((i * 47) % w);
        const sy = y + 6 + ((i * 23) % (h * 0.5));
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
      ctx.strokeStyle = 'rgba(247, 236, 214, .42)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(x + w * 0.12, y + h * 0.7);
      ctx.quadraticCurveTo(x + w * 0.42, y + h * 0.45, x + w * 0.82, y + h * 0.32);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#f7ecd6';
      ctx.strokeStyle = '#2b1b10';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.78, y + h * 0.24);
      ctx.lineTo(x + w * 0.32, y + h * 0.5);
      ctx.lineTo(x + w * 0.58, y + h * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(216, 171, 92, .8)';
      ctx.fillRect(x, y + h * 0.86, w, 1);
      ctx.fillStyle = 'rgba(247, 236, 214, .7)';
      ctx.font = font(Math.round(w * 0.055), 400, MONO);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      spaced(ctx, 'PAPER SKY', x + 6, y + 5, 1);
    } else if (kind === 'contra') {
      const bg = ctx.createLinearGradient(0, y, w, y + h);
      bg.addColorStop(0, '#2d3a26');
      bg.addColorStop(0.55, '#5e4426');
      bg.addColorStop(1, '#a55b2f');
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(16, 22, 13, .65)';
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.86);
      ctx.lineTo(x + w * 0.2, y + h * 0.55);
      ctx.lineTo(x + w * 0.38, y + h * 0.8);
      ctx.lineTo(x + w * 0.58, y + h * 0.42);
      ctx.lineTo(x + w * 0.76, y + h * 0.82);
      ctx.lineTo(x + w, y + h * 0.6);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
      // 小人影 + 枪口火光
      ctx.fillStyle = '#1b1209';
      ctx.beginPath();
      ctx.arc(x + w * 0.42, y + h * 0.47, 5, 0, TAU);
      ctx.fill();
      ctx.fillRect(x + w * 0.39, y + h * 0.52, 8, 20);
      ctx.fillRect(x + w * 0.46, y + h * 0.56, 13, 3);
      ctx.fillStyle = 'rgba(255, 205, 114, .9)';
      ctx.beginPath();
      ctx.arc(x + w * 0.62, y + h * 0.58, 5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(180, 99, 75, .8)';
      ctx.fillRect(x, y + h * 0.14, w, 3);
      ctx.fillStyle = 'rgba(247, 236, 214, .72)';
      ctx.font = font(Math.round(w * 0.052), 400, MONO);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      spaced(ctx, 'CAFE COMMANDO', x + 6, y + 5, 0.8);
    } else if (kind === 'tetris') {
      ctx.fillStyle = '#17202a';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(247, 236, 214, .08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= 10; gx += 1) {
        const px = x + (gx / 10) * w;
        ctx.beginPath();
        ctx.moveTo(px, y);
        ctx.lineTo(px, y + h);
        ctx.stroke();
      }
      for (let gy = 0; gy <= 6; gy += 1) {
        const py = y + (gy / 6) * h;
        ctx.beginPath();
        ctx.moveTo(x, py);
        ctx.lineTo(x + w, py);
        ctx.stroke();
      }
      const blocks = [
        ['#9fb9b0', 1, 4, 3],
        ['#d8ab5c', 4, 2, 2],
        ['#b46b5e', 6, 4, 2],
        ['#f7ecd6', 3, 1, 1],
        ['#9fb9b0', 7, 1, 1],
      ];
      const cellW = w / 10;
      const cellH = h / 6;
      for (const [color, bx, by, count] of blocks) {
        ctx.fillStyle = color;
        for (let i = 0; i < count; i += 1) {
          ctx.fillRect(x + (bx + i) * cellW + 1, y + by * cellH + 1, cellW - 2, cellH - 2);
          ctx.strokeStyle = 'rgba(20, 13, 8, .4)';
          ctx.strokeRect(x + (bx + i) * cellW + 1, y + by * cellH + 1, cellW - 2, cellH - 2);
        }
      }
      ctx.fillStyle = 'rgba(247, 236, 214, .7)';
      ctx.font = font(Math.round(w * 0.052), 400, MONO);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      spaced(ctx, 'SUGAR TETRIS', x + 6, y + 5, 0.8);
    } else if (kind === 'ace') {
      const paper = ctx.createLinearGradient(0, y, 0, y + h);
      paper.addColorStop(0, '#efe3c8');
      paper.addColorStop(1, '#d8c49f');
      ctx.fillStyle = paper;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(54, 35, 19, .18)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 7; i += 1) {
        const yy = y + h * 0.2 + i * (h * 0.09);
        ctx.beginPath();
        ctx.moveTo(x + 8, yy);
        ctx.lineTo(x + w - 10 - (i % 3) * 12, yy);
        ctx.stroke();
      }
      ctx.fillStyle = '#f7ecd6';
      ctx.strokeStyle = '#6b411d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.18, y + h * 0.24);
      ctx.lineTo(x + w * 0.72, y + h * 0.2);
      ctx.lineTo(x + w * 0.8, y + h * 0.56);
      ctx.lineTo(x + w * 0.44, y + h * 0.6);
      ctx.lineTo(x + w * 0.34, y + h * 0.72);
      ctx.lineTo(x + w * 0.28, y + h * 0.58);
      ctx.lineTo(x + w * 0.14, y + h * 0.54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b4634b';
      ctx.font = font(Math.round(w * 0.18), 700, SERIF);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', x + w * 0.44, y + h * 0.4);
      ctx.fillStyle = 'rgba(84, 52, 26, .5)';
      ctx.font = font(Math.round(w * 0.05), 400, MONO);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      spaced(ctx, 'TURNAROUND CAFE', x + 6, y + 5, 0.5);
    } else {
      ctx.fillStyle = '#1a1224';
      ctx.fillRect(x, y, w, h);
      const glow = ctx.createRadialGradient(x + w * 0.5, y + h * 0.48, 2, x + w * 0.5, y + h * 0.48, w * 0.6);
      glow.addColorStop(0, 'rgba(201, 167, 196, .4)');
      glow.addColorStop(1, 'rgba(201, 167, 196, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x, y, w, h);
      const colors = ['#f3d391', '#c9a7c4', '#9fb9b0', '#b46b5e'];
      for (let i = 0; i < 22; i += 1) {
        const angle = i * 2.399;
        const radius = 14 + i * 4.2;
        const px = x + w * 0.5 + Math.cos(angle) * radius;
        const py = y + h * 0.47 + Math.sin(angle) * radius * 0.62;
        ctx.fillStyle = colors[i % colors.length];
        ctx.beginPath();
        ctx.arc(px, py, i % 4 === 0 ? 2.6 : 1.5, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(247, 236, 214, .8)';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.47, 3, 0, TAU);
      ctx.fill();
      // 小小的鸟居
      ctx.strokeStyle = 'rgba(180, 99, 75, .7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.28, y + h * 0.78);
      ctx.lineTo(x + w * 0.28, y + h * 0.62);
      ctx.moveTo(x + w * 0.72, y + h * 0.78);
      ctx.lineTo(x + w * 0.72, y + h * 0.62);
      ctx.moveTo(x + w * 0.2, y + h * 0.62);
      ctx.lineTo(x + w * 0.8, y + h * 0.62);
      ctx.moveTo(x + w * 0.24, y + h * 0.56);
      ctx.lineTo(x + w * 0.76, y + h * 0.56);
      ctx.stroke();
      ctx.fillStyle = 'rgba(243, 211, 145, .64)';
      ctx.font = font(Math.round(w * 0.05), 400, MONO);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      spaced(ctx, 'WINDLESS DANMAKU', x + 6, y + 5, 0.4);
    }

    ctx.restore();
    // 标签纸的内边
    ctx.strokeStyle = 'rgba(60, 38, 18, .35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  }

  _drawDetail(ctx, w, h, layout) {
    const game = this.games[this.selectedIndex];
    if (!game) return;
    const left = layout.margin;
    const right = w - layout.margin;
    const top = layout.detailTop;

    ctx.strokeStyle = 'rgba(247, 236, 214, .16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(right, top);
    ctx.stroke();

    const keymap = this.getKeymap?.(game);
    const playable = game.status === 'playable';

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(232, 196, 127, .45)';
    ctx.font = font(Math.round(w * 0.058), 400, SERIF);
    ctx.fillText(game.no ?? '', left, top + Math.round(h * 0.06));

    const contentX = left + Math.round(w * 0.075);
    ctx.fillStyle = CREAM;
    ctx.font = font(Math.round(w * 0.036), 600, SERIF);
    ctx.fillText(game.title, contentX, top + Math.round(h * 0.04));
    const titleW = ctx.measureText(game.title).width;

    ctx.fillStyle = 'rgba(243, 211, 145, .52)';
    ctx.font = font(Math.round(w * 0.0125), 400, MONO);
    spaced(ctx, `${game.en ?? ''} · ${game.genre ?? ''}`, contentX + titleW + 12, top + Math.round(h * 0.04), 1.2);

    // 状态
    const pillText = playable ? '可以插入' : '还在准备';
    ctx.font = font(Math.round(w * 0.012), 400, MONO);
    const pillW = ctx.measureText(pillText).width + 20;
    const pillX = right - pillW;
    const pillY = top + Math.round(h * 0.018);
    roundRect(ctx, pillX, pillY, pillW, Math.round(h * 0.026), 999);
    ctx.strokeStyle = playable ? 'rgba(232, 196, 127, .5)' : 'rgba(247, 236, 214, .18)';
    ctx.stroke();
    ctx.fillStyle = playable ? BRASS_BRIGHT : 'rgba(247, 236, 214, .32)';
    ctx.textAlign = 'center';
    ctx.fillText(pillText, pillX + pillW / 2, pillY + Math.round(h * 0.0185));

    // 简介
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(247, 236, 214, .68)';
    ctx.font = font(Math.round(w * 0.019), 400, SERIF);
    const maxWidth = w - contentX - layout.margin - Math.round(w * 0.19);
    this._wrapText(ctx, game.blurb ?? '', contentX, top + Math.round(h * 0.073), maxWidth, Math.round(w * 0.024), 2);

    // 键位
    const actions = this._summaryActions(game, keymap);
    let chipX = contentX;
    const chipY = top + Math.round(h * 0.122);
    ctx.textBaseline = 'middle';
    for (const action of actions) {
      const labels = keymap ? keymap.labels(action.id) : [];
      if (!labels.length) continue;
      const keyText = labels.join('/');
      const label = action.label.replace(/\s*\/.*$/, '');
      ctx.font = font(Math.round(w * 0.016), 400, MONO);
      const keyW = Math.max(28, ctx.measureText(keyText).width + 14);
      roundRect(ctx, chipX, chipY - Math.round(h * 0.014), keyW, Math.round(h * 0.028), 3);
      ctx.fillStyle = 'rgba(45, 29, 16, .58)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 196, 127, .28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = BRASS_BRIGHT;
      ctx.textAlign = 'center';
      ctx.fillText(keyText, chipX + keyW / 2, chipY + 1);
      chipX += keyW + 7;

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(247, 236, 214, .5)';
      ctx.font = font(Math.round(w * 0.015), 400, SERIF);
      ctx.fillText(label, chipX, chipY + 1);
      chipX += ctx.measureText(label).width + 16;
    }

    // CTA
    const ctaW = Math.round(w * 0.14);
    const ctaH = Math.round(h * 0.042);
    const ctaX = right - ctaW;
    const ctaY = top + Math.round(h * 0.088);
    roundRect(ctx, ctaX, ctaY, ctaW, ctaH, 2);
    if (playable) {
      ctx.fillStyle = 'rgba(232, 196, 127, .12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(243, 211, 145, .58)';
    } else {
      ctx.strokeStyle = 'rgba(247, 236, 214, .16)';
    }
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = playable ? BRASS_BRIGHT : 'rgba(247, 236, 214, .28)';
    ctx.font = font(Math.round(w * 0.015), 400, MONO);
    spaced(ctx, playable ? 'ENTER' : 'SOON', ctaX + ctaW / 2, ctaY + ctaH / 2, 2.2);
    ctx.fillStyle = 'rgba(247, 236, 214, .3)';
    ctx.font = font(Math.round(w * 0.0125), 400, SERIF);
    ctx.fillText(playable ? '插入卡带' : '纸还没折好', ctaX + ctaW / 2, ctaY + ctaH + Math.round(h * 0.02));
  }

  _drawFooter(ctx, w, h, layout) {
    const left = layout.margin;
    const right = w - layout.margin;
    const footY = h - Math.round(h * 0.055);
    ctx.strokeStyle = 'rgba(247, 236, 214, .1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, footY - Math.round(h * 0.025));
    ctx.lineTo(right, footY - Math.round(h * 0.025));
    ctx.stroke();

    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(247, 236, 214, .5)';
    ctx.font = font(Math.round(w * 0.017), 400, MONO);
    ctx.textAlign = 'left';
    spaced(ctx, '↑↓←→  换卡带', left, footY, 1);
    ctx.textAlign = 'center';
    spaced(ctx, 'ENTER  插入', w / 2, footY, 1);
    ctx.textAlign = 'right';
    spaced(ctx, 'ESC  回到咖啡馆', right, footY, 1);
  }

  /** 画布坐标 → 卡带索引；供鼠标点击使用。 */
  pickCart(x, y, engine) {
    if (!engine) return null;
    const { margin, gapX, gapY, cartW, cartH, gridTop, cols } = this._layout(engine.designWidth, engine.designHeight);
    for (let index = 0; index < this.games.length; index += 1) {
      const col = index % cols;
      const row = Math.floor(index / cols);
      const left = margin + col * (cartW + gapX);
      const top = gridTop + row * (cartH + gapY);
      if (x >= left && x <= left + cartW && y >= top && y <= top + cartH) return index;
    }
    return null;
  }

  _summaryActions(game, keymap) {
    if (!keymap) return [];
    const preferred = ['throttle', 'brake', 'jump', 'fire', 'shoot', 'present', 'advance', 'rotateCW'];
    const picked = [];
    for (const id of preferred) {
      const action = keymap.action(id);
      if (action && !picked.includes(action)) picked.push(action);
      if (picked.length >= 3) break;
    }
    if (picked.length < 3) {
      for (const action of keymap.actions) {
        if (!picked.includes(action)) picked.push(action);
        if (picked.length >= 3) break;
      }
    }
    return picked;
  }

  _wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
    if (!text) return;
    let line = '';
    let lines = 0;
    for (const char of Array.from(text)) {
      const test = line + char;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, y + lines * lineHeight);
        lines += 1;
        line = char;
        if (lines >= maxLines) {
          ctx.fillText(`${line}…`, x, y + (maxLines - 1) * lineHeight);
          return;
        }
      } else {
        line = test;
      }
    }
    if (lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
  }

  _drawBootSweep(ctx, w, h) {
    if (this.reducedMotion || this.boot > 1.2) return;
    const t = clamp(this.boot / 1.2, 0, 1);
    const y = t * h;
    const band = ctx.createLinearGradient(0, y - 40, 0, y + 40);
    band.addColorStop(0, 'rgba(255, 244, 214, 0)');
    band.addColorStop(0.5, `rgba(255, 244, 214, ${0.13 * (1 - t)})`);
    band.addColorStop(1, 'rgba(255, 244, 214, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, y - 40, w, 80);
    ctx.fillStyle = `rgba(255, 250, 235, ${0.22 * (1 - t)})`;
    ctx.fillRect(0, y, w, 1);
  }

  _drawLoading(ctx, w, h, layout) {
    if (!this.loadingTitle) return;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 5, 3, .78)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const game = this.games[this.selectedIndex];
    const t = Math.min(1, (this.time % 1.4) / 1.4);
    if (game) {
      // 一盘卡带被推进插槽
      const cartW = Math.min(w * 0.3, 200);
      const cartH = cartW * 1.3;
      const cx = w / 2;
      const cy = h * 0.4 + t * h * 0.08;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.04);
      const shell = ctx.createLinearGradient(-cartW / 2, -cartH / 2, cartW / 2, cartH / 2);
      shell.addColorStop(0, '#f4c14d');
      shell.addColorStop(1, '#b97a10');
      ctx.fillStyle = shell;
      roundRect(ctx, -cartW / 2, -cartH / 2, cartW, cartH, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 31, 12, .7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(248, 238, 213, .9)';
      ctx.fillRect(-cartW * 0.38, -cartH * 0.25, cartW * 0.76, cartH * 0.46);
      ctx.fillStyle = '#1c120b';
      ctx.fillRect(-cartW * 0.38, cartH * 0.02, cartW * 0.76, cartH * 0.19);
      ctx.fillStyle = CREAM;
      ctx.font = font(Math.round(cartW * 0.075), 600, SERIF);
      ctx.textAlign = 'center';
      ctx.fillText(game.title, 0, cartH * 0.115);
      ctx.restore();

      ctx.fillStyle = 'rgba(232, 196, 127, .5)';
      ctx.font = font(Math.round(w * 0.013), 400, MONO);
      spaced(ctx, 'INSERTING CARTRIDGE', w / 2, h * 0.63, 2.5);
    }

    ctx.fillStyle = CREAM;
    ctx.font = font(Math.round(w * 0.028), 500, SERIF);
    ctx.fillText(`正在翻开《${this.loadingTitle}》`, w / 2, h * 0.7);

    const r = Math.round(w * 0.022);
    const cy = h * 0.765;
    ctx.strokeStyle = 'rgba(232, 196, 127, .2)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(w / 2, cy, r, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = BRASS_BRIGHT;
    ctx.beginPath();
    ctx.arc(w / 2, cy, r, this.time * 3, this.time * 3 + Math.PI * 0.7);
    ctx.stroke();

    ctx.fillStyle = 'rgba(247, 236, 214, .38)';
    ctx.font = font(Math.round(w * 0.012), 400, MONO);
    spaced(ctx, 'LOADING THE NEXT PAGE', w / 2, cy + r + 20, 2.2);
    ctx.restore();
  }
}
