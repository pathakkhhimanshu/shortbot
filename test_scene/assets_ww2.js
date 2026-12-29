/**
 * Reusable low-poly WW2 3D props, vehicles, and sets built cleanly with Three.js primitives.
 * Key design contrast:
 *   - inflatable_tank: puffy rounded balloon segments, lighter matte khaki-olive rubber,
 *     visible dark stitched seams, pillowy tube tracks, slightly curved rubber barrel, air valve.
 *   - real_tank: sharp angled dark-olive steel armor, flat-shaded boxy turret, cupola hatch,
 *     long straight steel barrel with muzzle brake, 5 crisp road wheels per side, exhaust pipes.
 */

function mat(THREE, color, roughness = 0.82, metalness = 0.06, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function sh(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * Inflatable Rubber Sherman Tank (clearly soft, rounded, sewn rubber balloon!)
 */
export function createInflatableTank(THREE, options = {}) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft lighter khaki-olive matte rubber (distinct from dark steel real tank!)
  const rubberMat = mat(THREE, options.color ?? '#92a46d', 0.68, 0.02);
  const trackRubberMat = mat(THREE, '#6b725e', 0.78, 0.02);
  const seamMat = mat(THREE, '#424c32', 0.85, 0.02);
  const valveMat = mat(THREE, '#d14c32', 0.45, 0.15);

  // Pillowy tube tracks (smooth sausage capsules — zero metal road wheels!)
  for (const side of [-1, 1]) {
    const tTube = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 2.55, 8, 14), trackRubberMat));
    tTube.rotation.x = Math.PI / 2;
    tTube.scale.set(0.88, 1.0, 0.82);
    tTube.position.set(side * 1.12, 0.36, 0);
    bodyGroup.add(tTube);

    // Painted fake rounded seam rings wrapping around balloon track
    for (const sz of [-0.95, -0.3, 0.35, 0.98]) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.022, 6, 14), seamMat);
      seam.position.set(side * 1.12, 0.36, sz);
      seam.scale.set(1.0, 0.96, 1.0);
      bodyGroup.add(seam);
    }

    // Subtle soft cartoon wheel decals painted flush on side (looks fake!)
    const decalMat = mat(THREE, '#58604c', 0.82, 0.0);
    for (const wz of [-0.9, -0.3, 0.3, 0.9]) {
      const decal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), decalMat);
      decal.rotation.z = Math.PI / 2;
      decal.position.set(side * 1.48, 0.36, wz);
      bodyGroup.add(decal);
    }
  }

  // Puffy rounded balloon hull (stretched rounded sphere / capsule)
  const hull = sh(new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), rubberMat));
  hull.scale.set(1.08, 0.62, 1.72);
  hull.position.set(0, 0.78, 0);
  bodyGroup.add(hull);

  // Visible dark stitched rubber seams along hull length and crosswise
  for (const sx of [-0.52, 0.0, 0.52]) {
    const seam = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.024, 6, 20), seamMat);
    seam.rotation.y = Math.PI / 2;
    seam.scale.set(1.72, 0.64, 1.0);
    seam.position.set(sx, 0.78, 0);
    bodyGroup.add(seam);
  }
  const beltSeam = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.026, 6, 22), seamMat);
  beltSeam.rotation.x = Math.PI / 2;
  beltSeam.scale.set(1.07, 1.71, 1.0);
  beltSeam.position.set(0, 0.74, 0);
  bodyGroup.add(beltSeam);

  // Puffy rounded balloon turret
  const turretGrp = new THREE.Group();
  turretGrp.position.set(0, 1.38, -0.1);
  const turret = sh(new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), rubberMat));
  turret.scale.set(1.04, 0.76, 1.18);
  turretGrp.add(turret);

  // Stitched rubber seams across turret dome
  const tSeam1 = new THREE.Mesh(new THREE.TorusGeometry(0.765, 0.022, 6, 18), seamMat);
  tSeam1.scale.set(1.04, 0.76, 1.0);
  turretGrp.add(tSeam1);
  const tSeam2 = new THREE.Mesh(new THREE.TorusGeometry(0.765, 0.022, 6, 18), seamMat);
  tSeam2.rotation.y = Math.PI / 2;
  tSeam2.scale.set(1.18, 0.76, 1.0);
  turretGrp.add(tSeam2);

  // Slightly droopy puffy rubber cannon barrel (obvious giveaway!)
  const barrelCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0.05, 0.78),
    new THREE.Vector3(0, 0.02, 1.55),
    new THREE.Vector3(0, -0.16, 2.28)
  );
  const barrel = sh(new THREE.Mesh(new THREE.TubeGeometry(barrelCurve, 12, 0.135, 10, false), rubberMat));
  turretGrp.add(barrel);
  const muzzleCap = sh(new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), seamMat));
  muzzleCap.position.set(0, -0.16, 2.28);
  muzzleCap.scale.set(1, 1, 0.45);
  turretGrp.add(muzzleCap);

  // Balloon seam ring near barrel tip
  const bSeam = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.018, 6, 12), seamMat);
  bSeam.position.set(0, 0.01, 1.52);
  turretGrp.add(bSeam);

  bodyGroup.add(turretGrp);

  // Red air-fill valve cap sticking out rear fender (iconic inflatable clue!)
  const valve = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 10), valveMat));
  valve.rotation.x = -0.35;
  valve.position.set(0.75, 0.92, -1.32);
  bodyGroup.add(valve);

  // Ground seam patch & subtle sheen stripe
  const s = options.scale ?? 1.0;
  root.scale.setScalar(s);

  function setState({ inflate = 1.0, deflate = 0.0, wobble = 0.0 } = {}) {
    const inf = Math.max(0.18, Math.min(1.08, inflate));
    const def = Math.max(0.0, Math.min(1.0, deflate));
    const sy = inf * (1.0 - def * 0.78) + Math.sin(wobble * 3.8) * 0.02 * (1 - def);
    const sx = 1.0 + def * 0.18 + Math.cos(wobble * 3.2) * 0.015 * (1 - def);
    const sz = 1.0 + def * 0.12;
    bodyGroup.scale.set(sx, Math.max(0.22, sy), sz);
    turretGrp.rotation.z = def * 0.28 + Math.sin(wobble * 2.5) * 0.03 * (1 - def);
    turretGrp.rotation.x = def * 0.22;
  }

  return { root, bodyGroup, turretGrp, valve, setState };
}

