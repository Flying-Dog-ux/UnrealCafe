/**
 * 蛋壳卡丁车 · 画笔
 *
 * 全部是纯 canvas 绘制函数：给定状态，画一帧。
 * 这样 KartScene 只管物理和规则，想改画风不用碰游戏逻辑。
 */

import { TAU, clamp, wrap, hash01, formatTime } from '../../utils.js';

const INK = '#3a2414';
const OUTLINE = '#6b411d';
const CREAM = '#f8eccf';
const BRASS = '#d8ab5c';
const BRASS_BRIGHT = '#f3d391';
const MUTED = 'rgba(248, 236, 207, .55)';

/* ───────────────────────────────────────────────────────────────────────────
   背景
   ─────────────────────────────────────────────────────────────────────────── */

export function drawWorldBackdrop(ctx, image, camX, width, height) {
  if (!image) {
    const fallback = ctx.createLinearGradient(0, 0, 0, height);
    fallback.addColorStop(0, '#87a3b1');
    fallback.addColorStop(0.62, '#e5cfaa');
    fallback.addColorStop(1, '#b98b56');
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const scale = height / image.naturalHeight;
  const drawWidth = image.naturalWidth * scale;
  // 画幅是竖的：把 16:9 的背景切成一条竖窗，并且让窗口从太阳附近开始，
  // 这样挂画里第一眼看到的是黄昏，而不是一片空天。
  const sunBias = drawWidth * 0.6875 - width / 2;
  const offset = -wrap(camX * 0.14 + sunBias, drawWidth);
  ctx.drawImage(image, offset, 0, drawWidth, height);
  ctx.drawImage(image, offset + drawWidth, 0, drawWidth, height);

  // 画面下半段的暖雾，让远处的丘和近处的地面接上
  const veil = ctx.createLinearGradient(0, height * 0.42, 0, height * 0.9);
  veil.addColorStop(0, 'rgba(239, 206, 156, 0)');
  veil.addColorStop(0.55, 'rgba(214, 169, 110, .10)');
  veil.addColorStop(1, 'rgba(168, 121, 73, .20)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, height * 0.4, width, height * 0.6);
}

export function drawParallaxHills(ctx, camX, width, height, time) {
  const layers = [
    {
      factor: 0.26,
      base: height * 0.615,
      amp: 26,
      len: 860,
      color: 'rgba(206, 177, 139, .34)',
      phase: 0.6,
    },
    {
      factor: 0.48,
      base: height * 0.665,
      amp: 21,
      len: 610,
      color: 'rgba(190, 152, 111, .28)',
      phase: 2.4,
    },
  ];

  for (const layer of layers) {
    ctx.beginPath();
    ctx.moveTo(-20, height);
    for (let x = -20; x <= width + 20; x += 14) {
      const drift = x + camX * layer.factor;
      const y =
        layer.base +
        Math.sin((drift / layer.len) * TAU + layer.phase) * layer.amp +
        Math.sin((drift / (layer.len * 0.37)) * TAU + layer.phase * 1.7) * layer.amp * 0.25 +
        Math.sin(time * 0.15 + layer.phase) * 1.5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width + 20, height);
    ctx.closePath();
    ctx.fillStyle = layer.color;
    ctx.fill();
  }
}

/* ───────────────────────────────────────────────────────────────────────────
   地面
   ─────────────────────────────────────────────────────────────────────────── */

function terrainPoints(track, camX, width) {
  const points = [];
  const step = 10;
  for (let x = -60; x <= width + 60; x += step) {
    points.push({ x, y: track.terrainY(camX + x) });
  }
  return points;
}

export function drawTerrain(ctx, track, camX, width, height, time) {
  const points = terrainPoints(track, camX, width);

  // 地下的暗层，让地面有厚度
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y + 46);
  for (const point of points) ctx.lineTo(point.x, point.y + 46);
  ctx.lineTo(width + 80, height + 20);
  ctx.lineTo(-80, height + 20);
  ctx.closePath();
  ctx.fillStyle = '#a9794a';
  ctx.fill();

  // 主沙丘
  const upper = Math.min(...points.map((p) => p.y));
  const gradient = ctx.createLinearGradient(0, upper, 0, height + 40);
  gradient.addColorStop(0, '#efdcb4');
  gradient.addColorStop(0.35, '#e3c592');
  gradient.addColorStop(0.72, '#cfa56e');
  gradient.addColorStop(1, '#b98955');
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const point of points) ctx.lineTo(point.x, point.y);
  ctx.lineTo(width + 80, height + 20);
  ctx.lineTo(-80, height + 20);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // 地表的高光与墨线
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 1) {
    const point = points[i];
    if (i === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
  ctx.strokeStyle = 'rgba(255, 244, 214, .82)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < points.length; i += 1) {
    const point = points[i];
    if (i === 0) ctx.moveTo(point.x, point.y + 4);
    else ctx.lineTo(point.x, point.y + 4);
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // 沙层纹理
  for (const offset of [58, 118, 186]) {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 1) {
      const point = points[i];
      const y = point.y + offset + Math.sin((camX + point.x) * 0.004 + offset) * 7;
      if (i === 0) ctx.moveTo(point.x, y);
      else ctx.lineTo(point.x, y);
    }
    ctx.strokeStyle = 'rgba(120, 78, 40, .10)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 路边的小草与石子：不属于物理，只是速度的参照
  for (const tuft of track.tufts) {
    const sx = tuft.x - camX;
    if (sx < -40 || sx > width + 40) continue;
    const ground = track.terrainY(tuft.x);
    ctx.strokeStyle = `rgba(121, 89, 48, ${tuft.alpha})`;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let blade = 0; blade < tuft.blades; blade += 1) {
      const lean = (hash01(tuft.x + blade * 7.7) - 0.5) * 12;
      ctx.beginPath();
      ctx.moveTo(sx + blade * 2.5 - 2, ground + 1);
      ctx.quadraticCurveTo(sx + lean, ground - tuft.h * 0.6, sx + lean * 1.4, ground - tuft.h);
      ctx.stroke();
    }
  }

  for (let x = Math.floor((camX - 60) / 97) * 97; x < camX + width + 60; x += 97) {
    const screenX = x - camX;
    const ground = track.terrainY(x);
    const size = 1.4 + hash01(x) * 3.1;
    ctx.fillStyle = `rgba(111, 72, 37, ${0.12 + hash01(x + 3) * 0.18})`;
    ctx.beginPath();
    ctx.ellipse(screenX, ground + 8 + hash01(x + 9) * 12, size * 1.8, size, 0, 0, TAU);
    ctx.fill();
  }

  // 一条极淡的逆行风迹，强调「无风之地」的静
  ctx.strokeStyle = 'rgba(255, 246, 219, .16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i += 1) {
    const x = wrap(time * (10 + i * 5) + i * 380, width + 400) - 200;
    const y = height * (0.35 + i * 0.08);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 70, y - 6, x + 150, y - 1);
    ctx.stroke();
  }
}

