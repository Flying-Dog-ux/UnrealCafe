import * as THREE from 'three';
// The back-wall painting is authored as an SVG (src/models/games2d/assets).
// It is also the source of the endless world in the painting arcade.
import paintingSvgUrl from '../models/games2d/assets/painting-sunset.svg?url';

/**
 * Re-materializes the Blender export in the browser.
 *
 * Why this exists:
 * - The .blend uses procedural wood / marble / painting shaders. glTF cannot
 *   carry Blender shader graphs, so those materials arrive without base colour
 *   maps and would render white.
 * - Meshes were exported without UV maps, so bitmap wood textures are not an
 *   option. Instead we inject a small world-space wood-grain shader into
 *   MeshPhysicalMaterial — no UVs required — and paint the two canvases with
 *   generated textures.
 *
 * Result: a warm, detailed scene that keeps the authored geometry + camera.
 */

const MATERIAL_DEFS = {
  Wood_Oak: { color: '#895630', roughness: 0.58, clearcoat: 0.14, clearcoatRoughness: 0.3, kind: 'wood', grain: 1.0 },
  Wood_Teak: { color: '#a06531', roughness: 0.52, clearcoat: 0.16, clearcoatRoughness: 0.28, kind: 'wood', grain: 1.05 },
  Wood_Walnut: { color: '#412716', roughness: 0.56, clearcoat: 0.18, clearcoatRoughness: 0.3, kind: 'wood', grain: 1.0 },
  Wood_Beech: { color: '#a9784b', roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.34, kind: 'wood', grain: 0.9 },

  Floor_Plank_A: { color: '#9b6c40', roughness: 0.5, clearcoat: 0.22, clearcoatRoughness: 0.26, kind: 'wood', grain: 1.2 },
  Floor_Plank_B: { color: '#ad7d4c', roughness: 0.48, clearcoat: 0.24, clearcoatRoughness: 0.24, kind: 'wood', grain: 1.2 },
  Floor_Plank_C: { color: '#825a33', roughness: 0.52, clearcoat: 0.18, clearcoatRoughness: 0.32, kind: 'wood', grain: 1.2 },
  Floor_Plank_D: { color: '#bb8f5c', roughness: 0.47, clearcoat: 0.24, clearcoatRoughness: 0.24, kind: 'wood', grain: 1.2 },

  Marble_Cream: { color: '#e6dbc8', roughness: 0.18, clearcoat: 0.42, clearcoatRoughness: 0.12, kind: 'stone' },
  Wall_Plaster: { color: '#d9cbb9', roughness: 0.94 },
  Trim_Ivory: { color: '#d8cab2', roughness: 0.5 },
  Panel_Paint_Green: { color: '#46543f', roughness: 0.5, clearcoat: 0.18, clearcoatRoughness: 0.4 },
  Panel_Paint_Deep: { color: '#2f3a29', roughness: 0.48, clearcoat: 0.2, clearcoatRoughness: 0.4 },
  Ceramic_White: { roughness: 0.12, clearcoat: 0.55, clearcoatRoughness: 0.06 },
  Ceramic_Teal: { roughness: 0.13, clearcoat: 0.55, clearcoatRoughness: 0.06 },
  Ceramic_Rust: { roughness: 0.14, clearcoat: 0.5, clearcoatRoughness: 0.07 },
  Metal_Brass: { roughness: 0.3, envMapIntensity: 1.6 },
  Metal_Copper: { roughness: 0.34, envMapIntensity: 1.5 },
  Metal_Steel: { roughness: 0.38, envMapIntensity: 1.3 },
  Metal_Dark: { roughness: 0.42, envMapIntensity: 1.1 },
  Fabric_Cushion: { roughness: 0.96 },
  Book_Cover: { roughness: 0.5 },
  Paper: { roughness: 0.9 },
  Terracotta: { roughness: 0.86 },
  Soil: { roughness: 1.0 },
  Leaf_Green: { roughness: 0.5 },
  Leaf_Light: { roughness: 0.48 },
  Coffee_Liquid: { roughness: 0.05, clearcoat: 0.9, clearcoatRoughness: 0.03 },
  Bulb_Emission: { emissiveIntensity: 2.3 },
  Shade_Inner: { emissiveIntensity: 0.9, side: 'double' },
};

const GLASS = new Set(['Glass_Window', 'Glass_Amber', 'Glass_Green', 'Glass_Dome']);

const SHADOW_BLACKLIST = /^(Wall_|Floor_|Ceiling_|Pendant_|Sconce|Bulb|Bean_|BookLine_|Bookmark_|Cherry_|CakeCream_|Cornice|Painting_|Stile_|Rail|Field_|Base_|SmallLeaf|Leaf_)/;

