import * as THREE from 'three';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { createCharacter2D } from './character2d.js';
import {
  createCourtyardDressing,
  createKitchenSet,
  createLunchTableSet,
  createRopeRig,
} from './sets.js';

const params = new URLSearchParams(window.location.search);
const STORYBOARD_URL = params.get('storyboard') || './storyboard.json';
const KIT_BASE = './assets/kenney_castle_kit/';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(a, b, x) {
  if (b <= a) return 1;
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function lerpVec3(out, a, b, t) {
  out.set(
    THREE.MathUtils.lerp(a[0], b[0], t),
    THREE.MathUtils.lerp(a[1], b[1], t),
    THREE.MathUtils.lerp(a[2], b[2], t)
  );
  return out;
}

function bounceImpulse(t, triggerTime, duration = 0.48, strength = 1.0) {
  const dt = t - triggerTime;
  if (dt < 0 || dt > duration) return 0;
  const u = dt / duration;
  return Math.sin(u * Math.PI * 2.5) * Math.exp(-u * 4.2) * strength;
}

function createSkyDome(colors) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  colors.forEach(([stop, hex]) => g.addColorStop(stop, hex));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(110, 32, 24),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
}

function createCloudGroup(cfg) {
  const rng = mulberry32(cfg.seed ?? 42);
  const mat = new THREE.MeshStandardMaterial({
    color: cfg.color ?? '#fffdf7',
    emissive: cfg.emissive ?? '#e4f0ff',
    emissiveIntensity: cfg.emissiveIntensity ?? 0.45,
    roughness: 0.96,
    metalness: 0.0,
  });
  const group = new THREE.Group();
  for (const [x, y, z, s] of cfg.presets || []) {
    const cg = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const r = (1.15 + rng() * 0.72) * s;
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), mat);
      puff.position.set(
        (i - 2) * 1.25 * s + (rng() - 0.5) * 0.3,
        (rng() - 0.3) * 0.55 * s,
        (rng() - 0.5) * 0.6 * s
      );
      puff.scale.y = 0.62;
      cg.add(puff);
    }
    cg.position.set(x, y, z);
    cg.userData.baseX = x;
    cg.userData.speed = (cfg.baseSpeed ?? 0.24) + rng() * 0.14;
    group.add(cg);
  }
  return group;
}

