import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Rebuilds public/models/cafe.glb from the editable Blender source.
 *
 *   npm run assets:blender
 *
 * Blender resolution order:
 *   1. BLENDER_BIN environment variable
 *   2. known local install (D:\blender 4.5\blender.exe)
 *   3. `blender` on PATH
 */
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BLEND = path.join(ROOT, '咖啡馆1.blend');
const SCRIPT = path.join(ROOT, 'scripts', 'blender', 'export_scene.py');
const OUT = path.join(ROOT, 'public', 'models', 'cafe.glb');

const candidates = [
  process.env.BLENDER_BIN,
  'D:\\blender 4.5\\blender.exe',
  'blender',
].filter(Boolean);

if (!fs.existsSync(BLEND)) {
  console.error(`Blender source not found: ${BLEND}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });

let blender = null;
for (const candidate of candidates) {
  if (candidate === 'blender') {
    blender = candidate;
    break;
  }
  if (fs.existsSync(candidate)) {
    blender = candidate;
    break;
  }
}

console.log(`[assets] blender: ${blender}`);
console.log(`[assets] source:  ${BLEND}`);

const child = spawn(
  blender,
  [BLEND, '-b', '--python', SCRIPT, '--', OUT],
  { stdio: 'inherit', cwd: ROOT },
);

child.on('error', (error) => {
  console.error('[assets] failed to start Blender:', error.message);
  console.error('[assets] set BLENDER_BIN to your Blender executable.');
  process.exit(1);
});

child.on('exit', (code) => {
  if (code !== 0) {
    console.error(`[assets] Blender exited with ${code}`);
    process.exit(code ?? 1);
  }
  const stat = fs.statSync(OUT);
  console.log(`[assets] wrote ${path.relative(ROOT, OUT)} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
});
