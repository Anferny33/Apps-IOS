// Zeichnungen aller Figuren und Gegenstände. Ursprung ist jeweils der Bodenkontakt, y nach oben ist negativ.
const TAU = Math.PI * 2;

export function hash(n) { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }

function poly(c, fill, ...p) {
  c.fillStyle = fill; c.beginPath(); c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath(); c.fill();
}
function disc(c, fill, x, y, r, ry = r) { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); c.fill(); }
function limb(c, color, w, ...p) {
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.stroke();
}

// ---- Landschaft ----

export function pine(c, size, pal, seed) {
  const h = 78 * size, w = 25 * size, lean = (hash(seed) - 0.5) * 4;
  poly(c, pal.trunk, -3 * size, 6, 3 * size, 6, 2 * size, -14 * size, -2 * size, -14 * size);
  for (let i = 0; i < 3; i++) {
    const b = -10 * size - i * h * 0.25, t = b - h * 0.45, ww = w * (1 - i * 0.25), l = lean * i * 0.4;
    poly(c, pal.pine, l - ww, b, l + ww, b, l + lean * 0.4, t);
    poly(c, pal.pineShade, l + ww * 0.1, b, l + ww, b, l + lean * 0.4, t);
    poly(c, pal.snow, l + lean * 0.4, t, l + lean * 0.4 - ww * 0.5, t + h * 0.225, l - ww * 0.12, t + h * 0.17, l + ww * 0.12, t + h * 0.24, l + ww * 0.36, t + h * 0.165);
  }
}

export function cabin(c, pal, night) {
  poly(c, '#7a4a2f', -34, 14, 34, 14, 34, -28, -34, -28);
  c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 1.5;
  for (let y = -20; y < 10; y += 8) { c.beginPath(); c.moveTo(-34, y); c.lineTo(34, y); c.stroke(); }
  poly(c, '#4c2c1d', 14, -62, 24, -62, 24, -40, 14, -40);
  poly(c, pal.snow, -44, -24, 0, -60, 44, -24, 38, -20, 0, -50, -38, -20);
  poly(c, '#5f3722', -34, -26, 0, -50, 34, -26);
  c.fillStyle = night > 0.3 ? '#ffd76a' : '#bfe3ef'; c.fillRect(-22, -18, 16, 14);
  c.fillStyle = '#4c2c1d'; c.fillRect(6, -18, 14, 30);
}

export function snowman(c, pal) {
  disc(c, pal.snow, 0, -10, 14); disc(c, pal.snow, 0, -30, 10); disc(c, pal.snow, 0, -45, 7.5);
  c.globalAlpha *= 0.35; disc(c, pal.shade, 4, -8, 9); disc(c, pal.shade, 3, -29, 6); c.globalAlpha /= 0.35;
  poly(c, '#f07f2e', 3, -46, 15, -43, 3, -42);
  disc(c, '#223', 2, -48, 1.3); limb(c, '#5b3b26', 2, -8, -32, -22, -42); limb(c, '#5b3b26', 2, 8, -32, 20, -40);
  poly(c, '#d1495b', -9, -40, 9, -40, 9, -36, -9, -36);
  poly(c, '#26304f', -8, -51, 8, -51, 8, -53, 5, -53, 5, -62, -5, -62, -5, -53, -8, -53);
}

export function fence(c, pal) {
  for (const x of [-30, 0, 30]) limb(c, '#8a5a3a', 5, x, 8, x, -20);
  limb(c, '#a06a45', 4, -40, -14, 40, -14); limb(c, '#a06a45', 4, -40, -4, 40, -4);
  limb(c, pal.snow, 3, -39, -17, 39, -17);
}

export function warning(c) {
  limb(c, '#5b4634', 4, 0, 6, 0, -34);
  poly(c, '#26304f', -21, -30, 21, -30, 0, -66);
  poly(c, '#ffc531', -15.5, -33.5, 15.5, -33.5, 0, -60);
  limb(c, '#26304f', 3.6, 0, -51, 0, -43); disc(c, '#26304f', 0, -37.5, 2.1);
}