const WOOD_GLSL_COMMON = /* glsl */ `
float ucHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float ucValueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = ucHash21(i);
  float b = ucHash21(i + vec2(1.0, 0.0));
  float c = ucHash21(i + vec2(0.0, 1.0));
  float d = ucHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float ucFbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * ucValueNoise(p);
    p = p * 2.03 + 17.31;
    amplitude *= 0.5;
  }
  return value;
}
`;

/**
 * @param {THREE.Object3D} root
 * @param {THREE.WebGLRenderer} renderer
 * @returns {{ paintedTextures: THREE.Texture[], replacedPaintings: THREE.Mesh[] }}
 */
export function dressCafe(root, renderer) {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() ?? 1);
  const patched = new Map();
  const generated = [];

  root.updateMatrixWorld(true);

  const paintingMeshes = [];
  root.traverse((object) => {
    if (!object.isMesh) return;
    if (/^Painting_(Back|Left)_canvas$/.test(object.name)) paintingMeshes.push(object);
  });

  const replacedPaintings = installPaintings(root, paintingMeshes, anisotropy, generated);

  let seed = 0;
  root.traverse((object) => {
    if (!object.isMesh) return;
    if (replacedPaintings.includes(object)) return;

    const source = Array.isArray(object.material) ? object.material : [object.material];
    const materials = source.map((material) => {
      if (!material) return material;
      const name = material.name || '';
      const def = MATERIAL_DEFS[name];

      // Glass needs a little manual love: Blender alpha-blend meshes are
      // double-sided thin shells and cause depth artefacts otherwise.
      if (GLASS.has(name)) {
        const glass = material;
        glass.transparent = true;
        glass.depthWrite = false;
        glass.side = THREE.DoubleSide;
        glass.envMapIntensity = 1.8;
        if (name === 'Glass_Window') {
          glass.opacity = 0.62;
          glass.color.set('#96aca8');
          glass.roughness = 0.06;
          glass.metalness = 0.15;
          glass.emissive.set('#7d9694');
          glass.emissiveIntensity = 0.18;
          glass.envMapIntensity = 2.5;
        }
        glass.needsUpdate = true;
        return glass;
      }

      if (name === 'Bulb_Emission') {
        material.emissiveIntensity = 2.3;
        material.toneMapped = true;
        material.needsUpdate = true;
        return material;
      }

      if (!def) return material;

      // Non-wood materials are shared: patch once and reuse the clone.
      if (def.kind !== 'wood' && patched.has(name)) return patched.get(name);

      const unique = material.clone();
      unique.name = name;

      if (def.color) unique.color?.set(def.color);
      if (def.roughness !== undefined) unique.roughness = def.roughness;
      if (def.clearcoat !== undefined) unique.clearcoat = def.clearcoat;
      if (def.clearcoatRoughness !== undefined) unique.clearcoatRoughness = def.clearcoatRoughness;
      if (def.emissiveIntensity !== undefined && 'emissiveIntensity' in unique) {
        unique.emissiveIntensity = def.emissiveIntensity;
      }
      if (def.side === 'double') unique.side = THREE.DoubleSide;
      if (def.envMapIntensity !== undefined) unique.envMapIntensity = def.envMapIntensity;

      if (def.kind === 'wood') {
        decorateWood(unique, object, seed++);
      } else if (def.kind === 'stone') {
        decorateStone(unique, object, seed++);
      }

      unique.needsUpdate = true;
      if (def.kind !== 'wood') patched.set(name, unique);
      return unique;
    });

    object.material = Array.isArray(object.material) ? materials : materials[0];

    // Shadows: only decent-sized solid props. Tiny clutter casting shadows
    // multiplies draw calls with no visual payoff.
    const isGlass = GLASS.has(object.material?.name);
    const size = getMeshSize(object);
    const bigEnough = Math.max(size.x, size.y, size.z) > 0.22;
    object.castShadow = Boolean(bigEnough && !isGlass && !SHADOW_BLACKLIST.test(object.name));
    object.receiveShadow = true;
  });

  return { replacedPaintings, generated };
}

function getMeshSize(object) {
  if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
  const box = new THREE.Box3();
  box.copy(object.geometry.boundingBox);
  const size = new THREE.Vector3();
  box.getSize(size);
  return size;
}

