import * as THREE from 'three';

/**
 * The living details that make the still café feel inhabited:
 * steel-cut light, dust in the air, pendant halos, and steam curling out of
 * each of the four interactive cups.
 */

function makeRadialTexture({ inner = 'rgba(255,255,255,0.9)', mid = 'rgba(255,255,255,0.22)', outer = 'rgba(255,255,255,0)' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.45, mid);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeSteamTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const x = 34 + Math.random() * 60;
    const y = 34 + Math.random() * 60;
    const r = 8 + Math.random() * 26;
    const gradient = ctx.createRadialGradient(x, y, 1, x, y, r);
    gradient.addColorStop(0, 'rgba(255, 249, 238, 0.16)');
    gradient.addColorStop(1, 'rgba(255, 249, 238, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createAtmosphere(scene, { cups = [], reducedMotion = false } = {}) {
  const group = new THREE.Group();
  group.name = 'Atmosphere';
  scene.add(group);

  const soft = makeRadialTexture();
  const steamTexture = makeSteamTexture();
  const generatedTextures = [soft, steamTexture];

  const cupStates = cups.map(() => 0); // 0 idle, 1 hover, 2 focus
  const steamSprites = [];
  const haloRings = [];

  cups.forEach((cup, index) => {
    const { position, accent = '#d8b378' } = cup;

    // A quiet brass ring on the counter marks each cup as interactive.
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.116, 56), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(position.x, 1.073, position.z);
    ring.renderOrder = 2;
    group.add(ring);
    haloRings.push(ring);

    for (let i = 0; i < 3; i++) {
      const material = new THREE.SpriteMaterial({
        map: steamTexture,
        color: '#fff6e8',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.position.set(position.x, position.y + 0.16, position.z);
      sprite.scale.setScalar(0.09);
      sprite.userData = {
        cupIndex: index,
        offset: new THREE.Vector3((Math.random() - 0.5) * 0.035, 0, (Math.random() - 0.5) * 0.02),
        phase: Math.random(),
        speed: 0.12 + Math.random() * 0.06,
        baseScale: 0.06 + Math.random() * 0.035,
      };
      group.add(sprite);
      steamSprites.push(sprite);
    }
  });

  // Pendant lamp halos (cheap bloom that works without post-processing).
  const bulbHaloMaterial = new THREE.SpriteMaterial({
    map: soft,
    color: '#ffc071',
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  for (const name of ['Pendant_0_bulb', 'Pendant_1_bulb', 'Pendant_2_bulb', 'SconceBulb']) {
    const bulb = scene.getObjectByName(name);
    if (!bulb) continue;
    const world = new THREE.Vector3();
    bulb.getWorldPosition(world);
    const halo = new THREE.Sprite(bulbHaloMaterial.clone());
    halo.material.opacity = name === 'SconceBulb' ? 0.3 : 0.55;
    halo.position.copy(world);
    halo.scale.setScalar(name === 'SconceBulb' ? 0.42 : 0.52);
    halo.name = `${name}_halo`;
    group.add(halo);
  }

  // Dust in the window light.
  const dustCount = reducedMotion ? 70 : 220;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = [];
  for (let i = 0; i < dustCount; i++) {
    const x = -2.9 + Math.random() * 5.6;
    const y = 0.4 + Math.random() * 2.6;
    const z = -2.5 + Math.random() * 4.6;
    dustPositions[i * 3] = x;
    dustPositions[i * 3 + 1] = y;
    dustPositions[i * 3 + 2] = z;
    dustSeeds.push({ speed: 0.008 + Math.random() * 0.022, phase: Math.random() * Math.PI * 2, swing: 0.1 + Math.random() * 0.2 });
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMaterial = new THREE.PointsMaterial({
    map: soft,
    color: '#ffe8c4',
    size: 0.026,
    transparent: true,
    opacity: reducedMotion ? 0.12 : 0.26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    toneMapped: false,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.name = 'DustMotes';
  group.add(dust);

  // A warm bloom sitting in the arched window.
  const windowGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: soft,
      color: '#ffe3b3',
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  windowGlow.position.set(-1.62, 1.9, -2.64);
  windowGlow.scale.set(2.7, 2.2, 1);
  windowGlow.name = 'WindowBloom';
  group.add(windowGlow);

  function setCupState(index, state) {
    if (index == null || index < 0) return;
    cupStates[index] = state;
  }

  function update(dt, elapsed) {
    if (reducedMotion) return;

    steamSprites.forEach((sprite) => {
      const data = sprite.userData;
      const state = cupStates[data.cupIndex];
      const boost = state === 2 ? 1 : state === 1 ? 0.7 : 0.34;
      const loop = (elapsed * data.speed + data.phase) % 1;
      sprite.position.y = cups[data.cupIndex].position.y + 0.14 + loop * 0.3;
      sprite.position.x = cups[data.cupIndex].position.x + data.offset.x + Math.sin(loop * 4.2 + data.phase * 8) * 0.013;
      sprite.position.z = cups[data.cupIndex].position.z + data.offset.z;
      const fade = Math.sin(loop * Math.PI);
      sprite.material.opacity = fade * (0.1 + boost * 0.16);
      const scale = data.baseScale + loop * 0.055;
      sprite.scale.set(scale, scale, 1);
    });

    haloRings.forEach((ring, index) => {
      const state = cupStates[index];
      const target = state === 2 ? 0.62 : state === 1 ? 0.42 : 0.15;
      ring.material.opacity += (target - ring.material.opacity) * Math.min(1, dt * 7);
      const pulse = 1 + Math.sin(elapsed * 1.6 + index) * 0.04;
      ring.scale.setScalar(pulse * (state === 2 ? 1.08 : 1));
      ring.rotation.z += dt * (state > 0 ? 0.28 : 0.08);
    });

    const positions = dustGeometry.attributes.position.array;
    for (let i = 0; i < dustCount; i++) {
      const seed = dustSeeds[i];
      positions[i * 3 + 1] += seed.speed * dt;
      positions[i * 3] += Math.sin(elapsed * 0.2 + seed.phase) * seed.swing * dt * 0.06;
      if (positions[i * 3 + 1] > 3.05) positions[i * 3 + 1] = 0.4;
    }
    dustGeometry.attributes.position.needsUpdate = true;
  }

  function dispose() {
    group.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    scene.remove(group);
    generatedTextures.forEach((texture) => texture.dispose());
  }

  return { setCupState, update, dispose, group };
}
