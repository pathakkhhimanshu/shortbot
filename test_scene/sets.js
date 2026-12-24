/**
 * Procedural low-poly 3D sets & props built cleanly with Three.js primitives:
 *  - Braided hemp rope rig (dynamic sag -> taut vibrating pull -> snap loose)
 *  - Royal lunch garden table with roast turkey, steaming soup, goblet, bread & impact splash VFX
 *  - Cozy medieval kitchen interior (stone hearth, hanging pans, pot steam, dirty dish stack, lantern)
 *  - Courtyard dressing (low-poly bushes, wooden barrels, crates, cobble stepping stones)
 */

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

function makeMat(THREE, color, roughness = 0.85, metalness = 0.04, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function addShadowMesh(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

export function createCourtyardDressing(THREE, scene, cfg = {}) {
  const group = new THREE.Group();
  const rng = mulberry32(cfg.seed ?? 404);
  const bushColors = ['#3d7a2d', '#4b8f34', '#336a24'];
  const woodMat = makeMat(THREE, '#7c512c', 0.86);
  const ironMat = makeMat(THREE, '#3a424a', 0.55, 0.55);
  const stoneMat = makeMat(THREE, '#9c9689', 0.92);

  // Foreground/midground low-poly shrubs breaking up empty grass
  for (const [bx, bz, bs] of cfg.bushes ?? []) {
    const bg = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const m = addShadowMesh(
        new THREE.Mesh(
          new THREE.DodecahedronGeometry((0.36 + rng() * 0.2) * bs, 0),
          makeMat(THREE, bushColors[i % bushColors.length], 0.94)
        )
      );
      m.position.set((i - 1.5) * 0.28 * bs, (0.24 + rng() * 0.14) * bs, (rng() - 0.5) * 0.26 * bs);
      m.scale.y = 0.82;
      bg.add(m);
    }
    bg.position.set(bx, 0, bz);
    group.add(bg);
  }

  // Wooden barrels
  for (const [x, z, s = 1.0] of cfg.barrels ?? []) {
    const b = new THREE.Group();
    const body = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.28 * s, 0.25 * s, 0.72 * s, 10), woodMat));
    body.position.y = 0.36 * s;
    b.add(body);
    for (const ry of [0.16 * s, 0.56 * s]) {
      const hoop = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.286 * s, 0.286 * s, 0.055 * s, 10), ironMat));
      hoop.position.y = ry;
      b.add(hoop);
    }
    b.position.set(x, 0, z);
    group.add(b);
  }

  // Stepping stone path leading from doorway forward
  for (const [sx, sz, rx, rz] of cfg.stones ?? []) {
    const st = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(rx, rx * 1.08, 0.08, 7), stoneMat), false, true);
    st.scale.set(1, 1, rz / rx);
    st.position.set(sx, 0.025, sz);
    st.rotation.y = rng() * Math.PI;
    group.add(st);
  }

  scene.add(group);
  return group;
}

export function createRopeRig(THREE, scene, cfg = {}) {
  const ropeMat = makeMat(THREE, cfg.color ?? '#c19655', 0.94, 0.02);
  let mesh = null;
  const radius = cfg.radius ?? 0.042;
  const knot = addShadowMesh(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.25, 8, 8), ropeMat));
  scene.add(knot);

  return {
    update({ visible, startPt, endPt, tension = 0.0, t = 0 }) {
      knot.visible = visible;
      if (!visible) {
        if (mesh) mesh.visible = false;
        return;
      }
      const mid = new THREE.Vector3().lerpVectors(startPt, endPt, 0.5);
      // Slack droop when idle, razor-straight with vibration when pulling hard!
      const sag = (1 - Math.max(0, Math.min(1, tension))) * 0.62;
      const vib = tension > 0.7 ? Math.sin(t * 48) * 0.032 * tension : 0;
      mid.y -= sag - vib;
      mid.z += tension > 0.7 ? Math.cos(t * 42) * 0.018 : 0;

      const curve = new THREE.QuadraticBezierCurve3(startPt, mid, endPt);
      const nextGeo = new THREE.TubeGeometry(curve, 14, radius, 6, false);
      if (!mesh) {
        mesh = addShadowMesh(new THREE.Mesh(nextGeo, ropeMat));
        scene.add(mesh);
      } else {
        mesh.geometry.dispose();
        mesh.geometry = nextGeo;
        mesh.visible = true;
      }
      knot.position.copy(startPt);
    },
  };
}

