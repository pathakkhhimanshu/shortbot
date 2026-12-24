/**
 * Original 2D stickman characters drawn on crisp 2048x2048 canvas textures.
 * Proportions: very big round off-white head, compact small body, thin black stick limbs.
 * Roles: "guard" (with outfit: "watchman" | "kitchen"), "king".
 * Expressions: "curious", "smug", "shocked", "straining", "angry".
 * Gestures: "idle", "pointing", "jumping_back", "pulling", "pulling_hard", "eating".
 */
export function createCharacter2D(THREE, options = {}) {
  const role = options.role || 'guard';
  const defaultOutfit = options.outfit || (role === 'king' ? 'royal' : 'watchman');
  const SIZE = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const INK = '#151318';
  let lastKey = '';

  function roundedRectPath(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawPointingHand(hx, hy, angle) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    ctx.fillStyle = '#faf8f2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    roundedRectPath(12, -16, 86, 28, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawGrippingFist(hx, hy, r = 34) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.fillStyle = '#faf8f2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -8);
    ctx.lineTo(r * 0.55, -8);
    ctx.moveTo(-r * 0.45, 10);
    ctx.lineTo(r * 0.55, 10);
    ctx.stroke();
    ctx.restore();
  }

  function drawOpenPanicHand(hx, hy, flip = 1) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(flip, 1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    for (const a of [-0.95, -0.35, 0.25, 0.85]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(a) * 58, -Math.cos(a) * 58);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWoodenSpoon(hx, hy, angle = -0.35) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 36;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.lineTo(0, -240);
    ctx.stroke();
    ctx.strokeStyle = '#9c683a';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.lineTo(0, -240);
    ctx.stroke();
    ctx.fillStyle = '#b47b47';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.ellipse(0, -295, 58, 76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d44c26';
    ctx.beginPath();
    ctx.ellipse(4, -270, 32, 24, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawDrumstick(hx, hy, angle = -0.45) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 32;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 75);
    ctx.lineTo(0, -85);
    ctx.stroke();
    ctx.strokeStyle = '#f2ede0';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(0, 75);
    ctx.lineTo(0, -85);
    ctx.stroke();
    ctx.fillStyle = '#c46a29';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.ellipse(0, -110, 62, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,165,0.45)';
    ctx.beginPath();
    ctx.ellipse(-18, -135, 18, 28, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSweatDrop(x, y, scale = 1.0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#7bd3ff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.bezierCurveTo(52, 12, 50, 66, 0, 66);
    ctx.bezierCurveTo(-50, 66, -52, 12, 0, -68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e7f8ff';
    ctx.beginPath();
    ctx.ellipse(-16, 24, 12, 24, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSplatterBlobs(cx, cy, radius, seed = 1) {
    // Keep face splatter strictly on cheeks, chin, forehead rim, and robe (never covering eyes!)
    const blobs = [
      [-215, -125, 48, 28, 0.3],
      [215, -120, 44, 26, -0.3],
      [-245, 78, 48, 30, -0.35],
      [235, 86, 46, 28, 0.35],
      [-165, 195, 44, 28, 0.2],
      [165, 190, 40, 26, -0.2],
      [0, 265, 34, 40, 0.08],
      [-55, -155, 36, 24, 0.15],
      [75, -158, 32, 22, -0.15],
    ];
    ctx.save();
    for (const [bx, by, rx, ry, rot] of blobs) {
      if (Math.hypot(bx, by) > radius) continue;
      ctx.save();
      ctx.translate(cx + bx * (seed === 2 ? 0.65 : 1), cy + by * (seed === 2 ? 0.72 : 1));
      ctx.rotate(rot);
      ctx.fillStyle = bx % 2 === 0 ? '#e35526' : '#f28b29';
      ctx.strokeStyle = '#992c11';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,235,190,0.45)';
      ctx.beginPath();
      ctx.ellipse(-rx * 0.25, -ry * 0.25, rx * 0.25, ry * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawFace(cx, cy, expression, blink, lookRight = false, isKing = false) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const eyeY = cy - 10;
    const eyeDX = 112;
    const gazeX = lookRight ? 26 : 14;

    if (expression === 'curious') {
      if (blink) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 22;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + s * eyeDX - 36, eyeY + 8);
          ctx.quadraticCurveTo(cx + s * eyeDX, eyeY + 26, cx + s * eyeDX + 36, eyeY + 8);
          ctx.stroke();
        }
      } else {
        for (const s of [-1, 1]) {
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.ellipse(cx + s * eyeDX + gazeX, eyeY, 27, 42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(cx + s * eyeDX + gazeX + 8, eyeY - 16, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.strokeStyle = INK;
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 48, eyeY - 94);
      ctx.quadraticCurveTo(cx - eyeDX + 4, eyeY - 134, cx - eyeDX + 56, eyeY - 98);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + eyeDX - 44, eyeY - 72);
      ctx.quadraticCurveTo(cx + eyeDX + 8, eyeY - 84, cx + eyeDX + 58, eyeY - 64);
      ctx.stroke();

      ctx.fillStyle = '#3b2429';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.ellipse(cx + 22, cy + 122, 34, 42, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expression === 'smug') {
      ctx.fillStyle = INK;
      ctx.strokeStyle = INK;
      if (blink) {
        ctx.lineWidth = 22;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + s * eyeDX - 42, eyeY + 12);
          ctx.lineTo(cx + s * eyeDX + 42, eyeY + 12);
          ctx.stroke();
        }
      } else {
        for (const s of [-1, 1]) {
          const ex = cx + s * eyeDX;
          ctx.beginPath();
          ctx.ellipse(ex + (lookRight ? 10 : 0), eyeY + 8, 30, 34, 0, 0, Math.PI);
          ctx.fill();
          ctx.lineWidth = 20;
          ctx.beginPath();
          ctx.moveTo(ex - 48, eyeY + 6);
          ctx.quadraticCurveTo(ex, eyeY + 2, ex + 48, eyeY + 8);
          ctx.stroke();
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.moveTo(ex - 28, eyeY + 58);
          ctx.quadraticCurveTo(ex, eyeY + 50, ex + 28, eyeY + 58);
          ctx.stroke();
        }
      }

      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 52, eyeY - 76);
      ctx.lineTo(cx - eyeDX + 54, eyeY - 46);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + eyeDX - 48, eyeY - 82);
      ctx.quadraticCurveTo(cx + eyeDX + 6, eyeY - 134, cx + eyeDX + 60, eyeY - 84);
      ctx.stroke();

      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy + 122);
      ctx.quadraticCurveTo(cx + 32, cy + 148, cx + 102, cy + 92);
      ctx.stroke();
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(cx + 108, cy + 78);
      ctx.quadraticCurveTo(cx + 124, cy + 94, cx + 104, cy + 108);
      ctx.stroke();
    } else if (expression === 'straining') {
      // Intense squeezed eyes + furrowed brows + gritted teeth!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 24;
      for (const s of [-1, 1]) {
        const ex = cx + s * eyeDX;
        ctx.beginPath();
        ctx.moveTo(ex - s * 44, eyeY - 18);
        ctx.lineTo(ex + s * 28, eyeY + 12);
        ctx.lineTo(ex - s * 44, eyeY + 34);
        ctx.stroke();
      }
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 52, eyeY - 98);
      ctx.lineTo(cx - eyeDX + 58, eyeY - 48);
      ctx.moveTo(cx + eyeDX + 52, eyeY - 98);
      ctx.lineTo(cx + eyeDX - 58, eyeY - 48);
      ctx.stroke();

      // Gritted teeth rectangle
      ctx.fillStyle = '#faf8f2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 20;
      roundedRectPath(cx - 98, cy + 98, 196, 78, 30);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx - 88, cy + 137);
      ctx.lineTo(cx + 88, cy + 137);
      for (const tx of [-46, 0, 46]) {
        ctx.moveTo(cx + tx, cy + 102);
        ctx.lineTo(cx + tx, cy + 172);
      }
      ctx.stroke();

      drawSweatDrop(cx + 266, cy - 58, 0.95);
    } else if (expression === 'angry') {
      for (const s of [-1, 1]) {
        const ex = cx + s * eyeDX;
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.ellipse(ex + 8, eyeY + 4, 28, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 56, eyeY - 96);
      ctx.lineTo(cx - eyeDX + 56, eyeY - 42);
      ctx.moveTo(cx + eyeDX + 56, eyeY - 96);
      ctx.lineTo(cx + eyeDX - 56, eyeY - 42);
      ctx.stroke();

      ctx.fillStyle = '#2d1519';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(cx - 86, cy + 160);
      ctx.quadraticCurveTo(cx, cy + 78, cx + 86, cy + 160);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // shocked
      for (const s of [-1, 1]) {
        const ex = cx + s * eyeDX;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY - 4, 58, 72, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex + (lookRight ? 18 : 4), eyeY + 2, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = INK;
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 50, eyeY - 96);
      ctx.quadraticCurveTo(cx - eyeDX, eyeY - 140, cx - eyeDX + 48, eyeY - 102);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + eyeDX - 48, eyeY - 102);
      ctx.quadraticCurveTo(cx + eyeDX, eyeY - 140, cx + eyeDX + 50, eyeY - 96);
      ctx.stroke();

      ctx.fillStyle = '#2d1519';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 148, 78, 92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + 148, 68, 82, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#d96b6b';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 220, 62, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#faf8f2';
      ctx.fillRect(cx - 56, cy + 56, 112, 26);
      ctx.restore();

      drawSweatDrop(cx + 266, cy - 42, 1.0);
    }

    // King mustache + goatee so the royal role reads instantly!
    if (isKing) {
      ctx.fillStyle = '#3b2416';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + 72);
        ctx.bezierCurveTo(cx + s * 62, cy + 44, cx + s * 134, cy + 68, cx + s * 158, cy + 112);
        ctx.bezierCurveTo(cx + s * 132, cy + 124, cx + s * 78, cy + 114, cx, cy + 92);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy + 244);
      ctx.quadraticCurveTo(cx, cy + 318, cx + 34, cy + 244);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function redraw({
    expression = 'curious',
    gesture = 'idle',
    outfit = defaultOutfit,
    splattered = false,
    t = 0,
    blink = false,
  }) {
    const isKing = role === 'king';
    const isKitchen = outfit === 'kitchen';
    const isPulling = gesture === 'pulling' || gesture === 'pulling_hard';
    const isHardPull = gesture === 'pulling_hard';

    const breath = isHardPull ? Math.sin(t * 22.0) * 10 : Math.sin(t * 2.2) * 8;
    const headTilt =
      gesture === 'pointing'
        ? 0.065
        : isHardPull
          ? -0.26 + Math.sin(t * 28) * 0.035
          : gesture === 'pulling'
            ? -0.14 + Math.sin(t * 8) * 0.02
            : gesture === 'jumping_back'
              ? -0.14 + Math.sin(t * 22) * 0.02
              : expression === 'curious'
                ? -0.05 + Math.sin(t * 1.4) * 0.015
                : expression === 'smug'
                  ? 0.045
                  : Math.sin(t * 26.0) * 0.012;

    const scarfSway =
      gesture === 'jumping_back' || isHardPull
        ? -115 + Math.sin(t * 22) * 20
        : gesture === 'pulling'
          ? -75 + Math.sin(t * 8) * 16
          : gesture === 'pointing'
            ? -35 + Math.sin(t * 3.1) * 16
            : Math.sin(t * 3.1) * 24;

    const qKey = `${role}|${outfit}|${splattered ? 1 : 0}|${expression}|${gesture}|${blink ? 1 : 0}|${Math.round(breath / 4)}|${Math.round(headTilt * 35)}|${Math.round(scarfSway / 14)}`;
    if (qKey === lastKey) return;
    lastKey = qKey;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const cx = 1024;
    const footY = 1910;
    const hipY = (isHardPull ? 1525 : 1485) + breath * 0.35;
    const torsoTopY = (isHardPull ? 1205 : 1135) + breath;
    const torsoBotY = (isHardPull ? 1545 : 1505) + breath * 0.5;
    const headX =
      cx +
      (isHardPull ? -155 : gesture === 'pulling' ? -78 : gesture === 'pointing' ? 28 : gesture === 'jumping_back' ? -44 : 0);
    const headY =
      (isHardPull ? 820 : 745) + breath + (gesture === 'jumping_back' ? -18 : 0);
    const headR = 370;

    // 1. Thin black stick legs
    ctx.strokeStyle = INK;
    if (gesture === 'jumping_back') {
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx - 58, hipY - 12);
      ctx.lineTo(cx + 80, hipY + 135);
      ctx.lineTo(cx - 32, hipY + 258);
      ctx.stroke();
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(cx - 32, hipY + 258);
      ctx.lineTo(cx + 30, hipY + 286);
      ctx.stroke();

      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx + 58, hipY - 12);
      ctx.lineTo(cx + 215, hipY + 115);
      ctx.lineTo(cx + 128, hipY + 236);
      ctx.stroke();
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(cx + 128, hipY + 236);
      ctx.lineTo(cx + 194, hipY + 266);
      ctx.stroke();
    } else if (isHardPull) {
      // Deep braced tug-of-war stance digging heels into the dirt!
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx - 88, hipY);
      ctx.lineTo(cx - 195, hipY + 165);
      ctx.lineTo(cx - 210, footY - 10);
      ctx.stroke();
      ctx.lineWidth = 36;
      ctx.beginPath();
      ctx.moveTo(cx - 210, footY - 10);
      ctx.lineTo(cx - 142, footY - 8);
      ctx.stroke();

      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx - 10, hipY + 6);
      ctx.lineTo(cx + 170, hipY + 168);
      ctx.lineTo(cx + 295, footY - 10);
      ctx.stroke();
      ctx.lineWidth = 36;
      ctx.beginPath();
      ctx.moveTo(cx + 295, footY - 10);
      ctx.lineTo(cx + 365, footY - 14);
      ctx.stroke();
    } else if (gesture === 'pulling') {
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx - 64, hipY);
      ctx.lineTo(cx - 148, hipY + 205);
      ctx.lineTo(cx - 160, footY - 10);
      ctx.stroke();
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(cx - 160, footY - 10);
      ctx.lineTo(cx - 105, footY - 8);
      ctx.stroke();

      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx + 32, hipY);
      ctx.lineTo(cx + 132, hipY + 210);
      ctx.lineTo(cx + 205, footY - 10);
      ctx.stroke();
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(cx + 205, footY - 10);
      ctx.lineTo(cx + 265, footY - 10);
      ctx.stroke();
    } else {
      const leanFoot = gesture === 'pointing' ? 22 : 0;
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx - 58, hipY);
      ctx.quadraticCurveTo(cx - 98, (hipY + footY) * 0.52, cx - 108 - leanFoot, footY - 12);
      ctx.stroke();
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(cx - 108 - leanFoot, footY - 12);
      ctx.lineTo(cx - 158 - leanFoot, footY - 8);
      ctx.stroke();

      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx + 58, hipY);
      ctx.quadraticCurveTo(cx + 96 + leanFoot * 0.6, (hipY + footY) * 0.52, cx + 118 + leanFoot, footY - 12);
      ctx.stroke();
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(cx + 118 + leanFoot, footY - 12);
      ctx.lineTo(cx + 174 + leanFoot, footY - 8);
      ctx.stroke();
    }

    // 2. Flowing neck scarf tail (guard only)
    if (!isKing) {
      ctx.fillStyle = isKitchen ? '#d97a26' : '#d97a26';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(cx - 100 - (isHardPull ? 60 : 0), torsoTopY + 12);
      if (gesture === 'jumping_back' || isPulling) {
        ctx.quadraticCurveTo(
          cx - 280 - (isHardPull ? 105 : 20),
          torsoTopY - 40 + scarfSway * 0.2,
          cx - 395 - (isHardPull ? 115 : 20),
          torsoTopY + 18 + scarfSway * 0.4
        );
        ctx.lineTo(cx - 345 - (isHardPull ? 115 : 20), torsoTopY + 86 + scarfSway * 0.4);
        ctx.quadraticCurveTo(cx - 220 - (isHardPull ? 65 : 0), torsoTopY + 35, cx - 72 - (isHardPull ? 60 : 0), torsoTopY + 74);
      } else {
        ctx.quadraticCurveTo(cx - 245, torsoTopY + 75 + scarfSway * 0.5, cx - 320, torsoTopY + 195 + scarfSway);
        ctx.lineTo(cx - 258, torsoTopY + 235 + scarfSway * 0.9);
        ctx.quadraticCurveTo(cx - 175, torsoTopY + 145 + scarfSway * 0.4, cx - 72, torsoTopY + 74);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3. Arms + held props
    ctx.strokeStyle = INK;
    ctx.lineWidth = 24;
    let showStaff = false;
    let staffHandX = 0;
    let staffHandY = 0;

    if (isPulling) {
      // Both arms stretched straight forward-right gripping the rope tightly!
      const sBack = isHardPull ? -95 : -42;
      const fistX = isHardPull ? cx + 440 : cx + 465;
      const fistY = isHardPull ? torsoTopY + 95 : torsoTopY + 62;
      const backFistX = fistX - 115;
      const backFistY = fistY + 18;

      ctx.beginPath();
      ctx.moveTo(cx + sBack - 35, torsoTopY + 62);
      ctx.lineTo(cx + 120, torsoTopY + 82);
      ctx.lineTo(backFistX, backFistY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + sBack + 85, torsoTopY + 56);
      ctx.lineTo(cx + 250, torsoTopY + 68);
      ctx.lineTo(fistX, fistY);
      ctx.stroke();

      drawGrippingFist(backFistX, backFistY, 32);
      drawGrippingFist(fistX, fistY, 34);
    } else if (gesture === 'eating' && isKing) {
      // Left hand on royal lap/belt, right hand holding a juicy drumstick happily!
      ctx.beginPath();
      ctx.moveTo(cx - 112, torsoTopY + 66);
      ctx.quadraticCurveTo(cx - 210, torsoTopY + 180, cx - 150, torsoBotY - 125);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + 112, torsoTopY + 66);
      ctx.lineTo(cx + 255, torsoTopY + 125);
      ctx.lineTo(cx + 318, torsoTopY - 25);
      ctx.stroke();
      drawDrumstick(cx + 318, torsoTopY - 25, -0.38);
      drawGrippingFist(cx + 318, torsoTopY - 25, 28);
    } else if (gesture === 'pointing') {
      ctx.beginPath();
      ctx.moveTo(cx - 108, torsoTopY + 62);
      ctx.lineTo(cx - 245, torsoTopY + 162);
      ctx.lineTo(cx - 300, torsoTopY + 95);
      ctx.stroke();
      if (!isKing && !isKitchen) {
        showStaff = true;
        staffHandX = cx - 300;
        staffHandY = torsoTopY + 95;
      }

      const tipX = cx + 560;
      const tipY = torsoTopY - 12;
      ctx.beginPath();
      ctx.moveTo(cx + 110, torsoTopY + 58);
      ctx.lineTo(cx + 318, torsoTopY + 38);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      drawPointingHand(tipX, tipY, -0.14);
    } else if (gesture === 'jumping_back') {
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 56);
      ctx.lineTo(cx - 315, torsoTopY - 58);
      ctx.lineTo(cx - 438, torsoTopY - 228);
      ctx.stroke();
      drawOpenPanicHand(cx - 438, torsoTopY - 228, -1);

      ctx.beginPath();
      ctx.moveTo(cx + 110, torsoTopY + 56);
      ctx.lineTo(cx + 322, torsoTopY - 82);
      ctx.lineTo(cx + 462, torsoTopY - 260);
      ctx.stroke();
      drawOpenPanicHand(cx + 462, torsoTopY - 260, 1);
    } else if (isKitchen) {
      // Holding a wooden cooking spoon sheepishly!
      ctx.beginPath();
      ctx.moveTo(cx - 108, torsoTopY + 62);
      ctx.quadraticCurveTo(cx - 220, torsoTopY + 185, cx - 155, torsoBotY - 85);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + 108, torsoTopY + 62);
      ctx.lineTo(cx + 260, torsoTopY + 135);
      ctx.lineTo(cx + 332, torsoTopY + 28);
      ctx.stroke();
      drawWoodenSpoon(cx + 332, torsoTopY + 28, 0.25);
      drawGrippingFist(cx + 332, torsoTopY + 28, 30);
    } else if (expression === 'shocked') {
      ctx.beginPath();
      ctx.moveTo(cx - 108, torsoTopY + 62);
      ctx.lineTo(cx - 270, torsoTopY - 25);
      ctx.lineTo(cx - 335, torsoTopY - 190);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 108, torsoTopY + 62);
      ctx.lineTo(cx + 280, torsoTopY - 30);
      ctx.lineTo(cx + 355, torsoTopY - 195);
      ctx.stroke();
    } else if (expression === 'smug') {
      ctx.beginPath();
      ctx.moveTo(cx - 108, torsoTopY + 62);
      ctx.lineTo(cx - 235, torsoTopY + 190);
      ctx.lineTo(cx - 135, torsoBotY - 130);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 108, torsoTopY + 62);
      ctx.lineTo(cx + 255, torsoTopY + 185);
      ctx.lineTo(cx + 320, torsoTopY + 115);
      ctx.stroke();
      if (!isKing) {
        showStaff = true;
        staffHandX = cx + 320;
        staffHandY = torsoTopY + 115;
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 108, torsoTopY + 62);
      ctx.quadraticCurveTo(cx - 210, torsoTopY + 210, cx - 195, torsoBotY + 35);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 108, torsoTopY + 62);
      ctx.lineTo(cx + 245, torsoTopY + 165);
      ctx.lineTo(cx + 318, torsoTopY + 88);
      ctx.stroke();
      if (!isKing) {
        showStaff = true;
        staffHandX = cx + 318;
        staffHandY = torsoTopY + 88;
      }
    }

    if (showStaff) {
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 42;
      ctx.beginPath();
      ctx.moveTo(staffHandX + 8, staffHandY - 260);
      ctx.lineTo(staffHandX + 18, footY - 8);
      ctx.stroke();
      ctx.strokeStyle = '#8b5e3c';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(staffHandX + 8, staffHandY - 260);
      ctx.lineTo(staffHandX + 18, footY - 8);
      ctx.stroke();
      ctx.fillStyle = '#9aa8b5';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(staffHandX + 8, staffHandY - 315);
      ctx.lineTo(staffHandX + 34, staffHandY - 248);
      ctx.lineTo(staffHandX - 18, staffHandY - 248);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Compact Torso (royal robe for king, teal tunic + optional white apron for guard)
    ctx.save();
    ctx.translate(cx + (isHardPull ? -55 : isPulling ? -28 : 0), (torsoTopY + torsoBotY) / 2);
    ctx.rotate(
      isHardPull
        ? -0.34
        : gesture === 'pulling'
          ? -0.18
          : gesture === 'pointing'
            ? 0.05
            : gesture === 'jumping_back'
              ? -0.1
              : 0
    );
    ctx.translate(-cx, -(torsoTopY + torsoBotY) / 2);

    ctx.fillStyle = isKing ? '#8c2240' : '#2c7695';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(cx - (isKing ? 132 : 118), torsoTopY + 14);
    ctx.lineTo(cx + (isKing ? 132 : 118), torsoTopY + 14);
    ctx.quadraticCurveTo(cx + (isKing ? 186 : 150), torsoBotY - 120, cx + (isKing ? 198 : 152), torsoBotY + (isKing ? 18 : 0));
    ctx.quadraticCurveTo(cx, torsoBotY + (isKing ? 52 : 34), cx - (isKing ? 198 : 152), torsoBotY + (isKing ? 18 : 0));
    ctx.quadraticCurveTo(cx - (isKing ? 186 : 150), torsoBotY - 120, cx - (isKing ? 132 : 118), torsoTopY + 14);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = isKing ? '#61142b' : '#1e556d';
    ctx.beginPath();
    ctx.moveTo(cx + 35, torsoTopY);
    ctx.lineTo(cx + 220, torsoTopY);
    ctx.lineTo(cx + 220, torsoBotY + 70);
    ctx.lineTo(cx + 5, torsoBotY + 70);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(cx - 155, torsoTopY, 48, torsoBotY - torsoTopY + 60);
    ctx.fillStyle = isKing ? '#e8bd4c' : '#d9b56c';
    ctx.fillRect(cx - 210, torsoBotY - (isKing ? 14 : 26), 420, 56);
    if (isKing) {
      // Gold royal sash stripe down the center
      ctx.fillStyle = '#e8bd4c';
      ctx.fillRect(cx - 28, torsoTopY + 14, 56, torsoBotY - torsoTopY + 25);
    }
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(cx - (isKing ? 132 : 118), torsoTopY + 14);
    ctx.lineTo(cx + (isKing ? 132 : 118), torsoTopY + 14);
    ctx.quadraticCurveTo(cx + (isKing ? 186 : 150), torsoBotY - 120, cx + (isKing ? 198 : 152), torsoBotY + (isKing ? 18 : 0));
    ctx.quadraticCurveTo(cx, torsoBotY + (isKing ? 52 : 34), cx - (isKing ? 198 : 152), torsoBotY + (isKing ? 18 : 0));
    ctx.quadraticCurveTo(cx - (isKing ? 186 : 150), torsoBotY - 120, cx - (isKing ? 132 : 118), torsoTopY + 14);
    ctx.closePath();
    ctx.stroke();

    if (isKitchen) {
      // Clean white kitchen apron over the watchman's tunic!
      ctx.fillStyle = '#f6f2ea';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 16;
      roundedRectPath(cx - 102, torsoTopY + 52, 204, torsoBotY - torsoTopY - 34, 18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e86f38';
      ctx.beginPath();
      ctx.ellipse(cx - 28, torsoTopY + 245, 34, 22, 0.25, 0, Math.PI * 2);
      ctx.ellipse(cx + 42, torsoTopY + 195, 22, 16, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (!isKing) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx, torsoTopY + 38);
      ctx.lineTo(cx, torsoTopY + 215);
      ctx.stroke();
      const beltY = torsoTopY + 206;
      ctx.fillStyle = '#603b20';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 16;
      roundedRectPath(cx - 144, beltY, 288, 56, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e5b94c';
      roundedRectPath(cx - 38, beltY - 6, 76, 68, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#603b20';
      roundedRectPath(cx - 18, beltY + 14, 36, 28, 4);
      ctx.fill();
    }

    if (splattered) {
      drawSplatterBlobs(cx, torsoTopY + 185, 195, 2);
    }
    ctx.restore();

    // 5. Collar wrap (white ermine fur for king, amber scarf for guard)
    const collarX = cx + (isHardPull ? -78 : isPulling ? -38 : 0);
    if (isKing) {
      ctx.fillStyle = '#fbf7f0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.ellipse(collarX, torsoTopY + 24, 166, 56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      for (const sx of [-98, -46, 0, 48, 98]) {
        ctx.beginPath();
        ctx.ellipse(collarX + sx, torsoTopY + 26 + (sx % 2) * 5, 9, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#e48d2d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.ellipse(collarX, torsoTopY + 16, 136, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f2ae54';
      ctx.beginPath();
      ctx.ellipse(collarX - 32, torsoTopY + 4, 72, 16, -0.08, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Big round off-white head + role hat/crown + face
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(headTilt);

    if (!isKing && !isKitchen) {
      ctx.strokeStyle = '#603b20';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(-headR + 36, 24);
      ctx.quadraticCurveTo(-headR + 65, 225, -180, headR - 18);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(headR - 36, 24);
      ctx.quadraticCurveTo(headR - 65, 225, 180, headR - 18);
      ctx.stroke();
    }

    ctx.fillStyle = '#faf8f2';
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(182, 190, 206, 0.28)';
    ctx.beginPath();
    ctx.arc(92, 92, headR * 1.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#faf8f2';
    ctx.beginPath();
    ctx.arc(-28, -28, headR * 0.94, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 148, 130, 0.16)';
    ctx.beginPath();
    ctx.ellipse(-185, 78, 56, 30, 0, 0, Math.PI * 2);
    ctx.ellipse(185, 78, 56, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.stroke();

    drawFace(0, 74, expression, blink, gesture === 'pointing' || isPulling, isKing);

    if (splattered) {
      drawSplatterBlobs(0, 48, 290, 1);
    }

    // Headgear
    const brimY = -205;
    if (isKing) {
      // Golden royal crown with jewels
      ctx.fillStyle = '#f2c144';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(-250, brimY + 18);
      ctx.lineTo(-278, brimY - 210);
      ctx.lineTo(-125, brimY - 95);
      ctx.lineTo(0, brimY - 275);
      ctx.lineTo(125, brimY - 95);
      ctx.lineTo(278, brimY - 210);
      ctx.lineTo(250, brimY + 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#d9a126';
      ctx.fillRect(-238, brimY - 40, 476, 46);
      const jewels = [
        [-150, '#d93848'],
        [0, '#3699e0'],
        [150, '#32b86f'],
      ];
      for (const [jx, jc] of jewels) {
        ctx.fillStyle = jc;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(jx, brimY - 17, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ffe580';
      for (const [px, py] of [[-278, brimY - 214], [0, brimY - 279], [278, brimY - 214]]) {
        ctx.beginPath();
        ctx.arc(px, py, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (isKitchen) {
      // Puffy white chef toque hat (clean outer silhouette, no overlapping interior rings!)
      const puffs = [
        [-155, brimY - 175, 130],
        [0, brimY - 235, 155],
        [155, brimY - 175, 130],
      ];
      ctx.fillStyle = INK;
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py, pr + 18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f9f6f0';
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 20;
      // Clean white headband overlapping puffs
      ctx.fillStyle = '#faf8f2';
      roundedRectPath(-245, brimY - 115, 490, 140, 26);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#d8d2c5';
      ctx.lineWidth = 10;
      for (const lx of [-120, 0, 120]) {
        ctx.beginPath();
        ctx.moveTo(lx, brimY - 102);
        ctx.lineTo(lx, brimY + 12);
        ctx.stroke();
      }
    } else {
      // Watchman steel kettle helmet
      ctx.fillStyle = '#6f8091';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(-300, brimY);
      ctx.bezierCurveTo(-290, brimY - 310, 290, brimY - 310, 300, brimY);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#4e5d6c';
      ctx.beginPath();
      ctx.moveTo(48, brimY - 320);
      ctx.lineTo(320, brimY - 320);
      ctx.lineTo(320, brimY + 20);
      ctx.lineTo(95, brimY + 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
      ctx.beginPath();
      ctx.ellipse(-105, brimY - 145, 75, 110, 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(-300, brimY);
      ctx.bezierCurveTo(-290, brimY - 310, 290, brimY - 310, 300, brimY);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = '#3c4854';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-8, brimY - 230);
      ctx.lineTo(0, brimY - 6);
      ctx.stroke();
      ctx.fillStyle = '#7e90a1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.ellipse(0, brimY + 12, 425, 62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d9b56c';
      for (const rx of [-260, -140, 0, 140, 260]) {
        ctx.beginPath();
        ctx.arc(rx, brimY + 28 - Math.abs(rx) * 0.04, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.stroke();
      }
    }

    ctx.restore();
    ctx.restore();
    texture.needsUpdate = true;
  }

  redraw({ expression: 'curious', gesture: 'idle', outfit: defaultOutfit, splattered: false, t: 0, blink: false });

  const planeSize = 2.35;
  const geometry = new THREE.PlaneGeometry(planeSize, planeSize);
  const footOffsetFromBottom = (SIZE - 1910) / SIZE;
  geometry.translate(0, planeSize * (0.5 - footOffsetFromBottom), 0);

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.04,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: texture,
    alphaTest: 0.48,
  });

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = 256;
  aoCanvas.height = 128;
  const actx = aoCanvas.getContext('2d');
  const grad = actx.createRadialGradient(128, 64, 12, 128, 64, 118);
  grad.addColorStop(0, 'rgba(18, 28, 12, 0.50)');
  grad.addColorStop(0.55, 'rgba(18, 28, 12, 0.22)');
  grad.addColorStop(1, 'rgba(18, 28, 12, 0)');
  actx.fillStyle = grad;
  actx.fillRect(0, 0, 256, 128);
  const aoTex = new THREE.CanvasTexture(aoCanvas);
  const aoMat = new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 1.0, depthWrite: false });
  const aoMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), aoMat);
  aoMesh.rotation.x = -Math.PI / 2;
  aoMesh.position.y = 0.015;

  const group = new THREE.Group();
  group.add(aoMesh);
  group.add(mesh);

  const headCenterLocalY = planeSize * (1 - 745 / SIZE - footOffsetFromBottom);

  function getHandWorldPos(gesture, outVec) {
    // Local coordinates on billboard plane (in character space) for rope attachment
    const px = gesture === 'pulling_hard' ? 1024 + 430 : 1024 + 455;
    const py = gesture === 'pulling_hard' ? 1205 + 95 : 1135 + 62;
    const lx = ((px / SIZE) - 0.5) * planeSize;
    const ly = planeSize * (1 - py / SIZE - footOffsetFromBottom);
    outVec.set(lx, ly, 0.04);
    outVec.applyAxisAngle(new THREE.Vector3(0, 1, 0), mesh.rotation.y);
    outVec.add(group.position);
    return outVec;
  }

  return {
    role,
    group,
    mesh,
    headCenterLocalY,
    getHandWorldPos,
    update({
      expression,
      gesture = 'idle',
      outfit = defaultOutfit,
      splattered = false,
      t,
      camera,
      bounce = 0,
      jumpHeight = 0,
      tiltZ = 0,
      blinks = [],
    }) {
      const blink = blinks.some(([s, e]) => t >= s && t <= e);
      redraw({ expression, gesture, outfit, splattered, t, blink });

      const dx = camera.position.x - group.position.x;
      const dz = camera.position.z - group.position.z;
      mesh.rotation.y = Math.atan2(dx, dz);
      mesh.rotation.z = tiltZ;

      const b = Math.max(-0.6, Math.min(1.1, bounce));
      const sy = 1 + b * 0.16;
      const sx = 1 / Math.sqrt(Math.max(0.72, sy));
      mesh.scale.set(sx, sy, 1);
      mesh.position.y = Math.max(0, b) * 0.18 + Math.max(0, jumpHeight);

      const airFactor = Math.max(0, Math.min(1, jumpHeight / 0.8));
      aoMesh.scale.setScalar(1.0 - airFactor * 0.35);
      aoMat.opacity = 1.0 - airFactor * 0.55;
    },
  };
}