/**
 * Real Steel Armored Sherman Tank — matches inflatable_tank's Sherman outline, rounded turret,
 * barrel position, and 4-wheel layout, but with sloped front hull, hard flat-shaded metal edges,
 * visible bolts/rivets, and clearly lit medium olive steel (NOT near-black!).
 */
export function createRealTank(THREE, options = {}) {
  const root = new THREE.Group();

  // Clearly lit MEDIUM OLIVE heavy steel (distinctly firmer & shinier than soft rubber inflatable!)
  const steelMat = mat(THREE, options.color ?? '#62784d', 0.42, 0.30, { flatShading: true });
  const armorPlateMat = mat(THREE, '#738b5c', 0.38, 0.34, { flatShading: true });
  const darkMetal = mat(THREE, '#4e5b53', 0.44, 0.44, { flatShading: true });
  const boltMat = mat(THREE, '#c0ceb3', 0.30, 0.60, { flatShading: true });
  const treadMat = mat(THREE, '#474f4a', 0.76, 0.16, { flatShading: true });
  const starMat = mat(THREE, '#f2eee4', 0.70, 0.04);

  const boltGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.046, 6);
  function addBolt(parent, x, y, z, rx = 0, ry = 0, rz = 0) {
    const b = new THREE.Mesh(boltGeo, boltMat);
    b.position.set(x, y, z);
    b.rotation.set(rx, ry, rz);
    parent.add(b);
  }

  // Track housings + 4 crisp road wheels per side matching inflatable_tank's EXACT wheel layout!
  for (const side of [-1, 1]) {
    // Hard-edged boxy steel track run matching CapsuleGeometry(0.42, 2.55) span (z = -1.68..+1.68, y = 0.02..0.72)
    const trackBox = sh(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.66, 3.22), treadMat));
    trackBox.position.set(side * 1.12, 0.36, 0);
    root.add(trackBox);

    // Hard beveled front/rear track sprockets
    for (const sz of [-1.52, 1.52]) {
      const sprocket = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.66, 10), darkMetal));
      sprocket.rotation.z = Math.PI / 2;
      sprocket.position.set(side * 1.12, 0.39, sz);
      root.add(sprocket);
    }

    // Crisp flat steel armor fender skirt w/ bolts along outer edge
    const fender = sh(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.10, 3.48), armorPlateMat));
    fender.position.set(side * 1.12, 0.74, 0);
    root.add(fender);
    for (const bz of [-1.35, -0.81, -0.27, 0.27, 0.81, 1.35]) {
      addBolt(root, side * 1.50, 0.74, bz, 0, 0, Math.PI / 2);
    }

    // EXACT same 4-wheel z-positions as inflatable_tank [-0.9, -0.3, 0.3, 0.9] — but REAL steel road wheels!
    for (const wz of [-0.9, -0.3, 0.3, 0.9]) {
      const wheel = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), darkMetal));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(side * 1.44, 0.36, wz);
      root.add(wheel);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.16, 10), steelMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(side * 1.44, 0.36, wz);
      root.add(rim);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.20, 6), boltMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(side * 1.45, 0.36, wz);
      root.add(hub);
    }
  }

  // Hard-edged Sherman steel hull matching inflatable_tank's footprint (x: ±1.13, y up to ~1.22, z: ±1.72)
  const lowerHull = sh(new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.56, 3.16), steelMat));
  lowerHull.position.set(0, 0.52, -0.06);
  root.add(lowerHull);

  const upperHull = sh(new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.48, 2.74), steelMat));
  upperHull.position.set(0, 0.98, -0.22);
  root.add(upperHull);

  // Side armor edge trim + crisp bolt rows
  for (const side of [-1, 1]) {
    const skirt = sh(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, 2.76), armorPlateMat));
    skirt.position.set(side * 1.08, 1.20, -0.22);
    root.add(skirt);
    for (const bz of [-1.32, -0.78, -0.24, 0.30, 0.84]) {
      addBolt(root, side * 1.08, 1.08, bz, 0, 0, Math.PI / 2);
      addBolt(root, side * 1.08, 0.84, bz, 0, 0, Math.PI / 2);
    }
  }

  // Sloped front glacis armor plate (iconic Sherman slope!) + bolted seam + lower transmission housing
  const glacis = sh(new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.58, 0.72), armorPlateMat));
  glacis.position.set(0, 0.92, 1.32);
  glacis.rotation.x = 0.68;
  root.add(glacis);
  const noseDiff = sh(new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.46, 0.52), darkMetal));
  noseDiff.position.set(0, 0.52, 1.56);
  noseDiff.rotation.x = 0.35;
  root.add(noseDiff);
  for (const bx of [-0.88, -0.44, 0.0, 0.44, 0.88]) {
    addBolt(root, bx, 1.15, 1.18, 0.68, 0, 0);
    addBolt(root, bx, 0.74, 1.54, 0.68, 0, 0);
  }

  // Hull machine gun barrel + rear exhaust pipes
  const mg = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.44, 6), darkMetal));
  mg.rotation.x = Math.PI / 2;
  mg.position.set(0.56, 0.96, 1.72);
  root.add(mg);
  for (const hx of [-0.74, 0.74]) {
    const hl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8), darkMetal));
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx, 1.18, 1.14);
    root.add(hl);
  }
  for (const ex of [-0.62, 0.62]) {
    const pipe = sh(new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.16, 0.46), darkMetal));
    pipe.position.set(ex, 1.14, -1.68);
    root.add(pipe);
  }

  // Rounded cast-steel Sherman turret matching inflatable_tank's EXACT turret center (y=1.38, z=-0.1) & silhouette!
  const turretGrp = new THREE.Group();
  turretGrp.position.set(0, 1.38, -0.1);
  // Faceted flat-shaded rounded dome (same oval envelope, hard cast-metal planes instead of smooth rubber!)
  const turret = sh(new THREE.Mesh(new THREE.SphereGeometry(0.76, 10, 6), steelMat));
  turret.scale.set(1.04, 0.76, 1.18);
  turretGrp.add(turret);

  // Hard bolted turret collar ring at base + top armor hatch plate
  const collar = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.80, 0.12, 12), armorPlateMat));
  collar.scale.set(1.02, 1.0, 1.12);
  collar.position.set(0, -0.16, 0);
  turretGrp.add(collar);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addBolt(turretGrp, Math.sin(a) * 0.78, -0.12, Math.cos(a) * 0.86, Math.PI / 2 * Math.cos(a), 0, -Math.PI / 2 * Math.sin(a));
  }

  // Bolted steel gun mantlet plate (same barrel base height y=0.05!)
  const mantlet = sh(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.34), armorPlateMat));
  mantlet.position.set(0, 0.05, 0.80);
  turretGrp.add(mantlet);
  for (const mx of [-0.32, -0.11, 0.11, 0.32]) {
    addBolt(turretGrp, mx, 0.19, 0.98, Math.PI / 2, 0, 0);
    addBolt(turretGrp, mx, -0.09, 0.98, Math.PI / 2, 0, 0);
  }

  // Commander cupola hatch on top
  const cupola = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.18, 8), darkMetal));
  cupola.position.set(-0.20, 0.56, -0.20);
  turretGrp.add(cupola);

  // Rigid straight steel cannon barrel matching inflatable_tank's EXACT mount (y=0.05, reach z=2.28!) + muzzle brake
  const barrel = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 1.54, 10), darkMetal));
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.05, 1.54);
  turretGrp.add(barrel);
  const muzzle = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.24, 10), armorPlateMat));
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.05, 2.28);
  turretGrp.add(muzzle);

  // Plain geometric white Allied ID star on turret side
  for (const side of [-1, 1]) {
    const badge = new THREE.Mesh(new THREE.CircleGeometry(0.17, 5), starMat);
    badge.rotation.y = side * (Math.PI / 2);
    badge.position.set(side * 0.78, 0.06, -0.04);
    turretGrp.add(badge);
  }

  root.add(turretGrp);
  root.scale.setScalar(options.scale ?? 1.0);
  return { root, turretGrp };
}