function pickGrainAxes(object) {
  const size = getMeshSize(object);
  const entries = [
    ['x', size.x],
    ['y', size.y],
    ['z', size.z],
  ].sort((a, b) => b[1] - a[1]);

  const localAxes = {
    x: new THREE.Vector3(1, 0, 0),
    y: new THREE.Vector3(0, 1, 0),
    z: new THREE.Vector3(0, 0, 1),
  };

  const matrix = object.matrixWorld;
  const rotation = new THREE.Matrix3().setFromMatrix4(matrix);
  const candidates = entries.slice(0, 2).map(([key]) => {
    const axis = localAxes[key].clone().applyMatrix3(rotation).normalize();
    // Snap to a dominant world axis for clean grain direction.
    const abs = [Math.abs(axis.x), Math.abs(axis.y), Math.abs(axis.z)];
    const dominant = abs.indexOf(Math.max(...abs));
    axis.set(dominant === 0 ? Math.sign(axis.x) || 1 : 0, dominant === 1 ? Math.sign(axis.y) || 1 : 0, dominant === 2 ? Math.sign(axis.z) || 1 : 0);
    return axis;
  });

  const along = candidates[0] ?? new THREE.Vector3(0, 1, 0);
  let across = candidates[1] ?? new THREE.Vector3(1, 0, 0).cross(along).normalize();
  across.sub(along.clone().multiplyScalar(across.dot(along)));
  if (across.lengthSq() < 1e-5) across = new THREE.Vector3(1, 0, 0);
  across.normalize();
  return { along, across };
}

function decorateWood(material, object, seed) {
  const { along, across } = pickGrainAxes(object);
  const uniforms = {
    uUcSeed: { value: (seed % 97) * 0.618 + 0.27 },
    uUcAxis: { value: along },
    uUcAcross: { value: across },
    uUcStrength: { value: 0.22 },
  };

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform vec3 uUcAxis;
        uniform vec3 uUcAcross;
        varying vec3 vUcWorld;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vUcWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform vec3 uUcAxis;
        uniform vec3 uUcAcross;
        uniform float uUcSeed;
        uniform float uUcStrength;
        varying vec3 vUcWorld;
        ${WOOD_GLSL_COMMON}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float ucAlong = dot(vUcWorld, uUcAxis);
        float ucAcross = dot(vUcWorld, uUcAcross);
        float ucFlow = ucFbm(vec2(ucAlong * 1.15 + uUcSeed * 13.0, ucAcross * 9.0 + uUcSeed * 4.0));
        float ucRings = sin(ucAcross * 128.0 + ucFlow * 23.0 + uUcSeed * 9.0);
        float ucGrain = smoothstep(-0.28, 0.9, ucRings + (ucFlow - 0.5) * 0.55);
        float ucFibre = ucValueNoise(vec2(ucAlong * 26.0 + uUcSeed * 31.0, ucAcross * 390.0));
        float ucShade = 0.9 + ucGrain * 0.2 + (ucFibre - 0.5) * 0.08;
        float ucTint = (ucFbm(vec2(ucAlong * 0.45 + uUcSeed * 7.0, ucAcross * 2.2)) - 0.5) * 0.1;
        diffuseColor.rgb *= ucShade + ucTint;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.94, 0.86, 0.76), uUcStrength * 0.22);`,
      );
  };
  material.customProgramCacheKey = () => 'uc-wood-v1';
  material.needsUpdate = true;
}

function decorateStone(material, object, seed) {
  const uniforms = { uUcSeed: { value: (seed % 31) * 0.31 + 0.17 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vUcWorld;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vUcWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        uniform float uUcSeed;
        varying vec3 vUcWorld;
        ${WOOD_GLSL_COMMON}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec3 ucP = vUcWorld * 2.2 + uUcSeed * 9.0;
        float ucVein = ucFbm(vec2(ucP.x * 1.4 + ucP.y * 0.4, ucP.z * 0.8 + ucP.y * 1.2));
        float ucCrack = smoothstep(0.58, 0.61, ucFbm(vec2(ucP.x * 3.1 + ucP.z * 0.7, ucP.y * 0.45 + uUcSeed * 5.0)));
        float ucSpec = (ucVein - 0.5) * 0.06;
        diffuseColor.rgb *= 1.0 + ucSpec;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.82, 0.8, 0.78), ucCrack * 0.4);`,
      );
  };
  material.customProgramCacheKey = () => 'uc-stone-v1';
  material.needsUpdate = true;
}

/* ── Paintings ───────────────────────────────────────────────────────── */