export function createLunchTableSet(THREE, scene, smokeTex, cfg = {}) {
  const origin = cfg.origin ?? [18.0, 0.0, -2.0];
  const group = new THREE.Group();
  group.position.set(origin[0], origin[1], origin[2]);

  const woodDark = makeMat(THREE, '#6b4223', 0.86);
  const woodMid = makeMat(THREE, '#8e5c34', 0.82);
  const clothRed = makeMat(THREE, '#9c2038', 0.88);
  const goldMat = makeMat(THREE, '#e8bd4c', 0.34, 0.72);
  const ceramic = makeMat(THREE, '#efe7d8', 0.55);
  const soupMat = makeMat(THREE, '#e35526', 0.25, 0.05, { emissive: '#6e1e08', emissiveIntensity: 0.25 });
  const hedgeMat = makeMat(THREE, '#3e7f2f', 0.94);
  const stoneWallMat = makeMat(THREE, '#c9b489', 0.92);

  // Garden background wall + lush hedges + low-poly trees framing the royal lunch
  const gardenWall = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(11.0, 1.55, 0.6), stoneWallMat));
  gardenWall.position.set(0, 0.775, -3.2);
  group.add(gardenWall);
  const wallCap = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(11.3, 0.16, 0.76), makeMat(THREE, '#b5a076', 0.92)));
  wallCap.position.set(0, 1.62, -3.2);
  group.add(wallCap);

  for (const [hx, hz, hs] of [[-2.6, -2.6, 1.15], [2.6, -2.6, 1.15], [-3.8, -1.0, 0.95], [3.8, -1.0, 0.95]]) {
    const h = addShadowMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * hs, 0), hedgeMat));
    h.position.set(hx, 0.65 * hs, hz);
    h.scale.set(1.25, 0.95, 0.9);
    group.add(h);
  }
  for (const [tx, tz] of [[-4.3, -4.4], [4.2, -4.5]]) {
    const trunk = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.8, 7), woodDark));
    trunk.position.set(tx, 1.4, tz);
    group.add(trunk);
    const foliage = addShadowMesh(new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), makeMat(THREE, '#4a9136', 0.92)));
    foliage.position.set(tx, 3.3, tz);
    group.add(foliage);
  }
  // Flagstone terrace under table
  const patio = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.0, 0.08, 12), makeMat(THREE, '#b5a992', 0.92)), false, true);
  patio.position.set(0, 0.02, -0.35);
  group.add(patio);

  // Royal Wooden Throne / High-Back Chair behind table (for the King!)
  const chair = new THREE.Group();
  const seat = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.85), woodDark));
  seat.position.y = 0.56;
  chair.add(seat);
  const back = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.75, 0.14), woodDark));
  back.position.set(0, 1.45, -0.36);
  chair.add(back);
  const cushion = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.38, 0.1), clothRed));
  cushion.position.set(0, 1.38, -0.26);
  chair.add(cushion);
  for (const lx of [-0.4, 0.4]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.12), woodDark));
      leg.position.set(lx, 0.28, lz);
      chair.add(leg);
    }
    const finial = addShadowMesh(new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), goldMat));
    finial.position.set(lx, 2.38, -0.36);
    chair.add(finial);
  }
  chair.position.set(0, 0, -1.25);
  group.add(chair);

  // Banquet Table
  const tableTopY = 0.98;
  const tableTop = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.14, 1.38), woodMid));
  tableTop.position.set(0, tableTopY - 0.07, 0);
  group.add(tableTop);
  const cloth = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 1.44), clothRed));
  cloth.position.set(0, tableTopY - 0.06, 0);
  group.add(cloth);
  const clothTrim = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.05, 1.48), goldMat));
  clothTrim.position.set(0, tableTopY - 0.12, 0);
  group.add(clothTrim);

  for (const lx of [-1.14, 1.14]) {
    for (const lz of [-0.52, 0.52]) {
      const leg = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, tableTopY - 0.12, 8), woodDark));
      leg.position.set(lx, (tableTopY - 0.12) / 2, lz);
      group.add(leg);
    }
  }
  const crossbar = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.12), woodDark));
  crossbar.position.set(0, 0.28, 0);
  group.add(crossbar);

  // Food items (each animated independently on impact!)
  const foods = [];
  function registerFood(mesh, restPos, vel, spin) {
    mesh.position.copy(restPos);
    group.add(mesh);
    foods.push({ mesh, restPos: restPos.clone(), vel, spin });
  }

  // 1. Steaming Soup Bowl with cream swirl & wooden ladle (center impact target!)
  const bowl = new THREE.Group();
  bowl.add(addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.28, 16), ceramic)));
  const rim = addShadowMesh(new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.036, 8, 18), ceramic));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.145;
  bowl.add(rim);
  // Bowl cap sits at y=0.14; soupFill top sits cleanly at y=0.156 (1.6cm clearance, zero z-fighting)
  const soupFill = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.37, 0.04, 16), soupMat);
  soupFill.position.y = 0.136;
  bowl.add(soupFill);
  const creamSwirl = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.02, 6, 12, Math.PI * 1.45),
    makeMat(THREE, '#fff3dc', 0.4)
  );
  creamSwirl.rotation.x = Math.PI / 2;
  creamSwirl.position.set(0.0, 0.16, 0.02);
  bowl.add(creamSwirl);
  // Ladle sticking out to the right-back of the bowl
  const ladle = new THREE.Group();
  const lHandle = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.48, 8), woodDark));
  lHandle.position.y = 0.24;
  ladle.add(lHandle);
  ladle.position.set(0.24, 0.1, -0.1);
  ladle.rotation.z = -0.45;
  bowl.add(ladle);
  registerFood(bowl, new THREE.Vector3(0, tableTopY + 0.14, 0.10), new THREE.Vector3(-1.35, 2.55, 0.35), [3.8, 2.4, -4.5]);

  // 2. Recognisable Roast Chicken Platter (golden body + TWO raised drumsticks with white bone tips!)
  const chickenGrp = new THREE.Group();
  const platter = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.36, 0.055, 16), ceramic));
  platter.scale.set(1.18, 1, 0.92);
  chickenGrp.add(platter);
  const roastMat = makeMat(THREE, '#c86c22', 0.44, 0.06);
  const boneMat = makeMat(THREE, '#faf6ee', 0.6);
  const cBody = addShadowMesh(new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), roastMat));
  cBody.scale.set(1.25, 0.85, 0.92);
  cBody.position.set(0, 0.19, 0);
  chickenGrp.add(cBody);
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    const meat = addShadowMesh(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), roastMat));
    meat.scale.set(1.45, 0.85, 0.85);
    leg.add(meat);
    const bone = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.22, 8), boneMat));
    bone.rotation.z = Math.PI / 2;
    bone.position.set(0.18, 0.01, 0);
    leg.add(bone);
    for (const bz of [-0.026, 0.026]) {
      const knob = addShadowMesh(new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 7), boneMat));
      knob.position.set(0.29, 0.01, bz);
      leg.add(knob);
    }
    leg.position.set(0.08, 0.24, side * 0.18);
    leg.rotation.set(side * 0.25, -side * 0.35, 0.42);
    chickenGrp.add(leg);
  }
  const herbMat = makeMat(THREE, '#4a9e3b', 0.85);
  for (const [gx, gz] of [[-0.28, 0.22], [0.22, 0.25], [-0.26, -0.22]]) {
    const herb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06, 0), herbMat);
    herb.position.set(gx, 0.06, gz);
    chickenGrp.add(herb);
  }
  registerFood(chickenGrp, new THREE.Vector3(-0.84, tableTopY + 0.03, 0.08), new THREE.Vector3(-0.82, 3.1, 0.24), [-4.2, 2.5, 5.2]);

  // 3. Recognisable Scored Crusty Bread Loaf on wooden cutting board
  const breadGrp = new THREE.Group();
  const board = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.045, 14), makeMat(THREE, '#b58453', 0.86)));
  board.scale.set(1.22, 1, 0.85);
  breadGrp.add(board);
  const loafMat = makeMat(THREE, '#d99843', 0.82);
  const crustScoreMat = makeMat(THREE, '#7c4518', 0.9);
  const loaf = addShadowMesh(new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.38, 8, 10), loafMat));
  loaf.rotation.z = Math.PI / 2;
  loaf.scale.set(0.9, 1.0, 0.92);
  loaf.position.set(0, 0.14, 0);
  breadGrp.add(loaf);
  for (const sx of [-0.14, 0.0, 0.14]) {
    const score = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.035, 0.20), crustScoreMat);
    score.position.set(sx, 0.255, 0);
    score.rotation.y = 0.45;
    breadGrp.add(score);
  }
  registerFood(breadGrp, new THREE.Vector3(0.84, tableTopY + 0.025, 0.10), new THREE.Vector3(0.88, 2.85, 0.28), [3.6, -3.2, 4.8]);

  // Golden goblet
  const goblet = new THREE.Group();
  goblet.add(addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.18, 10), goldMat)));
  const cup = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.055, 0.20, 10), goldMat));
  cup.position.y = 0.17;
  goblet.add(cup);
  registerFood(goblet, new THREE.Vector3(0.56, tableTopY + 0.09, -0.32), new THREE.Vector3(0.95, 3.6, -0.15), [6.0, 2.0, -7.0]);

  // Cheese wedge & apples
  const cheese = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.17, 3), makeMat(THREE, '#f2cc4b', 0.72)));
  registerFood(cheese, new THREE.Vector3(-0.56, tableTopY + 0.085, -0.32), new THREE.Vector3(-0.85, 3.3, -0.18), [5.0, 6.0, -4.0]);

  const appleMat = makeMat(THREE, '#d63031', 0.38);
  for (let i = 0; i < 3; i++) {
    const a = addShadowMesh(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), appleMat));
    registerFood(
      a,
      new THREE.Vector3(-0.98 + i * 0.14, tableTopY + 0.09, 0.34 - (i % 2) * 0.12),
      new THREE.Vector3(-0.45 - i * 0.22, 2.7 + i * 0.4, 0.32 + i * 0.1),
      [4, 3, 5]
    );
  }

  // Soup splatter puddle expanding across tablecloth on impact
  const puddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 16),
    makeMat(THREE, '#e35526', 0.25, 0.04, { transparent: true, opacity: 0.0, depthWrite: false })
  );
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0, tableTopY + 0.025, 0.06);
  group.add(puddle);

  // Soup splash droplets bursting cleanly out to left & right sides (keeps king's eyes 100% clear!)
  const rng = mulberry32(cfg.seed ?? 99);
  const droplets = [];
  const dropColors = ['#e35526', '#f28b29', '#ffc15a', '#c93a1a'];
  for (let i = 0; i < 30; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const vx = side * (2.6 + rng() * 2.8);
    const vy = 1.9 + rng() * 3.6;
    const vz = (rng() - 0.5) * 2.1;
    const ox = side * (0.42 + rng() * 0.25);
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.042 + rng() * 0.052, 7, 6),
      makeMat(THREE, dropColors[i % dropColors.length], 0.25, 0.05)
    );
    m.visible = false;
    group.add(m);
    droplets.push({ mesh: m, ox, vx, vy, vz });
  }

  // Gentle soup steam sprites pre-impact + side-parted splash burst sprites post-impact
  const steamSprites = [];
  for (let i = 0; i < 10; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const sm = new THREE.SpriteMaterial({
      map: smokeTex,
      color: i < 4 ? '#fff6eb' : '#f28c55',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sm);
    sp.userData = {
      isSteam: i < 4,
      phase: i * 0.42,
      ox: i < 4 ? 0 : side * 0.58,
      vx: side * (1.8 + rng() * 1.4),
      vy: 0.9 + rng() * 1.7,
      vz: (rng() - 0.5) * 1.6,
    };
    group.add(sp);
    steamSprites.push(sp);
  }

  scene.add(group);
  const impactWorld = new THREE.Vector3(origin[0], origin[1] + tableTopY + 0.14, origin[2] + 0.08);

  return {
    group,
    impactWorld,
    update(time, impactTime) {
      const dt = time - impactTime;
      if (dt <= 0) {
        for (const f of foods) {
          f.mesh.position.copy(f.restPos);
          f.mesh.rotation.set(0, 0, 0);
        }
        puddle.material.opacity = 0;
        puddle.scale.setScalar(0.1);
        for (const d of droplets) d.mesh.visible = false;
        for (const sp of steamSprites) {
          if (sp.userData.isSteam) {
            const u = ((time * 0.75 + sp.userData.phase) % 1.0);
            sp.visible = true;
            sp.position.set(Math.sin(time * 2 + sp.userData.phase) * 0.08, tableTopY + 0.35 + u * 0.85, 0.08);
            const sc = 0.28 + u * 0.45;
            sp.scale.set(sc, sc, 1);
            sp.material.opacity = Math.sin(u * Math.PI) * 0.38;
          } else {
            sp.visible = false;
          }
        }
        return;
      }

      // Impact: food flies up & tumbles!
      for (const f of foods) {
        const y = f.restPos.y + f.vel.y * dt - 0.5 * 11.5 * dt * dt;
        const clampedY = Math.max(tableTopY + 0.08, y);
        f.mesh.position.set(
          f.restPos.x + f.vel.x * Math.min(dt, 0.85),
          clampedY,
          f.restPos.z + f.vel.z * Math.min(dt, 0.85)
        );
        const spinT = Math.min(dt, 0.85);
        f.mesh.rotation.set(f.spin[0] * spinT, f.spin[1] * spinT, f.spin[2] * spinT);
      }

      // Expanding bright soup puddle on tablecloth
      const pU = Math.min(1, dt / 0.25);
      puddle.scale.setScalar(0.15 + pU * 1.15);
      puddle.material.opacity = 0.92;

      // Burst droplets (parted cleanly around king's face)
      for (const d of droplets) {
        const y = tableTopY + 0.28 + d.vy * dt - 0.5 * 10.5 * dt * dt;
        if (dt > 1.35 || y < 0.05) {
          d.mesh.visible = false;
        } else {
          d.mesh.visible = true;
          d.mesh.position.set(d.ox + d.vx * dt, y, 0.08 + d.vz * dt);
          const sc = Math.max(0.4, 1.1 - dt * 0.45);
          d.mesh.scale.setScalar(sc);
        }
      }

      // Splash mist sprites (side-parted so king's eyes stay readable)
      for (const sp of steamSprites) {
        if (sp.userData.isSteam) {
          sp.visible = false;
        } else if (dt < 0.95) {
          const u = dt / 0.95;
          sp.visible = true;
          sp.position.set(sp.userData.ox + sp.userData.vx * dt, tableTopY + 0.28 + sp.userData.vy * dt * (1 - 0.35 * u), 0.08 + sp.userData.vz * dt);
          const sc = 0.45 + u * 1.15;
          sp.scale.set(sc, sc, 1);
          sp.material.opacity = (1 - u) * 0.52;
        } else {
          sp.visible = false;
        }
      }
    },
  };
}