/**
 * WW2 Army Cargo Truck (optional giant rooftop speaker_array for night sound deception!)
 */
export function createArmyTruck(THREE, options = {}) {
  const root = new THREE.Group();
  const olive = mat(THREE, options.color ?? '#657a52', 0.68, 0.08);
  const canvasMat = mat(THREE, '#b8aa86', 0.90, 0.02);
  const darkMetal = mat(THREE, '#353c38', 0.52, 0.42);
  const tireMat = mat(THREE, '#232628', 0.86, 0.04);
  const glassMat = mat(THREE, '#8fb8d6', 0.15, 0.25, { transparent: true, opacity: 0.78 });
  const headlightMat = mat(THREE, '#fff3bf', 0.2, 0.0, {
    emissive: options.headlights ? '#ffe082' : '#444444',
    emissiveIntensity: options.headlights ? 1.8 : 0.0,
  });

  // Chassis rails
  const chassis = sh(new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.24, 4.9), darkMetal));
  chassis.position.set(0, 0.62, 0);
  root.add(chassis);

  // 6 rubber wheels with olive hubs
  const wheels = [];
  for (const side of [-1, 1]) {
    for (const wz of [1.65, -0.78, -1.82]) {
      const wGrp = new THREE.Group();
      const tire = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.30, 14), tireMat));
      tire.rotation.z = Math.PI / 2;
      wGrp.add(tire);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.33, 10), olive);
      hub.rotation.z = Math.PI / 2;
      wGrp.add(hub);
      wGrp.position.set(side * 0.96, 0.46, wz);
      root.add(wGrp);
      wheels.push(wGrp);
    }
  }

  // Front hood & bumper
  const hood = sh(new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.82, 1.32), olive));
  hood.position.set(0, 1.15, 1.72);
  root.add(hood);
  const bumper = sh(new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 0.20), darkMetal));
  bumper.position.set(0, 0.72, 2.48);
  root.add(bumper);

  // Headlights (+ optional soft volumetric light cones for night scenes!)
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 12), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(side * 0.68, 1.05, 2.42);
    root.add(hl);

    if (options.headlights) {
      const coneMat = new THREE.MeshBasicMaterial({
        color: '#ffdb7a',
        transparent: true,
        opacity: 0.095,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.05, 5.4, 16, 1, true), coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(side * 0.68, 0.88, 5.05);
      root.add(cone);
    }
  }
  if (options.headlights) {
    // Gentle warm local glow illuminating the cab, hood, and ground in front of headlights at night
    const beamLight = new THREE.PointLight('#ffd980', 6.5, 11, 1.5);
    beamLight.position.set(0, 1.65, 3.6);
    root.add(beamLight);
  }

  // Cab + flat windshield
  const cab = sh(new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.34, 1.25), olive));
  cab.position.set(0, 1.48, 0.65);
  root.add(cab);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 0.08), glassMat);
  windshield.position.set(0, 1.72, 1.26);
  root.add(windshield);

  // Cargo bed walls
  const bed = sh(new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.72, 2.95), olive));
  bed.position.set(0, 1.12, -1.05);
  root.add(bed);

  let speakerOrigin = null;
  if (options.speakerArray) {
    // 4 LARGE high-contrast flared horn speakers (2x2 rack), clearly readable even at night!
    const rackMat = mat(THREE, '#4d5660', 0.50, 0.50);
    const mast = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.95, 8), rackMat));
    mast.position.set(0, 2.20, -1.05);
    root.add(mast);

    const frame = sh(new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.18, 0.26), rackMat));
    frame.position.set(0, 3.22, -1.16);
    root.add(frame);

    const hornOuterMat = mat(THREE, '#c6d2de', 0.30, 0.45, {
      emissive: options.headlights ? '#405675' : '#000000',
      emissiveIntensity: options.headlights ? 0.45 : 0.0,
    });
    const hornInnerMat = mat(THREE, '#eef4fa', 0.25, 0.18, {
      emissive: options.headlights ? '#7fa4d4' : '#000000',
      emissiveIntensity: options.headlights ? 0.65 : 0.0,
      side: THREE.DoubleSide,
    });
    const rimMat = mat(THREE, '#262d34', 0.48, 0.5);

    const positions = [
      [-0.56, 3.60, -0.14],
      [0.56, 3.60, 0.14],
      [-0.56, 2.78, -0.14],
      [0.56, 2.78, 0.14],
    ];
    for (const [hx, hy, ry] of positions) {
      const horn = new THREE.Group();
      const throat = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.10, 0.28, 12), rackMat));
      throat.rotation.x = Math.PI / 2;
      horn.add(throat);

      const outerFlare = sh(new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.78, 16, 1, true), hornOuterMat));
      outerFlare.rotation.x = -Math.PI / 2;
      outerFlare.position.z = 0.48;
      outerFlare.material.side = THREE.DoubleSide;
      horn.add(outerFlare);

      const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.43, 0.72, 16, 1, true), hornInnerMat);
      innerCone.rotation.x = -Math.PI / 2;
      innerCone.position.z = 0.48;
      horn.add(innerCone);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.036, 8, 18), rimMat);
      rim.position.z = 0.87;
      horn.add(rim);

      const driverDome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), rimMat);
      driverDome.position.z = 0.32;
      horn.add(driverDome);

      horn.position.set(hx, hy, -1.04);
      horn.rotation.y = ry;
      root.add(horn);
    }

    speakerOrigin = new THREE.Object3D();
    speakerOrigin.position.set(0, 3.19, -0.12);
    root.add(speakerOrigin);
  } else {
    // Arched canvas cargo canopy
    const canopy = sh(new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 2.90, 12, 1, false, 0, Math.PI), canvasMat));
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.scale.set(1.0, 1.0, 0.92);
    canopy.position.set(0, 1.48, -1.05);
    root.add(canopy);
  }

  root.scale.setScalar(options.scale ?? 1.0);
  return { root, wheels, speakerOrigin };
}