function makeSunsetTexture(anisotropy, variant = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 840;
  const ctx = canvas.getContext('2d');

  if (variant === 0) {
    // Warm dusk over a hazy sea — the framed picture from the reference.
    const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, '#8aa9b8');
    sky.addColorStop(0.2, '#b6c8c9');
    sky.addColorStop(0.44, '#e0d6c0');
    sky.addColorStop(0.62, '#ecd2a2');
    sky.addColorStop(0.78, '#d7aa70');
    sky.addColorStop(1, '#b98554');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Hazy sun low on the horizon.
    const sun = ctx.createRadialGradient(455, 500, 8, 455, 500, 220);
    sun.addColorStop(0, 'rgba(255, 242, 206, 0.95)');
    sun.addColorStop(0.25, 'rgba(250, 224, 173, 0.6)');
    sun.addColorStop(1, 'rgba(250, 224, 173, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Hunched hills on the horizon.
    for (const [offset, color, alpha] of [
      [0.6, '#b9a78c', 0.3],
      [0.66, '#a98c6d', 0.22],
      [0.73, '#8f7357', 0.18],
    ]) {
      ctx.beginPath();
      ctx.moveTo(0, canvas.height * offset);
      for (let x = 0; x <= canvas.width; x += 32) {
        const y =
          canvas.height * offset +
          Math.sin(x * 0.008 + variant * 3.1) * 26 +
          Math.sin(x * 0.021 + 1.6) * 12;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(canvas.width, canvas.height);
      ctx.lineTo(0, canvas.height);
      ctx.closePath();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Soft sea band / paint texture.
    const sea = ctx.createLinearGradient(0, canvas.height * 0.74, 0, canvas.height);
    sea.addColorStop(0, 'rgba(156, 134, 108, 0)');
    sea.addColorStop(0.4, 'rgba(139, 116, 91, 0.28)');
    sea.addColorStop(1, 'rgba(110, 89, 68, 0.4)');
    ctx.fillStyle = sea;
    ctx.fillRect(0, canvas.height * 0.72, canvas.width, canvas.height * 0.28);

    for (let i = 0; i < 900; i++) {
      ctx.globalAlpha = Math.random() * 0.05;
      ctx.fillStyle = i % 2 ? '#f5ead6' : '#6f5c49';
      const w = 4 + Math.random() * 40;
      ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, w, 1);
    }
    ctx.globalAlpha = 1;
  } else {
    // Left wall canvas — a quieter abstract field of sage + sand.
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, '#d7d3c2');
    bg.addColorStop(0.5, '#c3c4af');
    bg.addColorStop(1, '#aeb49d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const blobs = [
      [0.32, 0.38, 0.3, 'rgba(121, 139, 115, 0.5)'],
      [0.66, 0.58, 0.34, 'rgba(181, 156, 113, 0.42)'],
      [0.45, 0.76, 0.28, 'rgba(91, 110, 93, 0.4)'],
    ];
    for (const [x, y, r, color] of blobs) {
      const g = ctx.createRadialGradient(
        x * canvas.width,
        y * canvas.height,
        2,
        x * canvas.width,
        y * canvas.height,
        r * canvas.width,
      );
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  // Vignette + painted canvas weave.
  const vignette = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.2,
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.75,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(38, 25, 14, 0.25)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

function installPaintings(root, meshes, anisotropy, generated) {
  const replaced = [];
  const textures = [makeSunsetTexture(anisotropy, 0), makeSunsetTexture(anisotropy, 1)];
  generated.push(...textures);

  // The canvas above stays as an instant fallback (and as the abstract left
  // wall). The back-wall painting is replaced by its actual SVG authoring:
  // same sunset, but now a real asset that the arcade can reuse.
  const svgImage = new Image();
  svgImage.decoding = 'async';
  svgImage.onload = () => {
    const canvas = textures[0].image;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(svgImage, 0, 0, canvas.width, canvas.height);
    textures[0].needsUpdate = true;
  };
  svgImage.onerror = () => {
    console.warn('[uc] painting SVG failed to load; keeping the generated fallback');
  };
  svgImage.src = paintingSvgUrl;

  for (const mesh of meshes) {
    const variant = mesh.name.includes('Left') ? 1 : 0;
    mesh.geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    mesh.geometry.boundingBox.getSize(size);

    const material = new THREE.MeshStandardMaterial({
      map: textures[variant],
      roughness: 0.8,
      metalness: 0,
      envMapIntensity: 0.35,
    });

    const normal = new THREE.Vector3(0, 0, 1);
    const normalAttribute = mesh.geometry.getAttribute('normal');
    if (normalAttribute) {
      normal.set(0, 0, 0);
      for (let i = 0; i < normalAttribute.count; i++) {
        normal.x += normalAttribute.getX(i);
        normal.y += normalAttribute.getY(i);
        normal.z += normalAttribute.getZ(i);
      }
      normal.normalize();
    }

    const worldPosition = new THREE.Vector3();
    const worldQuaternion = new THREE.Quaternion();
    const worldScale = new THREE.Vector3();
    mesh.matrixWorld.decompose(worldPosition, worldQuaternion, worldScale);

    const planeNormal = normal.clone().applyQuaternion(worldQuaternion).normalize();
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(size.x * 0.985, size.y * 0.985),
      material,
    );
    plane.position.copy(worldPosition).addScaledVector(planeNormal, 0.0035);
    plane.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), planeNormal);
    plane.name = `Painting_${variant ? 'Left' : 'Back'}_artwork`;
    plane.receiveShadow = false;
    plane.castShadow = false;
    mesh.parent.add(plane);
    mesh.visible = false;
    replaced.push(plane);
    const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of source) material?.dispose();
  }
  return replaced;
}