export function rock(c, s, pal, seed) {
  const k = 26 * s, j = i => (hash(seed + i) - 0.5) * 6;
  poly(c, pal.rock, -k, 8, -k * 0.86, -k * 0.6 + j(1), -k * 0.3 + j(2), -k * 1.15, k * 0.4, -k * 1.02 + j(3), k * 0.9, -k * 0.45, k, 8);
  poly(c, pal.rockShade, k * 0.1, 8, k * 0.22, -k * 0.55, k * 0.4, -k * 1.02 + j(3), k * 0.9, -k * 0.45, k, 8);
  poly(c, pal.snow, -k * 0.66, -k * 0.82 + j(1), -k * 0.3 + j(2), -k * 1.15 - 4, k * 0.4, -k * 1.02 + j(3) - 4, k * 0.62, -k * 0.74, k * 0.3, -k * 0.8, 0, -k * 0.66, -k * 0.3, -k * 0.84);
}

export function coin(c, t) {
  const w = Math.abs(Math.cos(t)) * 0.8 + 0.2;
  disc(c, '#c97a10', 0, 0, 12 * w, 12); disc(c, '#ffc531', 0, 0, 10 * w, 10);
  disc(c, '#ffe28a', -2.4 * w, -2.6, 4.2 * w, 4.2);
}

// ---- Fahrer ----

/** pose: crouch 0..1, arms -1..1 (Schwung), tuck 0..1 (Griff ans Board), sit (auf dem Schneemobil) */
export function rider(c, { crouch = 0.35, arms = 0, tuck = 0, sit = false, board = ['#e8452c', '#ffd23f'], blink = 0 } = {}) {
  const drop = crouch * 11 + tuck * 7;
  const hip = [-4, -24 + drop], neck = [3 + crouch * 6, -43 + drop * 1.25];
  const jacket = '#f59f00', jacketD = '#d07c00', pants = '#22315e', pantsD = '#18234a', skin = '#f2b58c';
  if (!sit) {
    // Board
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = board[0]; c.lineWidth = 6;
    c.beginPath(); c.moveTo(-33, -8); c.quadraticCurveTo(-26, -3, -19, -3); c.lineTo(19, -3); c.quadraticCurveTo(26, -3, 33, -8); c.stroke();
    c.strokeStyle = board[1]; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(-15, -4); c.lineTo(15, -4); c.stroke();
    limb(c, pantsD, 9, hip[0], hip[1], -13 - crouch * 4, -15 + drop * 0.35, -13, -9);
    limb(c, pants, 9.5, hip[0] + 2, hip[1], 11 + crouch * 4, -17 + drop * 0.3, 13, -9);
    limb(c, '#e9eef8', 7, -14, -8, -10, -8); limb(c, '#e9eef8', 7, 12, -8, 16, -8);
  } else {
    limb(c, pants, 9.5, hip[0], hip[1], 10, -20 + drop * 0.2, 14, -8);
    limb(c, '#e9eef8', 7, 13, -7, 18, -7);
  }
  // hinterer Arm
  const sh = [neck[0] - 1, neck[1] + 5], sw = arms * 10;
  if (sit) limb(c, jacketD, 6.5, sh[0], sh[1], sh[0] + 11, sh[1] + 9, 23, sh[1] + 7);
  else limb(c, jacketD, 6.5, sh[0], sh[1], sh[0] - 12, sh[1] + 3 - sw * 0.5, sh[0] - 21, sh[1] - 2 - sw);
  // Rumpf
  limb(c, jacket, 15, hip[0] + 1, hip[1] - 1, neck[0] - 1, neck[1] + 6);
  limb(c, '#fff3d6', 2.6, hip[0] - 5, hip[1] - 6, hip[0] + 8, hip[1] - 9);
  // Kopf
  const hx = neck[0] + 3, hy = neck[1] - 7;
  disc(c, skin, hx, hy, 8.4);
  c.fillStyle = '#d1345b'; c.beginPath(); c.arc(hx, hy - 1, 9.2, Math.PI * 0.97, TAU * 0.99); c.closePath(); c.fill();
  limb(c, '#fff', 3.4, hx - 8.6, hy - 1.6, hx + 8.8, hy - 1.8);
  disc(c, '#fff', hx - 3, hy - 11.5, 3.5);
  limb(c, '#1b2447', 5.6, hx + 2.5, hy + 1.8, hx + 7.6, hy + 1.6);
  limb(c, blink > 0 ? '#ffe28a' : '#5fe0ff', 3, hx + 3.4, hy + 1.6, hx + 7.4, hy + 1.4);
  // vorderer Arm
  if (sit) { limb(c, jacket, 6.8, sh[0] + 1, sh[1] + 1, sh[0] + 8, sh[1] + 13, 24, sh[1] + 9); disc(c, '#d1345b', 25, sh[1] + 9, 4); }
  else if (tuck > 0.4) { limb(c, jacket, 6.8, sh[0] + 2, sh[1] + 1, sh[0] + 12, sh[1] + 9, 13, -9); disc(c, '#d1345b', 13, -8, 4); }
  else {
    limb(c, jacket, 6.8, sh[0] + 2, sh[1] + 1, sh[0] + 13, sh[1] + 5 - sw * 0.4, sh[0] + 21, sh[1] + 1 - sw);
    disc(c, '#d1345b', sh[0] + 22, sh[1] - sw, 4); disc(c, '#d1345b', sh[0] - 22, sh[1] - 2 - sw, 3.8);
  }
  return { x: neck[0] - 4, y: neck[1] + 1 }; // Ansatz des Schals
}