/**
 * Hand air pump for inflating rubber tanks
 */
export function createHandPump(THREE) {
  const root = new THREE.Group();
  const base = sh(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.24), mat(THREE, '#3a3f42', 0.6, 0.5)));
  base.position.y = 0.04;
  root.add(base);
  const cyl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.72, 10), mat(THREE, '#b8422a', 0.45, 0.35)));
  cyl.position.y = 0.40;
  root.add(cyl);
  const plunger = new THREE.Group();
  const rod = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 8), mat(THREE, '#c8ced4', 0.3, 0.75)));
  rod.position.y = 0.22;
  plunger.add(rod);
  const handle = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.38, 8), mat(THREE, '#7c512c', 0.82)));
  handle.rotation.z = Math.PI / 2;
  handle.position.y = 0.45;
  plunger.add(handle);
  plunger.position.y = 0.62;
  root.add(plunger);
  return { root, plunger };
}

/**
 * Dense low-poly oak/pine tree cluster (reusable hiding cover & depth dressing)
 */
export function createPineOakTree(THREE, options = {}) {
  const root = new THREE.Group();
  const variant = options.variant || 'oak';
  const trunkMat = mat(THREE, '#6b4728', 0.90);
  if (variant === 'pine') {
    const trunk = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.2, 7), trunkMat));
    trunk.position.y = 1.1;
    root.add(trunk);
    const leafColors = ['#2d5e2b', '#356b32', '#3d7939'];
    for (let i = 0; i < 3; i++) {
      const cone = sh(new THREE.Mesh(new THREE.ConeGeometry(1.75 - i * 0.38, 2.1 - i * 0.2, 8), mat(THREE, leafColors[i], 0.92)));
      cone.position.y = 2.4 + i * 1.15;
      root.add(cone);
    }
  } else {
    const trunk = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.42, 2.6, 8), trunkMat));
    trunk.position.y = 1.3;
    root.add(trunk);
    const leafColors = ['#3c7a2e', '#488d36', '#336826'];
    const puffs = [
      [0, 3.65, 0, 1.55],
      [-1.05, 3.25, 0.45, 1.15],
      [1.05, 3.20, -0.35, 1.22],
      [0.15, 3.30, 0.95, 1.05],
      [-0.25, 3.35, -0.92, 1.10],
    ];
    puffs.forEach(([x, y, z, r], i) => {
      const m = sh(new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat(THREE, leafColors[i % 3], 0.92)));
      m.position.set(x, y, z);
      m.scale.y = 0.88;
      root.add(m);
    });
  }
  root.scale.setScalar(options.scale ?? 1.0);
  return root;
}

/**
 * Reusable wooden supply crates for camp depth dressing
 */
