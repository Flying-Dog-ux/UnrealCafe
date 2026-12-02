/**
 * 画中 HUD · 暂停 / 结算
 *
 * 这些不是 DOM 弹窗，而是直接画到挂画的 canvas 上。
 * 引擎停下后由 GameConsole 调用一次；贴图重新上传，画就会停在暂停/结算页。
 *
 * 排版全部相对面板计算，避免出现「下一关」那一行正好压在面板底边上的情况。
 */

import { clamp } from '../utils.js';

const CREAM = '#f7ecd6';
const BRASS_BRIGHT = '#f3d391';
const FAINT = 'rgba(247, 236, 214, .26)';

const SERIF = '"Cormorant Garamond", "Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif';
const MONO = '"SFMono-Regular", "Cascadia Mono", "Consolas", "Liberation Mono", monospace';
const font = (size, weight = 400, family = SERIF) => `${weight} ${size}px ${family}`;

function spaced(ctx, text, x, y, spacing = 0) {
  ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function roundRect(ctx, x, y, w, h, r = 3) {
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

function scrim(ctx, w, h) {
  ctx.fillStyle = 'rgba(8, 5, 3, .6)';
  ctx.fillRect(0, 0, w, h);
  const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.12, w / 2, h / 2, h * 0.72);
  grad.addColorStop(0, 'rgba(8, 5, 3, 0)');
  grad.addColorStop(1, 'rgba(8, 5, 3, .58)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function makePanel(ctx, w, h, widthRatio, heightRatio) {
  const pw = Math.min(w * widthRatio, 640);
  const ph = Math.min(h * heightRatio, 560);
  const px = (w - pw) / 2;
  const py = (h - ph) / 2;
  const bg = ctx.createLinearGradient(0, py, 0, py + ph);
  bg.addColorStop(0, 'rgba(39, 24, 13, .97)');
  bg.addColorStop(1, 'rgba(16, 10, 5, .98)');
  ctx.fillStyle = bg;
  roundRect(ctx, px, py, pw, ph, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 196, 127, .5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 196, 127, .12)';
  ctx.strokeRect(px + 6, py + 6, pw - 12, ph - 12);

  // 四角的小金线
  const len = Math.round(Math.min(16, pw * 0.035));
  ctx.strokeStyle = 'rgba(232, 196, 127, .54)';
  for (const [cx, cy, sx, sy] of [
    [px + 12, py + 12, 1, 1],
    [px + pw - 12, py + 12, -1, 1],
    [px + 12, py + ph - 12, 1, -1],
    [px + pw - 12, py + ph - 12, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * len, cy);
    ctx.stroke();
  }

  return { x: px, y: py, w: pw, h: ph };
}

/** A controller-prompt triplet: [KEY] above / label below, evenly spaced. */
function drawKeyPrompts(ctx, box, items, y) {
  const positions = items.length === 3 ? [0.22, 0.5, 0.78] : items.map((_, i) => (i + 1) / (items.length + 1));
  const keySize = Math.round(box.w * 0.021);
  const labelSize = Math.round(box.w * 0.0175);
  items.forEach((item, index) => {
    const cx = box.x + box.w * positions[index];
    const keyText = item[0];
    const label = item[1];
    ctx.font = font(keySize, 500, MONO);
    const chipW = Math.max(keySize * 2.2, ctx.measureText(keyText).width + keySize * 1.1);
    const chipH = Math.round(keySize * 1.9);
    const chipX = cx - chipW / 2;
    const chipY = y;

    roundRect(ctx, chipX, chipY, chipW, chipH, 2.5);
    ctx.fillStyle = item[2] === 'accent' ? 'rgba(232, 196, 127, .16)' : 'rgba(255, 244, 220, .04)';
    ctx.fill();
    ctx.strokeStyle = item[2] === 'accent' ? 'rgba(243, 211, 145, .7)' : 'rgba(247, 236, 214, .24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = item[2] === 'accent' ? BRASS_BRIGHT : 'rgba(247, 236, 214, .78)';
    ctx.font = font(keySize, 500, MONO);
    spaced(ctx, keyText, cx, chipY + chipH / 2 + 0.5, keySize > 13 ? 1 : 0.5);

    ctx.fillStyle = 'rgba(247, 236, 214, .52)';
    ctx.font = font(labelSize, 400, SERIF);
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, cx, chipY + chipH + Math.round(box.h * 0.035));
  });
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width:number,height:number,gameTitle:string,stage:number,timeLabel:string,score:number,controlHint:string}} state
 */
export function drawPauseOverlay(ctx, state) {
  const { width: w, height: h } = state;
  scrim(ctx, w, h);
  const box = makePanel(ctx, w, h, 0.86, 0.52);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(243, 211, 145, .62)';
  ctx.font = font(Math.round(box.w * 0.022), 400, MONO);
  spaced(ctx, 'PAUSED · 无风之地', w / 2, box.y + box.h * 0.09, 2.5);

  ctx.fillStyle = CREAM;
  ctx.font = font(Math.round(box.w * 0.084), 400, SERIF);
  ctx.fillText('停一停', w / 2, box.y + box.h * 0.21);

  ctx.fillStyle = 'rgba(247, 236, 214, .5)';
  ctx.font = font(Math.round(box.w * 0.028), 400, SERIF);
  ctx.fillText(
    `${state.gameTitle ?? '蛋壳卡丁车'} · STAGE ${String(state.stage ?? 1).padStart(2, '0')}`,
    w / 2,
    box.y + box.h * 0.265,
  );

  // 三个小统计
  const stats = [
    ['用时', state.timeLabel ?? '00:00.00'],
    ['得分', String(state.score ?? 0).padStart(5, '0')],
    ['状态', '停着'],
  ];
  stats.forEach(([label, value], index) => {
    const cx = box.x + box.w * (0.26 + index * 0.24);
    ctx.fillStyle = 'rgba(247, 236, 214, .32)';
    ctx.font = font(Math.round(box.w * 0.018), 400, MONO);
    spaced(ctx, label, cx, box.y + box.h * 0.36, 1.2);
    ctx.fillStyle = CREAM;
    ctx.font = font(Math.round(box.w * 0.04), 400, SERIF);
    ctx.fillText(value, cx, box.y + box.h * 0.41);
  });

  ctx.strokeStyle = 'rgba(247, 236, 214, .12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(box.x + box.w * 0.1, box.y + box.h * 0.47);
  ctx.lineTo(box.x + box.w * 0.9, box.y + box.h * 0.47);
  ctx.stroke();

  ctx.fillStyle = 'rgba(247, 236, 214, .46)';
  ctx.font = font(Math.round(box.w * 0.019), 400, MONO);
  spaced(ctx, state.controlHint ?? '', w / 2, box.y + box.h * 0.53, 0.8);

  drawKeyPrompts(
    ctx,
    box,
    [
      ['ESC', '继续', 'accent'],
      ['M', '返回选单'],
      ['KEY', '键位映射'],
    ],
    box.y + box.h * 0.63,
  );

  ctx.fillStyle = FAINT;
  ctx.font = font(Math.round(box.w * 0.0165), 400, SERIF);
  ctx.fillText('改过的键位只影响这一盘卡带；默认键位永远还在。', w / 2, box.y + box.h * 0.86);
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{width:number,height:number,stage:number,timeLabel:string,score:number,stageScore:number,distance:number,flips:number,checkpoints:number,isBest:boolean,bestTime:number|null}} detail
 */
export function drawResultOverlay(ctx, detail) {
  const { width: w, height: h } = detail;
  scrim(ctx, w, h);
  const box = makePanel(ctx, w, h, 0.9, 0.62);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(243, 211, 145, .64)';
  ctx.font = font(Math.round(box.w * 0.021), 400, MONO);
  spaced(ctx, `STAGE ${String(detail.stage).padStart(2, '0')} CLEAR`, w / 2, box.y + box.h * 0.065, 2.5);

  ctx.fillStyle = CREAM;
  ctx.font = font(Math.round(box.w * 0.066), 400, SERIF);
  ctx.fillText('黄昏还在往前', w / 2, box.y + box.h * 0.14);

  ctx.fillStyle = BRASS_BRIGHT;
  ctx.font = font(Math.round(box.w * 0.1), 400, SERIF);
  ctx.fillText(detail.timeLabel ?? '00:00.00', w / 2, box.y + box.h * 0.255);

  if (detail.isBest) {
    ctx.fillStyle = 'rgba(243, 211, 145, .9)';
    ctx.font = font(Math.round(box.w * 0.019), 400, MONO);
    spaced(ctx, 'NEW BEST · 新纪录', w / 2, box.y + box.h * 0.295, 2);
  } else if (detail.bestTime) {
    ctx.fillStyle = 'rgba(247, 236, 214, .42)';
    ctx.font = font(Math.round(box.w * 0.017), 400, MONO);
    spaced(ctx, `BEST ${formatBest(detail.bestTime)}`, w / 2, box.y + box.h * 0.295, 1.6);
  }

  // 四格统计
  const stats = [
    ['本关得分', `+${detail.stageScore ?? 0}`],
    ['检查点', `${detail.checkpoints ?? 0} / 3`],
    ['空翻', String(detail.flips ?? 0)],
    ['里程', `${detail.distance ?? 0} m`],
  ];
  const gap = 8;
  const gridW = box.w * 0.8;
  const cellW = (gridW - gap * 3) / 4;
  const gridX = w / 2 - gridW / 2;
  const gridY = box.y + box.h * 0.35;
  const cellH = box.h * 0.15;
  stats.forEach(([label, value], index) => {
    const cx = gridX + index * (cellW + gap);
    ctx.fillStyle = 'rgba(255, 244, 220, .035)';
    ctx.fillRect(cx, gridY, cellW, cellH);
    ctx.strokeStyle = 'rgba(247, 236, 214, .1)';
    ctx.strokeRect(cx, gridY, cellW, cellH);
    ctx.fillStyle = 'rgba(247, 236, 214, .36)';
    ctx.font = font(Math.round(box.w * 0.017), 400, MONO);
    spaced(ctx, label, cx + cellW / 2, gridY + cellH * 0.34, 0.8);
    ctx.fillStyle = CREAM;
    ctx.font = font(Math.round(box.w * 0.038), 400, SERIF);
    ctx.fillText(value, cx + cellW / 2, gridY + cellH * 0.72);
  });

  ctx.fillStyle = 'rgba(247, 236, 214, .46)';
  ctx.font = font(Math.round(box.w * 0.018), 400, SERIF);
  ctx.fillText('地图会继续往右长；下一关的坡是新的。', w / 2, box.y + box.h * 0.59);

  drawKeyPrompts(
    ctx,
    box,
    [
      ['ENTER', '下一关', 'accent'],
      ['R', '重试本关'],
      ['M', '返回选单'],
    ],
    box.y + box.h * 0.68,
  );

  ctx.fillStyle = FAINT;
  ctx.font = font(Math.round(box.w * 0.015), 400, MONO);
  spaced(ctx, `无风之地 · STAGE ${String(detail.stage).padStart(2, '0')} · 共 ${detail.checkpoints ?? 0}/3 检查点`, w / 2, box.y + box.h * 0.92, 1.2);
}

function formatBest(seconds) {
  const total = Math.max(0, Number(seconds) || 0);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(Math.floor(total % 60)).padStart(2, '0');
  const cs = String(Math.floor((total * 100) % 100)).padStart(2, '0');
  return `${mm}:${ss}.${cs}`;
}

export function drawScreenFlash(ctx, width, height, alpha = 0.5) {
  ctx.fillStyle = `rgba(255, 246, 220, ${clamp(alpha, 0, 1)})`;
  ctx.fillRect(0, 0, width, height);
}