export function createKitchenSet(THREE, scene, smokeTex, cfg = {}) {
  const origin = cfg.origin ?? [-26.0, 0.0, 0.0];
  const group = new THREE.Group();
  group.position.set(origin[0], origin[1], origin[2]);

  const wallMat = makeMat(THREE, '#c6b193', 0.94);
  const darkWood = makeMat(THREE, '#5e3b21', 0.88);
  const counterWood = makeMat(THREE, '#845630', 0.84);
  const ironMat = makeMat(THREE, '#475059', 0.48, 0.55);
  const stoneMat = makeMat(THREE, '#7c756c', 0.94);
  const floorA = makeMat(THREE, '#a87049', 0.9);
  const floorB = makeMat(THREE, '#895636', 0.9);
  const ceramic = makeMat(THREE, '#e8dfd0', 0.62);

  // Checkered warm terracotta floor tiles raised cleanly above outdoor grass (y=0)
  for (let gx = -4; gx <= 4; gx++) {
    for (let gz = -3; gz <= 4; gz++) {
      const tile = addShadowMesh(
        new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.0), (gx + gz) % 2 === 0 ? floorA : floorB),
        false,
        true
      );
      tile.position.set(gx, 0.04, gz);
      group.add(tile);
    }
  }

  // Enclosed interior walls & ceiling beams
  const backWall = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.2, 0.3), wallMat));
  backWall.position.set(0, 2.6, -3.2);
  group.add(backWall);
  const leftWall = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 6.8), wallMat));
  leftWall.position.set(-4.4, 2.6, 0.1);
  group.add(leftWall);
  const rightWall = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(0.3, 5.2, 6.8), wallMat));
  rightWall.position.set(4.4, 2.6, 0.1);
  group.add(rightWall);
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.3, 6.8), darkWood);
  ceiling.position.set(0, 5.2, 0.1);
  group.add(ceiling);

  // Timber wall beams + overhead rack
  for (const bx of [-3.0, 0.0, 3.0]) {
    const beam = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.2, 0.28), darkWood));
    beam.position.set(bx, 2.6, -3.0);
    group.add(beam);
  }
  const shelf = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.65), counterWood));
  shelf.position.set(0.6, 2.85, -2.75);
  group.add(shelf);
  // Hanging pans on the back wall
  for (const px of [-1.2, -0.4, 0.5, 1.35]) {
    const handle = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.05), ironMat));
    handle.position.set(px, 2.48, -2.92);
    group.add(handle);
    const pan = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 12), ironMat));
    pan.rotation.x = Math.PI / 2;
    pan.position.set(px, 2.12, -2.92);
    group.add(pan);
  }

  // Arched Stone Hearth / Oven with warm fire glow on the left-back!
  const oven = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.8, 1.2), stoneMat));
  oven.position.set(-2.35, 1.4, -2.55);
  group.add(oven);
  const ovenGlow = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.95, 0.22),
    makeMat(THREE, '#ff7d26', 0.3, 0.0, { emissive: '#ff5d14', emissiveIntensity: 1.8 })
  );
  ovenGlow.position.set(-2.35, 1.15, -1.96);
  group.add(ovenGlow);
  const hearthLight = new THREE.PointLight('#ff9a42', 9.0, 9.5, 1.6);
  hearthLight.position.set(-2.2, 1.35, -1.3);
  group.add(hearthLight);

  // Warm hanging lantern overhead
  const lantern = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.38, 0.28),
    makeMat(THREE, '#ffe194', 0.25, 0.0, { emissive: '#ffb347', emissiveIntensity: 1.6 })
  );
  lantern.position.set(0.35, 3.65, -0.45);
  group.add(lantern);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), ironMat);
  chain.position.set(0.35, 4.45, -0.45);
  group.add(chain);
  const lanternLight = new THREE.PointLight('#ffd28e', 14.0, 12.0, 1.4);
  lanternLight.position.set(0.35, 3.25, 0.35);
  group.add(lanternLight);

  // Wooden kitchen counter behind the guard so full chef apron & spoon show clearly!
  const counter = addShadowMesh(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.92, 0.95), counterWood));
  counter.position.set(0.35, 0.54, -1.25);
  group.add(counter);

  // Giant steaming iron cooking pot on counter (left)
  const pot = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.56, 14), ironMat));
  pot.position.set(-1.15, 1.28, -1.25);
  group.add(pot);
  const stew = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.33, 0.06, 14),
    makeMat(THREE, '#e35526', 0.25, 0.04, { emissive: '#752008', emissiveIntensity: 0.35 })
  );
  stew.position.set(-1.15, 1.54, -1.25);
  group.add(stew);

  // Giant comedic stack of dirty dishes on the right side of the counter!
  for (let i = 0; i < 8; i++) {
    const plate = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.07, 12), ceramic));
    plate.position.set(1.42 + Math.sin(i * 1.4) * 0.035, 1.04 + i * 0.072, -1.25 + Math.cos(i * 1.1) * 0.025);
    group.add(plate);
  }
  const barrel = addShadowMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.88, 10), darkWood));
  barrel.position.set(2.9, 0.52, -1.65);
  group.add(barrel);

  // Steam wisps rising off cooking pot
  const steam = [];
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: '#fff3e6', transparent: true, opacity: 0.0, depthWrite: false })
    );
    sp.userData = { phase: i * 0.21 };
    group.add(sp);
    steam.push(sp);
  }

  scene.add(group);
  return {
    group,
    update(time) {
      hearthLight.intensity = 8.5 + Math.sin(time * 9.5) * 1.3;
      for (const sp of steam) {
        const u = ((time * 0.62 + sp.userData.phase) % 1.0);
        sp.position.set(-1.15 + Math.sin(time * 2.2 + sp.userData.phase * 6) * 0.14, 1.70 + u * 1.15, -1.25);
        const s = 0.32 + u * 0.68;
        sp.scale.set(s, s, 1);
        sp.material.opacity = Math.sin(u * Math.PI) * 0.45;
      }
    },
  };
}