export function createCrateStack(THREE, options = {}) {
  const root = new THREE.Group();
  const wood = mat(THREE, '#a37444', 0.84);
  const trim = mat(THREE, '#6e4c2a', 0.88);
  const boxes = [
    [0, 0.42, 0, 0.88, 0.84, 0.84],
    [0.86, 0.36, 0.12, 0.72, 0.72, 0.72],
    [0.24, 1.14, 0.04, 0.62, 0.60, 0.62],
  ];
  for (const [x, y, z, w, h, d] of boxes) {
    const b = sh(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood));
    b.position.set(x, y, z);
    root.add(b);
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), trim);
    band.position.set(x, y, z);
    root.add(band);
  }
  root.scale.setScalar(options.scale ?? 1.0);
  return root;
}

/**
 * Reusable dirt road strip breaking up empty meadow grass
 */
export function createDirtRoad(THREE, options = {}) {
  const len = options.length ?? 46;
  const wid = options.width ?? 4.2;
  const group = new THREE.Group();
  const roadMat = mat(THREE, '#9c835d', 0.96, 0.0);
  const rutMat = mat(THREE, '#7c6544', 0.97, 0.0);
  const main = sh(new THREE.Mesh(new THREE.PlaneGeometry(len, wid), roadMat), false, true);
  main.rotation.x = -Math.PI / 2;
  main.position.y = 0.018;
  group.add(main);
  for (const rz of [-0.95, 0.95]) {
    const rut = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.48), rutMat);
    rut.rotation.x = -Math.PI / 2;
    rut.position.set(0, 0.022, rz);
    group.add(rut);
  }
  return group;
}

/**
 * Reusable coastal water channel + distant war horizon with layered fireball sprites & smoke plumes
 */
export function createCoastWater(THREE, smokeTex, options = {}) {
  const origin = options.origin ?? [55, 0, 0];
  const group = new THREE.Group();
  group.position.set(origin[0], origin[1], origin[2]);

  // Sculpted grassy bluff foreground (no harsh flat bar!)
  const cliff = sh(new THREE.Mesh(new THREE.BoxGeometry(44, 1.2, 16), mat(THREE, '#6b8e3e', 0.94)), false, true);
  cliff.position.set(0, -0.58, 9.6);
  group.add(cliff);
  const sandSlope = sh(new THREE.Mesh(new THREE.BoxGeometry(44, 0.36, 4.2), mat(THREE, '#cbb589', 0.96)), false, true);
  sandSlope.position.set(0, -0.14, 1.4);
  sandSlope.rotation.x = 0.14;
  group.add(sandSlope);

  // Subtle rounded grass tufts/stones on beach edge for depth
  const rockMat = mat(THREE, '#72756d', 0.94);
  for (const [rx, ry, rz, s] of [[-5.2, 0.08, 2.2, 0.45], [-2.1, 0.06, 2.9, 0.32], [3.6, 0.1, 2.1, 0.52], [5.8, 0.08, 2.7, 0.38]]) {
    const r = sh(new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat));
    r.scale.set(1.2, 0.65, 1.0);
    r.position.set(rx, ry, rz);
    group.add(r);
  }

  // Deep coastal water (matte enough to avoid vertical flashlight reflection stripes!)
  const waterMat = mat(THREE, '#21476e', 0.72, 0.06);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(88, 52), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.22, -23.5);
  water.receiveShadow = true;
  group.add(water);

  // Subtle layered horizontal wave highlights across the water
  const waveStrips = [];
  const waveMat = mat(THREE, '#5381ad', 0.65, 0.0, { transparent: true, opacity: 0.35 });
  for (let i = 0; i < 6; i++) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(18 + (i % 3) * 14, 0.45), waveMat);
    w.rotation.x = -Math.PI / 2;
    w.position.set((i % 2 === 0 ? -4 : 5), -0.19, -4.5 - i * 4.2);
    group.add(w);
    waveStrips.push(w);
  }

  // Gentle white sea foam strip at beach edge
  const foam = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 0.72),
    mat(THREE, '#d8e8f5', 0.7, 0.0, { transparent: true, opacity: 0.58 })
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, -0.17, -0.75);
  group.add(foam);

  // Lower, organic silhouetted distant war coast (lets fiery dusk sky shine clearly above!)
  const ridgeMat = mat(THREE, '#2e3345', 0.96);
  const ridgeSpecs = [
    [-22, 0.2, -33, 12, 2.3, 5.5],
    [-11, 0.35, -35, 10, 3.0, 5.0],
    [-1, 0.15, -34, 11, 2.1, 5.2],
    [10, 0.45, -35, 11, 3.1, 5.5],
    [22, 0.25, -33, 12, 2.5, 5.5],
  ];
  for (const [rx, ry, rz, sx, sy, sz] of ridgeSpecs) {
    const r = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), ridgeMat);
    r.position.set(rx, ry, rz);
    r.scale.set(sx, sy, sz);
    group.add(r);
  }
  for (const [px, py, pz, rad, h] of [[-7.2, 2.0, -34.5, 5.2, 3.8], [4.5, 2.4, -35.5, 6.0, 4.4], [14.0, 1.9, -34.0, 4.8, 3.5]]) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), ridgeMat);
    peak.position.set(px, py, pz);
    group.add(peak);
  }

  // Layered soft explosion fireball sprites + billowing dark smoke plumes (zero vertical water streaks!)
  const flashes = [];
  const flashSpecs = [
    [-5.8, 2.1, -30.5, 0.0],
    [1.8, 2.6, -31.5, 0.9],
    [7.6, 1.9, -29.8, 1.55],
  ];
  for (const [fx, fy, fz, phase] of flashSpecs) {
    const outerGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: '#ff6e1a', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    outerGlow.position.set(fx, fy + 0.6, fz + 0.4);
    outerGlow.scale.set(6.5, 6.2, 1);
    group.add(outerGlow);

    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: '#ffe57f', transparent: true, opacity: 0.92, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    core.position.set(fx, fy + 0.3, fz + 0.7);
    core.scale.set(3.2, 3.0, 1);
    group.add(core);

    const plume = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: '#453e3d', transparent: true, opacity: 0.78, depthWrite: false })
    );
    plume.position.set(fx, fy + 4.4, fz);
    plume.scale.set(8.5, 9.5, 1);
    group.add(plume);

    const plumeTop = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: '#5b5250', transparent: true, opacity: 0.62, depthWrite: false })
    );
    plumeTop.position.set(fx + 1.2, fy + 7.2, fz - 0.5);
    plumeTop.scale.set(9.5, 7.5, 1);
    group.add(plumeTop);

    flashes.push({ outerGlow, core, plume, plumeTop, fx, fy, fz, phase });
  }

  // Subtle silhouette destroyer/boat far offshore for instant "war across the water" cue
  const shipMat = mat(THREE, '#1e2532', 0.9);
  const ship = new THREE.Group();
  const sHull = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.75, 1.3), shipMat);
  sHull.position.y = 0.25;
  ship.add(sHull);
  const sBridge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.15, 0.9), shipMat);
  sBridge.position.set(-0.4, 0.95, 0);
  ship.add(sBridge);
  const sStack = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 6), shipMat);
  sStack.position.set(0.8, 0.95, 0);
  ship.add(sStack);
  ship.position.set(-3.2, -0.15, -18.5);
  group.add(ship);

  return {
    group,
    update(time) {
      foam.position.z = -0.75 + Math.sin(time * 2.0) * 0.24;
      for (let i = 0; i < waveStrips.length; i++) {
        waveStrips[i].position.x = (i % 2 === 0 ? -4 : 5) + Math.sin(time * 0.9 + i) * 1.4;
      }
      ship.position.x = -3.2 + Math.sin(time * 0.35) * 0.8;
      for (const f of flashes) {
        const u = ((time * 0.68 + f.phase) % 2.0) / 2.0;
        const burst = 0.55 + Math.pow(Math.max(0, Math.sin(u * Math.PI)), 1.4) * 0.75;
        f.outerGlow.scale.set(5.4 * burst, 4.9 * burst, 1);
        f.outerGlow.material.opacity = 0.55 + 0.35 * burst;
        f.core.scale.set(2.6 * burst, 2.3 * burst, 1);
        f.core.material.opacity = 0.62 + 0.35 * burst;
        f.plume.position.y = f.fy + 3.4 + u * 2.4;
        f.plumeTop.position.y = f.fy + 6.2 + u * 3.2;
        f.plumeTop.position.x = f.fx + 1.0 + u * 1.8;
      }
    },
  };
}

