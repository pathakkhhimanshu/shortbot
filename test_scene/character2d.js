/**
 * Original 2D stickman watchman character drawn on a crisp 2048x2048 canvas texture.
 * Proportions: very big round white head, small body, thin black stick legs and arms.
 * Supports 3 expressions: "curious", "smug", "shocked".
 * Supports 3 gestures: "idle", "pointing", "jumping_back".
 */
export function createCharacter2D(THREE) {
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
    // Closed fist palm + crisp extended index finger
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Index finger pointing along +X
    roundedRectPath(12, -16, 86, 28, 14);
    ctx.fill();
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

  function drawFace(cx, cy, expression, blink, lookRight = false) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const eyeY = cy - 10;
    const eyeDX = 112;
    const gazeX = lookRight ? 26 : 16;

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
    } else {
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

      ctx.fillStyle = '#7bd3ff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(cx + 266, cy - 110);
      ctx.bezierCurveTo(cx + 318, cy - 30, cx + 316, cy + 24, cx + 266, cy + 24);
      ctx.bezierCurveTo(cx + 216, cy + 24, cx + 214, cy - 30, cx + 266, cy - 110);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e7f8ff';
      ctx.beginPath();
      ctx.ellipse(cx + 250, cy - 18, 12, 24, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function redraw({ expression = 'curious', gesture = 'idle', t = 0, blink = false }) {
    const breath = Math.sin(t * 2.2) * 8;
    const headTilt =
      gesture === 'pointing'
        ? 0.065
        : gesture === 'jumping_back'
          ? -0.14 + Math.sin(t * 22) * 0.02
          : expression === 'curious'
            ? -0.05 + Math.sin(t * 1.4) * 0.015
            : expression === 'smug'
              ? 0.045
              : Math.sin(t * 26.0) * 0.012;
    const scarfSway =
      gesture === 'jumping_back'
        ? -95 + Math.sin(t * 18) * 18
        : gesture === 'pointing'
          ? -35 + Math.sin(t * 3.1) * 16
          : Math.sin(t * 3.1) * 24;

    // Coarser quantization cuts 16MB SwiftShader texture re-uploads while keeping motion smooth
    const qKey = `${expression}|${gesture}|${blink ? 1 : 0}|${Math.round(breath / 4)}|${Math.round(headTilt * 35)}|${Math.round(scarfSway / 14)}`;
    if (qKey === lastKey) return;
    lastKey = qKey;

    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const cx = 1024;
    const footY = 1910;
    const hipY = 1485 + breath * 0.35;
    const torsoTopY = 1135 + breath;
    const torsoBotY = 1505 + breath * 0.5;
    const headX = cx + (gesture === 'pointing' ? 28 : gesture === 'jumping_back' ? -44 : 0);
    const headY = 745 + breath + (gesture === 'jumping_back' ? -18 : 0);
    const headR = 370; // Very big round white head!

    // 1. Thin black stick legs (bent mid-air during jumping_back!)
    ctx.strokeStyle = INK;
    if (gesture === 'jumping_back') {
      // Both legs bent & tucked up-forward in startled jump-back recoil!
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

    // 2. Small flowing amber neck scarf tail
    ctx.fillStyle = '#d97a26';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(cx - 100, torsoTopY + 12);
    if (gesture === 'jumping_back') {
      // Whipped forward/up as character springs backward!
      ctx.quadraticCurveTo(cx - 260, torsoTopY - 40 + scarfSway * 0.2, cx - 355, torsoTopY + 20 + scarfSway * 0.4);
      ctx.lineTo(cx - 315, torsoTopY + 86 + scarfSway * 0.4);
      ctx.quadraticCurveTo(cx - 205, torsoTopY + 35, cx - 72, torsoTopY + 74);
    } else {
      ctx.quadraticCurveTo(cx - 245, torsoTopY + 75 + scarfSway * 0.5, cx - 320, torsoTopY + 195 + scarfSway);
      ctx.lineTo(cx - 258, torsoTopY + 235 + scarfSway * 0.9);
      ctx.quadraticCurveTo(cx - 175, torsoTopY + 145 + scarfSway * 0.4, cx - 72, torsoTopY + 74);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3. Thin black stick arms (driven by gesture!)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 24;
    let showStaff = false;
    let staffHandX = 0;
    let staffHandY = 0;

    if (gesture === 'pointing') {
      // Left arm grips planted wooden staff on the left side
      ctx.beginPath();
      ctx.moveTo(cx - 108, torsoTopY + 62);
      ctx.lineTo(cx - 245, torsoTopY + 162);
      ctx.lineTo(cx - 300, torsoTopY + 95);
      ctx.stroke();
      showStaff = true;
      staffHandX = cx - 300;
      staffHandY = torsoTopY + 95;

      // Right arm stretched boldly out to the right POINTING at target!
      const tipX = cx + 560;
      const tipY = torsoTopY - 12;
      ctx.beginPath();
      ctx.moveTo(cx + 110, torsoTopY + 58);
      ctx.lineTo(cx + 318, torsoTopY + 38);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      drawPointingHand(tipX, tipY, -0.14);
    } else if (gesture === 'jumping_back') {
      // Both arms thrown wide and high in startled panic!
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
      showStaff = true;
      staffHandX = cx + 320;
      staffHandY = torsoTopY + 115;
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
      showStaff = true;
      staffHandX = cx + 318;
      staffHandY = torsoTopY + 88;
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

    // 4. Small compact cobalt-teal medieval tunic body
    ctx.save();
    ctx.translate(cx, (torsoTopY + torsoBotY) / 2);
    ctx.rotate(gesture === 'pointing' ? 0.05 : gesture === 'jumping_back' ? -0.10 : 0);
    ctx.translate(-cx, -(torsoTopY + torsoBotY) / 2);

    ctx.fillStyle = '#2c7695';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(cx - 118, torsoTopY + 14);
    ctx.lineTo(cx + 118, torsoTopY + 14);
    ctx.quadraticCurveTo(cx + 150, torsoBotY - 120, cx + 152, torsoBotY);
    ctx.quadraticCurveTo(cx, torsoBotY + 34, cx - 152, torsoBotY);
    ctx.quadraticCurveTo(cx - 150, torsoBotY - 120, cx - 118, torsoTopY + 14);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#1e556d';
    ctx.beginPath();
    ctx.moveTo(cx + 35, torsoTopY);
    ctx.lineTo(cx + 190, torsoTopY);
    ctx.lineTo(cx + 190, torsoBotY + 50);
    ctx.lineTo(cx + 5, torsoBotY + 50);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(cx - 135, torsoTopY, 44, torsoBotY - torsoTopY + 40);

    ctx.fillStyle = '#d9b56c';
    ctx.fillRect(cx - 180, torsoBotY - 26, 360, 48);
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(cx - 118, torsoTopY + 14);
    ctx.lineTo(cx + 118, torsoTopY + 14);
    ctx.quadraticCurveTo(cx + 150, torsoBotY - 120, cx + 152, torsoBotY);
    ctx.quadraticCurveTo(cx, torsoBotY + 34, cx - 152, torsoBotY);
    ctx.quadraticCurveTo(cx - 150, torsoBotY - 120, cx - 118, torsoTopY + 14);
    ctx.closePath();
    ctx.stroke();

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
    ctx.restore();

    // 5. Amber scarf collar wrap
    ctx.fillStyle = '#e48d2d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.ellipse(cx, torsoTopY + 16, 136, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2ae54';
    ctx.beginPath();
    ctx.ellipse(cx - 32, torsoTopY + 4, 72, 16, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // 6. Very big round white head + kettle helmet + sharp face
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(headTilt);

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

    drawFace(0, 74, expression, blink, gesture === 'pointing');

    const brimY = -205;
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

    ctx.restore();
    ctx.restore();
    texture.needsUpdate = true;
  }

  redraw({ expression: 'curious', gesture: 'idle', t: 0, blink: false });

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

  return {
    group,
    mesh,
    headCenterLocalY,
    update({ expression, gesture = 'idle', t, camera, bounce = 0, jumpHeight = 0, tiltZ = 0, blinks = [] }) {
      const blink = blinks.some(([s, e]) => t >= s && t <= e);
      redraw({ expression, gesture, t, blink });

      const dx = camera.position.x - group.position.x;
      const dz = camera.position.z - group.position.z;
      mesh.rotation.y = Math.atan2(dx, dz);
      mesh.rotation.z = tiltZ;

      const b = Math.max(-0.6, Math.min(1.1, bounce));
      const sy = 1 + b * 0.16;
      const sx = 1 / Math.sqrt(Math.max(0.72, sy));
      mesh.scale.set(sx, sy, 1);
      mesh.position.y = Math.max(0, b) * 0.18 + Math.max(0, jumpHeight);

      // Soft contact shadow shrinks & fades slightly when airborne during jumping_back
      const airFactor = Math.max(0, Math.min(1, jumpHeight / 0.8));
      aoMesh.scale.setScalar(1.0 - airFactor * 0.35);
      aoMat.opacity = 1.0 - airFactor * 0.55;
    },
  };
}