function createGroundTexture(cfg) {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rng = mulberry32(cfg.seed ?? 1337);

  ctx.fillStyle = cfg.baseColor ?? '#73ab40';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rng() > 0.5 ? (cfg.patchLight ?? 'rgba(146,200,74,0.30)') : (cfg.patchDark ?? 'rgba(72,122,34,0.24)');
    ctx.beginPath();
    ctx.ellipse(rng() * S, rng() * S, 20 + rng() * 68, 14 + rng() * 44, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(90,140,44,0.32)' : 'rgba(176,214,100,0.28)';
    ctx.fillRect(rng() * S, rng() * S, 3, 7);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = 8;
  return tex;
}

function createPathTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rng = mulberry32(88);
  const g = ctx.createRadialGradient(256, 256, 40, 256, 256, 240);
  g.addColorStop(0.0, 'rgba(192, 168, 122, 0.88)');
  g.addColorStop(0.62, 'rgba(176, 152, 108, 0.56)');
  g.addColorStop(1.0, 'rgba(176, 152, 108, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 72; i++) {
    const a = rng() * Math.PI * 2;
    const dist = rng() * 192;
    ctx.fillStyle = rng() > 0.45 ? 'rgba(208, 190, 154, 0.62)' : 'rgba(146, 130, 102, 0.45)';
    ctx.beginPath();
    ctx.ellipse(256 + Math.cos(a) * dist, 256 + Math.sin(a) * dist, 10 + rng() * 15, 7 + rng() * 9, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrassTufts(cfg) {
  const rng = mulberry32(cfg.seed ?? 2026);
  const positions = [];
  const normals = [];
  const blades = [
    { rot: -0.45, lean: -0.10, h: 0.19, w: 0.032 },
    { rot: 0.0, lean: 0.02, h: 0.24, w: 0.034 },
    { rot: 0.52, lean: 0.11, h: 0.18, w: 0.030 },
  ];
  for (const b of blades) {
    const c = Math.cos(b.rot);
    const s = Math.sin(b.rot);
    positions.push(-b.w * c, 0, -b.w * s, b.w * c, 0, b.w * s, b.lean * c, b.h, b.lean * s);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

  const mat = new THREE.MeshStandardMaterial({
    color: cfg.grassColor ?? '#96d44e',
    emissive: cfg.grassEmissive ?? '#34601b',
    emissiveIntensity: 0.26,
    roughness: 0.95,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const count = cfg.grassCount ?? 900;
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.receiveShadow = true;
  inst.castShadow = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = cfg.grassPalette ?? ['#74b83c', '#84c848', '#64a632', '#95d452'];
  const clearZones = cfg.clearZones ?? [];

  let placed = 0;
  for (let i = 0; i < count * 2 && placed < count; i++) {
    const x = (rng() - 0.5) * 26;
    const z = (rng() - 0.25) * 22 - 1.5;
    if (z < -3.4) continue;
    if (clearZones.some(([zx, zz, r]) => Math.hypot(x - zx, z - zz) < r)) continue;
    const s = 0.7 + rng() * 0.7;
    dummy.position.set(x, 0, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.8 + rng() * 0.5), s);
    dummy.updateMatrix();
    inst.setMatrixAt(placed, dummy.matrix);
    color.set(palette[Math.floor(rng() * palette.length)]);
    inst.setColorAt(placed, color);
    placed++;
  }
  inst.count = placed;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  return inst;
}

// Soft multi-lobe billowing alpha smoke sprite texture (replaces hard round dust balls!)
function createSoftSmokeTexture(seed = 9) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed);
  ctx.clearRect(0, 0, S, S);

  // Soft outer radial haze
  const base = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
  base.addColorStop(0.0, 'rgba(255,255,255,0.68)');
  base.addColorStop(0.42, 'rgba(255,255,255,0.38)');
  base.addColorStop(0.76, 'rgba(255,255,255,0.10)');
  base.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, S, S);

  // Overlapping soft cloud lobes for organic wispy smoke silhouette
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rng() * 0.5;
    const dist = 20 + rng() * 34;
    const lx = 128 + Math.cos(a) * dist;
    const ly = 128 + Math.sin(a) * dist;
    const lr = 42 + rng() * 30;
    const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, lr);
    g.addColorStop(0.0, 'rgba(255,255,255,0.45)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function loadKenneyModel(name) {
  return new Promise((resolve, reject) => {
    const mtlLoader = new MTLLoader();
    mtlLoader.setPath(KIT_BASE);
    mtlLoader.load(
      `${name}.mtl`,
      (materials) => {
        materials.preload();
        const objLoader = new OBJLoader();
        objLoader.setMaterials(materials);
        objLoader.setPath(KIT_BASE);
        objLoader.load(
          `${name}.obj`,
          (obj) => {
            obj.traverse((child) => {
              if (!child.isMesh) return;
              const upgradeMat = (m) => {
                const matName = (m.name || '').toLowerCase();
                let roughness = 0.88;
                let metalness = 0.02;
                if (matName.includes('roof')) {
                  roughness = 0.66;
                  metalness = 0.1;
                } else if (matName.includes('wood')) {
                  roughness = 0.84;
                } else if (matName.includes('cotton')) {
                  roughness = 0.86;
                  metalness = 0.04;
                } else if (matName.includes('dark')) {
                  roughness = 0.95;
                }
                return new THREE.MeshStandardMaterial({
                  name: m.name,
                  color: m.color ? m.color.clone() : new THREE.Color('#cccccc'),
                  roughness,
                  metalness,
                });
              };
              child.material = Array.isArray(child.material)
                ? child.material.map(upgradeMat)
                : upgradeMat(child.material);
              child.castShadow = true;
              child.receiveShadow = true;
            });
            resolve(obj);
          },
          undefined,
          reject
        );
      },
      undefined,
      reject
    );
  });
}

function placeProp(scene, proto, spec) {
  const clone = proto.clone(true);
  clone.scale.setScalar(spec.scale ?? 0.35);
  clone.rotation.set(spec.rx ?? 0, spec.ry ?? 0, spec.rz ?? 0);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  const centerXZ = spec.centerXZ !== false;
  const sitOnFloor = spec.sitOnFloor !== false;

  clone.position.set(
    (spec.x ?? 0) - (centerXZ ? cx : 0),
    (spec.y ?? 0) - (sitOnFloor ? box.min.y : 0),
    (spec.z ?? 0) - (centerXZ ? cz : 0)
  );

  // Optional top-align offset (e.g. hanging banner flush under battlements)
  if (spec.alignTopY !== undefined) {
    clone.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(clone);
    clone.position.y += spec.alignTopY - b2.max.y;
  }

  // Optional per-material color tint (e.g. warm wood door)
  if (spec.tint) {
    clone.traverse((c) => {
      if (!c.isMesh || !c.material) return;
      const mats = Array.isArray(c.material) ? c.material : [c.material];
      for (const m of mats) {
        if (spec.tint[m.name]) m.color.set(spec.tint[m.name]);
      }
    });
  }

  scene.add(clone);
  clone.updateMatrixWorld(true);
  return {
    id: spec.id,
    root: clone,
    baseRot: clone.rotation.clone(),
    box: new THREE.Box3().setFromObject(clone),
    wind: spec.wind || null,
  };
}

function buildArticulatedCatapult(scene, proto, spec) {
  const root = new THREE.Group();
  const inner = proto.clone(true);

  let armMesh = null;
  const flagMeshes = [];
  inner.traverse((child) => {
    if (!child.isMesh) return;
    const nm = (child.name || '').toLowerCase();
    if (nm.includes('catapult')) armMesh = child;
    else if (nm.includes('flag')) flagMeshes.push(child);
  });

  let armPivot = null;
  let spoonAnchor = null;
  if (armMesh) {
    armPivot = new THREE.Group();
    armPivot.position.set(4.10, 3.26, 0);
    inner.add(armPivot);
    armMesh.position.set(-4.10, -3.26, 0);
    armPivot.add(armMesh);

    spoonAnchor = new THREE.Object3D();
    spoonAnchor.position.set(-12.6, 1.35, 0);
    armPivot.add(spoonAnchor);
  }

  inner.scale.setScalar(spec.scale ?? 0.168);
  inner.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(inner);
  inner.position.set(-(rawBox.min.x + rawBox.max.x) / 2, -rawBox.min.y, -(rawBox.min.z + rawBox.max.z) / 2);
  root.add(inner);

  root.position.set(spec.x ?? 0, spec.y ?? 0, spec.z ?? 0);
  root.rotation.y = spec.ry ?? 0;
  scene.add(root);
  root.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3();
  box.getCenter(center);

  return {
    id: spec.id,
    root,
    inner,
    armPivot,
    spoonAnchor,
    flagMeshes,
    restPos: root.position.clone(),
    center,
    box,
    wind: spec.wind || null,
  };
}

function projectBoundsPct(obj, camera) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const pts = [];
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        const v = new THREE.Vector3(x, y, z).project(camera);
        pts.push({ xPct: ((v.x + 1) / 2) * 100, yPct: ((1 - v.y) / 2) * 100 });
      }
    }
  }
  return {
    minX: Number(Math.min(...pts.map((p) => p.xPct)).toFixed(1)),
    maxX: Number(Math.max(...pts.map((p) => p.xPct)).toFixed(1)),
    minY: Number(Math.min(...pts.map((p) => p.yPct)).toFixed(1)),
    maxY: Number(Math.max(...pts.map((p) => p.yPct)).toFixed(1)),
  };
}