/**
 * Reusable field command tent interior (canvas walls, wooden beams, ornate rug, map table, dual maps, enamel lamp)
 */
export function createCommandTent(THREE, options = {}) {
  const origin = options.origin ?? [-45, 0, 0];
  const group = new THREE.Group();
  group.position.set(origin[0], origin[1], origin[2]);

  const canvasWall = mat(THREE, '#9a8f6f', 0.94);
  const darkWood = mat(THREE, '#593b21', 0.88);
  const tableWood = mat(THREE, '#875b34', 0.84);
  const rugRed = mat(THREE, '#912639', 0.92);
  const gold = mat(THREE, '#e5b94c', 0.4, 0.5);

  // Dirt floor + ornate red/gold patterned camp rug (raised above y=0 so zero grass clips!)
  const floor = sh(new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.14, 9.0), mat(THREE, '#6b563c', 0.96)), false, true);
  floor.position.set(0, 0.05, 0);
  group.add(floor);
  const rug = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.03, 4.4), rugRed);
  rug.position.set(0, 0.135, -0.4);
  rug.receiveShadow = true;
  group.add(rug);
  const rugBorder = new THREE.Mesh(new THREE.BoxGeometry(5.85, 0.025, 4.65), gold);
  rugBorder.position.set(0, 0.13, -0.4);
  group.add(rugBorder);

  // Canvas tent back/side walls & timber poles
  const back = sh(new THREE.Mesh(new THREE.BoxGeometry(10.2, 4.6, 0.25), canvasWall));
  back.position.set(0, 2.3, -3.5);
  group.add(back);
  for (const sx of [-4.8, 4.8]) {
    const side = sh(new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.6, 8.2), canvasWall));
    side.position.set(sx, 2.3, 0.3);
    group.add(side);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.25, 8.8), mat(THREE, '#6e654b', 0.95));
  roof.position.set(0, 4.65, 0.2);
  group.add(roof);
  for (const px of [-3.2, 0.0, 3.2]) {
    const pole = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 4.7, 8), darkWood));
    pole.position.set(px, 2.35, -3.32);
    group.add(pole);
  }

  // Classic green enamel army lampshade + warm amber bulb peeking below
  const shade = sh(new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.22, 14, 1, true), mat(THREE, '#2e4e34', 0.45, 0.35, { side: THREE.DoubleSide })));
  shade.position.set(0, 3.68, -0.8);
  group.add(shade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    mat(THREE, '#fff0b3', 0.2, 0.0, { emissive: '#ffaa38', emissiveIntensity: 2.0 })
  );
  bulb.position.set(0, 3.56, -0.8);
  group.add(bulb);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 6), mat(THREE, '#303438', 0.5, 0.6));
  chain.position.set(0, 4.22, -0.8);
  group.add(chain);
  const lampLight = new THREE.PointLight('#ffd691', 22, 18, 1.25);
  lampLight.position.set(0, 3.2, 0.4);
  group.add(lampLight);

  // Map table behind/beside general with rolled maps & wooden markers
  const table = sh(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.92, 1.15), tableWood));
  table.position.set(0.0, 0.58, -1.65);
  group.add(table);
  const mapSheet = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.04, 0.85), mat(THREE, '#efe6cf', 0.88));
  mapSheet.position.set(-0.2, 1.06, -1.65);
  group.add(mapSheet);
  const marker = sh(new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(THREE, '#8fa06b', 0.7)));
  marker.scale.set(1.2, 0.75, 1.4);
  marker.position.set(-0.2, 1.14, -1.65);
  group.add(marker);
  const roll = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 8), mat(THREE, '#e6dac0', 0.88)));
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0.95, 1.12, -1.55);
  group.add(roll);

  // Dual framed tactical wall maps visible on both sides behind the general!
  const boardL = sh(new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.35, 0.12), mat(THREE, '#efe6cf', 0.9)));
  boardL.position.set(-1.15, 2.38, -3.30);
  group.add(boardL);
  const mapLine = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.15), mat(THREE, '#c93a3a', 0.6));
  mapLine.position.set(-1.15, 2.42, -3.28);
  mapLine.rotation.z = 0.34;
  group.add(mapLine);
  const dotA = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), mat(THREE, '#2f5f9e', 0.7));
  dotA.rotation.x = Math.PI / 2;
  dotA.position.set(-1.62, 2.18, -3.22);
  group.add(dotA);

  const boardR = sh(new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.1, 0.12), mat(THREE, '#e8dfc6', 0.9)));
  boardR.position.set(1.22, 2.32, -3.30);
  group.add(boardR);
  const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.15), mat(THREE, '#4a6b3b', 0.7));
  bar1.position.set(1.22, 2.52, -3.28);
  group.add(bar1);
  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.15), mat(THREE, '#4a6b3b', 0.7));
  bar2.position.set(1.12, 2.30, -3.28);
  group.add(bar2);
  const bar3 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.15), mat(THREE, '#c93a3a', 0.7));
  bar3.position.set(1.18, 2.08, -3.28);
  group.add(bar3);

  return { group, lampLight };
}

