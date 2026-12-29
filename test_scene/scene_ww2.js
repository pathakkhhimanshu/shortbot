/**
 * Pure JSON-driven WW2 Three.js scene engine (reusable across projects like Ghost Army / tank).
 * Reads storyboard.json via ?storyboard=/projects/<name>/storyboard.json.
 * Zero CDN dependencies. Leaves castledemo (scene.js / character2d.js / sets.js) untouched.
 */
import * as THREE from 'three';
import {
  createArmyTruck,
  createCoastWater,
  createCommandTent,
  createCrateStack,
  createDirtRoad,
  createFrontlineProps,
  createHandPump,
  createInflatableTank,
  createPineOakTree,
  createRadioConsole,
  createRealTank,
  createScoutPlane,
} from './assets_ww2.js';
import { createCharacterWW2 } from './characters_ww2.js';

const params = new URLSearchParams(window.location.search);
const STORYBOARD_URL = params.get('storyboard') || '/projects/tank/storyboard.json';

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

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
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
function bounceImpulse(t, trig, dur = 0.45, strength = 0.8) {
  const dt = t - trig;
  if (dt < 0 || dt > dur) return 0;
  const u = dt / dur;
  return Math.sin(u * Math.PI * 2.5) * Math.exp(-u * 4.2) * strength;
}

