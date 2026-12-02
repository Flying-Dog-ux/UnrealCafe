/**
 * 蛋壳卡丁车 · 赛道
 *
 * 地图是「无风之地」的背景 SVG，但它可以无限延伸：
 *  - 背景由 world-sunset.svg 横向平铺而成（SVG 本身首尾同高，接缝看不见）；
 *  - 前景地面用一条连续的解析曲线生成，x 可以一直往右走；
 *  - 每个 Stage 换一个种子，坡、坡道、咖啡豆和瓶子都重新长出来。
 *
 * 这里不碰 canvas，也不碰输入：只有几何、道具和关卡数据。
 */

import { TAU, createRandom } from '../../utils.js';

export const STAGE_BASE_LENGTH = 9200;
export const STAGE_LENGTH_STEP = 1400;

/**
 * Build a deterministic stage.
 * @returns {{
 *   stage:number, seed:number, length:number, base:number,
 *   terms:Array, ramps:Array, checkpoints:Array, finishX:number,
 *   coins:Array, bottles:Array, markers:Array, tufts:Array,
 *   terrainY:(x:number)=>number, slopeAt:(x:number)=>number
 * }}
 */
export function createStage(stage = 1, { reducedMotion = false, baseY = 660 } = {}) {
  const seed = 7307 + stage * 9187.13;
  const rng = createRandom(Math.floor(seed));
  const length = STAGE_BASE_LENGTH + (stage - 1) * STAGE_LENGTH_STEP;
  const base = baseY + (rng() * 26 - 13);

  const terms = [
    { amp: 30 + rng() * 12, len: 1380 + rng() * 420, phase: rng() * TAU },
    { amp: 13 + rng() * 9, len: 540 + rng() * 210, phase: rng() * TAU },
    { amp: 5 + rng() * 4, len: 220 + rng() * 90, phase: rng() * TAU },
  ];

  // 每隔一段距离来一个可以起跳的沙丘坡道。第一个放在起跑线之后。
  const ramps = [];
  for (let x = 980 + rng() * 220; x < length - 620; x += 1180 + rng() * 620) {
    ramps.push({
      x,
      amp: 48 + rng() * 34,
      width: 118 + rng() * 52,
    });
  }

  const checkpoints = [0.3, 0.55, 0.8].map((fraction, index) => ({
    index: index + 1,
    x: Math.round(length * fraction),
    passed: false,
  }));

  const finishX = length;

  const terrainY = (x) => {
    let y = base;
    for (const term of terms) {
      y += term.amp * Math.sin((x / term.len) * TAU + term.phase);
    }
    for (const ramp of ramps) {
      const u = (x - ramp.x) / ramp.width;
      y -= ramp.amp * Math.exp(-u * u);
    }
    return y;
  };

  const slopeAt = (x) => {
    let slope = 0;
    for (const term of terms) {
      slope += ((term.amp * TAU) / term.len) * Math.cos((x / term.len) * TAU + term.phase);
    }
    for (const ramp of ramps) {
      const u = (x - ramp.x) / ramp.width;
      // d/dx of -amp * exp(-u²) = +amp * exp(-u²) * 2u/width
      slope += ramp.amp * Math.exp(-u * u) * ((2 * u) / ramp.width);
    }
    return slope;
  };

  // 起跑线放在一段相对平的地方，免得一松手就往回溜。
  let startX = 190;
  let flattest = Infinity;
  for (let x = 160; x <= 640; x += 4) {
    const slope = Math.abs(slopeAt(x));
    if (slope < flattest) {
      flattest = slope;
      startX = x;
    }
  }

  /* ── 咖啡豆：成串地摆，偶尔排成小拱 ─────────────────────────────────── */
  const coins = [];
  let coinId = 0;
  for (let groupX = 520; groupX < finishX - 520; groupX += 560 + rng() * 180) {
    const count = rng() > 0.3 ? 4 : 3;
    for (let k = 0; k < count; k += 1) {
      const x = groupX + k * 54;
      const lift = Math.sin((k / Math.max(1, count - 1)) * Math.PI) * (24 + rng() * 18);
      coins.push({
        id: coinId,
        x,
        y: terrainY(x) - 72 - lift,
        phase: rng() * TAU,
        taken: false,
      });
      coinId += 1;
    }
  }

  // 终点前放一串金币，作为最后的奖励
  for (let k = 0; k < 5; k += 1) {
    const x = finishX - 460 + k * 58;
    coins.push({
      id: coinId,
      x,
      y: terrainY(x) - 86 - Math.sin((k / 4) * Math.PI) * 32,
      phase: rng() * TAU,
      taken: false,
    });
    coinId += 1;
  }

  /* ── 玻璃瓶障碍：立在路中间的小坏东西 ───────────────────────────────── */
  const bottles = [];
  let bottleId = 0;
  for (let x = 820; x < finishX - 620; x += 620 + rng() * 260) {
    if (checkpoints.some((cp) => Math.abs(cp.x - x) < 190)) continue;
    if (ramps.some((ramp) => Math.abs(ramp.x - x) < 150)) continue;
    bottles.push({
      id: bottleId,
      x,
      y: terrainY(x),
      tilt: (rng() - 0.5) * 0.16,
      color: rng() > 0.45 ? 'green' : 'amber',
      hit: false,
    });
    bottleId += 1;
  }

  /* ── 路边的木牌 / 草丛：纯装饰，让速度看得出来 ──────────────────────── */
  const markers = [];
  for (let x = 300; x < finishX + 200; x += 420) {
    markers.push({
      x,
      kind: Math.round(x / 420) % 3 === 0 ? 'cup' : 'post',
      lean: (rng() - 0.5) * 0.12,
    });
  }

  const tufts = [];
  for (let x = -400; x < 16000; x += 74 + rng() * 70) {
    tufts.push({
      x,
      h: 5 + rng() * 9,
      blades: 2 + Math.floor(rng() * 3),
      alpha: 0.2 + rng() * 0.3,
    });
  }

  return {
    stage,
    seed,
    length,
    base,
    terms,
    ramps,
    checkpoints,
    finishX,
    startX,
    coins,
    bottles,
    markers,
    tufts,
    reducedMotion,
    terrainY,
    slopeAt,
    speedScale: 1 + (stage - 1) * 0.045,
    coinValue: 25 + (stage - 1) * 5,
  };
}