export function yeti(c, t, { running = true, wave = 0 } = {}) {
  const sw = running ? Math.sin(t * 13) : 0, bob = running ? Math.abs(Math.cos(t * 13)) * 4 : Math.sin(t * 3) * 1.2;
  const fur = '#dff1ff', furD = '#a9cbe8', skin = '#6f8fc0';
  c.save(); c.translate(0, -bob);
  limb(c, furD, 17, -9, -26, -12 - sw * 13, -8 + Math.max(0, sw) * -7); disc(c, skin, -8 - sw * 14, -4 - Math.max(0, sw) * 8 + bob, 10, 5);
  limb(c, furD, 13, -14, -54, -24 + sw * 9, -40, -20 + sw * 17, -26);
  c.fillStyle = fur; c.beginPath();
  c.moveTo(-25, -22); c.bezierCurveTo(-32, -58, -22, -80, 4, -80); c.bezierCurveTo(28, -80, 31, -52, 25, -22);
  for (let i = 0; i <= 5; i++) c.lineTo(25 - i * 10, -22 + (i % 2 ? 7 : 0)); // Zottelkante
  c.closePath(); c.fill();
  limb(c, fur, 18, 8, -26, 10 + sw * 13, -9 - Math.max(0, -sw) * 7); disc(c, skin, 14 + sw * 14, -4 - Math.max(0, -sw) * 8 + bob, 11, 5.5);
  disc(c, skin, 13, -60, 14, 12);
  disc(c, '#fff', 9, -64, 4.4); disc(c, '#fff', 19, -64, 4.4); disc(c, '#16203f', 10.4, -63.6, 2.1); disc(c, '#16203f', 20.4, -63.6, 2.1);
  limb(c, '#16203f', 2.2, 8, -54, 14, -51.5, 20, -54); poly(c, '#fff', 10, -53.4, 13, -52, 11.4, -49);
  poly(c, '#ffe2a8', -7, -76, -16, -90, -1, -80); poly(c, '#ffe2a8', 14, -79, 24, -91, 22, -75);
  if (wave) limb(c, fur, 13, 20, -46, 36, -58, 40 + Math.sin(t * 9) * 6, -78);
  else limb(c, fur, 14, 14, -44, 30 - sw * 8, -38, 34 - sw * 15, -50);
  c.restore();
  return bob;
}

export function snowmobile(c, t, night = 0) {
  if (night > 0.2) {
    const g = c.createLinearGradient(44, 0, 260, 0);
    g.addColorStop(0, `rgba(255,236,170,${0.5 * night})`); g.addColorStop(1, 'rgba(255,236,170,0)');
    poly(c, g, 44, -26, 260, -70, 260, 18);
  }
  limb(c, '#1b2447', 15, -40, -9, 8, -9); limb(c, '#4a567f', 3, -40, -9, 8, -9);
  for (let i = 0; i < 4; i++) disc(c, '#8e9ac2', -37 + i * 14.5, -9, 3.6);
  limb(c, '#1b2447', 4, 26, -18, 32, -3); limb(c, '#ffd23f', 5, 14, -2.5, 46, -2.5, 53, -8);
  poly(c, '#00a6a6', -48, -18, -44, -30, -4, -30, 10, -36, 34, -32, 48, -17, 40, -12, -40, -12);
  poly(c, '#007c85', -48, -18, 48, -17, 40, -12, -40, -12);
  poly(c, '#ffd23f', -10, -22, 38, -26, 44, -20, -10, -18);
  limb(c, '#1b2447', 8, -38, -32, -10, -32);
  poly(c, 'rgba(200,240,255,.75)', 14, -35, 22, -35, 12, -54, 7, -52);
  disc(c, '#fff3b8', 43, -22, 4);
}
