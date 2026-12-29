/**
 * Reusable original 2D WW2 characters drawn on crisp 2048x2048 canvas textures.
 * Follows style/STYLE.md: big round off-white head, compact small body, thin black stick limbs.
 * Roles/outfits:
 *   - soldier (olive)       - artist        - actor          - sound_engineer
 *   - general               - pilot         - enemy_soldier  - enemy_commander
 * NOTE: Enemy uniforms use clean slate-blue-gray palettes with ZERO hate symbols or swastikas.
 * Gestures: idle, pointing, jumping_back, lifting_overhead, painting, dramatic_pose,
 *           binoculars, salute, wave_photo, pumping.
 * Expressions: curious, smug, shocked, straining, angry, deadpan.
 */
export function createCharacterWW2(THREE, options = {}) {
  const role = options.role || 'soldier';
  const defaultOutfit = options.outfit || role;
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

  function rr(x, y, w, h, r) {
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

  function drawFist(x, y, r = 32) {
    ctx.fillStyle = '#faf8f2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function drawPointHand(x, y, ang = -0.1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = '#faf8f2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    rr(10, -14, 82, 26, 13);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawOpenHand(x, y, flip = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip, 1);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    for (const a of [-0.9, -0.3, 0.3, 0.9]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.sin(a) * 52, -Math.cos(a) * 52);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFace(cx, cy, expression, blink, outfit) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const eyeY = cy - 10;
    const eyeDX = 112;

    if (expression === 'smug') {
      for (const s of [-1, 1]) {
        const ex = cx + s * eyeDX;
        ctx.fillStyle = INK;
        ctx.strokeStyle = INK;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 8, 28, 32, 0, 0, Math.PI);
        ctx.fill();
        ctx.lineWidth = 20;
        ctx.beginPath();
        ctx.moveTo(ex - 46, eyeY + 6);
        ctx.quadraticCurveTo(ex, eyeY + 2, ex + 46, eyeY + 8);
        ctx.stroke();
      }
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 48, eyeY - 76);
      ctx.lineTo(cx - eyeDX + 48, eyeY - 50);
      ctx.moveTo(cx + eyeDX - 46, eyeY - 82);
      ctx.quadraticCurveTo(cx + eyeDX + 4, eyeY - 128, cx + eyeDX + 54, eyeY - 84);
      ctx.stroke();
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(cx - 52, cy + 122);
      ctx.quadraticCurveTo(cx + 30, cy + 148, cx + 96, cy + 92);
      ctx.stroke();
    } else if (expression === 'shocked') {
      for (const s of [-1, 1]) {
        const ex = cx + s * eyeDX;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY - 4, 56, 68, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex + 6, eyeY + 2, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 46, eyeY - 96);
      ctx.quadraticCurveTo(cx - eyeDX, eyeY - 138, cx - eyeDX + 46, eyeY - 100);
      ctx.moveTo(cx + eyeDX - 46, eyeY - 100);
      ctx.quadraticCurveTo(cx + eyeDX, eyeY - 138, cx + eyeDX + 46, eyeY - 96);
      ctx.stroke();
      ctx.fillStyle = '#2d1519';
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 146, 72, 86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d96b6b';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 198, 48, 30, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expression === 'straining') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 24;
      for (const s of [-1, 1]) {
        const ex = cx + s * eyeDX;
        ctx.beginPath();
        ctx.moveTo(ex - s * 42, eyeY - 18);
        ctx.lineTo(ex + s * 28, eyeY + 12);
        ctx.lineTo(ex - s * 42, eyeY + 34);
        ctx.stroke();
      }
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 50, eyeY - 96);
      ctx.lineTo(cx - eyeDX + 54, eyeY - 48);
      ctx.moveTo(cx + eyeDX + 50, eyeY - 96);
      ctx.lineTo(cx + eyeDX - 54, eyeY - 48);
      ctx.stroke();
      ctx.fillStyle = '#faf8f2';
      ctx.lineWidth = 18;
      rr(cx - 94, cy + 98, 188, 72, 26);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(cx - 86, cy + 134);
      ctx.lineTo(cx + 86, cy + 134);
      for (const tx of [-44, 0, 44]) {
        ctx.moveTo(cx + tx, cy + 100);
        ctx.lineTo(cx + tx, cy + 168);
      }
      ctx.stroke();
    } else if (expression === 'angry') {
      for (const s of [-1, 1]) {
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.ellipse(cx + s * eyeDX + 4, eyeY + 4, 28, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 52, eyeY - 94);
      ctx.lineTo(cx - eyeDX + 54, eyeY - 42);
      ctx.moveTo(cx + eyeDX + 52, eyeY - 94);
      ctx.lineTo(cx + eyeDX - 54, eyeY - 42);
      ctx.stroke();
      ctx.fillStyle = '#2d1519';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(cx - 80, cy + 158);
      ctx.quadraticCurveTo(cx, cy + 82, cx + 80, cy + 158);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (expression === 'deadpan') {
      ctx.fillStyle = INK;
      ctx.strokeStyle = INK;
      for (const s of [-1, 1]) {
        const ex = cx + s * eyeDX;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY + 8, 22, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 22;
        ctx.beginPath();
        ctx.moveTo(ex - 48, eyeY - 4);
        ctx.lineTo(ex + 48, eyeY - 4);
        ctx.stroke();
      }
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(cx - 64, cy + 128);
      ctx.lineTo(cx + 64, cy + 128);
      ctx.stroke();
    } else {
      // curious
      for (const s of [-1, 1]) {
        const ex = cx + s * eyeDX + 10;
        if (blink) {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 20;
          ctx.beginPath();
          ctx.moveTo(ex - 36, eyeY + 6);
          ctx.quadraticCurveTo(ex, eyeY + 24, ex + 36, eyeY + 6);
          ctx.stroke();
        } else {
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.ellipse(ex, eyeY, 27, 40, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex + 8, eyeY - 14, 9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(cx - eyeDX - 44, eyeY - 90);
      ctx.quadraticCurveTo(cx - eyeDX + 4, eyeY - 128, cx - eyeDX + 52, eyeY - 94);
      ctx.moveTo(cx + eyeDX - 42, eyeY - 72);
      ctx.quadraticCurveTo(cx + eyeDX + 6, eyeY - 82, cx + eyeDX + 54, eyeY - 64);
      ctx.stroke();
      ctx.fillStyle = '#3b2429';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.ellipse(cx + 16, cy + 120, 32, 38, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Role facial hair & monocle
    if (outfit === 'general') {
      ctx.fillStyle = '#a9aeb4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + 68);
        ctx.bezierCurveTo(cx + s * 68, cy + 44, cx + s * 138, cy + 72, cx + s * 162, cy + 114);
        ctx.bezierCurveTo(cx + s * 116, cy + 120, cx + s * 56, cy + 102, cx, cy + 92);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (outfit === 'enemy_commander') {
      // Stern dark handlebar mustache + gold monocle (plain classic officer look, ZERO hate symbols!)
      ctx.fillStyle = '#2d2824';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + 68);
        ctx.bezierCurveTo(cx + s * 56, cy + 48, cx + s * 124, cy + 62, cx + s * 150, cy + 40);
        ctx.bezierCurveTo(cx + s * 140, cy + 96, cx + s * 78, cy + 108, cx, cy + 92);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = '#d4aa3b';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(cx + eyeDX, eyeY, 64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx + eyeDX + 64, eyeY + 12);
      ctx.quadraticCurveTo(cx + eyeDX + 96, eyeY + 110, cx + eyeDX + 88, eyeY + 210);
      ctx.stroke();
    }

    ctx.restore();
  }

  function redraw({ expression = 'curious', gesture = 'idle', outfit = defaultOutfit, t = 0, blink = false }) {
    const breath = Math.sin(t * 2.2) * 8;
    const headTilt =
      gesture === 'dramatic_pose'
        ? -0.10
        : gesture === 'jumping_back'
          ? -0.14
          : expression === 'smug'
            ? 0.04
            : Math.sin(t * 1.4) * 0.015;

    const pumpPhase = gesture === 'pumping' ? Math.sin(t * 9.5) : 0;
    const qKey = `${outfit}|${expression}|${gesture}|${blink ? 1 : 0}|${Math.round(breath / 4)}|${Math.round(headTilt * 35)}|${gesture === 'pumping' ? Math.round(pumpPhase * 12) : 0}`;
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
    const headX = cx;
    const headY = 745 + breath;
    const headR = 370;

    // 1. Stick legs
    ctx.strokeStyle = INK;
    if (gesture === 'jumping_back') {
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx - 58, hipY - 12);
      ctx.lineTo(cx + 80, hipY + 135);
      ctx.lineTo(cx - 32, hipY + 258);
      ctx.moveTo(cx + 58, hipY - 12);
      ctx.lineTo(cx + 215, hipY + 115);
      ctx.lineTo(cx + 128, hipY + 236);
      ctx.stroke();
    } else if (gesture === 'lifting_overhead') {
      // Wide braced stance under heavy tank!
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx - 64, hipY);
      ctx.lineTo(cx - 210, hipY + 195);
      ctx.lineTo(cx - 235, footY - 10);
      ctx.moveTo(cx + 64, hipY);
      ctx.lineTo(cx + 210, hipY + 195);
      ctx.lineTo(cx + 235, footY - 10);
      ctx.stroke();
      ctx.lineWidth = 36;
      ctx.beginPath();
      ctx.moveTo(cx - 235, footY - 10);
      ctx.lineTo(cx - 295, footY - 8);
      ctx.moveTo(cx + 235, footY - 10);
      ctx.lineTo(cx + 295, footY - 8);
      ctx.stroke();
    } else {
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(cx - 58, hipY);
      ctx.quadraticCurveTo(cx - 98, (hipY + footY) * 0.52, cx - 112, footY - 12);
      ctx.moveTo(cx + 58, hipY);
      ctx.quadraticCurveTo(cx + 98, (hipY + footY) * 0.52, cx + 112, footY - 12);
      ctx.stroke();
      ctx.lineWidth = 36;
      ctx.beginPath();
      ctx.moveTo(cx - 112, footY - 12);
      ctx.lineTo(cx - 166, footY - 8);
      ctx.moveTo(cx + 112, footY - 12);
      ctx.lineTo(cx + 166, footY - 8);
      ctx.stroke();
    }

    // Palette per role/outfit (enemy uses cool slate-blue-gray — unmistakably distinct!)
    const palettes = {
      olive: { body: '#5a6b42', shade: '#435131', trim: '#7a8a5d', belt: '#543c24' },
      soldier: { body: '#5a6b42', shade: '#435131', trim: '#7a8a5d', belt: '#543c24' },
      artist: { body: '#efe9da', shade: '#d4cab4', trim: '#5a6b42', belt: '#5e4328' },
      actor: { body: '#8a3245', shade: '#61202e', trim: '#e8b948', belt: '#3c2a1a' },
      sound_engineer: { body: '#a89265', shade: '#85704a', trim: '#4e583b', belt: '#423522' },
      general: { body: '#475736', shade: '#313d25', trim: '#e5b94c', belt: '#4a321b' },
      pilot: { body: '#6e4528', shade: '#4e2f19', trim: '#d9c6a3', belt: '#382214' },
      enemy_soldier: { body: '#4e5f70', shade: '#364350', trim: '#6f8194', belt: '#282c30' },
      enemy_commander: { body: '#36424e', shade: '#242d36', trim: '#c94646', belt: '#202226' },
    };
    const pal = palettes[outfit] || palettes.soldier;

    // 2. Arms & held props
    ctx.strokeStyle = INK;
    ctx.lineWidth = 24;
    if (gesture === 'lifting_overhead') {
      // Arms clearly routed OUTSIDE head/helmet brim width (no antennae look!) lifting overhead!
      ctx.lineWidth = 26;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 114, torsoTopY + 58);
        ctx.lineTo(cx + s * 468, torsoTopY - 22);
        ctx.lineTo(cx + s * 452, 228);
        ctx.stroke();
        // Flat open upward-facing holding palm clearly cradling object above helmet crown!
        ctx.fillStyle = '#faf8f2';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 18;
        rr(cx + s * 452 - 70, 166, 140, 74, 30);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 26;
      }
      ctx.lineWidth = 24;
    } else if (gesture === 'painting') {
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 62);
      ctx.lineTo(cx - 255, torsoTopY + 170);
      ctx.lineTo(cx - 205, torsoTopY + 230);
      ctx.moveTo(cx + 110, torsoTopY + 62);
      ctx.lineTo(cx + 295, torsoTopY + 25);
      ctx.lineTo(cx + 425, torsoTopY - 95);
      ctx.stroke();
      // Paint palette in left hand
      ctx.fillStyle = '#c49660';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.ellipse(cx - 235, torsoTopY + 235, 110, 74, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const [dx, dy, c] of [[-48, -12, '#d94848'], [0, -24, '#e5b94c'], [46, -6, '#5c8f43']]) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(cx - 235 + dx, torsoTopY + 235 + dy, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      // Paintbrush in right hand
      ctx.strokeStyle = INK;
      ctx.lineWidth = 24;
      ctx.beginPath();
      ctx.moveTo(cx + 405, torsoTopY - 75);
      ctx.lineTo(cx + 555, torsoTopY - 220);
      ctx.stroke();
      ctx.fillStyle = '#8fa06b';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.ellipse(cx + 575, torsoTopY - 240, 32, 48, 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawFist(cx + 425, torsoTopY - 95, 30);
    } else if (gesture === 'dramatic_pose') {
      // One hand flung skyward declaiming, other clutching rolled script!
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 62);
      ctx.lineTo(cx - 320, torsoTopY - 120);
      ctx.lineTo(cx - 395, torsoTopY - 280);
      ctx.moveTo(cx + 110, torsoTopY + 62);
      ctx.lineTo(cx + 265, torsoTopY + 135);
      ctx.lineTo(cx + 315, torsoTopY + 55);
      ctx.stroke();
      drawOpenHand(cx - 395, torsoTopY - 280, -1);
      // Script page
      ctx.fillStyle = '#faf6ea';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      rr(cx + 275, torsoTopY - 95, 130, 165, 10);
      ctx.fill();
      ctx.stroke();
      drawFist(cx + 315, torsoTopY + 55, 28);
    } else if (gesture === 'wave_photo') {
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 62);
      ctx.lineTo(cx - 260, torsoTopY + 170);
      ctx.moveTo(cx + 110, torsoTopY + 62);
      ctx.lineTo(cx + 285, torsoTopY - 30);
      ctx.lineTo(cx + 390, torsoTopY - 195);
      ctx.stroke();
      // MUCH LARGER aerial scout photo sheet clearly showing 2x3 neat rows of tanks!
      ctx.save();
      ctx.translate(cx + 555, torsoTopY - 365);
      ctx.rotate(0.08);
      ctx.fillStyle = '#f8f6f0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 18;
      rr(-225, -245, 450, 490, 18);
      ctx.fill();
      ctx.stroke();
      // Green grass photo field
      ctx.fillStyle = '#739f49';
      ctx.fillRect(-192, -210, 384, 370);
      ctx.strokeStyle = '#3b4a2b';
      ctx.lineWidth = 8;
      ctx.strokeRect(-192, -210, 384, 370);
      // 2x3 neat rows of unmistakable tank silhouettes (tracks + hull + turret + barrel!)
      for (const py of [-135, -25, 85]) {
        for (const px of [-96, 86]) {
          // Tracks
          ctx.fillStyle = '#3d4234';
          rr(px - 56, py - 24, 112, 54, 14);
          ctx.fill();
          // Hull
          ctx.fillStyle = '#8fa368';
          ctx.strokeStyle = '#2b3320';
          ctx.lineWidth = 6;
          rr(px - 44, py - 18, 88, 42, 10);
          ctx.fill();
          ctx.stroke();
          // Turret + barrel pointing slightly down-right
          ctx.beginPath();
          ctx.arc(px, py + 2, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = '#4e5d38';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(px + 12, py + 6);
          ctx.lineTo(px + 54, py + 18);
          ctx.stroke();
        }
      }
      // Subtle photo label bar at bottom polaroid margin
      ctx.fillStyle = '#2b3036';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('6 TANKS!', 0, 212);
      ctx.restore();
      // Pilot's white fist clearly gripping the lower-left edge of the giant photo!
      drawFist(cx + 365, torsoTopY - 210, 38);
    } else if (gesture === 'binoculars') {
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 62);
      ctx.lineTo(cx - 245, torsoTopY - 125);
      ctx.lineTo(cx - 125, headY + 25);
      ctx.moveTo(cx + 110, torsoTopY + 62);
      ctx.lineTo(cx + 245, torsoTopY - 125);
      ctx.lineTo(cx + 125, headY + 25);
      ctx.stroke();
    } else if (gesture === 'salute') {
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 62);
      ctx.lineTo(cx - 195, torsoBotY - 10);
      ctx.moveTo(cx + 110, torsoTopY + 62);
      ctx.lineTo(cx + 345, torsoTopY - 65);
      ctx.lineTo(cx + 245, headY - 145);
      ctx.stroke();
    } else if (gesture === 'pointing') {
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 62);
      ctx.lineTo(cx - 205, torsoBotY - 40);
      ctx.moveTo(cx + 110, torsoTopY + 62);
      ctx.lineTo(cx + 325, torsoTopY + 32);
      ctx.lineTo(cx + 540, torsoTopY - 12);
      ctx.stroke();
      drawPointHand(cx + 540, torsoTopY - 12, -0.14);
    } else if (gesture === 'pumping') {
      // Both hands gripping right-side pump handle pumping up and down in sync with plunger!
      const py = torsoTopY + 120 - pumpPhase * 125;
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 62);
      ctx.lineTo(cx + 150, py + 48);
      ctx.lineTo(cx + 420, py);
      ctx.moveTo(cx + 110, torsoTopY + 62);
      ctx.lineTo(cx + 260, py + 24);
      ctx.lineTo(cx + 470, py);
      ctx.stroke();
      drawFist(cx + 420, py, 30);
      drawFist(cx + 470, py, 30);
    } else if (gesture === 'lowering') {
      // Arms bent outward-downward with open letting-go palms (after dropping tank!)
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 62);
      ctx.lineTo(cx - 320, torsoTopY + 95);
      ctx.lineTo(cx - 445, torsoBotY - 12);
      ctx.moveTo(cx + 110, torsoTopY + 62);
      ctx.lineTo(cx + 320, torsoTopY + 95);
      ctx.lineTo(cx + 445, torsoBotY - 12);
      ctx.stroke();
      drawOpenHand(cx - 445, torsoBotY - 12, -1);
      drawOpenHand(cx + 445, torsoBotY - 12, 1);
    } else if (gesture === 'cheering') {
      // Celebratory arms raised wide in a victory V!
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 56);
      ctx.lineTo(cx - 335, torsoTopY - 155);
      ctx.lineTo(cx - 410, torsoTopY - 365);
      ctx.moveTo(cx + 110, torsoTopY + 56);
      ctx.lineTo(cx + 335, torsoTopY - 155);
      ctx.lineTo(cx + 410, torsoTopY - 365);
      ctx.stroke();
      drawFist(cx - 410, torsoTopY - 365, 36);
      drawFist(cx + 410, torsoTopY - 365, 36);
    } else if (gesture === 'jumping_back') {
      ctx.beginPath();
      ctx.moveTo(cx - 110, torsoTopY + 56);
      ctx.lineTo(cx - 320, torsoTopY - 60);
      ctx.lineTo(cx - 438, torsoTopY - 228);
      ctx.moveTo(cx + 110, torsoTopY + 56);
      ctx.lineTo(cx + 320, torsoTopY - 82);
      ctx.lineTo(cx + 462, torsoTopY - 260);
      ctx.stroke();
      drawOpenHand(cx - 438, torsoTopY - 228, -1);
      drawOpenHand(cx + 462, torsoTopY - 260, 1);
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 108, torsoTopY + 62);
      ctx.quadraticCurveTo(cx - 210, torsoTopY + 205, cx - 195, torsoBotY + 20);
      ctx.moveTo(cx + 108, torsoTopY + 62);
      ctx.quadraticCurveTo(cx + 210, torsoTopY + 205, cx + 195, torsoBotY + 20);
      ctx.stroke();
    }

    // 3. Torso
    ctx.fillStyle = pal.body;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(cx - 122, torsoTopY + 14);
    ctx.lineTo(cx + 122, torsoTopY + 14);
    ctx.quadraticCurveTo(cx + 158, torsoBotY - 110, cx + 162, torsoBotY);
    ctx.quadraticCurveTo(cx, torsoBotY + 34, cx - 162, torsoBotY);
    ctx.quadraticCurveTo(cx - 158, torsoBotY - 110, cx - 122, torsoTopY + 14);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    ctx.moveTo(cx + 35, torsoTopY);
    ctx.lineTo(cx + 200, torsoTopY);
    ctx.lineTo(cx + 200, torsoBotY + 50);
    ctx.lineTo(cx + 5, torsoBotY + 50);
    ctx.closePath();
    ctx.fill();
    if (outfit === 'artist') {
      // Paint smudges on smock
      ctx.fillStyle = '#d94848';
      ctx.beginPath();
      ctx.ellipse(cx - 52, torsoTopY + 145, 28, 18, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5b94c';
      ctx.beginPath();
      ctx.ellipse(cx + 46, torsoTopY + 215, 24, 16, -0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (outfit === 'general') {
      // Plain colored medal ribbon bars + gold epaulets
      ctx.fillStyle = '#c93a3a';
      ctx.fillRect(cx - 96, torsoTopY + 95, 42, 22);
      ctx.fillStyle = '#3675b8';
      ctx.fillRect(cx - 96, torsoTopY + 120, 42, 22);
      ctx.fillStyle = '#e5b94c';
      ctx.fillRect(cx - 140, torsoTopY + 14, 72, 28);
      ctx.fillRect(cx + 68, torsoTopY + 14, 72, 28);
    } else if (outfit === 'enemy_commander') {
      // Plain geometric red collar tabs (NO swastikas/runes/hate symbols!)
      ctx.fillStyle = '#c94646';
      ctx.fillRect(cx - 92, torsoTopY + 22, 48, 28);
      ctx.fillRect(cx + 44, torsoTopY + 22, 48, 28);
    } else if (outfit === 'sound_engineer') {
      // Radio chest patch box
      ctx.fillStyle = '#3b4248';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      rr(cx - 72, torsoTopY + 96, 144, 102, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e5b94c';
      ctx.beginPath();
      ctx.arc(cx - 32, torsoTopY + 146, 18, 0, Math.PI * 2);
      ctx.arc(cx + 32, torsoTopY + 146, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(cx - 122, torsoTopY + 14);
    ctx.lineTo(cx + 122, torsoTopY + 14);
    ctx.quadraticCurveTo(cx + 158, torsoBotY - 110, cx + 162, torsoBotY);
    ctx.quadraticCurveTo(cx, torsoBotY + 34, cx - 162, torsoBotY);
    ctx.quadraticCurveTo(cx - 158, torsoBotY - 110, cx - 122, torsoTopY + 14);
    ctx.closePath();
    ctx.stroke();

    // Belt
    ctx.fillStyle = pal.belt;
    ctx.lineWidth = 16;
    rr(cx - 148, torsoTopY + 210, 296, 52, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9b56c';
    rr(cx - 32, torsoTopY + 206, 64, 60, 10);
    ctx.fill();
    ctx.stroke();

    // Scarves (actor dramatic gold, pilot white silk!)
    if (outfit === 'actor' || outfit === 'pilot') {
      ctx.fillStyle = outfit === 'actor' ? '#f2c144' : '#f7f4ec';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(cx - 98, torsoTopY + 18);
      ctx.quadraticCurveTo(cx - 255, torsoTopY + 60, cx - 310, torsoTopY + 210);
      ctx.lineTo(cx - 245, torsoTopY + 235);
      ctx.quadraticCurveTo(cx - 170, torsoTopY + 120, cx - 55, torsoTopY + 68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, torsoTopY + 18, 132, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 4. Head + Face + Role Headgear
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(headTilt);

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
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.stroke();

    drawFace(0, 74, expression, blink, outfit);

    // Binoculars held over eyes
    if (gesture === 'binoculars') {
      ctx.fillStyle = '#2d3338';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 18;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(s * 108, 64, 98, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#73b3e6';
        ctx.beginPath();
        ctx.arc(s * 108, 64, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2d3338';
      }
    }

    // Headgear (cleanly above brows at brimY=-205!)
    const brimY = -205;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 20;
    if (outfit === 'artist') {
      // Black tilted beret
      ctx.fillStyle = '#242328';
      ctx.beginPath();
      ctx.ellipse(-28, brimY - 58, 325, 118, -0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-48, brimY - 170);
      ctx.lineTo(-60, brimY - 225);
      ctx.stroke();
    } else if (outfit === 'actor') {
      // Wavy swept theater hair
      ctx.fillStyle = '#5a3a22';
      ctx.beginPath();
      ctx.moveTo(-310, brimY + 30);
      ctx.bezierCurveTo(-290, brimY - 270, 90, brimY - 310, 290, brimY - 130);
      ctx.quadraticCurveTo(330, brimY - 30, 260, brimY + 25);
      ctx.quadraticCurveTo(0, brimY - 70, -310, brimY + 30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (outfit === 'sound_engineer') {
      // Extra-large retro studio headphones so they read unmistakably in every shot!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 76;
      ctx.beginPath();
      ctx.arc(0, -8, headR + 40, Math.PI * 1.03, Math.PI * 1.97);
      ctx.stroke();
      ctx.strokeStyle = '#384048';
      ctx.lineWidth = 46;
      ctx.beginPath();
      ctx.arc(0, -8, headR + 40, Math.PI * 1.04, Math.PI * 1.96);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 18;
      for (const s of [-1, 1]) {
        // Big chunky earcup housing
        ctx.fillStyle = '#3c454e';
        rr(s * (headR + 28) - 70, -146, 140, 292, 58);
        ctx.fill();
        ctx.stroke();
        // Lighter brushed center cup plate for depth
        ctx.fillStyle = '#6c7a86';
        rr(s * (headR + 36) - 42, -98, 84, 196, 36);
        ctx.fill();
        ctx.stroke();
      }
    } else if (outfit === 'general' || outfit === 'enemy_commander') {
      // Crisp peaked officer cap (olive vs cool dark slate; plain round badge, ZERO hate symbols!)
      ctx.fillStyle = outfit === 'general' ? '#475736' : '#36424e';
      ctx.beginPath();
      ctx.moveTo(-290, brimY + 12);
      ctx.lineTo(-345, brimY - 190);
      ctx.quadraticCurveTo(0, brimY - 275, 345, brimY - 190);
      ctx.lineTo(290, brimY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e2022';
      ctx.beginPath();
      ctx.ellipse(0, brimY + 22, 345, 58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Plain gold or silver geometric pip badge
      ctx.fillStyle = outfit === 'general' ? '#e5b94c' : '#c94646';
      ctx.beginPath();
      ctx.arc(0, brimY - 102, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (outfit === 'pilot') {
      // Leather aviator cap + amber goggles pushed up
      ctx.fillStyle = '#633c20';
      ctx.beginPath();
      ctx.moveTo(-318, brimY + 20);
      ctx.bezierCurveTo(-295, brimY - 275, 295, brimY - 275, 318, brimY + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#d9b56c';
        ctx.beginPath();
        ctx.arc(s * 128, brimY - 72, 74, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#75b8e8';
        ctx.beginPath();
        ctx.arc(s * 128, brimY - 72, 48, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (outfit === 'enemy_soldier') {
      // Distinct wide-flared smooth slate-gray helmet (ZERO swastikas/runes/hate symbols!)
      ctx.fillStyle = '#3a4652';
      ctx.beginPath();
      ctx.moveTo(-345, brimY + 18);
      ctx.bezierCurveTo(-330, brimY - 270, 330, brimY - 270, 345, brimY + 18);
      ctx.lineTo(435, brimY + 72);
      ctx.quadraticCurveTo(0, brimY + 95, -435, brimY + 72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#6e8194';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(-385, brimY + 58);
      ctx.quadraticCurveTo(0, brimY + 76, 385, brimY + 58);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 20;
    } else {
      // Allied olive-drab rounded M1 dome helmet
      ctx.fillStyle = '#5a6b42';
      ctx.beginPath();
      ctx.moveTo(-318, brimY + 12);
      ctx.bezierCurveTo(-315, brimY - 295, 315, brimY - 295, 318, brimY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475634';
      ctx.beginPath();
      ctx.ellipse(0, brimY + 14, 348, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
    texture.needsUpdate = true;
  }

  redraw({ expression: 'curious', gesture: 'idle', outfit: defaultOutfit, t: 0, blink: false });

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
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: texture,
    alphaTest: 0.48,
  });

  const group = new THREE.Group();
  group.add(mesh);

  return {
    role,
    group,
    mesh,
    headCenterLocalY: planeSize * (1 - 745 / SIZE - footOffsetFromBottom),
    update({ expression = 'curious', gesture = 'idle', outfit = defaultOutfit, t = 0, camera, bounce = 0, blinks = [] }) {
      const blink = blinks.some(([s, e]) => t >= s && t <= e);
      redraw({ expression, gesture, outfit, t, blink });
      const dx = camera.position.x - group.position.x;
      const dz = camera.position.z - group.position.z;
      mesh.rotation.y = Math.atan2(dx, dz);
      const sy = 1 + Math.max(-0.5, Math.min(1.0, bounce)) * 0.14;
      mesh.scale.set(1 / Math.sqrt(Math.max(0.72, sy)), sy, 1);
      mesh.position.y = Math.max(0, bounce) * 0.16;
    },
  };
}