/**
 * Reusable field reel-to-reel sound console prop for the Sound Engineer
 */
export function createRadioConsole(THREE, options = {}) {
  const root = new THREE.Group();
  const bodyMat = mat(THREE, '#5c695e', 0.54, 0.25);
  const panelMat = mat(THREE, '#8e9991', 0.40, 0.42);
  const darkMat = mat(THREE, '#24292c', 0.65, 0.35);
  const knobMat = mat(THREE, '#1e2124', 0.45, 0.5);

  const body = sh(new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.96, 0.72), bodyMat));
  body.position.y = 0.48;
  root.add(body);
  const stand = sh(new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.10, 0.82), mat(THREE, '#7c5530', 0.84)));
  stand.position.y = 0.96;
  root.add(stand);

  // Brushed aluminum control faceplate (readable in sunlight & dusk!)
  const plate = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.76, 0.05), panelMat);
  plate.position.set(0, 0.48, 0.36);
  root.add(plate);

  // Speaker grille slats on lower half
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.04), darkMat);
    slat.position.set(-0.24, 0.24 + i * 0.085, 0.39);
    root.add(slat);
  }

  // 4 rotary control knobs
  for (const [kx, ky] of [[0.18, 0.42], [0.40, 0.42], [0.18, 0.24], [0.40, 0.24]]) {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.08, 12), knobMat);
    k.rotation.x = Math.PI / 2;
    k.position.set(kx, ky, 0.40);
    root.add(k);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 6), mat(THREE, '#e8e4da', 0.4));
    cap.rotation.x = Math.PI / 2;
    cap.position.set(kx, ky + 0.025, 0.405);
    root.add(cap);
  }

  // Glowing amber VU meter window + needle
  const meterFrame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.05), darkMat);
  meterFrame.position.set(-0.08, 0.70, 0.375);
  root.add(meterFrame);
  const meter = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.15, 0.04),
    mat(THREE, '#ffe399', 0.2, 0.0, { emissive: '#ffbc47', emissiveIntensity: 0.95 })
  );
  meter.position.set(-0.08, 0.70, 0.39);
  root.add(meter);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.13, 0.05), mat(THREE, '#b82a2a', 0.5));
  needle.position.set(-0.06, 0.69, 0.395);
  needle.rotation.z = -0.35;
  root.add(needle);

  // Two spinning spoked reel-to-reel tape spools on top!
  const spools = [];
  const spoolMat = mat(THREE, '#dde4eb', 0.30, 0.68);
  const tapeMat = mat(THREE, '#202224', 0.7, 0.2);
  for (const sx of [-0.34, 0.34]) {
    const sp = new THREE.Group();
    const disk = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 16), spoolMat));
    disk.rotation.x = Math.PI / 2;
    sp.add(disk);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 10), tapeMat);
    hub.rotation.x = Math.PI / 2;
    sp.add(hub);
    // 3 dark cutout wedges so reel rotation reads clearly
    for (let j = 0; j < 3; j++) {
      const ang = (j / 3) * Math.PI * 2;
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.075, 8), darkMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(Math.cos(ang) * 0.145, Math.sin(ang) * 0.145, 0);
      sp.add(hole);
    }
    sp.position.set(sx, 1.32, 0.08);
    root.add(sp);
    spools.push(sp);
  }

  root.scale.setScalar(options.scale ?? 1.0);
  return { root, spools };
}

/**
 * Reusable frontline sandbag parapet wall + wooden fence stakes & wire posts
 */
