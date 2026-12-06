// 各地區平面布景（斜俯視 43°）：每種物件畫成一張快取圖，腳底對齊格子中心。
// 比例：幹員約 110 px 高（≈1.7 m），1 公尺約 60 px；樓房以層高 3.5 m（≈200 px）為準。

const mkRand = seed => { let s = Math.floor(seed * 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const pick = (r, a) => a[Math.floor(r() * a.length)];

// 柔和接地影：中心深、外緣淡，偏右下（光源左上）
function shadow(g, x, y, rx, ry = rx * .28) { g.save(); g.translate(x + rx * .08, y + ry * .15); g.scale(1, ry / rx); const gr = g.createRadialGradient(0, 0, rx * .2, 0, 0, rx * 1.05); gr.addColorStop(0, 'rgba(8,12,18,.42)'); gr.addColorStop(.7, 'rgba(8,12,18,.2)'); gr.addColorStop(1, 'rgba(8,12,18,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx * 1.05, 0, 7); g.fill(); g.restore(); }
function rect(g, c, x, y, w, h) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function poly(g, c, pts) { g.fillStyle = c; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fill(); }
function circ(g, c, x, y, r) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function glow(g, x, y, r, c) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
// 斜俯視方塊：正面＋上方可見的頂面
function box(g, x, foot, w, h, d, front, top, line = '#00000030') {
  rect(g, top, x - w / 2, foot - h - d, w, d); rect(g, front, x - w / 2, foot - h, w, h);
  g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(x - w / 2, foot - h - d, w, h + d);
}
function smoke(g, x, y, r, n = 5) { for (let i = 0; i < n; i++) circ(g, `rgba(150,150,150,${.35 - i * .05})`, x + Math.sin(i * 1.7) * 10 + i * 6, y - i * 30, 14 + i * 6); }
// 中式屋簷：兩端起翹
function eave(g, x, y, w, h, col = '#363c3b', ridge = '#c9a24a') {
  g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2 - 18, y - 10); g.quadraticCurveTo(x - w / 2 + 10, y + 6, x - w / 2 + 40, y);
  g.lineTo(x + w / 2 - 40, y); g.quadraticCurveTo(x + w / 2 - 10, y + 6, x + w / 2 + 18, y - 10); g.lineTo(x + w / 2 - 20, y - h); g.lineTo(x - w / 2 + 20, y - h); g.closePath(); g.fill();
  g.strokeStyle = '#ffffff18'; g.lineWidth = 1; for (let i = x - w / 2 + 26; i < x + w / 2 - 20; i += 9) { g.beginPath(); g.moveTo(i, y - h + 2); g.lineTo(i + (i - x) * .08, y - 1); g.stroke(); }
  rect(g, ridge, x - w / 2 + 16, y - h - 5, w - 32, 6);
}

const SIZE = {
  brick: [420, 600], chimney: [180, 760], pipe: [320, 220], gaslamp: [150, 320], container: [320, 260],
  pavilion: [320, 400], kbanner: [170, 440], kfence: [200, 150], hay: [220, 160], billboard: [420, 400],
  coral: [300, 340], blackrock: [300, 260], wreck: [480, 340], hut: [300, 340], lighthouse: [300, 1040], church: [440, 720],
  karst: [300, 700], ypine: [320, 400], lantern: [150, 280], pagoda: [460, 560], paifang: [440, 420],
  mesa: [360, 300], deadtree: [240, 320], barrier: [200, 130], bunker: [320, 240], traincar: [400, 260], rail: [120, 70],
  rflag: [160, 340], barricade: [240, 170], hull: [800, 340], kitchen: [240, 220], trough: [200, 130], barrel: [100, 130], pebble: [80, 70], shrub: [100, 100],
};

const DRAW = {
  // ── 維多利亞：紅磚工廠、高煙囪、蒸汽管線、煤氣燈 ──
  brick(g, x, f, o, r) {
    const fl = 2 + Math.min(1, Math.floor(((o.hgt || 3) - 2) / 1.5)), h = fl * 130 + 30, w = 300;
    shadow(g, x + 10, f, w * .6);
    box(g, x, f, w, h, 46, '#84483a', '#4c4a4c');
    g.strokeStyle = '#00000022'; g.lineWidth = 1; for (let yy = f - h + 6; yy < f; yy += 9) { g.beginPath(); g.moveTo(x - w / 2, yy); g.lineTo(x + w / 2, yy); g.stroke(); }
    for (let k = 0; k < fl; k++) {
      const yy = f - 30 - (k + 1) * 130; rect(g, '#b8a48a', x - w / 2, yy + 124, w, 6);
      for (let xx = x - w / 2 + 22; xx < x + w / 2 - 30; xx += 46) {
        const lit = r() < .3; g.fillStyle = lit ? '#e8b45c' : '#26303a'; g.beginPath(); g.moveTo(xx, yy + 100); g.lineTo(xx, yy + 46); g.arc(xx + 13, yy + 46, 13, Math.PI, 0); g.lineTo(xx + 26, yy + 100); g.fill();
        rect(g, '#c9b89c', xx - 3, yy + 100, 32, 5); g.strokeStyle = '#00000055'; g.beginPath(); g.moveTo(xx + 13, yy + 34); g.lineTo(xx + 13, yy + 100); g.moveTo(xx, yy + 70); g.lineTo(xx + 26, yy + 70); g.stroke();
      }
    }
    rect(g, '#3a2c26', x - 40, f - 100, 80, 100); for (let i = 0; i < 4; i++) rect(g, '#00000040', x - 40 + i * 20, f - 100, 2, 100); rect(g, '#b8a48a', x - 46, f - 106, 92, 8);
    for (let i = 0; i < 5; i++) { const sx = x - w / 2 + i * 60; poly(g, '#3e4246', [sx, f - h - 46, sx + 60, f - h - 46, sx + 60, f - h - 80]); poly(g, '#7d929a', [sx + 50, f - h - 46, sx + 60, f - h - 46, sx + 60, f - h - 76]); }
    const cx = x + (r() < .5 ? -1 : 1) * 100; rect(g, '#7a3e32', cx - 14, f - h - 190, 28, 150); rect(g, '#202020', cx - 17, f - h - 196, 34, 10); smoke(g, cx, f - h - 220, 14);
  },
  chimney(g, x, f) {
    const h = 640; shadow(g, x, f, 50);
    poly(g, '#7e4134', [x - 34, f, x + 34, f, x + 22, f - h, x - 22, f - h]);
    poly(g, '#5e3026', [x + 10, f, x + 34, f, x + 22, f - h, x + 6, f - h]);
    g.strokeStyle = '#00000025'; for (let yy = f - 8; yy > f - h; yy -= 10) { g.beginPath(); g.moveTo(x - 40, yy); g.lineTo(x + 40, yy); g.stroke(); }
    for (const yy of [f - 200, f - 420]) rect(g, '#b8a48a', x - 30 + (f - yy) * .018, yy, 60 - (f - yy) * .036, 8);
    rect(g, '#1c1c1c', x - 26, f - h - 10, 52, 14); rect(g, '#2a2a2a', x - 8, f - 160, 16, 160);
    smoke(g, x, f - h - 40, 18, 6);
  },
  pipe(g, x, f, o, r) {
    shadow(g, x, f, 140, 18);
    for (const px of [x - 110, x + 110]) { poly(g, '#3d4246', [px - 20, f, px - 4, f - 120, px + 4, f - 120, px + 20, f]); }
    for (const [yy, rr, c] of [[f - 110, 16, '#7a7466'], [f - 72, 12, '#8c6a46']]) {
      const gr = g.createLinearGradient(0, yy - rr, 0, yy + rr); gr.addColorStop(0, '#c8c0aa'); gr.addColorStop(.4, c); gr.addColorStop(1, '#2a2826'); g.fillStyle = gr; g.fillRect(x - 150, yy - rr, 300, rr * 2);
      for (let xx = x - 140; xx < x + 150; xx += 58) rect(g, '#2e2c2a', xx, yy - rr - 3, 8, rr * 2 + 6);
    }
    g.strokeStyle = '#a3302a'; g.lineWidth = 4; g.beginPath(); g.arc(x + 20, f - 140, 14, 0, 7); g.moveTo(x + 6, f - 140); g.lineTo(x + 34, f - 140); g.moveTo(x + 20, f - 154); g.lineTo(x + 20, f - 126); g.stroke();
    rect(g, '#5a5650', x + 17, f - 128, 6, 4);
    if (r() < .6) smoke(g, x - 60, f - 150, 10, 4);
  },
  gaslamp(g, x, f) {
    shadow(g, x, f, 30); glow(g, x, f - 232, 90, '#ffd88a55');
    poly(g, '#1e2226', [x - 18, f, x + 18, f, x + 8, f - 30, x - 8, f - 30]); rect(g, '#1e2226', x - 4, f - 220, 8, 192);
    rect(g, '#1e2226', x - 30, f - 196, 60, 5); for (const s of [-1, 1]) { g.strokeStyle = '#1e2226'; g.lineWidth = 3; g.beginPath(); g.arc(x + s * 16, f - 186, 10, 0, 7); g.stroke(); }
    poly(g, '#1e2226', [x - 18, f - 222, x + 18, f - 222, x + 22, f - 228, x - 22, f - 228]);
    rect(g, '#ffe3a0', x - 14, f - 262, 28, 36); g.strokeStyle = '#1e2226'; g.lineWidth = 3; g.strokeRect(x - 14, f - 262, 28, 36); g.beginPath(); g.moveTo(x, f - 262); g.lineTo(x, f - 226); g.stroke();
    poly(g, '#1e2226', [x - 20, f - 262, x + 20, f - 262, x, f - 284]);
  },
  container(g, x, f, o, r) {
    const c = pick(r, [['#7a4436', '#5a3026'], ['#3f5f6c', '#2c4450'], ['#8a7a3a', '#64582a'], ['#4e6a4a', '#384c36']]);
    shadow(g, x + 6, f, 140); box(g, x, f, 250, 120, 44, c[0], c[1]);
    for (let xx = x - 118; xx < x + 125; xx += 11) rect(g, '#00000022', xx, f - 120, 4, 120);
    for (const xx of [x + 70, x + 100]) rect(g, '#d8d0b0', xx, f - 112, 4, 104);
    if (o.z === 3) { rect(g, '#e8eef2', x - 125, f - 172, 250, 14); }
  },
  // ── 卡西米爾：比武條紋帳篷、騎士旗、比武欄、乾草、商業看板 ──
  pavilion(g, x, f, o, r) {
    const c = pick(r, ['#a3302a', '#2f5a8a', '#c9a23a', '#2f6a4a']); shadow(g, x, f, 120);
    for (let i = 0; i < 10; i++) rect(g, i % 2 ? '#ece4d0' : c, x - 105 + i * 21, f - 120, 21, 120);
    rect(g, '#1c1a18', x - 22, f - 90, 44, 90); poly(g, '#ece4d0', [x - 22, f - 90, x, f - 90, x - 22, f]);
    for (let i = 0; i < 10; i++) { poly(g, i % 2 ? '#ece4d0' : c, [x - 105 + i * 21, f - 120, x - 84 + i * 21, f - 120, x, f - 280]); }
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? c : '#ece4d0'; g.beginPath(); g.arc(x - 94.5 + i * 21, f - 120, 10.5, 0, Math.PI); g.fill(); }
    rect(g, '#5a4632', x - 2, f - 330, 4, 52); poly(g, c, [x + 2, f - 330, x + 46, f - 320, x + 2, f - 310]);
  },
  kbanner(g, x, f, o, r) {
    const c = pick(r, [['#a3302a', '#e8d6a0'], ['#1f3c6a', '#d8d8d8'], ['#2c2c2c', '#c9a23a']]);
    shadow(g, x, f, 24); rect(g, '#4a3a2c', x - 3, f - 360, 6, 360); rect(g, '#c9a23a', x - 32, f - 352, 64, 6); circ(g, '#c9a23a', x, f - 364, 7);
    poly(g, c[0], [x - 28, f - 346, x + 28, f - 346, x + 28, f - 160, x, f - 186, x - 28, f - 160]);
    rect(g, c[1], x - 28, f - 330, 56, 8); circ(g, c[1], x, f - 270, 15); poly(g, c[0], [x - 7, f - 280, x + 7, f - 280, x, f - 258]);
  },
  kfence(g, x, f, o) {
    shadow(g, x, f, 90, 12);
    for (const px of [x - 82, x + 76]) rect(g, '#5a4632', px, f - 80, 8, 80);
    rect(g, '#6e5640', x - 90, f - 46, 180, 8);
    for (let i = 0; i < 9; i++) rect(g, i % 2 ? '#e8e0cc' : '#a3302a', x - 90 + i * 20, f - 78, 20, 12);
  },
  hay(g, x, f) {
    shadow(g, x, f, 90);
    for (const [dx, dy] of [[-40, 0], [40, 4], [0, -50]]) {
      const cx = x + dx, cy = f - 34 + dy; const gr = g.createLinearGradient(cx - 40, 0, cx + 40, 0); gr.addColorStop(0, '#a58848'); gr.addColorStop(.5, '#d6b866'); gr.addColorStop(1, '#8c7038'); g.fillStyle = gr; g.fillRect(cx - 40, cy - 30, 80, 60);
      g.fillStyle = '#c4a858'; g.beginPath(); g.ellipse(cx, cy - 30, 40, 13, 0, 0, 7); g.fill(); g.strokeStyle = '#8c703888'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy - 30, 22, 7, 0, 0, 7); g.stroke();
    }
  },
  billboard(g, x, f, o, r) {
    const c = pick(r, [['#ff4a7a', '#3ad0ff'], ['#ffc23a', '#ff5a2a'], ['#5aff9a', '#2a7aff']]);
    shadow(g, x, f, 150, 20); for (const px of [x - 100, x + 92]) { rect(g, '#3a4046', px, f - 170, 10, 170); rect(g, '#2a3036', px - 10, f - 8, 30, 8); }
    rect(g, '#22262a', x - 160, f - 340, 320, 176); const gr = g.createLinearGradient(x - 150, 0, x + 150, 0); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); g.fillStyle = gr; g.fillRect(x - 150, f - 330, 300, 156);
    circ(g, '#ffffffcc', x - 80, f - 252, 44); rect(g, '#ffffffaa', x - 20, f - 300, 150, 16); rect(g, '#ffffff77', x - 20, f - 270, 110, 12); rect(g, '#ffffff77', x - 20, f - 246, 130, 12); rect(g, '#ffffffdd', x - 20, f - 210, 70, 22);
    for (let i = 0; i < 6; i++) circ(g, '#fff6c8', x - 140 + i * 56, f - 344, 4);
  },
  // ── 伊比利亞：海嗣增生、黑礁、沉船、白牆漁屋、燈塔、審判庭教堂 ──
  coral(g, x, f, o, r) {
    shadow(g, x, f, 110); g.fillStyle = '#3a1c26'; g.beginPath(); g.ellipse(x, f - 20, 100, 34, 0, 0, 7); g.fill();
    for (let i = 0; i < 7; i++) {
      const sx = x - 80 + i * 26 + r() * 10, h = 120 + r() * 140, bend = (r() - .5) * 90;
      g.strokeStyle = '#7a1e30'; g.lineWidth = 18 - i % 3 * 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, f - 20); g.quadraticCurveTo(sx + bend, f - h * .6, sx + bend * .4, f - h); g.stroke();
      g.strokeStyle = '#c84a5a'; g.lineWidth = 5; g.beginPath(); g.moveTo(sx - 3, f - 26); g.quadraticCurveTo(sx + bend - 3, f - h * .6, sx + bend * .4 - 3, f - h); g.stroke();
      glow(g, sx + bend * .4, f - h, 22, '#7fe0ffaa'); circ(g, '#bff4ff', sx + bend * .4, f - h, 5);
    }
    for (let i = 0; i < 6; i++) circ(g, '#7fe0ff', x - 70 + r() * 140, f - 14 - r() * 30, 3);
  },
  blackrock(g, x, f, o, r) {
    shadow(g, x, f, 120);
    const pts = [x - 120, f]; for (let i = 0; i <= 8; i++) pts.push(x - 110 + i * 27, f - 60 - r() * 120 * Math.sin(i / 8 * Math.PI)); pts.push(x + 120, f);
    poly(g, '#2a3038', pts); g.fillStyle = '#4e5a66'; for (let i = 2; i < pts.length - 2; i += 2) { g.beginPath(); g.moveTo(pts[i], pts[i + 1]); g.lineTo(pts[i] + 14, pts[i + 1] + 8); g.lineTo(pts[i] - 6, pts[i + 1] + 30); g.fill(); }
    for (let i = 0; i < 14; i++) circ(g, '#cfc8b8aa', x - 100 + r() * 200, f - 8 - r() * 36, 2 + r() * 2);
  },
  wreck(g, x, f, o, r) {
    shadow(g, x, f, 200, 30);
    g.save(); g.translate(x, f - 20); g.rotate(-.12);
    g.fillStyle = '#4a382a'; g.beginPath(); g.moveTo(-200, -120); g.quadraticCurveTo(-180, 20, 0, 20); g.quadraticCurveTo(170, 20, 210, -130); g.lineTo(-200, -120); g.fill();
    g.strokeStyle = '#2a1e16'; g.lineWidth = 2; for (let yy = -100; yy < 10; yy += 18) { g.beginPath(); g.moveTo(-190, yy); g.lineTo(195, yy - 6); g.stroke(); }
    g.fillStyle = '#1a1410'; g.beginPath(); g.moveTo(-20, -60); g.lineTo(40, -50); g.lineTo(20, 0); g.lineTo(-30, -10); g.fill();
    g.strokeStyle = '#5e4a36'; g.lineWidth = 8; for (let i = -150; i <= 150; i += 50) { g.beginPath(); g.moveTo(i, -120); g.lineTo(i * 1.05, -160); g.stroke(); }
    g.restore();
    g.strokeStyle = '#3a2c20'; g.lineWidth = 10; g.beginPath(); g.moveTo(x + 30, f - 140); g.lineTo(x + 110, f - 300); g.stroke();
    poly(g, '#b8b0a0aa', [x + 80, f - 250, x + 104, f - 290, x + 150, f - 220, x + 120, f - 200]);
  },
  hut(g, x, f, o, r) {
    const broken = o.v < .3; shadow(g, x, f, 110);
    box(g, x, f, 180, 140, 30, '#e6e0d2', '#d2c8b4');
    g.fillStyle = '#7a6e5e33'; for (let i = 0; i < 5; i++) g.fillRect(x - 80 + r() * 160, f - 140, 6 + r() * 8, 50 + r() * 60);
    rect(g, '#2f5d8a', x - 24, f - 84, 48, 84); rect(g, '#1f3e5e', x - 2, f - 84, 4, 84);
    rect(g, '#1e2a34', x + 44, f - 110, 32, 30); rect(g, '#2f5d8a', x + 30, f - 110, 12, 30); rect(g, '#2f5d8a', x + 78, f - 110, 12, 30);
    poly(g, '#b5603e', [x - 104, f - 166, x + 104, f - 166, x + 80, f - 210, x - 80, f - 210]);
    g.strokeStyle = '#8a4428'; g.lineWidth = 2; for (let xx = x - 96; xx < x + 100; xx += 12) { g.beginPath(); g.moveTo(xx, f - 166); g.lineTo(xx + (x - xx) * .22, f - 210); g.stroke(); }
    if (broken) poly(g, '#1a1410', [x + 10, f - 170, x + 60, f - 168, x + 46, f - 206, x + 20, f - 200]);
    if (r() < .5) { g.strokeStyle = '#6a5a48'; g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(x - 100, f - 60 + i * 8); g.lineTo(x - 140, f - 50 + i * 8); g.stroke(); } }
  },
  lighthouse(g, x, f) {
    const h = 820; shadow(g, x, f, 110);
    box(g, x - 60, f, 110, 110, 24, '#e6e0d2', '#b5603e');
    const sec = 8; for (let i = 0; i < sec; i++) { const y0 = f - i * h / sec, y1 = f - (i + 1) * h / sec, w0 = 90 - i * 4, w1 = 90 - (i + 1) * 4; poly(g, i % 2 ? '#b8302a' : '#ece6da', [x - w0 / 2, y0, x + w0 / 2, y0, x + w1 / 2, y1, x - w1 / 2, y1]); }
    poly(g, '#00000018', [x + 10, f, x + 45, f, x + 29, f - h, x + 10, f - h]);
    rect(g, '#1e2226', x - 50, f - h - 8, 100, 10); for (let xx = x - 48; xx < x + 50; xx += 10) rect(g, '#1e2226', xx, f - h - 28, 2, 20);
    rect(g, '#1e2226', x - 50, f - h - 30, 100, 3);
    rect(g, '#fff0b0', x - 26, f - h - 70, 52, 62); glow(g, x, f - h - 40, 120, '#fff0b066');
    poly(g, '#fff4c033', [x + 20, f - h - 50, x + 140, f - h - 90, x + 140, f - h - 10]);
    g.fillStyle = '#8a2a24'; g.beginPath(); g.arc(x, f - h - 70, 30, Math.PI, 0); g.fill(); rect(g, '#1e2226', x - 2, f - h - 116, 4, 18);
  },
  church(g, x, f, o, r) {
    shadow(g, x + 20, f, 200);
    box(g, x + 40, f, 240, 230, 36, '#d8d2c2', '#5a4a44');
    poly(g, '#d0c8b6', [x - 80, f - 230, x + 160, f - 230, x + 40, f - 330]); g.strokeStyle = '#8a7a5a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 80, f - 230); g.lineTo(x + 40, f - 330); g.lineTo(x + 160, f - 230); g.stroke();
    circ(g, '#8a7a5a', x + 40, f - 260, 26); circ(g, '#3a5a8a', x + 40, f - 260, 20); for (let i = 0; i < 8; i++) { g.strokeStyle = '#c9a24a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 40, f - 260); g.lineTo(x + 40 + Math.cos(i * .785) * 20, f - 260 + Math.sin(i * .785) * 20); g.stroke(); }
    g.fillStyle = '#2a2420'; g.beginPath(); g.moveTo(x + 14, f); g.lineTo(x + 14, f - 90); g.arc(x + 40, f - 90, 26, Math.PI, 0); g.lineTo(x + 66, f); g.fill(); rect(g, '#c9a24a', x + 38, f - 110, 4, 110);
    for (const wx of [x - 40, x + 110]) { g.fillStyle = '#2a3446'; g.beginPath(); g.moveTo(wx, f - 60); g.lineTo(wx, f - 150); g.arc(wx + 11, f - 150, 11, Math.PI, 0); g.lineTo(wx + 22, f - 60); g.fill(); }
    const tx = x - 120; box(g, tx, f, 84, 520, 24, '#cfc8b6', '#5a4a44');
    g.fillStyle = '#1e1a18'; g.beginPath(); g.moveTo(tx - 22, f - 410); g.lineTo(tx - 22, f - 460); g.arc(tx, f - 460, 22, Math.PI, 0); g.lineTo(tx + 22, f - 410); g.fill();
    g.fillStyle = '#b08a3a'; g.beginPath(); g.moveTo(tx - 12, f - 418); g.quadraticCurveTo(tx, f - 460, tx + 12, f - 418); g.fill();
    poly(g, '#4a3c36', [tx - 46, f - 544, tx + 46, f - 544, tx, f - 640]); rect(g, '#c9a24a', tx - 2, f - 676, 4, 36); rect(g, '#c9a24a', tx - 12, f - 664, 24, 4);
    for (const yy of [f - 160, f - 320]) rect(g, '#b8ae98', tx - 42, yy, 84, 6);
  },
  // ── 大炎：喀斯特石峰、水墨松、紅燈籠、樓閣、牌坊 ──
  karst(g, x, f, o, r) {
    const h = 420 + o.v * 200, w = 150; shadow(g, x, f, 110);
    const L = [], Rr = []; for (let i = 0; i <= 8; i++) { const t = i / 8, ww = w * (1 - t * .45) / 2 + Math.sin(i * 2.3 + o.v * 9) * 10; L.push(x - ww, f - t * h); Rr.unshift(x + ww * .95, f - t * h); }
    const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, '#c9c6b0'); gr.addColorStop(.55, '#a3a28e'); gr.addColorStop(1, '#6e6e60'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(L[0], L[1]); for (let i = 2; i < L.length; i += 2) g.lineTo(L[i], L[i + 1]); g.quadraticCurveTo(x, f - h - 40, Rr[0], Rr[1]); for (let i = 2; i < Rr.length; i += 2) g.lineTo(Rr[i], Rr[i + 1]); g.closePath(); g.fill();
    g.strokeStyle = '#4a4a4044'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { const sx = x - w / 3 + r() * w * .6, sy = f - r() * h * .8; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (r() - .5) * 8, sy + 40 + r() * 60); g.stroke(); }
    for (let i = 0; i < 4; i++) { const yy = f - h * (.3 + i * .2), ww = w * (1 - (.3 + i * .2) * .45) / 2; g.fillStyle = '#4f6e4a'; g.beginPath(); g.ellipse(x - ww * .5 + r() * ww, yy, 22 + r() * 16, 9, 0, 0, 7); g.fill(); }
    g.fillStyle = '#4a6a46'; g.beginPath(); g.ellipse(x, f - h - 6, w * .32, 22, 0, 0, 7); g.fill(); g.fillStyle = '#3a5638'; g.beginPath(); g.ellipse(x + 12, f - h - 16, w * .2, 14, 0, 0, 7); g.fill();
  },
  ypine(g, x, f, o, r) {
    shadow(g, x, f, 80);
    g.strokeStyle = '#4a3a2e'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, f); g.bezierCurveTo(x - 30, f - 100, x + 40, f - 160, x - 10, f - 260); g.stroke();
    g.lineWidth = 7; g.beginPath(); g.moveTo(x + 6, f - 150); g.quadraticCurveTo(x + 60, f - 170, x + 100, f - 190); g.moveTo(x - 4, f - 210); g.quadraticCurveTo(x - 60, f - 220, x - 100, f - 236); g.stroke();
    for (const [cx, cy, rw] of [[x + 100, f - 196, 60], [x - 100, f - 242, 66], [x - 10, f - 272, 80], [x + 20, f - 316, 54]]) { g.fillStyle = '#2f4636'; g.beginPath(); g.ellipse(cx, cy, rw, 22, 0, 0, 7); g.fill(); g.fillStyle = '#46624a'; g.beginPath(); g.ellipse(cx - 6, cy - 6, rw * .8, 14, 0, 0, 7); g.fill(); }
  },
  lantern(g, x, f, o, r) {
    shadow(g, x, f, 28); rect(g, '#5a3a2a', x - 5, f - 210, 10, 210); rect(g, '#5a3a2a', x - 5, f - 210, 60, 7); rect(g, '#3a2a1e', x - 12, f - 12, 24, 12);
    const lx = x + 48, ly = f - 160; glow(g, lx, ly, 80, '#ff8a4a55'); rect(g, '#2a1e18', lx - 1, f - 204, 2, 16);
    g.fillStyle = '#c8302a'; g.beginPath(); g.ellipse(lx, ly, 20, 26, 0, 0, 7); g.fill(); g.strokeStyle = '#8a1e1a'; g.lineWidth = 1.5; for (const k of [-10, 0, 10]) { g.beginPath(); g.ellipse(lx, ly, Math.abs(k) ? 12 : 1, 26, 0, 0, 7); g.stroke(); }
    rect(g, '#c9a24a', lx - 10, ly - 30, 20, 6); rect(g, '#c9a24a', lx - 10, ly + 24, 20, 6); rect(g, '#c8302a', lx - 2, ly + 30, 4, 18);
  },
  pagoda(g, x, f, o) {
    const tiers = o.big ? 3 : 2; shadow(g, x, f, 190);
    box(g, x, f, 320, 24, 30, '#9a958a', '#b8b2a4');
    let y = f - 24, w = 260;
    for (let t = 0; t < tiers; t++) {
      const hh = t ? 96 : 120; rect(g, '#e8dcc0', x - w / 2 + 14, y - hh, w - 28, hh);
      for (let xx = x - w / 2 + 14; xx <= x + w / 2 - 26; xx += (w - 40) / 4) rect(g, '#a3302a', xx, y - hh, 12, hh);
      g.fillStyle = '#5a3a2a'; for (let xx = x - w / 2 + 38; xx < x + w / 2 - 40; xx += (w - 40) / 4) g.fillRect(xx, y - hh + 20, (w - 40) / 4 - 26, hh - 30);
      rect(g, '#2f5a6a', x - w / 2 + 14, y - hh, w - 28, 10);
      y -= hh; eave(g, x, y + 6, w + 30, 44); y -= 44; w -= 60;
    }
    poly(g, '#363c3b', [x - w / 2 - 10, y + 4, x + w / 2 + 10, y + 4, x, y - 50]); rect(g, '#c9a24a', x - 3, y - 96, 6, 50); for (let i = 0; i < 3; i++) circ(g, '#c9a24a', x, y - 60 - i * 12, 7 - i);
  },
  paifang(g, x, f) {
    shadow(g, x, f, 190, 26);
    for (const px of [-150, -56, 56, 150]) { rect(g, '#9a958a', x + px - 16, f - 22, 32, 22); rect(g, '#a3302a', x + px - 10, f - 250, 20, 230); }
    rect(g, '#2f5a6a', x - 160, f - 220, 320, 22); rect(g, '#c9a24a', x - 160, f - 222, 320, 4); rect(g, '#2f5a6a', x - 66, f - 270, 132, 34); rect(g, '#c9a24a', x - 40, f - 264, 80, 22);
    eave(g, x - 103, f - 236, 110, 30); eave(g, x + 103, f - 236, 110, 30); eave(g, x, f - 270, 170, 40);
  },
  // ── 龍門外環：分層砂岩台地、枯樹、紐澤西護欄 ──
  mesa(g, x, f, o, r) {
    const h = 150 + o.v * 60; shadow(g, x, f, 170);
    poly(g, '#d0b080', [x - 120, f - h, x + 130, f - h, x + 110, f - h - 40, x - 100, f - h - 40]);
    const bands = ['#b0835a', '#c49a6a', '#9c7050', '#b88c5e']; for (let i = 0; i < 4; i++) { const y0 = f - h + i * h / 4, y1 = y0 + h / 4; poly(g, bands[i], [x - 120 - i * 10, y0, x + 130 + i * 8, y0, x + 130 + (i + 1) * 8, y1, x - 120 - (i + 1) * 10, y1]); }
    g.strokeStyle = '#5a402a55'; g.lineWidth = 2; for (let i = 0; i < 7; i++) { const sx = x - 110 + r() * 220; g.beginPath(); g.moveTo(sx, f - h); g.lineTo(sx + (r() - .5) * 12, f - h + 40 + r() * 80); g.stroke(); }
    for (let i = 0; i < 4; i++) circ(g, '#8a7050', x - 140 + r() * 280, f - 4, 6 + r() * 10);
  },
  deadtree(g, x, f, o, r) {
    shadow(g, x, f, 50);
    const br = (x0, y0, a, len, w) => { if (len < 14) return; const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; g.strokeStyle = '#4a3e34'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); br(x1, y1, a - .45 - r() * .3, len * .7, w * .65); br(x1, y1, a + .35 + r() * .3, len * .65, w * .6); };
    br(x, f, -Math.PI / 2 + (r() - .5) * .2, 110, 14);
  },
  barrier(g, x, f) {
    shadow(g, x, f, 80, 14); poly(g, '#a8a8a0', [x - 80, f, x + 80, f, x + 68, f - 30, x + 30, f - 64, x - 30, f - 64, x - 68, f - 30]);
    rect(g, '#c8c8c0', x - 30, f - 70, 60, 8); for (let i = 0; i < 6; i++) poly(g, i % 2 ? '#f0c830' : '#222', [x - 60 + i * 20, f - 40, x - 46 + i * 20, f - 40, x - 34 + i * 20, f - 22, x - 48 + i * 20, f - 22]);
  },
  // ── 烏薩斯：積雪碉堡、生鏽列車車廂、鐵軌 ──
  bunker(g, x, f) {
    shadow(g, x, f, 140); box(g, x, f, 220, 90, 50, '#7a7e80', '#eef3f6');
    rect(g, '#1a1e22', x - 60, f - 64, 120, 14); rect(g, '#5e6264', x - 66, f - 50, 132, 5);
    for (let i = 0; i < 5; i++) { g.fillStyle = '#f4f8fa'; g.beginPath(); g.ellipse(x - 100 + i * 50, f - 140, 34, 10, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = '#8a7a5a'; g.beginPath(); g.ellipse(x - 150 + (i % 3) * 22, f - 12 - Math.floor(i / 3) * 18, 14, 9, 0, 0, 7); g.fill(); }
  },
  traincar(g, x, f, o, r) {
    shadow(g, x, f, 170); box(g, x, f - 26, 320, 130, 40, '#6e3a30', '#e8eef2');
    for (let xx = x - 150; xx < x + 160; xx += 26) rect(g, '#00000020', xx, f - 156, 3, 130);
    rect(g, '#3a2420', x - 40, f - 140, 80, 104); rect(g, '#1e1410', x - 3, f - 140, 6, 104);
    g.fillStyle = '#8a4a2a88'; for (let i = 0; i < 6; i++) g.fillRect(x - 150 + r() * 300, f - 150, 4, 30 + r() * 60);
    for (const wx of [-110, -70, 70, 110]) { circ(g, '#1a1a1a', x + wx, f - 18, 18); circ(g, '#555', x + wx, f - 18, 6); }
    rect(g, '#2a2a2a', x - 160, f - 34, 320, 10);
  },
  rail(g, x, f) { rect(g, '#5a4636', x - 40, f - 10, 80, 10); rect(g, '#8a9296', x - 60, f - 22, 120, 4); rect(g, '#8a9296', x - 60, f - 2, 120, 4); },
  // ── 切城：整合運動旗、沙包路障 ──
  rflag(g, x, f, o, r) {
    shadow(g, x, f, 24); rect(g, '#3a3a3a', x - 3, f - 280, 6, 280);
    g.fillStyle = '#8a1e1e'; g.beginPath(); g.moveTo(x + 3, f - 278); g.lineTo(x + 96, f - 270); g.lineTo(x + 84, f - 248); g.lineTo(x + 100, f - 232); g.lineTo(x + 70, f - 220); g.lineTo(x + 80, f - 206); g.lineTo(x + 3, f - 210); g.fill();
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.moveTo(x + 30, f - 228); g.lineTo(x + 46, f - 262); g.lineTo(x + 62, f - 228); g.closePath(); g.fill(); circ(g, '#8a1e1e', x + 46, f - 240, 5);
  },
  barricade(g, x, f, o, r) {
    shadow(g, x, f, 110, 16);
    for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - row; i++) { g.fillStyle = row % 2 ? '#a48a60' : '#b49a6c'; g.beginPath(); g.ellipse(x - 70 + row * 18 + i * 36, f - 12 - row * 20, 20, 12, 0, 0, 7); g.fill(); }
    circ(g, '#1e1e1e', x + 90, f - 24, 24); circ(g, '#3a3a3a', x + 90, f - 24, 10);
    poly(g, '#6a7074', [x - 100, f - 20, x - 70, f - 100, x - 40, f - 96, x - 64, f - 16]);
  },
  // ── 營地與家園 ──
  hull(g, x, f) {
    shadow(g, x, f, 380, 40);
    poly(g, '#3a4650', [x - 360, f - 20, x + 280, f - 20, x + 370, f - 120, x + 330, f - 200, x - 360, f - 200]);
    rect(g, '#55626c', x - 360, f - 230, 690, 30); poly(g, '#55626c', [x + 330, f - 230, x + 380, f - 230, x + 330, f - 200]);
    rect(g, '#3fb0c8', x - 360, f - 140, 720, 12); rect(g, '#e8eef2', x - 360, f - 124, 700, 6);
    for (let xx = x - 330; xx < x + 300; xx += 80) { rect(g, '#1e2830', xx, f - 186, 34, 22); }
    for (let xx = x - 360; xx < x + 340; xx += 16) rect(g, '#2a3038', xx, f - 254, 3, 24); rect(g, '#2a3038', x - 360, f - 256, 700, 3);
    rect(g, '#2a3038', x - 40, f - 330, 70, 100); rect(g, '#3fb0c8', x - 30, f - 318, 50, 14);
  },
  kitchen(g, x, f) {
    shadow(g, x, f, 100); box(g, x, f, 160, 70, 40, '#7a6a58', '#4a4038'); rect(g, '#2a1a10', x - 30, f - 50, 60, 30); glow(g, x, f - 36, 30, '#ff8a3a88');
    g.fillStyle = '#2a2a2a'; g.beginPath(); g.ellipse(x, f - 120, 46, 16, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x, f - 120, 46, 0, Math.PI); g.fill(); smoke(g, x, f - 150, 8, 3);
  },
  trough(g, x, f) { shadow(g, x, f, 80, 14); box(g, x, f, 150, 40, 24, '#6e5640', '#4a7a8a'); rect(g, '#5a4632', x - 80, f - 40, 8, 40); rect(g, '#5a4632', x + 72, f - 40, 8, 40); },
  pebble(g, x, f, o, r) {
    const wet = o.z === 6; for (let i = 0; i < 3; i++) { const px = x - 20 + r() * 40, py = f - 4 - r() * 10, s = 6 + r() * 8; g.fillStyle = wet ? '#2e363e' : '#8a7c62'; g.beginPath(); g.ellipse(px, py, s, s * .6, 0, 0, 7); g.fill(); g.fillStyle = wet ? '#5a6672' : '#b0a080'; g.beginPath(); g.ellipse(px - s * .25, py - s * .2, s * .45, s * .25, 0, 0, 7); g.fill(); }
  },
  shrub(g, x, f, o, r) {
    shadow(g, x, f, 34, 8); g.strokeStyle = '#6a5a3a'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (r() - .5) * 2.2, l = 18 + r() * 22; g.beginPath(); g.moveTo(x, f); g.lineTo(x + Math.cos(a) * l, f + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 6; i++) circ(g, i % 2 ? '#7a7a48' : '#8e8a52', x - 16 + r() * 32, f - 10 - r() * 22, 6 + r() * 4);
  },
  barrel(g, x, f) { shadow(g, x, f, 30); rect(g, '#6a4a2e', x - 24, f - 70, 48, 70); for (const yy of [f - 60, f - 14]) rect(g, '#2a2a2a', x - 25, yy, 50, 5); g.fillStyle = '#4a3420'; g.beginPath(); g.ellipse(x, f - 70, 24, 8, 0, 0, 7); g.fill(); },
};