function projectPointPct(pt, camera) {
  const v = pt.clone().project(camera);
  return {
    xPct: Number((((v.x + 1) / 2) * 100).toFixed(1)),
    yPct: Number((((1 - v.y) / 2) * 100).toFixed(1)),
  };
}

window.__READY__ = false;
window.__ERROR__ = null;

async function init() {
  const resp = await fetch(STORYBOARD_URL);
  if (!resp.ok) throw new Error(`Failed to fetch storyboard ${STORYBOARD_URL}: ${resp.status}`);
  const board = await resp.json();

  const meta = board.meta || {};
  const WIDTH = meta.width ?? 1080;
  const HEIGHT = meta.height ?? 1920;
  const DURATION = meta.duration ?? 10.0;

  // Apply caption CSS settings straight from storyboard.json
  const captionEl = document.getElementById('caption');
  const captionLayer = document.getElementById('caption-layer');
  if (board.captionStyle) {
    if (board.captionStyle.topPct !== undefined) captionLayer.style.top = `${board.captionStyle.topPct}%`;
    if (board.captionStyle.fontSizePx !== undefined) captionEl.style.fontSize = `${board.captionStyle.fontSizePx}px`;
    if (board.captionStyle.color) captionEl.style.color = board.captionStyle.color;
    if (board.captionStyle.strokePx !== undefined) {
      captionEl.style.webkitTextStroke = `${board.captionStyle.strokePx}px ${board.captionStyle.strokeColor || '#111318'}`;
    }
  }

  // Renderer
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'default',
    preserveDrawingBuffer: true,
  });
  renderer.setSize(WIDTH, HEIGHT);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = board.lighting?.exposure ?? 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('viewport').prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(meta.background ?? '#6db2f0');
  scene.fog = new THREE.FogExp2(meta.fogColor ?? '#cbe1f7', meta.fogDensity ?? 0.004);

  const camera = new THREE.PerspectiveCamera(50, WIDTH / HEIGHT, 0.1, 220);

  // Sky, clouds, ground, path, grass, hills — all driven by storyboard.json
  scene.add(createSkyDome(board.sky?.gradient ?? [[0, '#2466ba'], [0.55, '#9fd0f8'], [1, '#d2d4be']]));
  const cloudsGroup = createCloudGroup(board.clouds ?? {});
  scene.add(cloudsGroup);

  const envCfg = board.environment ?? {};
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(85, 48),
    new THREE.MeshStandardMaterial({ map: createGroundTexture(envCfg), roughness: 0.94, metalness: 0.0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const dirtPatch = new THREE.Mesh(
    new THREE.PlaneGeometry(8.4, 7.6),
    new THREE.MeshStandardMaterial({
      map: createPathTexture(),
      transparent: true,
      roughness: 0.96,
      metalness: 0.0,
      depthWrite: false,
    })
  );
  dirtPatch.rotation.x = -Math.PI / 2;
  dirtPatch.position.set(0.2, 0.008, -1.0);
  dirtPatch.receiveShadow = true;
  scene.add(dirtPatch);

  scene.add(createGrassTufts(envCfg));

  const hillMat = new THREE.MeshStandardMaterial({ color: envCfg.hillColor ?? '#69a63f', roughness: 0.95 });
  for (const [x, y, z, sx, sy, sz] of envCfg.hills ?? []) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), hillMat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.receiveShadow = true;
    scene.add(m);
  }

  // Optional dark backing plane behind doorway (from storyboard.json)
  for (const plate of envCfg.plates ?? []) {
    const p = new THREE.Mesh(
      new THREE.PlaneGeometry(plate.w, plate.h),
      new THREE.MeshStandardMaterial({ color: plate.color, roughness: 0.96 })
    );
    p.position.set(plate.x, plate.y, plate.z);
    scene.add(p);
  }

  // Lighting from storyboard.json
  const l = board.lighting ?? {};
  scene.add(new THREE.HemisphereLight(l.hemiSky ?? '#8cc0ff', l.hemiGround ?? '#48542a', l.hemiIntensity ?? 0.4));
  const sun = new THREE.DirectionalLight(l.sunColor ?? '#ffd093', l.sunIntensity ?? 3.15);
  sun.position.set(...(l.sunPos ?? [13.5, 10.2, 10.5]));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 55;
  const sd = 17;
  sun.shadow.camera.left = -sd;
  sun.shadow.camera.right = sd;
  sun.shadow.camera.top = sd;
  sun.shadow.camera.bottom = -sd;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.024;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(l.rimColor ?? '#7cb2ff', l.rimIntensity ?? 0.42);
  rim.position.set(...(l.rimPos ?? [-10, 7, -12]));
  scene.add(rim);

  // Load ONLY the models listed in storyboard.json + wait for local caption font
  const uniqueModels = [...new Set((board.props ?? []).map((p) => p.model))];
  const [models] = await Promise.all([
    Promise.all(uniqueModels.map((n) => loadKenneyModel(n).then((m) => [n, m]))).then((pairs) =>
      Object.fromEntries(pairs)
    ),
    document.fonts.load(`700 ${board.captionStyle?.fontSizePx ?? 65}px "LocalCaptionSans"`).then(() => document.fonts.ready),
  ]);

  // Instantiate all props listed in storyboard.json
  const propMap = new Map();
  const windItems = [];
  for (const spec of board.props ?? []) {
    const entry =
      spec.articulated === 'catapult'
        ? buildArticulatedCatapult(scene, models[spec.model], spec)
        : placeProp(scene, models[spec.model], spec);
    if (spec.id) propMap.set(spec.id, entry);
    if (entry.wind) windItems.push(entry);
  }

  // Optional courtyard foreground/midground dressing (shrubs, barrels, stepping stones)
  if (board.dressing) {
    createCourtyardDressing(THREE, scene, board.dressing);
  }

  // Soft smoke texture shared by catapult dust, soup steam/splash, and kitchen pot steam
  const smokeTex = createSoftSmokeTexture(board.smoke?.seed ?? 9);

  // Optional procedural sets driven strictly by storyboard.json
  const lunchSet = board.sets?.lunchTable ? createLunchTableSet(THREE, scene, smokeTex, board.sets.lunchTable) : null;
  const kitchenSet = board.sets?.kitchen ? createKitchenSet(THREE, scene, smokeTex, board.sets.kitchen) : null;
  const ropeRig = board.rope ? createRopeRig(THREE, scene, board.rope) : null;

  // Multi-character map (defaults to single guard for backward compatibility)
  const charDefs = board.characters ?? { guard: { role: 'guard', outfit: 'watchman' } };
  const characters = new Map();
  for (const [cid, cdef] of Object.entries(charDefs)) {
    const chObj = createCharacter2D(THREE, cdef);
    scene.add(chObj.group);
    characters.set(cid, chObj);
  }
  const character = characters.get('guard') ?? [...characters.values()][0];

  // Action runtime objects (boulder + soft smoke sprites) created per catapult_launch action
  const actionStates = (board.actions ?? [])
    .filter((a) => a.type === 'catapult_launch' && propMap.has(a.targetId))
    .map((cfg) => {
      const cat = propMap.get(cfg.targetId);
      const boulderMat = new THREE.MeshStandardMaterial({
        color: cfg.boulderColor ?? '#8b8378',
        emissive: cfg.boulderEmissive ?? '#000000',
        emissiveIntensity: cfg.boulderEmissiveIntensity ?? 0.0,
        roughness: 0.88,
        metalness: 0.04,
        flatShading: true,
      });
      const br = cfg.boulderRadius ?? 0.24;
      const boulder = new THREE.Mesh(new THREE.IcosahedronGeometry(br, 0), boulderMat);
      boulder.castShadow = true;
      boulder.receiveShadow = true;
      // Subtle dark stone ridge band so spinning is unmistakable frame-to-frame
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(br * 0.88, br * 0.14, 5, 10),
        new THREE.MeshStandardMaterial({ color: '#4f4a43', roughness: 0.92, flatShading: true })
      );
      boulder.add(band);
      scene.add(boulder);

      // Motion trail sprites & curved ribbon following behind the flying rock
      const trailSprites = [];
      for (let i = 0; i < 8; i++) {
        const tm = new THREE.SpriteMaterial({
          map: smokeTex,
          color: i < 3 ? '#fffdf8' : '#e6eef5',
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
        });
        const tp = new THREE.Sprite(tm);
        tp.visible = false;
        scene.add(tp);
        trailSprites.push(tp);
      }
      const trailMat = new THREE.MeshBasicMaterial({
        color: '#fffdf5',
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      const trailMesh = new THREE.Mesh(new THREE.BufferGeometry(), trailMat);
      trailMesh.visible = false;
      scene.add(trailMesh);

      const smokeCfg = cfg.smoke ?? board.smoke ?? {};
      const spriteCount = smokeCfg.spriteCount ?? 18;
      const rng = mulberry32(smokeCfg.seed ?? 77);
      const smokeGroup = new THREE.Group();
      const sprites = [];
      for (let i = 0; i < spriteCount; i++) {
        const sMat = new THREE.SpriteMaterial({
          map: smokeTex,
          color: smokeCfg.colorStart ?? '#e8d7b8',
          transparent: true,
          opacity: 0.0,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(sMat);
        sp.userData = {
          vx: (rng() - 0.5) * (smokeCfg.spread ?? 2.8),
          vy: 0.65 + rng() * (smokeCfg.rise ?? 1.85),
          vz: (rng() - 0.5) * (smokeCfg.spread ?? 2.4),
          ox: (rng() - 0.5) * 1.35,
          oz: (rng() - 0.5) * 0.95,
          delay: rng() * 0.14,
          rotStart: rng() * Math.PI * 2,
          rotSpeed: (rng() - 0.5) * 1.6,
          baseScale: 0.75 + rng() * 0.55,
          endScale: 2.0 + rng() * 1.25,
          colorStart: new THREE.Color(smokeCfg.colorStart ?? '#e8d7b8'),
          colorEnd: new THREE.Color(smokeCfg.colorEnd ?? '#c8cfd6'),
        };
        smokeGroup.add(sp);
        sprites.push(sp);
      }
      scene.add(smokeGroup);
      return { cfg, cat, boulder, trailSprites, trailMesh, smokeGroup, sprites, smokeDuration: smokeCfg.duration ?? 1.45 };
    });

  const shots = board.shots ?? [];
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();

  function findShot(time) {
    for (const s of shots) {
      if (time >= s.start && time < s.end) return s;
    }
    return shots[shots.length - 1];
  }

  function updateActions(time) {
    let totalShake = 0;
    for (const st of actionStates) {
      const { cfg, cat, boulder, trailSprites, trailMesh, smokeGroup, sprites, smokeDuration } = st;
      if (!cat || !cat.armPivot) continue;

      const windupStart = cfg.windupStart ?? 7.55;
      const launchTime = cfg.launchTime ?? 8.05;
      const armStart = cfg.armStartAngle ?? 0.08;
      const armWindup = cfg.armWindupAngle ?? 0.32;
      const armEnd = cfg.armEndAngle ?? -1.16;
      const releaseTime = launchTime + (cfg.releaseDelay ?? 0.14);

      let armAngle = armStart;
      let chassisRecoil = 0;
      let shake = 0;

      if (time < windupStart) {
        armAngle = armStart + Math.sin(time * 1.4) * 0.015;
      } else if (time < launchTime) {
        const p = smoothstep(windupStart, launchTime, time);
        armAngle = THREE.MathUtils.lerp(armStart, armWindup, p);
        chassisRecoil = -0.05 * p;
      } else if (time < launchTime + 0.21) {
        const p = clamp01((time - launchTime) / 0.21);
        armAngle = THREE.MathUtils.lerp(armWindup, armEnd, 1 - Math.pow(1 - p, 3));
        chassisRecoil = 0.09 * Math.sin(p * Math.PI);
      } else {
        const dt = time - (launchTime + 0.21);
        armAngle = armEnd + Math.sin(dt * 18) * Math.exp(-dt * 5.2) * 0.14;
        chassisRecoil = Math.sin(dt * 14) * Math.exp(-dt * 6.0) * 0.06;
        shake = Math.sin(dt * 36) * Math.exp(-dt * 8.5) * (cfg.shakeStrength ?? 0.11);
      }

      cat.armPivot.rotation.z = armAngle;
      cat.root.position.y = Math.max(0, chassisRecoil) * 0.85;
      cat.inner.rotation.z = chassisRecoil * 0.45;
      for (let i = 0; i < cat.flagMeshes.length; i++) {
        cat.flagMeshes[i].rotation.y = Math.sin(time * 4.2 + i * 1.4) * 0.09;
      }

      cat.root.updateMatrixWorld(true);
      if (time < releaseTime) {
        cat.spoonAnchor.getWorldPosition(tmpVec);
        boulder.position.copy(tmpVec);
        boulder.visible = true;
        boulder.rotation.set(time * 0.2, time * 0.15, 0);
        if (trailMesh) trailMesh.visible = false;
        for (const tp of trailSprites ?? []) tp.visible = false;
      } else {
        const ft = time - releaseTime;
        const saved = cat.armPivot.rotation.z;
        cat.armPivot.rotation.z = cfg.armReleaseAngle ?? -0.68;
        cat.root.updateMatrixWorld(true);
        const startPos = new THREE.Vector3();
        cat.spoonAnchor.getWorldPosition(startPos);
        cat.armPivot.rotation.z = saved;
        cat.root.updateMatrixWorld(true);

        const evalFlightPos = (tFlight, out) => {
          if (cfg.targetPos && cfg.flightDuration) {
            const u = clamp01(tFlight / cfg.flightDuration);
            const apex = cfg.arcHeight ?? 5.5;
            out.lerpVectors(startPos, new THREE.Vector3(...cfg.targetPos), u);
            out.y += 4 * apex * u * (1 - u);
          } else {
            const dir = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), cat.root.rotation.y);
            out.set(
              startPos.x + dir.x * (tFlight * (cfg.boulderSpeed ?? 8.5)),
              startPos.y + tFlight * (cfg.boulderUpSpeed ?? 10.2) - 0.5 * (cfg.gravity ?? 9.8) * tFlight * tFlight,
              startPos.z + dir.z * (tFlight * (cfg.boulderSpeed ?? 8.5))
            );
          }
          return out;
        };

        const inFlight = cfg.targetPos && cfg.flightDuration
          ? ft <= cfg.flightDuration + 0.05
          : evalFlightPos(ft, tmpVec).y > -0.5;
        evalFlightPos(ft, boulder.position);
        // Fast spin so rocky facets + ridge band clearly rotate frame-to-frame!
        boulder.rotation.set(ft * 9.5, ft * 7.2, ft * 4.8);
        boulder.visible = inFlight;

        // Motion trail ribbon + soft fading speed puffs behind the rock
        if (inFlight && ft > 0.04) {
          const span = Math.min(ft, 0.55);
          const pts = [];
          for (let k = 0; k < 8; k++) {
            const tPast = ft - (span * (7 - k)) / 7;
            pts.push(evalFlightPos(Math.max(0, tPast), new THREE.Vector3()));
          }
          const curve = new THREE.CatmullRomCurve3(pts);
          if (trailMesh) {
            trailMesh.geometry.dispose();
            trailMesh.geometry = new THREE.TubeGeometry(curve, 14, (cfg.boulderRadius ?? 0.28) * 0.22, 6, false);
            trailMesh.visible = true;
          }
          for (let i = 0; i < (trailSprites ?? []).length; i++) {
            const frac = (i + 1) / trailSprites.length;
            const tPast = ft - frac * Math.min(ft, 0.72);
            const tp = trailSprites[i];
            evalFlightPos(Math.max(0, tPast), tp.position);
            const sc = (1 - frac * 0.48) * 0.95;
            tp.scale.set(sc * 1.15, sc, 1);
            tp.material.opacity = (1 - frac) * 0.52;
            tp.visible = true;
          }
        } else {
          if (trailMesh) trailMesh.visible = false;
          for (const tp of trailSprites ?? []) tp.visible = false;
        }
      }

      const dustStart = cfg.dustStart ?? launchTime + 0.16;
      smokeGroup.position.set(cat.center.x, 0.35, cat.center.z);
      for (const sp of sprites) {
        const dt = time - dustStart - sp.userData.delay;
        if (dt <= 0 || dt > smokeDuration) {
          sp.visible = false;
        } else {
          sp.visible = true;
          const u = dt / smokeDuration;
          sp.position.set(
            sp.userData.ox + sp.userData.vx * dt * (1 - 0.28 * u),
            sp.userData.vy * dt * (1 - 0.32 * u),
            sp.userData.oz + sp.userData.vz * dt * (1 - 0.28 * u)
          );
          const s = THREE.MathUtils.lerp(sp.userData.baseScale, sp.userData.endScale, Math.pow(u, 0.72));
          sp.scale.set(s * 1.15, s, 1);
          sp.material.rotation = sp.userData.rotStart + sp.userData.rotSpeed * dt;
          sp.material.color.copy(sp.userData.colorStart).lerp(sp.userData.colorEnd, u);
          const alphaIn = clamp01(u / 0.14);
          const alphaOut = Math.pow(1 - u, 1.35);
          sp.material.opacity = alphaIn * alphaOut * (cfg.smoke?.maxOpacity ?? 0.58);
        }
      }

      totalShake += shake;
    }
    return totalShake;
  }

  function resolveCharSpec(shot, cid) {
    if (shot.characters && Object.prototype.hasOwnProperty.call(shot.characters, cid)) {
      return shot.characters[cid];
    }
    if (cid === 'guard' && shot.character) {
      return shot.character;
    }
    return null;
  }

  function applyCharState(chObj, spec, time, p, camera) {
    if (!spec || spec.visible === false) {
      chObj.group.visible = false;
      return { expression: 'curious', gesture: 'idle', posA: [0, 0, 0] };
    }
    chObj.group.visible = true;
    const posA = spec.position ?? [0, 0, 0];
    const posB = spec.endPosition ?? posA;
    let cx = THREE.MathUtils.lerp(posA[0], posB[0], p);
    let cy = THREE.MathUtils.lerp(posA[1], posB[1], p);
    let cz = THREE.MathUtils.lerp(posA[2], posB[2], p);

    let jumpHeight = 0;
    let tiltZ = 0;
    if (spec.jumpArc && time >= spec.jumpArc.start) {
      const jp = clamp01((time - spec.jumpArc.start) / Math.max(0.01, spec.jumpArc.end - spec.jumpArc.start));
      const arc = Math.sin(jp * Math.PI);
      jumpHeight = arc * (spec.jumpArc.height ?? 0.65);
      cx += (spec.jumpArc.shiftX ?? -0.55) * smoothstep(0, 1, jp);
      cz += (spec.jumpArc.shiftZ ?? 0.0) * smoothstep(0, 1, jp);
      tiltZ = arc * (spec.jumpArc.tilt ?? 0.16);
    }
    chObj.group.position.set(cx, cy, cz);

    let expression = spec.expression ?? 'curious';
    let gesture = spec.gesture ?? 'idle';
    let outfit = spec.outfit;
    let splattered = Boolean(spec.splattered);
    if (spec.splatterTime !== undefined && time >= spec.splatterTime) {
      splattered = true;
    }
    if (Array.isArray(spec.beats)) {
      for (const b of spec.beats) {
        if (time >= b.time) {
          if (b.expression) expression = b.expression;
          if (b.gesture) gesture = b.gesture;
          if (b.outfit) outfit = b.outfit;
          if (b.splattered !== undefined) splattered = Boolean(b.splattered);
        }
      }
    }

    let bounce = 0;
    for (const bt of spec.bounceTriggers ?? []) {
      bounce += bounceImpulse(time, bt.time, bt.duration ?? 0.48, bt.strength ?? 0.8);
    }

    chObj.update({
      expression,
      gesture,
      outfit,
      splattered,
      t: time,
      camera,
      bounce,
      jumpHeight,
      tiltZ,
      blinks: board.blinks ?? [],
    });
    return { expression, gesture, posA };
  }

  const tmpRopeStart = new THREE.Vector3();
  const tmpRopeEnd = new THREE.Vector3();

  function renderFrame(t) {
    const time = Math.max(0, Math.min(DURATION, t));

    for (const cg of cloudsGroup.children) {
      cg.position.x = cg.userData.baseX + time * cg.userData.speed;
    }
    for (const item of windItems) {
      const w = item.wind;
      if (w.axis === 'x') item.root.rotation.x = item.baseRot.x + Math.sin(time * w.freq + (w.phase ?? 0)) * w.amp;
      if (w.axis === 'y') item.root.rotation.y = item.baseRot.y + Math.sin(time * w.freq + (w.phase ?? 0)) * w.amp;
    }

    const camShake = updateActions(time);
    const shot = findShot(time);
    const p = smoothstep(shot.start, shot.end, time);

    if (lunchSet) {
      lunchSet.update(time, board.sets.lunchTable.impactTime ?? 999);
    }
    if (kitchenSet) {
      kitchenSet.update(time);
    }

    // Per-shot lighting override (e.g. cozy warm interior for kitchen shot)
    if (shot.lighting) {
      sun.intensity = shot.lighting.sunIntensity ?? (board.lighting?.sunIntensity ?? 3.15);
      renderer.toneMappingExposure = shot.lighting.exposure ?? (board.lighting?.exposure ?? 1.08);
    } else {
      sun.intensity = board.lighting?.sunIntensity ?? 3.15;
      renderer.toneMappingExposure = board.lighting?.exposure ?? 1.08;
    }

    // Pre-position characters so relative cameras can lock cleanly onto head height
    const preStates = new Map();
    for (const [cid, chObj] of characters.entries()) {
      const spec = resolveCharSpec(shot, cid);
      preStates.set(cid, applyCharState(chObj, spec, time, p, camera));
    }

    // Camera choreography from storyboard.json
    const sc = shot.camera;
    if (sc.mode === 'follow_action_boulder' && actionStates.length > 0) {
      const st = actionStates[sc.actionIndex ?? 0];
      const bPos = st.boulder.position;
      const offA = sc.startOffset ?? [2.8, 1.3, 4.2];
      const offB = sc.endOffset ?? offA;
      camPos.set(
        bPos.x + THREE.MathUtils.lerp(offA[0], offB[0], p),
        Math.max(1.2, bPos.y + THREE.MathUtils.lerp(offA[1], offB[1], p)),
        bPos.z + THREE.MathUtils.lerp(offA[2], offB[2], p)
      );
      const lookOff = sc.lookAhead ?? [0, 0.0, 0];
      camTarget.set(bPos.x + lookOff[0], bPos.y + lookOff[1], bPos.z + lookOff[2]);
    } else {
      lerpVec3(camPos, sc.startPos, sc.endPos ?? sc.startPos, p);
      lerpVec3(camTarget, sc.startTarget, sc.endTarget ?? sc.startTarget, p);
    }

    if (camShake !== 0) {
      camPos.x += camShake * 0.65;
      camPos.y += camShake;
    }

    if (sc.relativeTo && characters.has(sc.relativeTo)) {
      const rc = characters.get(sc.relativeTo);
      const rState = preStates.get(sc.relativeTo);
      const headY = rc.group.position.y + rc.headCenterLocalY;
      camPos.x += rState.posA[0];
      camPos.y += headY;
      camPos.z += rState.posA[2];
      camTarget.x += rState.posA[0];
      camTarget.y += headY;
      camTarget.z += rState.posA[2];
    } else if (sc.relativeTo === 'character') {
      const rState = preStates.get('guard') ?? { posA: [0, 0, 0] };
      const headY = character.group.position.y + character.headCenterLocalY;
      camPos.x += rState.posA[0];
      camPos.y += headY;
      camPos.z += rState.posA[2];
      camTarget.x += rState.posA[0];
      camTarget.y += headY;
      camTarget.z += rState.posA[2];
    }

    camera.fov = THREE.MathUtils.lerp(sc.fov ?? 48, sc.endFov ?? sc.fov ?? 48, p);
    camera.position.copy(camPos);
    camera.updateProjectionMatrix();
    camera.lookAt(camTarget);

    // Final billboard facing update against final camera position
    const finalStates = new Map();
    for (const [cid, chObj] of characters.entries()) {
      const spec = resolveCharSpec(shot, cid);
      finalStates.set(cid, applyCharState(chObj, spec, time, p, camera));
    }

    // Dynamic 3D rope linking catapult lever to guard's hands (or coiled on ground)
    if (ropeRig) {
      const cat = propMap.get(board.rope.targetId ?? 'catapult');
      const rVisible = Boolean(shot.showRope && cat && character.group.visible);
      if (rVisible) {
        const gState = finalStates.get('guard') ?? { gesture: 'idle' };
        const off = board.rope.catapultOffset ?? [-0.75, 1.05, 0.45];
        tmpRopeStart.set(cat.center.x + off[0], off[1], cat.center.z + off[2]);
        const isPull = gState.gesture === 'pulling' || gState.gesture === 'pulling_hard';
        if (isPull && time < (board.rope.releaseTime ?? 999)) {
          character.getHandWorldPos(gState.gesture, tmpRopeEnd);
        } else {
          tmpRopeEnd.set(character.group.position.x + 0.48, 0.14, character.group.position.z);
        }
        const tension =
          time >= (board.rope.releaseTime ?? 999)
            ? 0.0
            : gState.gesture === 'pulling_hard'
              ? 1.0
              : gState.gesture === 'pulling'
                ? 0.72
                : 0.05;
        ropeRig.update({ visible: true, startPt: tmpRopeStart, endPt: tmpRopeEnd, tension, t: time });
      } else {
        ropeRig.update({ visible: false });
      }
    }

    // Caption from active shot
    let capText = '';
    for (const c of shot.captions ?? []) {
      if (time >= c.start && time < c.end) {
        capText = c.text;
        break;
      }
    }
    captionEl.textContent = capText;

    renderer.render(scene, camera);
  }

  function computeMetrics() {
    const out = { storyboard: STORYBOARD_URL, propsCount: (board.props ?? []).length, wideShots: {} };
    const cat = propMap.get('catapult');
    const towerFlag = propMap.get('tower_flag');

    for (const s of shots) {
      const isWide = Boolean(s.isWide || String(s.id).includes('wide'));
      if (isWide) {
        const probeT = s.start + (s.end - s.start) * 0.45;
        renderFrame(probeT);
        const focusId = s.focusCharacter ?? 'guard';
        const focusChar = characters.get(focusId) ?? character;
        if (focusChar.group.visible) {
          const foot = projectPointPct(new THREE.Vector3(focusChar.group.position.x, focusChar.group.position.y, focusChar.group.position.z), camera);
          const head = projectPointPct(new THREE.Vector3(focusChar.group.position.x, focusChar.group.position.y + 2.22, focusChar.group.position.z), camera);
          const hPct = Number((foot.yPct - head.yPct).toFixed(1));
          out.wideShots[s.id] = {
            character: focusId,
            charHeightPct: hPct,
            charHeadTopYPct: head.yPct,
            charFeetYPct: foot.yPct,
          };
          if (s.id === 'wide' || s.id === 'wide_wall') {
            out.wide_charHeightPct = hPct;
            out.wide_charHeadTopYPct = head.yPct;
            out.wide_charFeetYPct = foot.yPct;
            if (towerFlag) {
              out.wide_towerFlagTopYPct = projectPointPct(
                new THREE.Vector3(towerFlag.box.max.x, towerFlag.box.max.y, (towerFlag.box.min.z + towerFlag.box.max.z) / 2),
                camera
              ).yPct;
            }
          }
        }
      }
      if ((s.id === 'prop' || s.id === 'catapult_broken') && cat) {
        renderFrame(s.start + 0.25);
        out[`${s.id}_catapultBoundsStart`] = projectBoundsPct(cat.root, camera);
        renderFrame(s.end - 0.1);
        out[`${s.id}_catapultBoundsEnd`] = projectBoundsPct(cat.root, camera);
      }
    }
    return out;
  }

  window.renderFrame = renderFrame;
  window.__BOARD__ = { duration: DURATION, fps: meta.fps ?? 30, keyframes: board.keyframes ?? [] };
  window.__SHOT_METRICS__ = computeMetrics();

  renderFrame(0.0);
  renderFrame(DURATION * 0.5);
  renderFrame(0.0);
  window.__READY__ = true;
}

init().catch((err) => {
  console.error('SCENE INIT ERROR:', err);
  window.__ERROR__ = String(err && err.stack ? err.stack : err);
});