export function createFrontlineProps(THREE, options = {}) {
  const root = new THREE.Group();
  const bagMat = mat(THREE, '#b2a17b', 0.94, 0.02);
  const bagDark = mat(THREE, '#968562', 0.95, 0.02);
  const woodMat = mat(THREE, '#6b4c2d', 0.90, 0.04);
  const wireMat = mat(THREE, '#3a4046', 0.55, 0.55);

  const length = options.length ?? 6.2;
  const cols = Math.max(4, Math.round(length / 0.85));
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < cols; i++) {
      const bx = -length * 0.5 + (i + 0.5 + (row % 2 ? 0.35 : 0)) * (length / cols);
      if (Math.abs(bx) > length * 0.52) continue;
      const bag = sh(new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.44, 6, 10), (i + row) % 2 ? bagMat : bagDark));
      bag.rotation.z = Math.PI / 2;
      bag.scale.set(0.85, 1.0, 1.05);
      bag.position.set(bx, 0.16 + row * 0.25, (row % 2) * 0.04);
      root.add(bag);
    }
  }

  // Timber X-posts / stakes behind sandbags
  for (const px of [-length * 0.44, 0, length * 0.44]) {
    for (const ang of [-0.42, 0.42]) {
      const stake = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.15, 6), woodMat));
      stake.position.set(px, 0.46, -0.58);
      stake.rotation.z = ang;
      root.add(stake);
    }
  }
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, length * 0.96, 6), wireMat);
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, 0.72, -0.58);
  root.add(rail);

  root.scale.setScalar(options.scale ?? 1.0);
  return { root };
}

/**
 * Reusable WW2 high-wing scout monoplane with spinning propeller, belly camera, and clean geometric markings (ZERO hate symbols!)
 */
export function createScoutPlane(THREE, options = {}) {
  const root = new THREE.Group();
  const bodyMat = mat(THREE, options.color ?? '#54687a', 0.52, 0.24);
  const bellyMat = mat(THREE, '#c9cfd4', 0.65, 0.14);
  const stripeMat = mat(THREE, '#e8e4d8', 0.60, 0.06);
  const accentMat = mat(THREE, '#c94a3f', 0.55, 0.10);
  const darkMat = mat(THREE, '#24292e', 0.50, 0.55);
  const glassMat = mat(THREE, '#9ac8ec', 0.18, 0.30, { transparent: true, opacity: 0.76 });

  // Fuselage pointing +Z
  const fuse = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.18, 3.8, 10), bodyMat));
  fuse.rotation.x = Math.PI / 2;
  fuse.position.set(0, 0.1, -0.15);
  root.add(fuse);

  const nose = sh(new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bodyMat));
  nose.scale.set(1.0, 1.0, 0.72);
  nose.position.set(0, 0.1, 1.72);
  root.add(nose);

  const cowl = sh(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.36, 0.28, 10), darkMat));
  cowl.rotation.x = Math.PI / 2;
  cowl.position.set(0, 0.1, 1.62);
  root.add(cowl);

  // Cockpit canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.34, 1.02), glassMat);
  canopy.position.set(0, 0.44, 0.25);
  root.add(canopy);

  // High wing spanning X axis
  const wing = sh(new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.12, 1.08), bodyMat));
  wing.position.set(0, 0.58, 0.22);
  root.add(wing);

  // Underside pale trim panels + plain geometric wing roundels (clean, zero hate symbols)
  for (const side of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 1.10), stripeMat);
    stripe.position.set(side * 1.45, 0.58, 0.22);
    root.add(stripe);

    const discTop = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), stripeMat);
    discTop.rotation.x = -Math.PI / 2;
    discTop.position.set(side * 2.15, 0.65, 0.22);
    root.add(discTop);
    const dotTop = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), accentMat);
    dotTop.rotation.x = -Math.PI / 2;
    dotTop.position.set(side * 2.15, 0.655, 0.22);
    root.add(dotTop);

    const discBot = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), stripeMat);
    discBot.rotation.x = Math.PI / 2;
    discBot.position.set(side * 2.15, 0.51, 0.22);
    root.add(discBot);
    const dotBot = new THREE.Mesh(new THREE.CircleGeometry(0.14, 16), accentMat);
    dotBot.rotation.x = Math.PI / 2;
    dotBot.position.set(side * 2.15, 0.505, 0.22);
    root.add(dotBot);

    // Fixed landing gear strut + wheel
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), darkMat);
    leg.position.set(side * 0.65, -0.34, 0.72);
    leg.rotation.z = -side * 0.26;
    root.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.12, 12), darkMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 0.76, -0.66, 0.72);
    root.add(wheel);

    // Diagonal wing strut
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.38, 6), bellyMat);
    strut.position.set(side * 1.10, 0.24, 0.22);
    strut.rotation.z = side * 0.96;
    root.add(strut);
  }

  // Tailplane & vertical fin
  const tailH = sh(new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.09, 0.58), bodyMat));
  tailH.position.set(0, 0.22, -1.78);
  root.add(tailH);
  const tailV = sh(new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.92, 0.72), bodyMat));
  tailV.position.set(0, 0.58, -1.75);
  root.add(tailV);
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.30, 0.74), accentMat);
  finStripe.position.set(0, 0.80, -1.75);
  root.add(finStripe);

  // Belly reconnaissance camera lens (glows briefly during aerial_flash!)
  const camBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.22, 12), darkMat);
  camBody.position.set(0, -0.24, 0.05);
  root.add(camBody);
  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.13, 14),
    mat(THREE, '#c9f0ff', 0.1, 0.1, { emissive: '#6ad8ff', emissiveIntensity: 0.75 })
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -0.355, 0.05);
  root.add(lens);

  // Spinning 2-blade propeller
  const prop = new THREE.Group();
  prop.position.set(0, 0.1, 1.98);
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 10), accentMat);
  hub.rotation.x = Math.PI / 2;
  prop.add(hub);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.04), darkMat);
  prop.add(blade);
  const bladeTipL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.17, 0.045), mat(THREE, '#f2d060', 0.4));
  bladeTipL.position.x = -0.69;
  prop.add(bladeTipL);
  const bladeTipR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.17, 0.045), mat(THREE, '#f2d060', 0.4));
  bladeTipR.position.x = 0.69;
  prop.add(bladeTipR);
  root.add(prop);

  root.scale.setScalar(options.scale ?? 1.0);
  return { root, prop, lens };
}

