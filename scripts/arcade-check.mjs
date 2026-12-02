/**
 * 无风之地 · 画中游戏厅验收
 *
 * 先启动站点：
 *   npm run dev
 * 再运行：
 *   npm run arcade:check
 *
 * 覆盖：挂画变屏幕、卡带架、锁定卡带、卡丁车、跳跃、暂停、
 * 冲线结算、下一关、键位映射、退出还原、localStorage 持久化。
 */
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5173';
const OUT = '.artifacts/arcade-check';
fs.mkdirSync(OUT, { recursive: true });

let failures = 0;
const check = (condition, label, detail = '') => {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    failures += 1;
    console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
};

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--hide-scrollbars'],
});

const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text());
});

try {
  console.log(`\n无风之地 · 画中游戏厅验收 · ${BASE_URL}\n`);

  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.getElementById('app')?.dataset.booted === 'true', null, { timeout: 45000 });
  await page.waitForTimeout(700);

  // 打开挂画
  await page.evaluate(() => window.__UC_APP__.scene.focusPainting());
  await page.waitForFunction(
    () => window.__UC_APP__.arcade?.isOpen === true && window.__UC_APP__.scene.rig.tween === null,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(300);

  const state0 = await page.evaluate(() => window.__UC_APP__.arcade.getState());
  check(state0.isOpen && state0.view === 'menu', '挂画打开卡带架');
  check(
    state0.screen.width === 720 && Math.abs(state0.screen.height / state0.screen.width - 948 / 720) < 0.01,
    '画布保持竖幅比例',
    JSON.stringify(state0.screen),
  );

  const screenMaterial = await page.evaluate(() => ({
    type: window.__UC_APP__.scene.paintingArtwork?.material?.type,
    hasMap: Boolean(window.__UC_APP__.scene.paintingArtwork?.material?.map),
  }));
  check(screenMaterial.type === 'MeshBasicMaterial' && screenMaterial.hasMap, '挂画临时变成屏幕材质');

  const rect = await page.evaluate(() => window.__UC_APP__.scene.getPaintingScreenRect());
  const clip = {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.w),
    height: Math.round(rect.h),
  };
  await page.screenshot({ path: `${OUT}/01-cartridge-shelf.png`, clip });

  // 卡带切换 / 未开放卡带
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(450);
  check((await page.evaluate(() => window.__UC_APP__.arcade.getState().selected)) === 'plane', '方向键切换卡带');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(350);
  check((await page.evaluate(() => window.__UC_APP__.arcade.getState().active)) === null, '未开放卡带不会进入');
  check((await page.locator('.arcade-toast').textContent()).includes('准备中'), '未开放卡带给出提示');
  await page.screenshot({ path: `${OUT}/02-locked-cartridge.png`, clip });

  // 进入卡丁车
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__UC_APP__.arcade?.active?.scene?.state === 'race', null, { timeout: 20000 });
  check(true, '卡丁车进入比赛');

  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1800);
  await page.keyboard.up('KeyW');
  const drove = await page.evaluate(() => {
    const scene = window.__UC_APP__.arcade.active.scene;
    return { x: scene.kart.x, score: scene.score };
  });
  check(drove.x > 400, 'W 前进', JSON.stringify(drove));

  // 把车先放回地面再测跳跃，避免刚好冲过坡顶、人在空中导致按键被忽略。
  await page.evaluate(() => {
    const scene = window.__UC_APP__.arcade.active.scene;
    scene.kart.vx = 0;
    scene.kart.vy = 0;
    scene.kart.y = scene.track.terrainY(scene.kart.x);
    scene.kart.groundY = scene.kart.y;
    scene.kart.grounded = true;
  });
  await page.waitForTimeout(100);
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  const jumped = await page.evaluate(() => {
    const scene = window.__UC_APP__.arcade.active.scene;
    return { grounded: scene.kart.grounded, vy: scene.kart.vy };
  });
  check(!jumped.grounded && jumped.vy < 0, 'Space 跳跃', JSON.stringify(jumped));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/03-embedded-kart.png`, clip });

  // 暂停 / 继续
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  check((await page.evaluate(() => window.__UC_APP__.arcade.getState().modal)) === 'pause', 'Esc 暂停');
  await page.screenshot({ path: `${OUT}/04-pause.png`, clip });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  check((await page.evaluate(() => window.__UC_APP__.arcade.getState().modal)) === null, 'Esc 继续');

  // 真冲线，看结算页
  await page.evaluate(() => {
    const scene = window.__UC_APP__.arcade.active.scene;
    const x = scene.track.finishX - 40;
    scene.kart.x = x;
    scene.kart.y = scene.track.terrainY(x);
    scene.kart.groundY = scene.kart.y;
    scene.kart.vx = 420;
    scene.kart.vy = 0;
    scene.kart.grounded = true;
    scene.camX = x - scene.designWidth * 0.34;
  });
  await page.waitForFunction(() => window.__UC_APP__.arcade?.modal === 'result', null, { timeout: 10000 });
  check(true, '冲线进入结算页');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/05-stage-clear.png`, clip });

  // 下一关
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  const nextState = await page.evaluate(() => window.__UC_APP__.arcade.getState());
  check(nextState.stage === 2 && nextState.modal === null, 'Enter 进入下一关', JSON.stringify({ stage: nextState.stage }));

  // 键位映射
  await page.locator('#arcade-keymap').click();
  await page.waitForTimeout(350);
  check((await page.evaluate(() => window.__UC_APP__.arcade.getState().keymapOpen)) === true, '键位映射打开');
  await page.screenshot({ path: `${OUT}/06-keymap.png` });

  const before = await page.evaluate(() => window.__UC_APP__.arcade.getState().keymap.jump);
  check(JSON.stringify(before) === '["Space"]', '默认跳跃键仍是 Space', JSON.stringify(before));

  await page.locator('[data-key-action="jump"][data-key-slot="0"]').click();
  await page.waitForTimeout(150);
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(250);
  const rebound = await page.evaluate(() => window.__UC_APP__.arcade.getState().keymap);
  check(JSON.stringify(rebound.jump) === '["KeyJ"]', '跳跃改绑 J', JSON.stringify(rebound.jump));

  await page.locator('[data-keysheet-reset]').click();
  await page.waitForTimeout(250);
  const reset = await page.evaluate(() => window.__UC_APP__.arcade.getState().keymap.jump);
  check(JSON.stringify(reset) === '["Space"]', '恢复默认键位');

  // 再改成 J，关闭后应回暂停页
  await page.locator('[data-key-action="jump"][data-key-slot="0"]').click();
  await page.waitForTimeout(120);
  await page.keyboard.press('KeyJ');
  await page.waitForTimeout(250);
  await page.locator('[data-keysheet-done]').click();
  await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__UC_APP__.arcade.getState().modal)) === 'pause', '改键后回到暂停页');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);

  // 返回选单
  await page.locator('#arcade-back').click();
  await page.waitForTimeout(600);
  check((await page.evaluate(() => window.__UC_APP__.arcade.getState().view)) === 'menu', '返回卡带架');

  // 退出并还原挂画
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1500);
  const closed = await page.evaluate(() => ({
    open: window.__UC_APP__.arcade.isOpen,
    mode: document.getElementById('app').dataset.mode,
    focused: window.__UC_APP__.scene.focusedPainting,
    hasScreen: Boolean(window.__UC_APP__.scene.paintingScreen),
    material: window.__UC_APP__.scene.paintingArtwork?.material?.type,
    jump: JSON.parse(localStorage.getItem('uc.games.keymap.v1') || '{}').games?.kart?.jump,
  }));
  check(!closed.open && closed.mode === 'overview' && !closed.focused, '关闭后回到咖啡馆');
  check(!closed.hasScreen && closed.material === 'MeshStandardMaterial', '挂画原材质还原');
  check(JSON.stringify(closed.jump) === '["KeyJ"]', '键位持久化到 localStorage', JSON.stringify(closed.jump));
  await page.screenshot({ path: `${OUT}/07-painting-restored.png` });

  check(errors.length === 0, '没有 console 错误', errors.slice(0, 3).join(' | '));
} catch (error) {
  failures += 1;
  console.error('\n验收中断:', error);
} finally {
  await browser.close();
}

if (failures > 0) {
  console.error(`\n${failures} 项检查失败。`);
  process.exit(1);
}
console.log(`\n画中游戏厅验收通过。截图在 ${OUT}/。\n`);