function makeSmokeTex(seed = 9) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const rng = mulberry32(seed);
  const base = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
  base.addColorStop(0.0, 'rgba(255,255,255,0.68)');
  base.addColorStop(0.42, 'rgba(255,255,255,0.36)');
  base.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.4;
    const lx = 128 + Math.cos(a) * (22 + rng() * 30);
    const ly = 128 + Math.sin(a) * (22 + rng() * 30);
    const lr = 42 + rng() * 28;
    const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, lr);
    g.addColorStop(0, 'rgba(255,255,255,0.42)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyTex(stops) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  stops.forEach(([p, col]) => g.addColorStop(p, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeGroundTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rng = mulberry32(2025);
  ctx.fillStyle = '#6d9b3f';
  ctx.fillRect(0, 0, S, S);
  // Seamless wrapped soft radial patches (no hard edges or tile seams!)
  for (let i = 0; i < 90; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 36 + rng() * 68;
    const col = rng() > 0.48 ? '132,179,72' : '72,115,36';
    const alpha = 0.10 + rng() * 0.10;
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        if (x + ox + r < 0 || x + ox - r > S || y + oy + r < 0 || y + oy - r > S) continue;
        const g = ctx.createRadialGradient(x + ox, y + oy, r * 0.08, x + ox, y + oy, r);
        g.addColorStop(0.0, `rgba(${col},${alpha})`);
        g.addColorStop(1.0, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Subtle wrapped grass tufts
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 240; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const h = 4 + rng() * 6;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(154,200,88,0.22)' : 'rgba(62,96,30,0.20)';
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        if (x + ox < -10 || x + ox > S + 10 || y + oy < -10 || y + oy > S + 10) continue;
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.lineTo(x + ox + (rng() - 0.5) * 4, y + oy - h);
        ctx.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(18, 18);
  return t;
}

function projectPointPct(pt, camera) {
  const v = pt.clone().project(camera);
  return {
    xPct: Number((((v.x + 1) / 2) * 100).toFixed(1)),
    yPct: Number((((1 - v.y) / 2) * 100).toFixed(1)),
  };
}

const SKY_PRESETS = {
  day: [[0, '#2a6ec4'], [0.35, '#62a8eb'], [0.58, '#b4daf7'], [0.78, '#e8ebde'], [1, '#cbd4bc']],
  war_dusk: [[0, '#1e2742'], [0.35, '#4b4062'], [0.55, '#99564e'], [0.72, '#e0894f'], [1, '#3a2c2d']],
  night: [[0, '#0e1830'], [0.42, '#1a2c52'], [0.74, '#2d4675'], [1, '#1a2845']],
  morning: [[0, '#3a6fa8'], [0.38, '#95b2d4'], [0.60, '#f2c994'], [0.80, '#f7e1b5'], [1, '#b8b08a']],
  tent: [[0, '#261e16'], [1, '#261e16']],
};

const LIGHT_PRESETS = {
  day: { bg: '#6db2f0', fogCol: '#cbe1f7', fog: 0.0024, hemiSky: '#bcd8ff', hemiGnd: '#6b7a46', hemi: 0.96, sunCol: '#ffe2b0', sun: 2.55, sunPos: [12, 14, 14], rim: 0.65, exp: 1.06 },
  war_dusk: { bg: '#3e3854', fogCol: '#70585e', fog: 0.0035, hemiSky: '#b8c0e4', hemiGnd: '#6b5e54', hemi: 1.02, sunCol: '#ffbe7d', sun: 2.42, sunPos: [-4, 12, 16], rim: 0.78, exp: 1.16 },
  night: { bg: '#162442', fogCol: '#213457', fog: 0.009, hemiSky: '#7aa6e8', hemiGnd: '#233247', hemi: 0.66, sunCol: '#c6dcff', sun: 0.95, sunPos: [8, 16, 14], rim: 0.75, exp: 1.04 },
  morning: { bg: '#95b2d4', fogCol: '#e5d1b2', fog: 0.0035, hemiSky: '#d4e4ff', hemiGnd: '#685e40', hemi: 0.85, sunCol: '#ffd08f', sun: 2.5, sunPos: [18, 9, 8], rim: 0.58, exp: 1.08 },
  tent: { bg: '#2b2218', fogCol: '#2b2218', fog: 0.003, hemiSky: '#c9a97c', hemiGnd: '#4c3826', hemi: 0.82, sunCol: '#ffd99e', sun: 0.65, sunPos: [6, 10, 10], rim: 0.35, exp: 1.12 },
};

window.__READY__ = false;
window.__ERROR__ = null;

async function init() {
  const resp = await fetch(STORYBOARD_URL);
  if (!resp.ok) throw new Error(`Failed to fetch ${STORYBOARD_URL}: ${resp.status}`);
  const board = await resp.json();

  const meta = board.meta || {};
  const WIDTH = meta.width ?? 1080;
  const HEIGHT = meta.height ?? 1920;
  const DURATION = meta.duration ?? 26.25;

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

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(WIDTH, HEIGHT);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.getElementById('viewport').prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#cbe1f7', 0.003);
  const camera = new THREE.PerspectiveCamera(50, WIDTH / HEIGHT, 0.1, 240);

  // Sky dome with switchable mood textures
  const skyTexMap = {};
  for (const [k, stops] of Object.entries(SKY_PRESETS)) skyTexMap[k] = makeSkyTex(stops);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTexMap.day, side: THREE.BackSide, fog: false });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(125, 28, 20), skyMat));

  // Stylized drifting clouds
  const cloudRng = mulberry32(42);
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#fffdf7', emissive: '#e4f0ff', emissiveIntensity: 0.42, roughness: 0.96 });
  const clouds = new THREE.Group();
  for (const [x, y, z, s] of [[-16, 17, -36, 1.4], [0, 21, -44, 1.7], [15, 18, -38, 1.45], [-26, 15, -28, 1.15], [58, 19, -36, 1.6]]) {
    const cg = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry((1.2 + cloudRng() * 0.6) * s, 2), cloudMat);
      m.position.set((i - 1.5) * 1.3 * s, (cloudRng() - 0.3) * 0.5 * s, 0);
      m.scale.y = 0.6;
      cg.add(m);
    }
    cg.position.set(x, y, z);
    cg.userData.baseX = x;
    clouds.add(cg);
  }
  scene.add(clouds);

  const smokeTex = makeSmokeTex(19);

  // Night moon + subtle crisp star dots (visible only in 'night' mood!)
  const nightSkyGroup = new THREE.Group();
  const moonMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 18, 14),
    new THREE.MeshBasicMaterial({ color: '#fff8d9', fog: false })
  );
  moonMesh.position.set(11, 20, -48);
  nightSkyGroup.add(moonMesh);
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: smokeTex, color: '#bfd8ff', transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  moonHalo.position.set(11, 20, -47);
  moonHalo.scale.set(13, 13, 1);
  nightSkyGroup.add(moonHalo);
  const starRng = mulberry32(77);
  const starMat = new THREE.MeshBasicMaterial({ color: '#eef4ff', fog: false });
  for (let i = 0; i < 42; i++) {
    const st = new THREE.Mesh(new THREE.SphereGeometry(0.14 + starRng() * 0.14, 6, 5), starMat);
    st.position.set((starRng() - 0.5) * 68, 9 + starRng() * 24, -44 - starRng() * 14);
    nightSkyGroup.add(st);
  }
  nightSkyGroup.visible = false;
  scene.add(nightSkyGroup);

  // Ground + distant green hills
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ map: makeGroundTex(), roughness: 0.94 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const hillMat = new THREE.MeshStandardMaterial({ color: '#5c8c38', roughness: 0.96 });
  for (const [x, y, z, sx, sy, sz] of [[-24, -4, -30, 22, 9, 14], [18, -5, -34, 26, 10, 14], [0, -6, -46, 36, 12, 16]]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), hillMat);
    h.position.set(x, y, z); h.scale.set(sx, sy, sz);
    scene.add(h);
  }

  // Lights
  const hemi = new THREE.HemisphereLight('#98c8ff', '#48542a', 0.52);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffdfaa', 3.1);
  sun.position.set(14, 13, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 70;
  const sd = 24;
  sun.shadow.camera.left = -sd; sun.shadow.camera.right = sd;
  sun.shadow.camera.top = sd; sun.shadow.camera.bottom = -sd;
  sun.shadow.bias = -0.0004;
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#7cb2ff', 0.45);
  rim.position.set(-10, 8, -14);
  scene.add(rim);

  // Soft portable night fill light so characters, trucks & horn speakers stay crystal clear on phone screens
  const nightFill = new THREE.PointLight('#cfe2ff', 0, 26, 1.15);
  nightFill.position.set(0, 4.5, 4.5);
  scene.add(nightFill);

  // Reusable sets
  const coastSet = board.sets?.coastWater ? createCoastWater(THREE, smokeTex, board.sets.coastWater) : null;
  if (coastSet) scene.add(coastSet.group);
  const tentSet = board.sets?.commandTent ? createCommandTent(THREE, board.sets.commandTent) : null;
  if (tentSet) scene.add(tentSet.group);
  let dirtRoadSet = null;
  if (board.sets?.dirtRoad) {
    dirtRoadSet = createDirtRoad(THREE, board.sets.dirtRoad);
    dirtRoadSet.position.set(...(board.sets.dirtRoad.origin ?? [0, 0, -2.6]));
    scene.add(dirtRoadSet);
  }

  // Reusable props instantiated strictly from storyboard.json
  const props = new Map();
  for (const spec of board.props ?? []) {
    let obj = null;
    if (spec.model === 'inflatable_tank') obj = createInflatableTank(THREE, spec);
    else if (spec.model === 'real_tank') obj = createRealTank(THREE, spec);
    else if (spec.model === 'army_truck') obj = createArmyTruck(THREE, spec);
    else if (spec.model === 'hand_pump') obj = createHandPump(THREE, spec);
    else if (spec.model === 'pine_oak_tree') obj = { root: createPineOakTree(THREE, spec) };
    else if (spec.model === 'crate_stack') obj = { root: createCrateStack(THREE, spec) };
    else if (spec.model === 'radio_console') obj = createRadioConsole(THREE, spec);
    else if (spec.model === 'frontline_props') obj = createFrontlineProps(THREE, spec);
    else if (spec.model === 'scout_plane') obj = createScoutPlane(THREE, spec);
    if (!obj) continue;
    obj.root.position.set(spec.x ?? 0, spec.y ?? 0, spec.z ?? 0);
    obj.root.rotation.set(spec.rx ?? 0, spec.ry ?? 0, spec.rz ?? 0);
    scene.add(obj.root);
    props.set(spec.id, { spec, ...obj });
  }

  // Air hose linking hand_pump -> inflatable_tank valve (optional dynamic tube)
  const hoseMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.85 });
  const hoseMesh = new THREE.Mesh(new THREE.BufferGeometry(), hoseMat);
  hoseMesh.visible = false;
  scene.add(hoseMesh);

  // Soft tire dust puffs behind moving trucks
  const dustSprites = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: '#d8c5a0', transparent: true, opacity: 0, depthWrite: false })
    );
    sp.visible = false;
    scene.add(sp);
    dustSprites.push(sp);
  }

  // Soft expanding impact dust burst pool (for dropped tanks/props!)
  const dropDustSprites = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: '#dfd1b0', transparent: true, opacity: 0, depthWrite: false })
    );
    sp.visible = false;
    scene.add(sp);
    dropDustSprites.push(sp);
  }

  // Expanding glowing soundwave rings bursting out of speaker_array horns!
  const soundwaveRings = [];
  for (let i = 0; i < 5; i++) {
    const col = i % 2 === 0 ? '#4ce6ff' : '#ffc247';
    const ringMat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.042, 10, 32), ringMat);
    ring.visible = false;
    scene.add(ring);
    soundwaveRings.push(ring);
  }

  // Aerial camera flash sprite + subtle shutter blink overlay for scout plane shot
  const flashSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: smokeTex, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  flashSprite.visible = false;
  scene.add(flashSprite);

  const flashCone = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 11.5, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: '#e6f8ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  );
  flashCone.visible = false;
  scene.add(flashCone);

  const flashEl = document.createElement('div');
  flashEl.style.cssText = 'position:absolute;inset:0;background:#ffffff;opacity:0;pointer-events:none;z-index:20;';
  document.getElementById('viewport').appendChild(flashEl);

  // Ghostly translucent digging shovels inside night sound waves (Shot 12!)
  const ghostShovels = [];
  const gsWood = new THREE.MeshBasicMaterial({ color: '#b0f4ff', transparent: true, opacity: 0.62, depthWrite: false });
  const gsBlade = new THREE.MeshBasicMaterial({ color: '#e6fcff', transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const shv = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.35, 8), gsWood);
    handle.position.y = 0.62;
    shv.add(handle);
    const grip = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 6, 12), gsWood);
    grip.position.y = 1.34;
    shv.add(grip);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.50, 0.055), gsBlade);
    blade.position.y = -0.14;
    shv.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.24, 4), gsBlade);
    tip.rotation.z = Math.PI;
    tip.rotation.y = Math.PI / 4;
    tip.scale.set(1.0, 1.0, 0.18);
    tip.position.y = -0.49;
    shv.add(tip);
    shv.visible = false;
    scene.add(shv);
    ghostShovels.push(shv);
  }

  // Hissing white-cyan air puffs streaming from red valves of leaking deflated tanks (Shots 20-22!)
  const deflatePuffSprites = [];
  for (let i = 0; i < 12; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: '#e6f7ff', transparent: true, opacity: 0, depthWrite: false })
    );
    sp.visible = false;
    scene.add(sp);
    deflatePuffSprites.push(sp);
  }

  // Battle attack smoke + muzzle flash burst sprites for real_tank charge (Shot 18!)
  const attackSmokeSprites = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: i % 2 === 0 ? '#5c5450' : '#7a6c64', transparent: true, opacity: 0, depthWrite: false })
    );
    sp.visible = false;
    scene.add(sp);
    attackSmokeSprites.push(sp);
  }
  const muzzleSprites = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: '#ffbd4a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    sp.visible = false;
    scene.add(sp);
    muzzleSprites.push(sp);
  }

  // Crisp floating Polaroid aerial reconnaissance photo card (appears right after shutter flash!)
  const snapCanvas = document.createElement('canvas');
  snapCanvas.width = 420;
  snapCanvas.height = 460;
  (() => {
    const c = snapCanvas.getContext('2d');
    c.fillStyle = '#f8f6ef';
    c.fillRect(0, 0, 420, 460);
    c.strokeStyle = '#1b1d22';
    c.lineWidth = 10;
    c.strokeRect(5, 5, 410, 450);
    c.fillStyle = '#739f49';
    c.fillRect(28, 28, 364, 340);
    c.strokeStyle = '#334227';
    c.lineWidth = 4;
    c.strokeRect(28, 28, 364, 340);
    for (const py of [100, 198, 296]) {
      for (const px of [125, 295]) {
        c.fillStyle = '#3d4234';
        c.beginPath(); c.roundRect(px - 52, py - 24, 104, 48, 12); c.fill();
        c.fillStyle = '#92a46d'; c.strokeStyle = '#2c3520'; c.lineWidth = 4;
        c.beginPath(); c.roundRect(px - 42, py - 18, 84, 36, 9); c.fill(); c.stroke();
        c.beginPath(); c.arc(px, py, 20, 0, Math.PI * 2); c.fill(); c.stroke();
        c.strokeStyle = '#4c5b36'; c.lineWidth = 8;
        c.beginPath(); c.moveTo(px + 10, py); c.lineTo(px + 50, py + 12); c.stroke();
      }
    }
    c.fillStyle = '#20262e';
    c.font = 'bold 34px sans-serif';
    c.textAlign = 'center';
    c.fillText('RECON PHOTO #04', 210, 422);
  })();
  snapCanvas.style.cssText = 'position:absolute;right:36px;top:430px;width:285px;height:312px;transform:rotate(5deg) scale(0.85);opacity:0;box-shadow:0 16px 34px rgba(0,0,0,0.45);border-radius:10px;pointer-events:none;z-index:25;';
  document.getElementById('viewport').appendChild(snapCanvas);

  // Characters
  const characters = new Map();
  for (const [cid, cdef] of Object.entries(board.characters ?? {})) {
    const ch = createCharacterWW2(THREE, cdef);
    scene.add(ch.group);
    characters.set(cid, ch);
  }

  await document.fonts.load(`700 ${board.captionStyle?.fontSizePx ?? 65}px "LocalCaptionSans"`);
  await document.fonts.ready;

  const shots = board.shots ?? [];
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();

  function findShot(time) {
    for (const s of shots) if (time >= s.start && time < s.end) return s;
    return shots[shots.length - 1];
  }

  function applyMood(moodKey) {
    const lp = LIGHT_PRESETS[moodKey] || LIGHT_PRESETS.day;
    scene.background = new THREE.Color(lp.bg);
    scene.fog.color.set(lp.fogCol);
    scene.fog.density = lp.fog;
    skyMat.map = skyTexMap[moodKey] || skyTexMap.day;
    skyMat.needsUpdate = true;
    hemi.color.set(lp.hemiSky); hemi.groundColor.set(lp.hemiGnd); hemi.intensity = lp.hemi;
    sun.color.set(lp.sunCol); sun.intensity = lp.sun; sun.position.set(...lp.sunPos);
    rim.intensity = lp.rim;
    renderer.toneMappingExposure = lp.exp;
    cloudMat.color.set(moodKey === 'night' ? '#364666' : moodKey === 'war_dusk' ? '#b88276' : '#fffdf7');
    cloudMat.emissiveIntensity = moodKey === 'night' ? 0.12 : 0.40;
  }

  function renderFrame(t) {
    const time = Math.max(0, Math.min(DURATION, t));
    const shot = findShot(time);
    const p = smoothstep(shot.start, shot.end, time);

    applyMood(shot.mood || 'day');
    nightSkyGroup.visible = shot.mood === 'night';
    if (shot.mood === 'night') {
      nightFill.intensity = shot.nightFillIntensity ?? 32;
      const np = shot.nightFillPos ?? [0, 4.2, 4.5];
      nightFill.position.set(np[0], np[1], np[2]);
    } else {
      nightFill.intensity = 0;
    }
    if (coastSet) {
      coastSet.group.visible = shot.showCoast === true;
      if (shot.showCoast) coastSet.update(time);
    }
    if (tentSet) {
      tentSet.group.visible = shot.showTent === true;
      if (shot.showTent) tentSet.lampLight.intensity = 21 + Math.sin(time * 7.5) * 1.5;
    }
    ground.visible = !shot.hideGround;
    if (dirtRoadSet) dirtRoadSet.visible = !shot.hideRoad;

    for (const cg of clouds.children) cg.position.x = cg.userData.baseX + time * 0.22;

    // Reset props to base visibility/transform, then apply shot propOverrides
    for (const [pid, ent] of props.entries()) {
      const ov = (shot.props ?? {})[pid];
      if (ov && ov.visible === false) {
        ent.root.visible = false;
        continue;
      }
      ent.root.visible = ov ? true : ent.spec.defaultVisible !== false;
      if (!ent.root.visible) continue;

      const pA = ov?.position ?? [ent.spec.x ?? 0, ent.spec.y ?? 0, ent.spec.z ?? 0];
      const pB = ov?.endPosition ?? pA;
      let px = THREE.MathUtils.lerp(pA[0], pB[0], p);
      let py = THREE.MathUtils.lerp(pA[1], pB[1], p);
      let pz = THREE.MathUtils.lerp(pA[2], pB[2], p);
      let rx = THREE.MathUtils.lerp((ov?.rotation ?? [ent.spec.rx ?? 0, ent.spec.ry ?? 0, ent.spec.rz ?? 0])[0], (ov?.endRotation ?? ov?.rotation ?? [ent.spec.rx ?? 0, ent.spec.ry ?? 0, ent.spec.rz ?? 0])[0], p);
      let ry = THREE.MathUtils.lerp((ov?.rotation ?? [ent.spec.rx ?? 0, ent.spec.ry ?? 0, ent.spec.rz ?? 0])[1], (ov?.endRotation ?? ov?.rotation ?? [ent.spec.rx ?? 0, ent.spec.ry ?? 0, ent.spec.rz ?? 0])[1], p);
      let rz = THREE.MathUtils.lerp((ov?.rotation ?? [ent.spec.rx ?? 0, ent.spec.ry ?? 0, ent.spec.rz ?? 0])[2], (ov?.endRotation ?? ov?.rotation ?? [ent.spec.rx ?? 0, ent.spec.ry ?? 0, ent.spec.rz ?? 0])[2], p);

      if (ov?.dropBounce) {
        const db = ov.dropBounce;
        const dStart = db.dropStart ?? shot.start;
        const impact = db.impactTime ?? (shot.start + (shot.end - shot.start) * 0.5);
        const bHeight = db.bounceHeight ?? 0.36;
        if (time < dStart) {
          px = pA[0]; py = pA[1]; pz = pA[2];
        } else if (time < impact) {
          const u = clamp01((time - dStart) / Math.max(0.05, impact - dStart));
          const fall = u * u;
          px = THREE.MathUtils.lerp(pA[0], pB[0], fall);
          py = THREE.MathUtils.lerp(pA[1], pB[1], fall);
          pz = THREE.MathUtils.lerp(pA[2], pB[2], fall);
        } else {
          const dt = time - impact;
          px = pB[0]; pz = pB[2];
          py = pB[1] + Math.abs(Math.sin(dt * 9.0)) * Math.exp(-dt * 2.8) * bHeight;
          rz += Math.sin(dt * 11.0) * Math.exp(-dt * 3.2) * 0.08;
        }
      }
      ent.root.position.set(px, py, pz);
      ent.root.rotation.set(rx, ry, rz);

      if (ent.setState) {
        const inf = ov?.inflateEnd !== undefined
          ? THREE.MathUtils.lerp(ov.inflate ?? 0.5, ov.inflateEnd, p)
          : (ov?.inflate ?? 1.0);
        const def = ov?.deflateEnd !== undefined
          ? THREE.MathUtils.lerp(ov.deflate ?? 0.0, ov.deflateEnd, p)
          : (ov?.deflate ?? 0.0);
        ent.setState({ inflate: inf, deflate: def, wobble: time });
      }
      if (ent.plunger && ov?.pump) {
        ent.plunger.position.y = 0.56 + Math.sin(time * 9.5) * 0.22;
      }
      if (ent.wheels && ov?.endPosition) {
        for (const w of ent.wheels) w.rotation.x = time * 4.5;
      }
      if (ent.spools) {
        for (const sp of ent.spools) sp.rotation.z = -time * 3.8;
      }
      if (ent.prop) {
        ent.prop.rotation.z = time * 26.0;
      }
    }

    // Air hose connecting hand_pump to inflatable_tank valve
    if (shot.hose && props.has(shot.hose.pumpId) && props.has(shot.hose.tankId)) {
      const pump = props.get(shot.hose.pumpId);
      const tank = props.get(shot.hose.tankId);
      const sPt = pump.root.position.clone().add(new THREE.Vector3(0.10, 0.14, 0.08));
      const ePt = new THREE.Vector3();
      tank.valve.getWorldPosition(ePt);
      const mPt = new THREE.Vector3().lerpVectors(sPt, ePt, 0.48);
      mPt.y = 0.065;
      mPt.z = Math.max(sPt.z, ePt.z) + 0.55;
      hoseMesh.geometry.dispose();
      hoseMesh.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(sPt, mPt, ePt), 18, 0.046, 8, false);
      hoseMesh.visible = true;
    } else {
      hoseMesh.visible = false;
    }

    // Truck tire dust trail
    const dustTruck = shot.dustTruckId ? props.get(shot.dustTruckId) : null;
    if (dustTruck && dustTruck.root.visible) {
      for (let i = 0; i < dustSprites.length; i++) {
        const sp = dustSprites[i];
        const u = ((time * 1.4 + i * 0.17) % 1.0);
        sp.visible = true;
        sp.position.set(
          dustTruck.root.position.x - 1.8 - u * 3.8,
          0.35 + u * 1.1,
          dustTruck.root.position.z + (i % 2 ? 0.55 : -0.55)
        );
        const sc = 0.7 + u * 1.5;
        sp.scale.set(sc * 1.2, sc, 1);
        sp.material.opacity = (1 - u) * 0.42;
      }
    } else {
      for (const sp of dustSprites) sp.visible = false;
    }

    // Impact dust puff burst (e.g., inflatable tank dropped behind tree!)
    if (shot.dropDust && time >= (shot.dropDust.impactTime ?? 0)) {
      const dd = shot.dropDust;
      const dt = time - dd.impactTime;
      const dur = dd.duration ?? 1.8;
      const pos = dd.position ?? [0, 0.25, 0];
      const u = clamp01(dt / dur);
      for (let i = 0; i < dropDustSprites.length; i++) {
        const sp = dropDustSprites[i];
        if (dt > dur) { sp.visible = false; continue; }
        const ang = (i / dropDustSprites.length) * Math.PI * 2 + 0.3;
        const spread = 0.55 + u * (dd.spread ?? 2.35);
        sp.visible = true;
        sp.position.set(
          pos[0] + Math.cos(ang) * spread,
          pos[1] + 0.2 + u * (0.85 + (i % 3) * 0.35),
          pos[2] + Math.sin(ang) * spread * 0.55 + 0.45
        );
        const sc = (1.1 + u * 1.9) * (dd.scale ?? 1.0);
        sp.scale.set(sc * 1.25, sc, 1);
        sp.material.opacity = Math.sin(Math.min(1, u * 1.05) * Math.PI) * (dd.opacity ?? 0.56);
      }
    } else {
      for (const sp of dropDustSprites) sp.visible = false;
    }

    // Expanding glowing soundwave rings shooting outward from speaker_array horns!
    if (shot.soundwaves && props.has(shot.soundwaves.truckId)) {
      const sw = shot.soundwaves;
      const trk = props.get(sw.truckId);
      if (trk.root.visible && trk.speakerOrigin) {
        trk.root.updateMatrixWorld(true);
        const origin = new THREE.Vector3();
        trk.speakerOrigin.getWorldPosition(origin);
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(trk.root.getWorldQuaternion(new THREE.Quaternion())).normalize();
        const range = sw.range ?? 8.5;
        const speed = sw.speed ?? 0.9;
        for (let i = 0; i < soundwaveRings.length; i++) {
          const ring = soundwaveRings[i];
          const u = ((time * speed + i / soundwaveRings.length) % 1.0);
          ring.visible = true;
          ring.position.copy(origin).addScaledVector(fwd, 0.55 + u * range);
          ring.lookAt(origin.clone().addScaledVector(fwd, 20.0));
          const sc = 0.72 + u * (sw.maxScale ?? 3.6);
          ring.scale.set(sc, sc, 1.0);
          ring.material.opacity = Math.pow(1 - u, 0.78) * (sw.maxOpacity ?? 0.78);
        }
      } else {
        for (const r of soundwaveRings) r.visible = false;
      }
    } else {
      for (const r of soundwaveRings) r.visible = false;
    }

    // Aerial reconnaissance camera shutter flash under scout plane belly lens!
    if (shot.aerialFlash && props.has(shot.aerialFlash.planeId)) {
      const af = shot.aerialFlash;
      const pl = props.get(af.planeId);
      const dt = time - (af.time ?? shot.start);
      const dur = af.duration ?? 0.95;
      if (pl.root.visible && pl.lens && dt >= -0.05 && dt <= dur) {
        pl.root.updateMatrixWorld(true);
        const lp = new THREE.Vector3();
        pl.lens.getWorldPosition(lp);
        const u = clamp01(dt / dur);
        const pulse = Math.pow(1 - u, 1.35);
        // Short crisp lens glint ONLY — tanks below stay sharp & colorful!
        flashSprite.visible = true;
        flashSprite.position.copy(lp);
        flashSprite.scale.setScalar(1.8 + (1 - pulse) * 1.8);
        flashSprite.material.opacity = Math.min(1.0, pulse * 0.95);
        flashCone.visible = pulse > 0.15;
        flashCone.position.set(lp.x, lp.y - 4.4, lp.z);
        flashCone.scale.set(0.58, 0.72, 0.58);
        flashCone.material.opacity = pulse * 0.18;
        flashEl.style.opacity = String(Math.max(0, pulse * 0.14).toFixed(3));
      } else {
        flashSprite.visible = false;
        flashCone.visible = false;
        flashEl.style.opacity = '0';
      }
    } else {
      flashSprite.visible = false;
      flashCone.visible = false;
      flashEl.style.opacity = '0';
    }

    // Floating snapped reconnaissance photo card appearing cleanly right after shutter flash!
    if (shot.snapPhoto && time >= (shot.snapPhoto.showTime ?? shot.start)) {
      const sp = shot.snapPhoto;
      const u = clamp01((time - (sp.showTime ?? shot.start)) / 0.25);
      const pop = 0.78 + Math.sin(u * Math.PI * 0.5) * 0.22;
      snapCanvas.style.opacity = String(Math.min(1, u * 1.2).toFixed(3));
      snapCanvas.style.transform = 'rotate(5deg) scale(' + pop.toFixed(3) + ')';
    } else {
      snapCanvas.style.opacity = '0';
    }

    // Animated ghostly digging shovels inside Shot 12 sound waves!
    if (shot.ghostShovels) {
      const slots = [
        [-1.35, 3.05, -2.5],
        [0.15, 3.45, -1.9],
        [1.45, 2.95, -2.4],
      ];
      for (let i = 0; i < ghostShovels.length; i++) {
        const shv = ghostShovels[i];
        const [bx, by, bz] = slots[i];
        const dig = Math.sin(time * 5.2 + i * 2.1);
        shv.visible = true;
        shv.position.set(bx + dig * 0.16, by - Math.abs(dig) * 0.28, bz);
        shv.rotation.set(0.18, 0.2 * i, -0.35 + dig * 0.55);
      }
    } else {
      for (const shv of ghostShovels) shv.visible = false;
    }

    // Hissing white-cyan air leak puffs streaming straight out of inflatable_tank red valves!
    const leakIds = shot.deflatePuffs ?? [];
    if (leakIds.length > 0) {
      let idx = 0;
      for (const tid of leakIds) {
        const tk = props.get(tid);
        if (!tk || !tk.root.visible || !tk.valve) continue;
        tk.root.updateMatrixWorld(true);
        const vp = new THREE.Vector3();
        tk.valve.getWorldPosition(vp);
        const perTank = Math.max(2, Math.floor(deflatePuffSprites.length / leakIds.length));
        for (let k = 0; k < perTank && idx < deflatePuffSprites.length; k++) {
          const sp = deflatePuffSprites[idx++];
          const u = ((time * 1.45 + k / perTank + idx * 0.07) % 1.0);
          sp.visible = true;
          sp.position.set(
            vp.x + u * (0.45 + (k % 2 ? 0.15 : -0.15)),
            vp.y + 0.08 + u * 1.35,
            vp.z + (k % 2 ? 0.12 : -0.08) + u * 0.25
          );
          const sc = 0.42 + u * 1.15;
          sp.scale.set(sc * 1.15, sc, 1);
          sp.material.opacity = Math.sin(Math.min(1, u * 1.05) * Math.PI) * 0.85;
        }
      }
      for (let j = idx; j < deflatePuffSprites.length; j++) deflatePuffSprites[j].visible = false;
    } else {
      for (const sp of deflatePuffSprites) sp.visible = false;
    }

    // Battle smoke & orange muzzle flashes during Shot 18 real_tank attack!
    if (shot.attackVfx) {
      const smokePos = [[-2.8, 1.4, -3.5], [0.4, 1.8, -4.6], [3.2, 1.6, -4.2], [-1.5, 2.2, -5.8], [2.0, 2.5, -6.2], [0.0, 1.2, -2.5]];
      for (let i = 0; i < attackSmokeSprites.length; i++) {
        const sp = attackSmokeSprites[i];
        const [bx, by, bz] = smokePos[i];
        const u = ((time * 0.55 + i * 0.21) % 1.0);
        sp.visible = true;
        sp.position.set(bx - u * 0.9, by + u * 1.6, bz);
        const sc = 2.8 + u * 2.8;
        sp.scale.set(sc * 1.2, sc, 1);
        sp.material.opacity = 0.42 + Math.sin(u * Math.PI) * 0.28;
      }
      const flashPos = [[-1.1, 1.48, 0.9], [1.55, 1.48, -0.4], [3.85, 1.48, -2.3]];
      for (let i = 0; i < muzzleSprites.length; i++) {
        const sp = muzzleSprites[i];
        const [fx, fy, fz] = flashPos[i];
        const u = ((time * 1.9 + i * 0.37) % 1.0);
        const burst = 0.35 + Math.pow(Math.max(0, Math.sin((time * 2.2 + i * 1.1))), 2.0) * 0.65;
        sp.visible = burst > 0.05;
        sp.position.set(fx, fy, fz);
        sp.scale.setScalar(1.5 + burst * 2.1);
        sp.material.opacity = burst * 0.92;
      }
    } else {
      for (const sp of attackSmokeSprites) sp.visible = false;
      for (const sp of muzzleSprites) sp.visible = false;
    }

    // Camera
    const sc = shot.camera;
    lerpVec3(camPos, sc.startPos, sc.endPos ?? sc.startPos, p);
    lerpVec3(camTarget, sc.startTarget, sc.endTarget ?? sc.startTarget, p);
    camera.fov = THREE.MathUtils.lerp(sc.fov ?? 50, sc.endFov ?? sc.fov ?? 50, p);
    camera.position.copy(camPos);
    camera.updateProjectionMatrix();
    camera.lookAt(camTarget);

    // Characters
    for (const [cid, chObj] of characters.entries()) {
      const cspec = (shot.characters ?? {})[cid];
      if (!cspec || cspec.visible === false) {
        chObj.group.visible = false;
        continue;
      }
      chObj.group.visible = true;
      const pA = cspec.position ?? [0, 0, 0];
      const pB = cspec.endPosition ?? pA;
      chObj.group.position.set(
        THREE.MathUtils.lerp(pA[0], pB[0], p),
        THREE.MathUtils.lerp(pA[1], pB[1], p),
        THREE.MathUtils.lerp(pA[2], pB[2], p)
      );
      let expr = cspec.expression ?? 'curious';
      let gest = cspec.gesture ?? 'idle';
      let outfit = cspec.outfit ?? board.characters?.[cid]?.outfit ?? cid;
      for (const b of cspec.beats ?? []) {
        if (time >= b.time) {
          if (b.expression) expr = b.expression;
          if (b.gesture) gest = b.gesture;
          if (b.outfit) outfit = b.outfit;
        }
      }
      let bounce = 0;
      for (const bt of cspec.bounceTriggers ?? []) {
        bounce += bounceImpulse(time, bt.time, bt.duration ?? 0.45, bt.strength ?? 0.8);
      }
      chObj.update({ expression: expr, gesture: gest, outfit, t: time, camera, bounce, blinks: board.blinks ?? [] });
    }

    // Caption
    let capText = '';
    for (const c of shot.captions ?? []) {
      if (time >= c.start && time < c.end) { capText = c.text; break; }
    }
    captionEl.textContent = capText;

    renderer.render(scene, camera);
  }

  function computeMetrics() {
    const out = { storyboard: STORYBOARD_URL, propsCount: (board.props ?? []).length, wideShots: {} };
    for (const s of shots) {
      if (s.isWide || String(s.id).includes('wide')) {
        const probeT = s.start + (s.end - s.start) * 0.45;
        renderFrame(probeT);
        const fid = s.focusCharacter ?? Object.keys(s.characters ?? {})[0];
        const fc = characters.get(fid);
        if (fc && fc.group.visible) {
          const foot = projectPointPct(new THREE.Vector3(fc.group.position.x, fc.group.position.y, fc.group.position.z), camera);
          const head = projectPointPct(new THREE.Vector3(fc.group.position.x, fc.group.position.y + 2.22, fc.group.position.z), camera);
          out.wideShots[s.id] = {
            character: fid,
            charHeightPct: Number((foot.yPct - head.yPct).toFixed(1)),
            charHeadTopYPct: head.yPct,
            charFeetYPct: foot.yPct,
          };
        }
      }
    }
    return out;
  }

  window.renderFrame = renderFrame;
  window.__BOARD__ = { duration: DURATION, fps: meta.fps ?? 30, keyframes: board.keyframes ?? [] };
  window.__SHOT_METRICS__ = computeMetrics();
  renderFrame(0.0);
  window.__READY__ = true;
}

init().catch((err) => {
  console.error('WW2 SCENE INIT ERROR:', err);
  window.__ERROR__ = String(err && err.stack ? err.stack : err);
});