export function drawTrail(ctx, trail, camX) {
  if (trail.length < 3) return;
  for (let i = 1; i < trail.length; i += 1) {
    const a = trail[i - 1];
    const b = trail[i];
    const alpha = (i / trail.length) * 0.22;
    ctx.strokeStyle = `rgba(96, 61, 31, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 11]);
    ctx.beginPath();
    ctx.moveTo(a.x - camX, a.y + 2);
    ctx.lineTo(b.x - camX, b.y + 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/* ───────────────────────────────────────────────────────────────────────────
   道具
   ─────────────────────────────────────────────────────────────────────────── */

export function drawCoins(ctx, track, camX, width, time) {
  for (const coin of track.coins) {
    if (coin.taken) continue;
    const x = coin.x - camX;
    if (x < -50 || x > width + 50) continue;
    const bob = Math.sin(time * 2.6 + coin.phase) * 5;
    const y = coin.y + bob;
    const spin = Math.sin(time * 2.2 + coin.phase) * 0.32;

    ctx.save();
    ctx.translate(x, y);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
    glow.addColorStop(0, 'rgba(255, 224, 148, .55)');
    glow.addColorStop(1, 'rgba(255, 224, 148, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, TAU);
    ctx.fill();

    ctx.rotate(spin);
    const bean = ctx.createLinearGradient(-12, -18, 13, 18);
    bean.addColorStop(0, '#ffe8a6');
    bean.addColorStop(0.45, '#e7b34f');
    bean.addColorStop(1, '#a97022');
    ctx.fillStyle = bean;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 19, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#6b411d';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(90, 54, 20, .62)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.bezierCurveTo(-6, -6, 6, 5, 0, 15);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 249, 220, .65)';
    ctx.beginPath();
    ctx.ellipse(-4, -8, 3.4, 6.5, -0.35, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

const BOTTLE_COLORS = {
  green: {
    body: ['rgba(129, 190, 158, .88)', 'rgba(74, 137, 111, .9)'],
    cap: '#c9a34e',
    shine: 'rgba(224, 249, 235, .55)',
  },
  amber: {
    body: ['rgba(208, 156, 96, .9)', 'rgba(154, 98, 51, .92)'],
    cap: '#b9893b',
    shine: 'rgba(255, 236, 205, .55)',
  },
};

export function drawBottle(ctx, bottle, camX, time) {
  const x = bottle.x - camX;
  const ground = bottle.y;
  const palette = BOTTLE_COLORS[bottle.color] ?? BOTTLE_COLORS.green;
  const height = 58;
  const tilt = bottle.hit ? bottle.tilt + Math.sin(time * 0.7 + bottle.x) * 0.02 : bottle.tilt;

  ctx.save();
  ctx.translate(x, ground);
  if (bottle.hit) ctx.translate(9, -2);
  ctx.rotate(tilt);

  ctx.fillStyle = 'rgba(80, 51, 25, .2)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 23, 5, 0, 0, TAU);
  ctx.fill();

  const body = ctx.createLinearGradient(-14, -height, 14, 0);
  body.addColorStop(0, palette.body[0]);
  body.addColorStop(1, palette.body[1]);
  ctx.fillStyle = body;
  ctx.strokeStyle = bottle.hit ? 'rgba(83, 55, 28, .5)' : '#5c3d20';
  ctx.lineWidth = 2.4;
  ctx.globalAlpha = bottle.hit ? 0.65 : 1;
  ctx.beginPath();
  ctx.moveTo(-9, -2);
  ctx.lineTo(-13, -6);
  ctx.lineTo(-13, -32);
  ctx.quadraticCurveTo(-13, -38, -7, -41);
  ctx.lineTo(-5, -50);
  ctx.lineTo(5, -50);
  ctx.lineTo(7, -41);
  ctx.quadraticCurveTo(13, -38, 13, -32);
  ctx.lineTo(13, -6);
  ctx.lineTo(9, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 瓶盖
  ctx.fillStyle = palette.cap;
  ctx.fillRect(-6, -56, 12, 7);
  ctx.strokeRect(-6, -56, 12, 7);

  // 高光
  ctx.fillStyle = palette.shine;
  ctx.beginPath();
  ctx.roundRect?.(-8, -31, 4, 22, 2);
  if (ctx.roundRect) ctx.fill();
  else ctx.fillRect(-8, -31, 4, 22);

  if (bottle.hit) {
    ctx.strokeStyle = 'rgba(255, 248, 224, .8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-3, -42);
    ctx.lineTo(2, -31);
    ctx.lineTo(-2, -22);
    ctx.lineTo(4, -12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5, -38);
    ctx.lineTo(0, -27);
    ctx.stroke();
  }
  ctx.restore();
}


/** 路边的小木牌：里程、杯子、无风之地的路标。 */
export function drawMarkers(ctx, track, camX, width, time) {
  for (const marker of track.markers) {
    const sx = marker.x - camX;
    if (sx < -70 || sx > width + 70) continue;
    const ground = track.terrainY(marker.x);
    ctx.save();
    ctx.translate(sx, ground);
    ctx.rotate(marker.lean);
    ctx.fillStyle = 'rgba(80, 51, 25, .18)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 13, 3, 0, 0, TAU);
    ctx.fill();

    ctx.fillStyle = '#9a6b3c';
    ctx.fillRect(-2.5, -53, 5, 53);
    ctx.strokeStyle = 'rgba(80, 51, 25, .55)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-2.5, -53, 5, 53);

    ctx.save();
    ctx.translate(0, -54);
    const sway = Math.sin(time * 1.2 + marker.x * 0.01) * 0.04;
    ctx.rotate(sway);
    if (marker.kind === 'cup') {
      const flag = ctx.createLinearGradient(-13, -10, 13, 10);
      flag.addColorStop(0, '#f8eccf');
      flag.addColorStop(1, '#e7cfa0');
      ctx.fillStyle = flag;
      ctx.beginPath();
      ctx.moveTo(-15, -10);
      ctx.lineTo(15, -10);
      ctx.lineTo(15, 8);
      ctx.quadraticCurveTo(6, 12, 0, 8);
      ctx.lineTo(-15, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = 'rgba(107, 65, 29, .7)';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(107, 65, 29, .35)';
      ctx.fillRect(-1, -1.5, 2, 12);
    } else {
      ctx.fillStyle = 'rgba(248, 236, 207, .82)';
      ctx.fillRect(-14, -9, 28, 18);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-14, -9, 28, 18);
      ctx.fillStyle = 'rgba(58, 36, 20, .55)';
      ctx.font = '8px "SFMono-Regular", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.round(marker.x / 10)).padStart(3, '0'), 0, 0);
    }
    ctx.restore();
    ctx.restore();
  }
}

/* ───────────────────────────────────────────────────────────────────────────
   检查点 / 终点
   ─────────────────────────────────────────────────────────────────────────── */

function drawPost(ctx, x, ground, height, width = 9) {
  const gradient = ctx.createLinearGradient(x - width / 2, 0, x + width / 2, 0);
  gradient.addColorStop(0, '#8d5c2e');
  gradient.addColorStop(0.45, '#c39a61');
  gradient.addColorStop(1, '#764a23');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - width / 2, ground - height, width, height);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(x - width / 2, ground - height, width, height);
  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.arc(x, ground - height - 3, 5, 0, TAU);
  ctx.fill();
  ctx.stroke();
}

export function drawCheckpointGates(ctx, track, camX, width, time) {
  for (const checkpoint of track.checkpoints) {
    const sx = checkpoint.x - camX;
    if (sx < -200 || sx > width + 200) continue;
    const ground = track.terrainY(checkpoint.x);
    const poleHeight = 188;
    drawPost(ctx, sx - 104, ground, poleHeight);
    drawPost(ctx, sx + 104, ground, poleHeight);

    // 绳子
    ctx.strokeStyle = checkpoint.passed ? 'rgba(243, 211, 145, .9)' : 'rgba(107, 65, 29, .55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 100, ground - poleHeight + 12);
    ctx.quadraticCurveTo(sx, ground - poleHeight + 26, sx + 100, ground - poleHeight + 12);
    ctx.stroke();

    // 布旗
    const flagTop = ground - poleHeight + 18;
    const flagHeight = 44;
    ctx.save();
    ctx.translate(sx, flagTop);
    const wave = Math.sin(time * 2 + checkpoint.index) * 2;
    ctx.beginPath();
    ctx.moveTo(-96, 0);
    ctx.quadraticCurveTo(0, 5 + wave, 96, 0);
    ctx.lineTo(96, flagHeight);
    ctx.quadraticCurveTo(0, flagHeight + 5 + wave, -96, flagHeight);
    ctx.closePath();
    ctx.fillStyle = checkpoint.passed ? 'rgba(243, 211, 145, .92)' : 'rgba(248, 236, 207, .82)';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 15px "Songti SC", "SimSun", serif';
    ctx.letterSpacing = '3px';
    ctx.fillText(`检查点 ${String(checkpoint.index).padStart(2, '0')} / 03`, 0, flagHeight / 2 + 1);
    ctx.letterSpacing = '0px';

    if (checkpoint.passed) {
      ctx.fillStyle = 'rgba(107, 65, 29, .8)';
      ctx.beginPath();
      ctx.arc(76, flagHeight / 2, 12, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#f8eccf';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(70, flagHeight / 2);
      ctx.lineTo(74, flagHeight / 2 + 5);
      ctx.lineTo(82, flagHeight / 2 - 5);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawFinishGate(ctx, track, camX, width, time) {
  const sx = track.finishX - camX;
  if (sx < -260 || sx > width + 260) return;
  const ground = track.terrainY(track.finishX);
  drawPost(ctx, sx - 150, ground, 262, 12);
  drawPost(ctx, sx + 150, ground, 262, 12);

  // 终点线：沿着地面铺一段格纹
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx - 150, ground - 300, 300, 300);
  ctx.clip();
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 12; col += 1) {
      const x = sx - 144 + col * 24;
      const y = ground - 12 + row * 9;
      ctx.fillStyle = (row + col) % 2 ? 'rgba(58, 36, 20, .5)' : 'rgba(248, 236, 207, .7)';
      ctx.fillRect(x, y, 24, 9);
    }
  }
  ctx.restore();

  const bannerTop = ground - 262 + 18;
  ctx.save();
  ctx.translate(sx, bannerTop);
  const wave = Math.sin(time * 1.7) * 2;
  ctx.beginPath();
  ctx.moveTo(-144, 0);
  ctx.quadraticCurveTo(0, 8 + wave, 144, 0);
  ctx.lineTo(144, 62);
  ctx.quadraticCurveTo(0, 70 + wave, -144, 62);
  ctx.closePath();
  ctx.fillStyle = 'rgba(243, 211, 145, .95)';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 25px "Cormorant Garamond", Georgia, serif';
  ctx.letterSpacing = '8px';
  ctx.fillText('FINISH', 0, 32);
  ctx.letterSpacing = '0px';
  ctx.font = '10px "SFMono-Regular", Consolas, monospace';
  ctx.fillStyle = 'rgba(58, 36, 20, .55)';
  ctx.fillText('无风之地 · 黄昏终点', 0, 51);
  ctx.restore();

  // 三角旗
  const colors = ['#d8ab5c', '#b46b5e', '#9fb9b0', '#f8eccf'];
  for (let i = 0; i < 12; i += 1) {
    const x = sx - 138 + i * 24;
    const y = bannerTop - 4;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 10, y);
    ctx.lineTo(x + 5, y + 14);
    ctx.closePath();
    ctx.fill();
  }
}

/* ───────────────────────────────────────────────────────────────────────────
   卡丁车
   ─────────────────────────────────────────────────────────────────────────── */

export function drawWheel(ctx, x, y, radius, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);

  // 花瓣状的奶油轮胎
  const lobes = 13;
  ctx.beginPath();
  for (let i = 0; i < lobes * 2; i += 1) {
    const angle = (i / (lobes * 2)) * TAU;
    const r = i % 2 === 0 ? radius : radius * 0.84;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const tire = ctx.createRadialGradient(-radius * 0.2, -radius * 0.3, 2, 0, 0, radius);
  tire.addColorStop(0, '#fff9e7');
  tire.addColorStop(0.65, '#f5e5bd');
  tire.addColorStop(1, '#e2c68f');
  ctx.fillStyle = tire;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  // 内圈
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.68, 0, TAU);
  ctx.fillStyle = '#f9eccb';
  ctx.fill();
  ctx.strokeStyle = 'rgba(107, 65, 29, .45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 金色轮毂
  const hub = ctx.createRadialGradient(-radius * 0.16, -radius * 0.2, 1, 0, 0, radius * 0.46);
  hub.addColorStop(0, '#ffe9a4');
  hub.addColorStop(0.55, '#efbb4d');
  hub.addColorStop(1, '#bd7f1e');
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.46, 0, TAU);
  ctx.fillStyle = hub;
  ctx.fill();
  ctx.strokeStyle = '#6b411d';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 轮毂上的小铆钉：转起来才看得出来
  ctx.fillStyle = 'rgba(91, 57, 22, .72)';
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * radius * 0.62, Math.sin(angle) * radius * 0.62, 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 250, 229, .8)';
  ctx.beginPath();
  ctx.arc(-radius * 0.1, -radius * 0.11, 3.4, 0, TAU);
  ctx.fill();

  ctx.restore();
}

export function drawKart(ctx, image, kart, camX, time) {
  const screenX = kart.x - camX;
  const ground = kart.groundY;
  const airHeight = clamp(ground - kart.y, 0, 240);
  const airRatio = airHeight / 240;

  // 影子
  ctx.save();
  ctx.globalAlpha = 0.3 * (1 - airRatio * 0.55);
  ctx.fillStyle = '#4d2c12';
  ctx.beginPath();
  ctx.ellipse(screenX, ground + 2, 90 * (1 - airRatio * 0.28), 12 * (1 - airRatio * 0.35), 0, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(screenX, kart.y - 68);
  ctx.rotate(kart.angle);
  ctx.translate(0, 68);

  const speedRatio = clamp(Math.abs(kart.vx) / 620, 0, 1);
  const bob = Math.sin(time * (8 + speedRatio * 14)) * (0.6 + speedRatio * 1.8);
  const squash = kart.squash ?? 0;
  if (squash > 0.001) {
    ctx.translate(0, -8);
    ctx.scale(1 + squash * 0.08, 1 - squash * 0.08);
    ctx.translate(0, 8);
  }

  // 后轮
  drawWheel(ctx, -51, -26, 27, kart.wheelSpin);

  // 底盘大梁：把两只轮子连成一辆车，而不是一颗浮在空中的蛋
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-48, -23);
  ctx.quadraticCurveTo(0, -2, 52, -23);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(248, 236, 207, .42)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-43, -27);
  ctx.quadraticCurveTo(0, -6, 47, -27);
  ctx.stroke();

  // 车身
  if (image) {
    const bodyWidth = 168;
    const bodyHeight = (bodyWidth * image.naturalHeight) / image.naturalWidth;
    ctx.drawImage(image, -82, -152 + bob, bodyWidth, bodyHeight);
  } else {
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, -104, 96, 78, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }

  // 前轮最后画，压住车头下沿，像参考图里那样
  drawWheel(ctx, 53, -26, 28, kart.wheelSpin + 0.4);

  // 车头小灯的光
  const glow = ctx.createRadialGradient(72 + bob * 0.2, -79, 1, 72, -79, 30);
  glow.addColorStop(0, 'rgba(255, 238, 172, .55)');
  glow.addColorStop(1, 'rgba(255, 238, 172, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(72, -79, 30, 0, TAU);
  ctx.fill();

  ctx.restore();
}

/* ───────────────────────────────────────────────────────────────────────────
   粒子 / 飘字
   ─────────────────────────────────────────────────────────────────────────── */

export function drawParticles(ctx, particles, camX) {
  for (const particle of particles) {
    const x = particle.x - camX;
    if (x < -60 || x > 1340) continue;
    const life = particle.life / particle.maxLife;
    ctx.globalAlpha = Math.max(0, life) * (particle.alpha ?? 1);
    ctx.fillStyle = particle.color;
    if (particle.shape === 'spark') {
      ctx.save();
      ctx.translate(x, particle.y);
      ctx.rotate(particle.rotation ?? 0);
      ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size * 0.5);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(x, particle.y, particle.size * (0.4 + life * 0.7), 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawFloaters(ctx, floaters, camX) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const floater of floaters) {
    const progress = 1 - floater.life / floater.maxLife;
    ctx.globalAlpha = Math.max(0, floater.life / floater.maxLife);
    ctx.fillStyle = floater.color ?? BRASS_BRIGHT;
    ctx.font = floater.font ?? '700 22px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(floater.text, floater.x - camX, floater.y - progress * 42);
  }
  ctx.globalAlpha = 1;
}

/* ───────────────────────────────────────────────────────────────────────────
   HUD
   ─────────────────────────────────────────────────────────────────────────── */

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = 'rgba(35, 23, 13, .45)';
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, width, height, 4) : ctx.rect(x, y, width, height);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 211, 145, .22)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function drawHud(ctx, scene) {
  const { track, kart, stage } = scene;
  const width = scene.designWidth;
  const height = scene.designHeight;
  const time = scene.raceTime;
  const speed = Math.round(Math.abs(kart.vx) / 8);
  const distance = Math.max(0, Math.round((kart.x - (track.startX ?? 170)) / 10));
  const panelLeft = Math.round(width * 0.025);
  const panelW = Math.round(width * 0.31);
  const panelH = Math.round(height * 0.092);
  const panelTop = Math.round(height * 0.02);
  const right = width - panelLeft;
  const panelRightW = Math.round(width * 0.28);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  /* 左上：关卡 / 计时 */
  panel(ctx, panelLeft, panelTop, panelW, panelH);
  ctx.fillStyle = BRASS_BRIGHT;
  ctx.font = '600 10px "SFMono-Regular", Consolas, monospace';
  ctx.letterSpacing = '2px';
  ctx.fillText(`STAGE ${String(stage).padStart(2, '0')} · 无风之地`, panelLeft + 14, panelTop + 18);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = CREAM;
  ctx.font = '600 24px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(formatTime(time), panelLeft + 14, panelTop + 46);
  ctx.fillStyle = MUTED;
  ctx.font = '9px "SFMono-Regular", Consolas, monospace';
  ctx.letterSpacing = '1.2px';
  ctx.fillText('CHECKPOINTS', panelLeft + 14, panelTop + 68);
  ctx.letterSpacing = '0px';

  // 检查点点位
  track.checkpoints.forEach((checkpoint, index) => {
    const x = panelLeft + 104 + index * 20;
    const y = panelTop + 68;
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + 6, y);
    ctx.lineTo(x, y + 6);
    ctx.lineTo(x - 6, y);
    ctx.closePath();
    ctx.fillStyle = checkpoint.passed ? BRASS_BRIGHT : 'rgba(248, 236, 207, .18)';
    ctx.fill();
    ctx.strokeStyle = checkpoint.passed ? BRASS : 'rgba(248, 236, 207, .28)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  /* 右上：得分 / 里程 / 速度 */
  const rightPanelX = right - panelRightW;
  panel(ctx, rightPanelX, panelTop, panelRightW, panelH);
  ctx.textAlign = 'right';
  ctx.fillStyle = BRASS_BRIGHT;
  ctx.font = '600 10px "SFMono-Regular", Consolas, monospace';
  ctx.letterSpacing = '2px';
  ctx.fillText('SCORE', right - 14, panelTop + 18);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = CREAM;
  ctx.font = '600 26px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(String(scene.score).padStart(5, '0'), right - 14, panelTop + 46);

  ctx.fillStyle = MUTED;
  ctx.font = '9px "SFMono-Regular", Consolas, monospace';
  ctx.letterSpacing = '1.4px';
  ctx.textAlign = 'left';
  ctx.fillText(`${String(distance).padStart(4, '0')} M`, rightPanelX + 14, panelTop + 68);
  ctx.textAlign = 'right';
  ctx.fillText(`${String(speed).padStart(3, '0')} KM/H`, right - 14, panelTop + 68);
  ctx.letterSpacing = '0px';

  /* 中间：速度条 */
  const speedPct = clamp(Math.abs(kart.vx) / 640, 0, 1);
  const barWidth = Math.min(200, width * 0.28);
  const barX = (width - barWidth) / 2;
  const barY = Math.round(height * 0.045);
  ctx.fillStyle = 'rgba(248, 236, 207, .14)';
  ctx.fillRect(barX, barY, barWidth, 3);
  const bar = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
  bar.addColorStop(0, '#9fb9b0');
  bar.addColorStop(0.55, BRASS);
  bar.addColorStop(1, '#d97c4d');
  ctx.fillStyle = bar;
  ctx.fillRect(barX, barY, barWidth * speedPct, 3);
  ctx.fillStyle = 'rgba(248, 236, 207, .34)';
  ctx.font = '8px "SFMono-Regular", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.letterSpacing = '2.5px';
  ctx.fillText('WINDLESS DUNES', width / 2, barY - 10);
  ctx.letterSpacing = '0px';

  /* 中央提示：前 7 秒显示操作说明 */
  if (scene.state === 'race' && scene.raceTime < 7) {
    const alpha = clamp(7 - scene.raceTime, 0, 1) * clamp(scene.raceTime, 0, 1);
    ctx.globalAlpha = alpha * 0.9;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(248, 236, 207, .8)';
    ctx.font = '12px "SFMono-Regular", Consolas, monospace';
    ctx.letterSpacing = '1px';
    const hint = scene.controlHint || 'W / ↑ 油门 · S / ↓ 刹车 · A / D 车身 · SPACE 跳跃';
    ctx.fillText(hint, width / 2, scene.designHeight - 26);
    ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  /* 检查点通过时的大字 */
  if (scene.banner && scene.banner.life > 0) {
    const { life, maxLife, text, color } = scene.banner;
    const alpha = clamp(life / 0.4, 0, 1) * clamp((maxLife - life) / 0.2, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = color ?? BRASS_BRIGHT;
    ctx.font = '700 34px "Cormorant Garamond", Georgia, serif';
    ctx.letterSpacing = '10px';
    ctx.fillText(text, width / 2, height * 0.23);
    ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  /* 起跑倒计时 */
  if (scene.state === 'countdown') {
    const count = Math.max(1, Math.ceil(scene.countdown));
    const fraction = scene.countdown - Math.floor(scene.countdown);
    const cy = height * 0.36;
    const halo = ctx.createRadialGradient(width / 2, cy - 10, 20, width / 2, cy, 180);
    halo.addColorStop(0, 'rgba(43, 26, 14, .46)');
    halo.addColorStop(0.55, 'rgba(43, 26, 14, .18)');
    halo.addColorStop(1, 'rgba(43, 26, 14, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(width / 2 - 220, cy - 150, 440, 330);

    ctx.textAlign = 'center';
    ctx.globalAlpha = clamp(0.55 + fraction * 0.45, 0, 1);
    ctx.save();
    ctx.font = '700 116px "Cormorant Garamond", Georgia, serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(33, 19, 9, .55)';
    ctx.strokeText(String(count), width / 2, cy + 4);
    ctx.fillStyle = '#fdf3da';
    ctx.fillText(String(count), width / 2, cy + 4);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(248, 236, 207, .72)';
    ctx.font = '11px "SFMono-Regular", Consolas, monospace';
    ctx.letterSpacing = '5px';
    ctx.fillText('ENGINE WARM', width / 2, cy + 50);
    ctx.letterSpacing = '0px';
  }

  if (scene.state === 'race' && scene.goFlash > 0) {
    ctx.globalAlpha = clamp(scene.goFlash / 0.6, 0, 1);
    ctx.textAlign = 'center';
    ctx.save();
    ctx.font = '700 74px "Cormorant Garamond", Georgia, serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(33, 19, 9, .5)';
    ctx.letterSpacing = '12px';
    ctx.strokeText('GO', width / 2, height * 0.36);
    ctx.fillStyle = BRASS_BRIGHT;
    ctx.fillText('GO', width / 2, height * 0.36);
    ctx.restore();
    ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  if (scene.state === 'finish') {
    ctx.globalAlpha = 0.9;
    ctx.textAlign = 'center';
    ctx.fillStyle = CREAM;
    ctx.font = '700 64px "Cormorant Garamond", Georgia, serif';
    ctx.letterSpacing = '14px';
    ctx.fillText('FINISH', width / 2, height * 0.36);
    ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  if (scene.state === 'crashed') {
    ctx.globalAlpha = clamp(scene.crashTimer / 1.1, 0, 1) * 0.9;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2b5a0';
    ctx.font = '700 36px "Cormorant Garamond", Georgia, serif';
    ctx.letterSpacing = '8px';
    ctx.fillText('WIPEOUT', width / 2, height * 0.34);
    ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/* ───────────────────────────────────────────────────────────────────────────
   收尾
   ─────────────────────────────────────────────────────────────────────────── */

export function drawSpeedFx(ctx, kart, width, height, time) {
  const speed = Math.abs(kart.vx);
  if (speed < 430) return;
  const intensity = clamp((speed - 430) / 300, 0, 1);
  ctx.save();
  ctx.strokeStyle = `rgba(255, 245, 217, ${0.06 + intensity * 0.12})`;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 9; i += 1) {
    const y = height * (0.18 + i * 0.065) + Math.sin(time * 2 + i) * 8;
    const x = wrap(time * (120 + i * 17) + i * 210, width + 360) - 240;
    const length = 46 + i * 18;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y - 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawVignette(ctx, width, height) {
  // 顶部压一点暖色，HUD 在浅金色天空上才读得清
  const top = ctx.createLinearGradient(0, 0, 0, height * 0.26);
  top.addColorStop(0, 'rgba(42, 25, 13, .34)');
  top.addColorStop(0.55, 'rgba(42, 25, 13, .12)');
  top.addColorStop(1, 'rgba(42, 25, 13, 0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, width, height * 0.27);

  const vignette = ctx.createRadialGradient(width / 2, height * 0.46, height * 0.24, width / 2, height * 0.5, height * 0.82);
  vignette.addColorStop(0, 'rgba(21, 13, 7, 0)');
  vignette.addColorStop(0.72, 'rgba(21, 13, 7, .10)');
  vignette.addColorStop(1, 'rgba(16, 10, 5, .42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  const bottom = ctx.createLinearGradient(0, height * 0.72, 0, height);
  bottom.addColorStop(0, 'rgba(44, 27, 14, 0)');
  bottom.addColorStop(1, 'rgba(44, 27, 14, .30)');
  ctx.fillStyle = bottom;
  ctx.fillRect(0, height * 0.7, width, height * 0.3);
}