// 統一後製：光源左上的明暗、底部環境光遮蔽、材質顆粒與深色描邊（只做一次並快取）
export function finish(c, g, w, h, foot, seed) {
  const img = g.getImageData(0, 0, w, h), d = img.data, mask = new Uint8ClampedArray(w * h); let s = Math.floor(seed * 99991) + 7;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const a = d[i + 3]; if (a < 140) continue; mask[p] = 1;
    s = s * 16807 % 2147483647; const n = (s / 2147483647 - .5) * 14;
    d[i] = Math.max(0, Math.min(255, d[i] + n)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  g.putImageData(img, 0, 0);
  g.save(); g.globalCompositeOperation = 'source-atop';
  let gr = g.createLinearGradient(0, 0, 0, foot); gr.addColorStop(0, 'rgba(255,238,205,.12)'); gr.addColorStop(.65, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(8,12,22,.32)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,244,220,.09)'); gr.addColorStop(.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(8,14,30,.2)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.restore();
  // 描邊：只描實體（不描半透明影子與光暈）
  const sil = document.createElement('canvas'); sil.width = w; sil.height = h; const sg = sil.getContext('2d'), si = sg.createImageData(w, h);
  for (let p = 0; p < mask.length; p++) if (mask[p]) { const i = p * 4; si.data[i] = 22; si.data[i + 1] = 26; si.data[i + 2] = 32; si.data[i + 3] = 210; }
  sg.putImageData(si, 0, 0);
  g.save(); g.globalCompositeOperation = 'destination-over';
  for (const [dx, dy] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5], [-1, -1], [1, 1], [-1, 1], [1, -1]]) g.drawImage(sil, dx, dy);
  g.restore();
}

// 回傳 { canvas, foot, width, hgt }；未定義的種類回傳 null 交給舊繪法
export function drawProp(o) {
  const fn = DRAW[o.k]; if (!fn) return null;
  const [w, h] = o.k === 'pagoda' && o.big ? [520, 640] : SIZE[o.k];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const foot = h - 40; fn(g, w / 2, foot, o, mkRand((Math.floor(o.v * 3) + 1) / 7));
  finish(c, g, w, h, foot, (Math.floor(o.v * 3) + 1) / 7);
  // 實際內容高度（估算用於遮擋淡化）
  return { canvas: c, foot, width: w, hgt: h - 60 };
}
