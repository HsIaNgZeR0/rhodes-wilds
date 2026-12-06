// 3D 繪製：Three.js 地形、低多邊形場景物件、Spine 看板角色、特效，以及 2D 疊加層（血條、傷害數字、名牌）
import * as THREE from '../vendor/three.module.min.js';
import { TILE, ZONES, RAR, MATS, CROPS } from './data.js';
import { W, H, CAMP, BOSSES, WAYPOINTS, PLOTS, groundColor, fbm, hash, zoneIndexAt } from './world.js';
import { CELL, SIZE, SpineAtlas } from './spine.js';

const U = 1 / TILE;                       // 像素 → 世界單位（1 格 = 1）
export const R = {};
let G, renderer, scene, camera, sun, hemi, overlay, octx, atlasTex, VW = 0, VH = 0;
const cam = R.cam = { yaw: Math.PI * .25, pitch: .42, dist: 10, tx: 0, tz: 0, shake: 0 };

// 地形高度（純視覺，碰撞仍為 2D 格子）
export function heightAt(tx, ty) {
  const z = zoneIndexAt(tx, ty);
  const camp = Math.max(0, 1 - Math.hypot(tx - CAMP.x, ty - CAMP.y) / 12);
  const amp = [1, 1, .35, 1.3, .4, .8, .6, 2.2][z] ?? 1;
  return (fbm(tx * .045, ty * .045, 77) - .5) * 2.2 * amp * (1 - camp);
}
R.h = (px, py) => heightAt(px * U, py * U);

// ───────── 初始化 ─────────
R.init = (game) => {
  G = game;
  const glc = document.getElementById('gl');
  renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(1, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x9fb0b8, 26, 62);
  scene.background = new THREE.Color(0x9fb0b8);
  camera = new THREE.PerspectiveCamera(48, 1, .15, 200);
  hemi = new THREE.HemisphereLight(0xdfeeff, 0x4a4030, 1.25); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 90; sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
  scene.add(sun, sun.target);
  overlay = document.getElementById('game'); octx = overlay.getContext('2d');
  G.atlas = new SpineAtlas(renderer, THREE); atlasTex = G.atlas.texture; atlasTex.colorSpace = THREE.SRGBColorSpace;
  R.spriteMat = new THREE.MeshBasicMaterial({ map: atlasTex, alphaTest: .35, side: THREE.DoubleSide, fog: true });
  R.spriteMatT = new THREE.MeshBasicMaterial({ map: atlasTex, alphaTest: .1, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false });
  buildSky(); buildTerrain(); buildObjects();
  addEventListener('resize', resize); resize();
  // 鏡頭操作：點擊畫面鎖定滑鼠後，移動滑鼠自由轉動視角（第三人稱）；Esc 解除。未鎖定時仍可中鍵拖曳、滾輪縮放
  let drag = null;
  R.locked = false;
  document.addEventListener('pointerlockchange', () => { R.locked = document.pointerLockElement === overlay; });
  overlay.addEventListener('mousedown', e => { if (!R.locked && e.button === 0 && !G.ui?.cur && !G.paused) overlay.requestPointerLock?.()?.catch?.(() => { }); });
  addEventListener('mousemove', e => { if (!R.locked) return; cam.yaw -= e.movementX * .0026 * (G.sens || 1); cam.pitch = Math.max(.04, Math.min(1.3, cam.pitch + e.movementY * .0022 * (G.sens || 1))); });
  overlay.addEventListener('mousedown', e => { if (e.button === 1) { drag = { x: e.clientX, y: e.clientY }; e.preventDefault(); } });
  addEventListener('mousemove', e => { if (!drag) return; cam.yaw -= (e.clientX - drag.x) * .006; cam.pitch = Math.max(.04, Math.min(1.3, cam.pitch + (e.clientY - drag.y) * .004)); drag = { x: e.clientX, y: e.clientY }; });
  addEventListener('mouseup', e => { if (e.button === 1) drag = null; });
  overlay.addEventListener('wheel', e => { cam.dist = Math.max(4, Math.min(30, cam.dist * (e.deltaY > 0 ? 1.1 : .9))); e.preventDefault(); }, { passive: false });
};
function resize() { VW = innerWidth; VH = innerHeight; renderer.setSize(VW, VH); camera.aspect = VW / VH; camera.updateProjectionMatrix(); const d = Math.min(2, devicePixelRatio || 1); overlay.width = VW * d; overlay.height = VH * d; overlay.style.width = VW + 'px'; overlay.style.height = VH + 'px'; R.dpr = d; }

// ───────── 地形 ─────────
function grainTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#bbb'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = 150 + Math.random() * 105 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5); }
  for (let i = 0; i < 70; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 6 + Math.random() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(W / 3, H / 3); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function buildTerrain() {
  const w = G.world, S = 2;  // 每格 2 段
  const road = w.road;
  const geo = new THREE.PlaneGeometry(W, H, W * S, H * S); geo.rotateX(-Math.PI / 2); geo.translate(W / 2, 0, H / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const isWater = (x, y) => x >= 0 && y >= 0 && x < W && y < H && w.block[y * W + x] === 2;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vz = pos.getZ(i);
    const tx = Math.min(W - 1, Math.max(0, Math.floor(vx - .01))), ty = Math.min(H - 1, Math.max(0, Math.floor(vz - .01)));
    // 鄰近格平均色，讓區域邊界自然過渡
    let r = 0, g = 0, b = 0, n = 0, wat = 0, rd = 0;
    for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) { const x = Math.min(W - 1, Math.max(0, Math.round(vx) + dx)), y = Math.min(H - 1, Math.max(0, Math.round(vz) + dy)); const c = groundColor(w, x, y); r += c[0]; g += c[1]; b += c[2]; n++; if (isWater(x, y)) wat++; rd = Math.max(rd, road[y * W + x]); }
    r /= n; g /= n; b /= n;
    const z = w.zone[ty * W + tx];
    if (rd > 0) { const rc = [[140, 120, 90], [72, 70, 68], [52, 52, 55], [150, 156, 166], [60, 58, 56], [150, 130, 96], [96, 98, 96], [150, 138, 110]][z] || [72, 70, 68]; const k = Math.min(1, rd * 1.2) * .85; r += (rc[0] - r) * k; g += (rc[1] - g) * k; b += (rc[2] - b) * k; }
    let h = heightAt(vx, vz);
    if (wat) { h -= .55 * wat / 4 + .15; const sc = z === 3 ? [190, 210, 225] : [120, 110, 80]; r = (r + sc[0]) / 2; g = (g + sc[1]) / 2; b = (b + sc[2]) / 2; }
    const sh = .9 + hash(Math.round(vx * 2), Math.round(vz * 2), 3) * .14;
    pos.setY(i, h);
    col[i * 3] = Math.pow(r / 255 * sh, 2.2); col[i * 3 + 1] = Math.pow(g / 255 * sh, 2.2); col[i * 3 + 2] = Math.pow(b / 255 * sh, 2.2);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  { const nr = geo.attributes.normal; for (let i = 0; i < pos.count; i++) { const sl = 1 - nr.getY(i), vx = pos.getX(i), vz = pos.getZ(i), mac = .86 + fbm(vx * .08, vz * .08, 31) * .28, k = Math.max(.62, 1 - sl * 2.4) * mac; col[i * 3] *= k; col[i * 3 + 1] *= k * .98; col[i * 3 + 2] *= k * .95; } geo.attributes.color.needsUpdate = true; }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: grainTexture() });
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; scene.add(mesh); R.terrain = mesh;
  // 水面
  const wq = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isWater(x, y)) wq.push(x, y);
  const wg = new THREE.BufferGeometry(), wp = new Float32Array(wq.length / 2 * 18), wz = new Float32Array(wq.length / 2 * 6);
  for (let i = 0; i < wq.length; i += 2) { const x = wq[i], y = wq[i + 1], k = i / 2 * 18, hy = heightAt(x + .5, y + .5) - .32; const v = [x - .05, hy, y - .05, x + 1.05, hy, y - .05, x - .05, hy, y + 1.05, x + 1.05, hy, y - .05, x + 1.05, hy, y + 1.05, x - .05, hy, y + 1.05]; wp.set(v, k); wz.fill(w.zone[y * W + x] === 3 ? 1 : 0, i / 2 * 6, i / 2 * 6 + 6); }
  wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('ice', new THREE.BufferAttribute(wz, 1)); wg.computeVertexNormals();
  R.waterMat = new THREE.ShaderMaterial({ transparent: true, fog: true, uniforms: { t: { value: 0 }, ...THREE.UniformsLib.fog },
    vertexShader: `attribute float ice; varying float vIce; varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vIce=ice; vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition; #include <fog_vertex> }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n'),
    fragmentShader: `uniform float t; varying float vIce; varying vec3 vW; #include <common> #include <fog_pars_fragment>
      void main(){ float w=sin(vW.x*2.3+t*1.4)*sin(vW.z*1.9-t*1.1)*.5+.5; vec3 c=mix(vec3(.10,.28,.38),vec3(.25,.55,.65),w*.6);
      vec3 ic=mix(vec3(.62,.78,.88),vec3(.9,.96,1.),w*.5); c=mix(c,ic,vIce); float spec=pow(w,8.)*.5*(1.-vIce);
      gl_FragColor=vec4(c+spec,mix(.78,.92,vIce)); #include <colorspace_fragment> #include <fog_fragment> }`.replace(/#include <(\w+)>/g, '\n#include <$1>\n') });
  scene.add(new THREE.Mesh(wg, R.waterMat));
}

// ───────── 美化用幾何：不規則岩塊、分層台地 ─────────
function rockGeo(seed, detail = 1, rough = .28) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + (hash(Math.round(v.x * 9), Math.round(v.y * 9) + seed, Math.round(v.z * 9)) - .5) * rough * 2; p.setXYZ(i, v.x * n, v.y * n * .85, v.z * n); }
  g.computeVertexNormals(); return g;
}
// 台地：多層截頭錐＋頂點色地層條紋（龍門外環的砂岩台地）
function mesaGeo(seed) {
  const g = new THREE.CylinderGeometry(1, 1.25, 1, 11, 5, false), p = g.attributes.position, col = new Float32Array(p.count * 3), v = new THREE.Vector3();
  const bands = [[.62, .47, .34], [.70, .55, .40], [.55, .40, .29], [.74, .60, .44], [.60, .45, .33]];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x), r = Math.hypot(v.x, v.z);
    const j = r > .01 ? 1 + (hash(Math.round(a * 4), Math.round(v.y * 5), seed) - .5) * .22 : 1;
    p.setXYZ(i, v.x * j, v.y, v.z * j);
    const top = v.y > .49 && r < .99, b = top ? [.72, .58, .42] : bands[Math.floor((v.y + .5) * 5 + seed) % 5];
    col.set([Math.pow(b[0], 2.2), Math.pow(b[1], 2.2), Math.pow(b[2], 2.2)], i * 3);
  }
  g.translate(0, .5, 0); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
const ROCKS = [0, 1, 2].map(i => rockGeo(i * 17));
// 天空：漸層＋程序生成的遠山剪影（不受霧影響，幾乎零成本）
function buildSky() {
  R.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(0x6f93b8) }, hor: { value: new THREE.Color(0xc9d2c8) }, mtn: { value: new THREE.Color(0x7d8a8c) }, sunDir: { value: new THREE.Vector3(-.5, .6, -.3).normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: 'uniform vec3 top,hor,mtn,sunDir; varying vec3 vD;\nfloat h1(float x){return fract(sin(x*127.1)*43758.5);}\nfloat n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}\nvoid main(){ float e=vD.y, az=atan(vD.z,vD.x);\n vec3 c=mix(hor,top,smoothstep(0.,.5,e)); float s=max(dot(vD,sunDir),0.); c+=vec3(1.,.85,.6)*(pow(s,32.)*.7+pow(s,4.)*.12);\n float m=.04+n1(az*3.)*.07+n1(az*9.+4.)*.03+n1(az*27.)*.008; float m2=.015+n1(az*5.+9.)*.045+n1(az*17.)*.01;\n if(e<m) c=mix(hor,mtn,.45); if(e<m2) c=mix(hor,mtn,.85);\n gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), R.skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky); R.sky = sky;
}
// ───────── 場景物件（低多邊形，大量使用 InstancedMesh） ─────────
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
R.occ = [];
function inst(geo, mat, list, fn, shadow = true) {
  if (!list.length) return;
  const m = new THREE.InstancedMesh(geo, mat, list.length); const d = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((o, i) => { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); const col = fn(o, d); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (col) m.setColorAt(i, c.set(col)); });
  m.castShadow = shadow; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; scene.add(m); if (shadow) R.occ.push(m); return m;
}
// 一張貼圖對應約一層樓，所有建築共用，避免每棟分別配置貼圖。
function surfaceTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = kind === 'metal' ? '#8d9295' : '#8a8880'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const x = hash(i, 4, 91) * 256, y = hash(i, 8, 62) * 256;
    g.fillStyle = i % 2 ? 'rgba(16,20,23,.09)' : 'rgba(230,223,210,.08)';
    g.fillRect(x, y, 1 + hash(i, 3, 8) * 3, 1 + hash(i, 5, 12) * 4);
  }
  if (kind === 'metal') {
    for (let x = 0; x < 256; x += 16) {
      g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(x, 0, 4, 256);
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 5, 0, 2, 256);
      g.fillStyle = 'rgba(103,57,31,.4)'; g.fillRect(x, 190 + hash(x, 4) * 35, 6, 65);
    }
  } else {
    g.fillStyle = '#575a58'; g.fillRect(0, 248, 256, 8);
    for (let k = 0; k < 3; k++) {
      const x = 18 + k * 82;
      const stain = g.createLinearGradient(0, 65, 0, 240); stain.addColorStop(0, 'rgba(15,22,24,.25)'); stain.addColorStop(1, 'rgba(15,22,24,0)');
      g.fillStyle = stain; g.fillRect(x - 3, 65, 53, 175);
      g.fillStyle = '#444b4b'; g.fillRect(x - 3, 45, 53, 98);
      g.fillStyle = '#18252c'; g.fillRect(x, 48, 47, 91);
      g.fillStyle = '#34434b'; g.fillRect(x + 3, 51, 18, 40);
      g.fillStyle = '#707774'; g.fillRect(x + 22, 48, 3, 91); g.fillRect(x, 92, 47, 3);
      g.fillStyle = '#a6a297'; g.fillRect(x - 5, 140, 57, 5);
      g.strokeStyle = 'rgba(18,24,26,.55)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 43, 145); g.lineTo(x + 50, 164); g.lineTo(x + 42, 181); g.lineTo(x + 55, 205); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function buildObjects() {
  const objs = G.world.objs, by = k => objs.filter(o => o.k === k);
  const P = o => [o.x + .5, heightAt(o.x + .5, o.y + .5), o.y + .5];
  // 闊葉樹
  const trees = by('tree');
  inst(new THREE.CylinderGeometry(.12, .2, 1.4, 6).translate(0, .7, 0), lam(0x6a4a30), trees, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.scale.setScalar((.9 + o.v * .5) * 2.4); });
  const leafGeo = new THREE.IcosahedronGeometry(1, 0);
  const leaf = []; trees.forEach(o => { for (let i = 0; i < 3; i++) leaf.push({ o, i }); });
  const LC = ['#5d8a3a', '#6e9a40', '#4f7a38', '#7f9a3a'];
  inst(leafGeo, lam(0xffffff), leaf, ({ o, i }, d) => { const [x, y, z] = P(o), s = (.9 + o.v * .5) * 2.4; const a = i * 2.1 + o.v * 6; d.position.set(x + Math.cos(a) * .35 * s * (i ? 1 : 0), y + (1.6 + i * .45) * s, z + Math.sin(a) * .35 * s * (i ? 1 : 0)); d.scale.setScalar((1.05 - i * .2) * s); d.rotation.set(o.v * 3, i, 0); return LC[(o.v * 4 + i) % 4 | 0]; });
  // 針葉樹（雪）
  const pines = by('pine');
  inst(new THREE.CylinderGeometry(.1, .16, .8, 5).translate(0, .4, 0), lam(0x4a3526), pines, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.scale.setScalar((.9 + o.v * .5) * 3); });
  const tiers = []; pines.forEach(o => { for (let i = 0; i < 3; i++) tiers.push({ o, i }); });
  inst(new THREE.ConeGeometry(1, 1.4, 7), lam(0x2c5446), tiers, ({ o, i }, d) => { const [x, y, z] = P(o), s = (.9 + o.v * .5) * 3; d.position.set(x, y + (1.2 + i * .75) * s, z); d.scale.set((1.15 - i * .3) * s, s, (1.15 - i * .3) * s); d.rotation.y = o.v * 5 + i; });
  inst(new THREE.ConeGeometry(1, .7, 7), lam(0xf2f7fb), tiers, ({ o, i }, d) => { const [x, y, z] = P(o), s = (.9 + o.v * .5) * 3; d.position.set(x, y + (1.62 + i * .75) * s, z); d.scale.set((.8 - i * .22) * s, s, (.8 - i * .22) * s); d.rotation.y = o.v * 5 + i; }, false);
  // 岩石／冰岩
  [0, 1, 2].forEach(k => inst(ROCKS[k], lam(0xffffff), by('rock').filter(o => (o.v * 30 | 0) % 3 === k), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + .15, z); d.scale.set(.6 + o.v * .35, .45 + o.v * .3, .55 + o.v * .2); d.rotation.set(0, o.v * 9, (o.v - .5) * .3); return ['#8d8478', '#7c7468', '#9a9080'][k]; }));
  inst(ROCKS[1], lam(0xa8cde2, { emissive: 0x3a6a8a, emissiveIntensity: .15 }), by('icerock'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + .3, z); d.scale.set(1 + o.v * .4, 1.1 + o.v * .5, .9); d.rotation.set(o.v, o.v * 9, 0); });
  // 岩壁（區域交界）
  const cliffs = by('cliff');
  const cliffCol = o => ['#7a6a54', '#7a6a54', '#5c5a56', '#9fb4c6', '#4e4a46', '#7a7a62', '#34383c', '#7e7a6a'][o.z] || '#7a6a54';
  [0, 1, 2].forEach(k => inst(ROCKS[k], lam(0xffffff), cliffs.filter(o => (o.v * 30 | 0) % 3 === k), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + 2, z); d.scale.set(1.9 + o.v, 4.2 + o.v * 2.4, 1.4); d.rotation.set(0, o.v * 3, o.v * .3); return cliffCol(o); }));
  inst(new THREE.DodecahedronGeometry(1, 0), lam(0xffffff), cliffs.filter(o => o.z === 3), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + 5.6 + o.v * 2.2, z); d.scale.set(1.6 + o.v, .5, 1); d.rotation.set(0, o.v * 3, 0); return '#f0f5f9'; }, false);
  // 源石結晶（自發光）
  const cr = []; by('crystal').forEach(o => { for (let i = 0; i < 4; i++) cr.push({ o, i }); });
  inst(new THREE.OctahedronGeometry(.4, 0).scale(1, 2.6, 1), lam(0x3a2c3e, { emissive: 0xff5a10, emissiveIntensity: .12 }), cr, ({ o, i }, d) => { const [x, y, z] = P(o); const a = i * 1.7 + o.v * 6; d.position.set(x + Math.cos(a) * .35 * (i ? 1 : 0), y + .6 - i * .1, z + Math.sin(a) * .35 * (i ? 1 : 0)); d.scale.setScalar(i ? .55 + o.v * .3 : 1); d.rotation.set(i ? Math.cos(a) * .4 : 0, a, i ? Math.sin(a) * .4 : 0); });
  R.crystals = by('crystal');
  // 廢墟建築（每棟獨立，牆面窗戶貼圖）
  const facade = surfaceTexture('concrete'), metal = surfaceTexture('metal');
  const bMat = [new THREE.MeshStandardMaterial({ map: facade, roughness: .94, metalness: .04 }), new THREE.MeshLambertMaterial({ color: 0x68665f })];
  // 共用批次的屋簷、樓層腰線與入口階梯，增加尺度線索。
  const floors = by('building').flatMap(o => Array.from({ length: 3 + Math.floor(o.hgt / 40) }, (_, i) => ({ o, h: (i + 1) * 3.2 })));
  inst(new THREE.BoxGeometry(3.04, .12, 3.04), lam(0x73766f), floors, ({ o, h }, d) => { const [x, y, z] = P(o); d.position.set(x, y + h - .12, z); d.rotation.y = (o.v - .5) * .3; });
  inst(new THREE.BoxGeometry(1.1, .15, .45), lam(0x64645e), by('building'), (o, d) => { const [x, y, z] = P(o); const a = (o.v - .5) * .3; d.position.set(x + Math.sin(a) * 1.5, y + .075, z + Math.cos(a) * 1.5); d.rotation.y = a; }, false);
  for (const o of by('building')) {
    const h = 3.2 * (3 + Math.floor(o.hgt / 40)), [x, y, z] = P(o);
    const geo = new THREE.BoxGeometry(2.9, h, 2.9); geo.translate(0, h / 2, 0);
    // 側面貼窗，頂部純色
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * h / 3.2);
    geo.clearGroups(); geo.addGroup(0, 12, 0); geo.addGroup(12, 12, 1); geo.addGroup(24, 12, 0);
    const m = new THREE.Mesh(geo, bMat); m.position.set(x, y - .1, z); m.rotation.y = (o.v - .5) * .3; m.castShadow = m.receiveShadow = true; scene.add(m);
    // 入口約兩公尺高，作為玩家判斷環境尺度的基準。
    const door = new THREE.Mesh(new THREE.PlaneGeometry(.85, 2.05), lam(0x293137)); door.position.set(0, 1.025, 1.456); m.add(door);
    const br = new THREE.Mesh(new THREE.DodecahedronGeometry(.9, 0), lam(0x3c3a38)); br.position.set(x + (o.v - .5) * 2, y + h, z + .6); br.scale.set(1.4, .6, 1); br.castShadow = true; scene.add(br);
  }
  // 廢車、瓦礫、路燈
  inst(new THREE.BoxGeometry(4.2, .75, 1.8).translate(0, .5, 0), lam(0xffffff), by('car'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.set(0, o.v * 6, (o.v - .5) * .2); return o.v < .5 ? '#6a3a2e' : '#3d4954'; });
  inst(new THREE.BoxGeometry(2.2, .6, 1.6).translate(0, 1.15, 0), lam(0x262626), by('car'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.set(0, o.v * 6, (o.v - .5) * .2); });
  const rub = []; by('rubble').forEach(o => { for (let i = 0; i < 5; i++) rub.push({ o, i }); });
  inst(rockGeo(5, 0, .35).scale(.3, .3, .3), lam(0xffffff), rub, ({ o, i }, d) => { const [x, y, z] = P(o); d.position.set(x + (hash(i, 1, o.x) - .5) * 1.2, y + .1, z + (hash(i, 2, o.y) - .5) * 1.2); d.scale.setScalar(.6 + hash(i, 3, o.x) * .9); d.rotation.set(i, i * 2, 0); return ['#77736c', '#5b5852', '#8c877f'][i % 3]; });
  const lamps = by('lamp');
  inst(new THREE.CylinderGeometry(.07, .1, 5.6, 5).translate(0, 2.8, 0), lam(0x2c2e32), lamps, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); });
  inst(new THREE.BoxGeometry(.4, .12, .2), new THREE.MeshBasicMaterial({ color: 0xffd38a }), lamps, (o, d) => { const [x, y, z] = P(o); d.position.set(x + .15, y + 5.6, z); }, false);
  // 地面點綴：草叢、花、雪堆、碎屑
  const grass = by('grass');
  inst(new THREE.ConeGeometry(.08, .45, 3).translate(0, .22, 0), lam(0xffffff), grass.flatMap(o => [0, 1, 2].map(i => ({ o, i }))), ({ o, i }, d) => { const x = o.x + .5 + (i - 1) * .1, z = o.y + .5 + (hash(i, 7, o.x * 10 | 0) - .5) * .2; d.position.set(x, heightAt(x, z), z); d.rotation.set((i - 1) * .35, 0, (i - 1) * .3); d.scale.set(1, .8 + o.v * .6, 1); return o.v > .5 ? '#5f7d36' : '#86a04a'; }, false);
  inst(new THREE.IcosahedronGeometry(.07, 0), lam(0xffffff), by('flower').flatMap(o => [0, 1, 2].map(i => ({ o, i }))), ({ o, i }, d) => { const x = o.x + .5 + (i - 1) * .14, z = o.y + .5 + (i % 2) * .1; d.position.set(x, heightAt(x, z) + .15, z); return ['#ffd75e', '#ff8fb0', '#ffffff'][o.v * 3 | 0]; }, false);
  inst(new THREE.SphereGeometry(.5, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xf4f8fb), by('drift'), (o, d) => { const x = o.x + .5, z = o.y + .5; d.position.set(x, heightAt(x, z) - .05, z); d.scale.set(1 + o.v, .35, .7); d.rotation.y = o.v * 6; }, false);
  inst(new THREE.BoxGeometry(.35, .08, .2), lam(0x3a3836), by('debris'), (o, d) => { const x = o.x + .5, z = o.y + .5; d.position.set(x, heightAt(x, z) + .04, z); d.rotation.y = o.v * 6; }, false);
  // ── 外環：荒原與工業郊區 ──
  const mesas = by('mesa');
  inst(mesaGeo(1), lam(0xffffff, { vertexColors: true }), mesas, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y - .15, z); d.scale.set(1.7 + o.v * .6, 5 + o.v * 5, 1.6 + o.v * .5); d.rotation.y = o.v * 6; });
  inst(mesaGeo(3), lam(0xffffff, { vertexColors: true }), mesas, (o, d) => { const [x, y, z] = P(o); d.position.set(x + .25, y + (5 + o.v * 5) - .3, z - .15); d.scale.set(1.15 + o.v * .3, 2.2 + o.v * 2, 1.1); d.rotation.y = o.v * 4 + 1; });
  inst(new THREE.CylinderGeometry(.08, .14, 1.8, 5).translate(0, .9, 0), lam(0x5a4636), by('deadtree'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.z = (o.v - .5) * .3; d.scale.setScalar(2.4); });
  const br = []; by('deadtree').forEach(o => { for (let i = 0; i < 3; i++) br.push({ o, i }); });
  inst(new THREE.CylinderGeometry(.03, .06, .9, 4).translate(0, .45, 0), lam(0x5a4636), br, ({ o, i }, d) => { const [x, y, z] = P(o); d.position.set(x, y + 2.4 + i * .7, z); d.rotation.set(0, i * 2.1 + o.v * 5, .9 - i * .15); d.scale.setScalar(2.2); });
  inst(new THREE.ConeGeometry(.05, .55, 3).translate(0, .27, 0), lam(0xffffff), by('shrub').flatMap(o => [0, 1, 2, 3, 4].map(i => ({ o, i }))), ({ o, i }, d) => { const a = i * 1.26 + o.v * 6, x = o.x + .5 + Math.cos(a) * .12, z = o.y + .5 + Math.sin(a) * .12; d.position.set(x, heightAt(x, z), z); d.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); d.scale.set(1, .7 + hash(i, o.x, o.y) * .7, 1); return ['#9a8a5a', '#a89664', '#857a4e'][i % 3]; }, false);
  inst(new THREE.DodecahedronGeometry(.12, 0), lam(0x7a7064), by('pebble'), (o, d) => { const x = o.x + .5, z = o.y + .5; d.position.set(x, heightAt(x, z) + .04, z); d.scale.set(1 + o.v, .6, 1); }, false);
  const cont = by('container'), CC = ['#2f6f8f', '#a0442c', '#c08a2a', '#4a6a3a', '#6a6a70'];
  inst(new THREE.BoxGeometry(6, 2.6, 2.4).translate(0, 1.3, 0), new THREE.MeshStandardMaterial({ map: metal, roughness: .83, metalness: .3 }), cont, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.y = Math.round(o.v * 4) * Math.PI / 2 + (o.v - .5) * .2; return CC[o.v * 5 | 0]; });
  inst(new THREE.BoxGeometry(6.02, .06, 2.42), lam(0x343a3c), cont, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + 2.6, z); d.rotation.y = Math.round(o.v * 4) * Math.PI / 2 + (o.v - .5) * .2; }, false);
  inst(new THREE.BoxGeometry(1.4, .55, .35).translate(0, .27, 0), lam(0xb8b4ac), by('barrier'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.y = o.v * 3; });
  // 高架公路：橋墩＋橋面（可從下方穿過）
  const hws = by('hwy');
  const pier = []; hws.forEach(o => [-1, 1].forEach(s => pier.push({ o, s })));
  inst(new THREE.BoxGeometry(.5, 3.6, .5).translate(0, 1.8, 0), lam(0x8a8680), pier, ({ o, s }, d) => { const nx = -Math.sin(o.a), ny = Math.cos(o.a), x = o.x + .5 + nx * 2.4 * s, z = o.y + .5 + ny * 2.4 * s; d.position.set(x, heightAt(x, z), z); });
  inst(new THREE.BoxGeometry(5.4, .45, 6.2), lam(0x7a7772), hws.filter(o => !o.broken), (o, d) => { const x = o.x + .5, z = o.y + .5; d.position.set(x, heightAt(x, z) + 3.8, z); d.rotation.y = -o.a + Math.PI / 2; d.rotation.order = 'YXZ'; });
  inst(new THREE.BoxGeometry(.25, .5, 6.2), lam(0xc0bcb4), hws.filter(o => !o.broken).flatMap(o => [-1, 1].map(s => ({ o, s }))), ({ o, s }, d) => { const nx = Math.cos(o.a), ny = Math.sin(o.a), x = o.x + .5 + nx * 0 , z = o.y + .5; d.position.set(x, heightAt(x, z) + 4.2, z); d.rotation.y = -o.a + Math.PI / 2; d.translateX(s * 2.6); });
  // ── 切城：高樓、路障、整合運動旗幟 ──
  for (const o of by('tower')) {
    const [x, y, z] = P(o), h = o.collapsed ? 6.4 + o.v * 9.6 : Math.round((22 + o.hgt * 2) / 3.2) * 3.2, w = 6.4;
    const geo = new THREE.BoxGeometry(w, h, w); geo.translate(0, h / 2, 0); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h / 3.2);
    geo.clearGroups(); geo.addGroup(0, 12, 0); geo.addGroup(12, 12, 1); geo.addGroup(24, 12, 0);
    const m = new THREE.Mesh(geo, bMat); m.position.set(x, y - .1, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    if (o.collapsed) for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1 + Math.random() * 2, .6 + Math.random(), 1 + Math.random() * 2), lam(0x6a6762)); b.position.set(x + (Math.random() - .5) * 6, y + h + Math.random() * .6, z + (Math.random() - .5) * 6); b.rotation.set(Math.random() * .6, Math.random() * 3, Math.random() * .6); b.castShadow = true; scene.add(b); }
    else { const rb = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.6, 4), lam(0x5a3a2a)); for (let i = 0; i < 5; i++) { const r2 = rb.clone(); r2.position.set(x - 2.5 + i * 1.2, y + h + .7, z + 3); r2.rotation.z = (i - 2) * .15; scene.add(r2); } }
  }
  inst(new THREE.BoxGeometry(1.6, .9, .35).translate(0, .45, 0), lam(0xffffff), by('barricade'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.y = o.v * 3; return '#5a4a3a'; });
  inst(new THREE.BoxGeometry(1.7, .12, .4), lam(0xd8c030), by('barricade'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + .7, z); d.rotation.y = o.v * 3; }, false);
  const flagTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#1c1c1e'; g.fillRect(0, 0, 64, 96); g.strokeStyle = '#c8302a'; g.lineWidth = 7; g.beginPath(); g.moveTo(12, 70); g.lineTo(32, 22); g.lineTo(52, 70); g.stroke(); g.fillStyle = '#c8302a'; g.fillRect(0, 86, 64, 10); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const o of by('rflag')) { const [x, y, z] = P(o); const p = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.6, 5), lam(0x2a2a2a)); p.position.set(x, y + 1.3, z); p.castShadow = true; scene.add(p); const fl = new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.2), new THREE.MeshLambertMaterial({ map: flagTex, side: THREE.DoubleSide })); fl.position.set(x + .42, y + 2, z); fl.rotation.y = o.v * 3; scene.add(fl); }
  inst(new THREE.CylinderGeometry(.25, .25, .7, 8).translate(0, .35, 0), lam(0x3a4a3a), by('barrel'), (o, d) => { const x = o.x + .5, z = o.y + .5; d.position.set(x, heightAt(x, z), z); });
  R.barrels = by('barrel').slice(0, 40);
  // 依既有道路放置磨損標線；不新增阻擋、不逐幀建立物件。
  const marks = [];
  for (let y = 3; y < H - 3; y += 3) for (let x = 3; x < W - 3; x += 3) {
    const i = y * W + x, w = G.world;
    if (w.road[i] > .8 && !w.block[i] && w.zone[i] === 2 && hash(x, y, 83) > .3) {
      const horizontal = w.road[i - 2] > .5 && w.road[i + 2] > .5;
      const vertical = w.road[i - W * 2] > .5 && w.road[i + W * 2] > .5;
      if (horizontal !== vertical) marks.push({ x, y, horizontal });
    }
  }
  inst(new THREE.PlaneGeometry(1.2, .09).rotateX(-Math.PI / 2), lam(0xb3ad8b, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), marks, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + .035, z); d.rotation.y = o.horizontal ? 0 : Math.PI / 2; }, false);
  // ── 凍原：碉堡、鐵路、車廂 ──
  inst(new THREE.CylinderGeometry(1.4, 1.6, 2.1, 8).translate(0, 1.05, 0), lam(0x6a7068), by('bunker'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); });
  inst(new THREE.CylinderGeometry(1.45, 1.45, .25, 8), lam(0xeef3f7), by('bunker'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + 2.15, z); }, false);
  const rails = by('rail');
  inst(new THREE.BoxGeometry(.2, .08, 1.5), lam(0x4a3a2e), rails, (o, d) => { const x = o.x + .5, z = o.y + .5; d.position.set(x, heightAt(x, z) + .05, z); }, false);
  inst(new THREE.BoxGeometry(1.05, .07, .07), lam(0x707478), rails.flatMap(o => [-1, 1].map(s => ({ o, s }))), ({ o, s }, d) => { const x = o.x + .5, z = o.y + .5 + s * .5; d.position.set(x, heightAt(x, z) + .12, z); }, false);
  inst(new THREE.BoxGeometry(8, 3, 2.8).translate(0, 1.7, 0), lam(0xffffff), by('traincar'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.set(0, (o.v - .5) * .4, (o.v - .5) * .25); return o.v > .5 ? '#6a3a2a' : '#3e4a52'; });
  // ═══ 南方四區 ═══
  // 維多利亞：紅磚工廠＋煙囪、蒸汽管線、煤氣燈
  const brickTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#6a3428'; g.fillRect(0, 0, 128, 128); for (let r = 0; r < 16; r++) for (let k = 0; k < 8; k++) { g.fillStyle = ['#7c3e2e', '#8a4634', '#6e3a2c', '#5c3024'][(r * 3 + k * 7) % 4]; g.fillRect(k * 16 + (r % 2) * 8 - 8, r * 8, 15, 7); } for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { const lit = Math.random() > .6; g.fillStyle = lit ? '#f0b060' : '#1e2226'; g.fillRect(10 + k * 40, 14 + r * 40, 22, 26); g.fillStyle = '#3a2a22'; g.fillRect(20 + k * 40, 14 + r * 40, 2, 26); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  for (const o of by('brick')) {
    const [x, y, z] = P(o), h = 4 + o.hgt * 3.2; const g = new THREE.Group(); g.position.set(x, y - .1, z); g.rotation.y = Math.round(o.v * 4) * Math.PI / 2;
    const geo = new THREE.BoxGeometry(5, h, 4.6); geo.translate(0, h / 2, 0); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * h / 4.8);
    geo.clearGroups(); geo.addGroup(0, 12, 0); geo.addGroup(12, 12, 1); geo.addGroup(24, 12, 0);
    const m = new THREE.Mesh(geo, [new THREE.MeshLambertMaterial({ map: brickTex }), lam(0x3a3a3e)]); m.castShadow = m.receiveShadow = true; g.add(m);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0, 3.6, 2, 4, 1).rotateY(Math.PI / 4).scale(1, 1, .92), lam(0x34383e)); roof.position.y = h + 1; roof.castShadow = true; g.add(roof);
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(.4, .55, 9, 8), lam(0x5a3026)); ch.position.set(1.6, h + 4.5, 1); ch.castShadow = true; g.add(ch);
    const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x9aa0a4, transparent: true, opacity: .35, depthWrite: false })); sm.position.set(1.6, h + 10, 1); sm.scale.setScalar(5); g.add(sm); (R.smokes ||= []).push(sm);
    scene.add(g); R.occ.push(m);
  }
  const pipes = by('pipe');
  inst(new THREE.CylinderGeometry(.22, .22, 3, 10).rotateZ(Math.PI / 2), lam(0x6a6258), pipes, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + .9, z); d.rotation.y = o.a ? Math.PI / 2 : 0; });
  inst(new THREE.CylinderGeometry(.3, .3, .2, 10).rotateZ(Math.PI / 2), lam(0x8a6a3a), pipes.flatMap(o => [-1, 1].map(s => ({ o, s }))), ({ o, s }, d) => { const [x, y, z] = P(o); d.position.set(x, y + .9, z); d.rotation.y = o.a ? Math.PI / 2 : 0; d.translateX(s * 1.2); }, false);
  inst(new THREE.BoxGeometry(.15, .9, .15).translate(0, .45, 0), lam(0x3a3a3a), pipes.flatMap(o => [-1, 1].map(s => ({ o, s }))), ({ o, s }, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.y = o.a ? Math.PI / 2 : 0; d.translateX(s * 1); }, false);
  const gl2 = by('gaslamp');
  inst(new THREE.CylinderGeometry(.06, .1, 3.6, 6).translate(0, 1.8, 0), lam(0x1e2226), gl2, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); });
  inst(new THREE.OctahedronGeometry(.18, 0).scale(1, 1.4, 1), new THREE.MeshBasicMaterial({ color: 0xffc070 }), gl2, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + 3.75, z); }, false);
  // 卡西米爾：條紋營帳、競技旗、乾草堆、木柵
  const pav = by('pavilion'), PC = ['#c83a3a', '#2f5fae', '#d8a030', '#3a8a5a'];
  inst(new THREE.CylinderGeometry(1.4, 1.4, 2.2, 12, 1, true).translate(0, 1.1, 0), lam(0xffffff, { side: THREE.DoubleSide }), pav, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); return '#efe6d2'; });
  inst(new THREE.ConeGeometry(1.6, 1.8, 12).translate(0, 3.1, 0), lam(0xffffff), pav, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); return PC[o.v * 4 | 0]; });
  inst(new THREE.ConeGeometry(.12, .6, 4).translate(0, 4.3, 0), lam(0xd8b040), pav, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); }, false);
  const kb = by('kbanner');
  inst(new THREE.CylinderGeometry(.05, .06, 4.5, 5).translate(0, 2.25, 0), lam(0x5a4632), kb, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); });
  inst(new THREE.PlaneGeometry(.9, 1.8).translate(.47, 3.4, 0), lam(0xffffff, { side: THREE.DoubleSide }), kb, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.y = o.v * 6; return PC[o.v * 4 | 0]; }, false);
  inst(new THREE.CylinderGeometry(.6, .75, .8, 9).translate(0, .4, 0), lam(0xd8c070), by('hay'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.z = Math.PI / 2 * (o.v > .5 ? 1 : 0); d.position.y += o.v > .5 ? .35 : 0; });
  const kf = by('kfence');
  inst(new THREE.BoxGeometry(1, .1, .07), lam(0x8a6a44), kf.flatMap(o => [0, 1].map(i => ({ o, i }))), ({ o, i }, d) => { const [x, y, z] = P(o); d.position.set(x, y + .35 + i * .3, z); d.rotation.y = o.a ? Math.PI / 2 : 0; });
  inst(new THREE.BoxGeometry(.12, .85, .12).translate(0, .42, 0), lam(0x6a4e30), kf, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); }, false);
  // 伊比利亞：海嗣增生（自發光）、黑礁、沉船、漁屋、燈塔
  const cor = []; by('coral').forEach(o => { for (let i = 0; i < 6; i++) cor.push({ o, i }); });
  inst(new THREE.ConeGeometry(.16, 1.4, 6).translate(0, .7, 0), lam(0x1e3a44, { emissive: 0x2ad6c0, emissiveIntensity: .35 }), cor, ({ o, i }, d) => { const [x, y, z] = P(o), a = i * 1.05 + o.v * 6, rr = i ? .25 + hash(i, o.x, 3) * .3 : 0; d.position.set(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr); d.rotation.set(Math.sin(a) * .35, 0, -Math.cos(a) * .35); d.scale.set(1, .6 + hash(i, o.y, 5) * .9, 1); return i % 2 ? '#6a4a8a' : '#2a6a74'; });
  inst(rockGeo(31, 1, .3), lam(0x2c3034), by('blackrock'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + .2, z); d.scale.set(.9 + o.v * .6, .7 + o.v * .5, .8); d.rotation.y = o.v * 7; });
  inst(new THREE.CylinderGeometry(2.2, 1.6, 9, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, .7, 1), lam(0x4a3a2e, { side: THREE.DoubleSide }), by('wreck'), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + .2, z); d.rotation.set(0, o.v * 6, .4); });
  for (const o of by('hut')) { const [x, y, z] = P(o); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = o.v * 6; const w = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 2.6).translate(0, 1.3, 0), lam(0xb8b0a0)); w.castShadow = true; g.add(w); const dr = new THREE.Mesh(new THREE.PlaneGeometry(.9, 2), lam(0x3a2e24)); dr.position.set(0, 1, 1.31); g.add(dr); const rf = new THREE.Mesh(new THREE.CylinderGeometry(0, 2.3, 1.4, 4).rotateY(Math.PI / 4).scale(1.05, 1, .9), lam(0x2a4a6a)); rf.position.y = 3.3; g.add(rf); scene.add(g); }
  for (const o of by('lighthouse')) { const [x, y, z] = P(o); const g = new THREE.Group(); g.position.set(x, y, z); [0, 1, 2, 3].forEach(i => { const s = new THREE.Mesh(new THREE.CylinderGeometry(1.9 - i * .2, 2.1 - i * .2, 4.2, 14).translate(0, 2.1 + i * 4.2, 0), lam(i % 2 ? 0xb83a30 : 0xeeeae2)); s.castShadow = true; g.add(s); }); const lt = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.8, 10), new THREE.MeshBasicMaterial({ color: 0xffe6a0 })); lt.position.y = 17.7; g.add(lt); const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.6, 10), lam(0x2a2e34)); cap.position.y = 19.4; g.add(cap); const beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe6a0, blending: THREE.AdditiveBlending, transparent: true, opacity: .8, depthWrite: false })); beam.position.y = 17.7; beam.scale.setScalar(9); g.add(beam); scene.add(g); }
  // 大炎：喀斯特石柱、松樹、燈籠、樓閣
  const ks = by('karst');
  [0, 1, 2].forEach(k => inst(ROCKS[k], lam(0xffffff), ks.filter(o => (o.v * 30 | 0) % 3 === k), (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + 7 + o.v * 9, z); d.scale.set(1.5 + o.v * .5, 8 + o.v * 9, 1.4 + o.v * .4); d.rotation.y = o.v * 7; return ['#8a8a7a', '#7a7c6e', '#969282'][k]; }));
  inst(rockGeo(41, 1, .35).scale(1, .35, 1), lam(0x5a7a44), ks, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + 14.6 + o.v * 17.6, z); d.scale.set(1.5 + o.v * .4, 1.2, 1.4); }, false);
  const yp = by('ypine');
  inst(new THREE.CylinderGeometry(.1, .18, 2, 5).translate(0, 1, 0), lam(0x4a3426), yp, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); d.rotation.z = (o.v - .5) * .4; d.scale.setScalar(3.4); });
  const ypl = []; yp.forEach(o => { for (let i = 0; i < 3; i++) ypl.push({ o, i }); });
  inst(new THREE.CylinderGeometry(1, 1.1, .35, 7), lam(0xffffff), ypl, ({ o, i }, d) => { const [x, y, z] = P(o), a = i * 2.2 + o.v * 5; d.position.set(x + Math.cos(a) * 1.6 * (i ? 1 : 0) + (o.v - .5) * 1.3, y + 5.8 + i * 1.5, z + Math.sin(a) * 1.6 * (i ? 1 : 0)); d.scale.set((.9 - i * .18) * 3, 2.4, (.7 - i * .12) * 3); return ['#2f5a3a', '#3a6a40', '#2a4e34'][i]; });
  const lns = by('lantern');
  inst(new THREE.CylinderGeometry(.06, .08, 3.2, 5).translate(0, 1.6, 0), lam(0x3a2418), lns, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y, z); });
  inst(new THREE.SphereGeometry(.3, 8, 6).scale(1, 1.25, 1), new THREE.MeshBasicMaterial({ color: 0xff4a2a }), lns, (o, d) => { const [x, y, z] = P(o); d.position.set(x, y + 3.2, z); }, false);
  for (const o of by('pagoda')) { const [x, y, z] = P(o); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = o.v * 6; const K = o.big ? 1.5 : 1, n = o.big ? 5 : 3; g.scale.setScalar(K); for (let i = 0; i < n; i++) { const s = 2.4 - i * .3, fy = .6 + i * 3.4; const b = new THREE.Mesh(new THREE.BoxGeometry(s * 1.4, 2.8, s * 1.4).translate(0, fy + 1.4, 0), lam(0x8a2a22)); b.castShadow = true; g.add(b); const dr = new THREE.Mesh(new THREE.PlaneGeometry(.9, 2), lam(0x3a1a14)); dr.position.set(0, fy + 1, s * .7 + .01); g.add(dr); const rf = new THREE.Mesh(new THREE.CylinderGeometry(s * .55, s * 1.3, .7, 4, 1).rotateY(Math.PI / 4).translate(0, fy + 3.1, 0), lam(0x2e3a34)); rf.castShadow = true; g.add(rf); } const tip = new THREE.Mesh(new THREE.ConeGeometry(.2, 1.6, 6), lam(0xd8b040)); tip.position.y = .6 + n * 3.4 + .6; g.add(tip); const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, .6, 4.4), lam(0x9a968a)); base.position.y = .3; g.add(base); scene.add(g); R.occ.push(g.children[0]); }  // 營地：帳篷、補給箱、營火、旗幟
  for (const o of objs.filter(o => (o.z === 0 || o.op) && ['tent', 'crates', 'fire', 'banner'].includes(o.k))) {
    const [x, y, z] = P(o); const g = new THREE.Group(); g.position.set(x, y, z);
    if (o.k === 'tent') { const t = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.8, 4), lam(0xd8d4c8)); t.position.y = .9; t.rotation.y = Math.PI / 4; t.castShadow = true; g.add(t); const s = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, .06), lam(0x1e88c8)); s.position.set(0, .9, 1.06); g.add(s); }
    if (o.k === 'crates') [[0, 0, 0, .8], [.85, 0, .2, .7], [.3, .8, .1, .65]].forEach(([dx, dy, dz, s]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), lam(0x4a5560)); b.position.set(dx - .4, dy + s / 2, dz); b.rotation.y = dx; b.castShadow = true; g.add(b); });
    if (o.k === 'fire') { for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .8, 5), lam(0x4a3a2a)); l.rotation.set(Math.PI / 2, i * 1.25, 0); l.position.y = .08; g.add(l); } const f = new THREE.PointLight(0xff9a40, 18, 9, 1.6); f.position.y = .9; g.add(f); R.fireLight = f; R.firePos = [x, y, z]; }
    if (o.k === 'banner') { const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3.4, 6), lam(0x2b2e34)); p.position.y = 1.7; p.castShadow = true; g.add(p); const c = document.createElement('canvas'); c.width = 64; c.height = 96; const cx = c.getContext('2d'); cx.fillStyle = '#1b1d22'; cx.fillRect(0, 0, 64, 96); cx.fillStyle = '#e8eef4'; cx.beginPath(); cx.moveTo(32, 18); cx.lineTo(50, 48); cx.lineTo(32, 78); cx.lineTo(14, 48); cx.fill(); cx.fillStyle = '#1b1d22'; cx.beginPath(); cx.moveTo(32, 34); cx.lineTo(41, 48); cx.lineTo(32, 62); cx.lineTo(23, 48); cx.fill(); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const fl = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.35), new THREE.MeshLambertMaterial({ map: tx, side: THREE.DoubleSide })); fl.position.set(.47, 2.6, 0); g.add(fl); R.flag = fl; }
    scene.add(g);
  }
  // 羅德島登陸艦船體（營地北側）、家園圍籬、炊事台、飼料槽、農田
  for (const o of by('hull')) {
    const [x, y, z] = P(o); const g = new THREE.Group(); g.position.set(x, y, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(11.5, 3.2, 3), lam(0x3a3f46)); body.position.y = 1.6; body.castShadow = body.receiveShadow = true; g.add(body);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(11, .4, 2.6), lam(0x585e66)); deck.position.y = 3.4; g.add(deck);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(11.6, .25, 3.05), new THREE.MeshBasicMaterial({ color: 0x1e88c8 })); stripe.position.y = 2.2; g.add(stripe);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 1.8), lam(0x4a5058)); tower.position.set(2.5, 4.7, 0); tower.castShadow = true; g.add(tower);
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.42, .35, 1.6), new THREE.MeshBasicMaterial({ color: 0x9fd8ff })); win.position.set(2.5, 5.1, 0); g.add(win);
    scene.add(g);
  }
  const fences = by('fence');
  inst(new THREE.BoxGeometry(.12, .9, .12).translate(0, .45, 0), lam(0x8a6a48), fences, (o, d) => { const x = o.x + .5, z = o.y + .5; d.position.set(x, heightAt(x, z), z); });
  inst(new THREE.BoxGeometry(1, .1, .06), lam(0xa07a52), fences.flatMap(o => [0, 1].map(i => ({ o, i }))), ({ o, i }, d) => { const x = o.x + .5, z = o.y + .5; d.position.set(x, heightAt(x, z) + .35 + i * .3, z); d.rotation.y = o.a ? Math.PI / 2 : 0; }, false);
  for (const o of by('kitchen')) { const [x, y, z] = P(o); const g = new THREE.Group(); g.position.set(x, y, z); const t = new THREE.Mesh(new THREE.BoxGeometry(1.3, .8, .8), lam(0x6a5440)); t.position.y = .4; t.castShadow = true; g.add(t); const pot = new THREE.Mesh(new THREE.CylinderGeometry(.32, .26, .38, 10), lam(0x2a2c30)); pot.position.set(-.2, 1, 0); g.add(pot); const steam = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: .35, depthWrite: false })); steam.position.set(-.2, 1.5, 0); steam.scale.setScalar(.8); g.add(steam); R.steam = steam; scene.add(g); }
  for (const o of by('trough')) { const [x, y, z] = P(o); const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, .4, .6), lam(0x7a5a3a)); m.position.set(x, y + .2, z); m.castShadow = true; scene.add(m); const hay = new THREE.Mesh(new THREE.BoxGeometry(1.2, .1, .45), lam(0xd8c070)); hay.position.set(x, y + .42, z); scene.add(hay); }
  inst(new THREE.BoxGeometry(.92, .14, .92), lam(0x5a3e28), PLOTS, (p, d) => { const x = p.x + .5, z = p.y + .5; d.position.set(x, heightAt(x, z) + .05, z); }, false);
  // 補給箱
  R.chestMeshes = G.world.chests.map(c => { const x = c.x + .5, z = c.y + .5, y = heightAt(x, z); const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = hash(c.x, c.y, 5) * 6;
    const box = new THREE.Mesh(new THREE.BoxGeometry(.9, .55, .6), lam(c.rare ? 0x3a3060 : 0x4a5560)); box.position.y = .28; box.castShadow = true; g.add(box);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(.92, .18, .62), lam(c.rare ? 0x5a4a90 : 0x5e6c78)); lid.position.y = .62; g.add(lid);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(.94, .08, .64), new THREE.MeshBasicMaterial({ color: c.rare ? 0xffb52e : 0x7fd4ff })); trim.position.y = .5; g.add(trim);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c.rare ? 0xffb52e : 0x7fd4ff, blending: THREE.AdditiveBlending, transparent: true, opacity: .5, depthWrite: false })); glow.position.y = .8; glow.scale.setScalar(1.6); g.add(glow);
    g.userData = { lid, glow }; scene.add(g); return g; });
  // 傳送信標
  R.beacons = WAYPOINTS.map(w => {
    const x = w.x + .5, z = w.y + .5, y = heightAt(x, z); const g = new THREE.Group(); g.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.1, .25, 8), lam(0x3a4048)); base.position.y = .12; base.receiveShadow = true; g.add(base);
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(.14, .28, 2.2, 4), lam(0x2b2f36)); pil.position.y = 1.3; pil.castShadow = true; g.add(pil);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.32, 0), new THREE.MeshBasicMaterial({ color: 0x7fd4ff })); gem.position.y = 2.8; g.add(gem);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.35, 40), new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .27; g.add(ring);
    let safe = null; if (w.outpost) { safe = new THREE.Mesh(new THREE.RingGeometry(7.75, 8, 96), new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: .45, side: THREE.DoubleSide, depthWrite: false })); safe.rotation.x = -Math.PI / 2; safe.position.y = .35; safe.visible = false; g.add(safe); }
    scene.add(g); return { w, gem, ring, safe, x, y, z };
  });
  // 首領場地標記
  BOSSES.forEach(b => { const m = new THREE.Mesh(new THREE.RingGeometry(6.3, 6.6, 64), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: .35, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(b.x + .5, heightAt(b.x + .5, b.y + .5) + .6, b.y + .5); scene.add(m); });
}

// ───────── 共用貼圖 ─────────
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const shadowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: .45, depthWrite: false });
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const addMat = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

// ───────── Spine 看板 ─────────
function boardFor(slot) {
  const COLS = SIZE / CELL, col = slot.idx % COLS, row = Math.floor(slot.idx / COLS);
  // 每格視為一公尺；一般人形約 1.5～1.8 公尺。圖集提高解析度不放大角色。
  const unit = U / 1.5, s = CELL * unit, geo = new THREE.PlaneGeometry(s, s); geo.translate(0, s / 2 - slot.foot * unit, 0);
  const uv = geo.attributes.uv, u0 = col / COLS, v0 = row / COLS, d = 1 / COLS;
  const inset = .5 / SIZE;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + inset + uv.getX(i) * (d - inset * 2), v0 + inset + uv.getY(i) * (d - inset * 2));
  const m = new THREE.Mesh(geo, R.spriteMat); m.renderOrder = 2; scene.add(m); return m;
}
const boards = new Map(), frus = new THREE.Frustum(), cullS = new THREE.Sphere(new THREE.Vector3(), 2.6), projM = new THREE.Matrix4();
function syncBoard(key, slot, x, y, z, visible, alpha = 1) {
  let b = boards.get(key);
  if (!slot) { if (b) { scene.remove(b.m); b.m.geometry.dispose(); boards.delete(key); } return; }
  if (!b || b.slot !== slot) { if (b) { scene.remove(b.m); b.m.geometry.dispose(); } b = { slot, m: boardFor(slot) }; boards.set(key, b); }
  // 畫面外或太遠的角色不畫 Spine（省下大部分圖集繪製）
  cullS.center.set(x, y + 1.2, z); const on = visible && (x - cam.tx) ** 2 + (z - cam.tz) ** 2 < 2500 && frus.intersectsSphere(cullS); slot.cull = !on;
  // 垂直看板只繞水平軸轉向；仰俯鏡頭不再把腳底旋進地面。
  b.m.position.set(x, y + .015, z); b.m.rotation.set(0, cam.yaw, 0); b.m.visible = on;
  if (key[0] !== 'p' && camera.position.distanceToSquared(cullS.center) < 12) alpha = .4; // 太靠近鏡頭的角色半透明，避免擋住畫面
  b.m.material = alpha < .98 ? R.spriteMatT : R.spriteMat; b.seen = frame;
}
const shadows = new Map();
function syncShadow(key, x, y, z, r) { let s = shadows.get(key); if (!s) { s = new THREE.Mesh(shadowGeo, shadowMat); s.renderOrder = 1; scene.add(s); shadows.set(key, s); } s.position.set(x, y + .04, z); s.scale.setScalar(r); s.seen = frame; }
// 依鏡頭方向決定 Spine 左右翻面
const faceOf = ang => { const sx = Math.cos(ang) * Math.cos(cam.yaw) - Math.sin(ang) * Math.sin(cam.yaw); return sx >= 0 ? 1 : -1; };
R.faceOf = faceOf;

// ───────── 特效 ─────────
const fxObjs = new Map();
function makeFx(f) {
  const g = new THREE.Group(); const c = new THREE.Color(f.c || '#ffffff');
  if (f.k === 'slash') { const m = new THREE.Mesh(new THREE.RingGeometry(f.R * U * .55, f.R * U, 24, 1, -f.arc / 2, f.arc), addMat(c, .9)); m.rotation.x = -Math.PI / 2; g.add(m); g.rotation.y = -f.a; g.userData.m = m; }
  else if (f.k === 'ring') { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48), addMat(c, .9)); m.rotation.x = -Math.PI / 2; g.add(m); g.userData.m = m; }
  else if (f.k === 'pop' || f.k === 'after') { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: f.k === 'after' ? 0x7fd4ff : c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); g.add(s); g.userData.m = s; }
  else if (f.k === 'cut') { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .12), addMat(0xff5a4a)); m.rotation.set(-Math.PI / 2, 0, f.a); g.add(m); const m2 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .04), addMat(0xffffff)); m2.rotation.copy(m.rotation); m2.position.y = .01; g.add(m2); g.userData.m = m; g.userData.m2 = m2; }
  else if (f.k === 'sword') { const m = new THREE.Mesh(new THREE.BoxGeometry(.06, 1.2, .06), addMat(0xc79bff)); g.add(m); g.userData.m = m; }
  else if (f.k === 'bolt') { const pts = []; const a = new THREE.Vector3(f.x1 * U, R.h(f.x1, f.y1) + 1, f.y1 * U), b = new THREE.Vector3(f.x2 * U, R.h(f.x2, f.y2) + 1, f.y2 * U); for (let i = 0; i <= 6; i++) { const p = a.clone().lerp(b, i / 6); if (i && i < 6) p.add(new THREE.Vector3((Math.random() - .5) * .5, (Math.random() - .5) * .5, (Math.random() - .5) * .5)); pts.push(p); } const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending })); g.add(l); g.userData.m = l; g.userData.abs = 1; }
  else if (f.k === 'levelup') { for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(.7 - i * .15, .8 - i * .15, 40), addMat(i % 2 ? 0xffd35a : 0x7fd4ff)); m.rotation.x = -Math.PI / 2; g.add(m); } const cyl = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 4, 20, 1, true), addMat(0xffd35a, .25)); cyl.position.y = 2; g.add(cyl); }
  scene.add(g); return g;
}
function updFx(f, g) {
  const k = Math.max(0, f.t / f.d), x = (f.x ?? 0) * U, z = (f.y ?? 0) * U, y = f.k === 'bolt' ? 0 : R.h(f.x ?? 0, f.y ?? 0);
  if (!g.userData.abs) g.position.set(x, y, z);
  const m = g.userData.m; const fade = 1 - k;
  if (f.k === 'slash') { g.position.y = y + .9; m.material.opacity = fade; m.scale.setScalar(.8 + k * .3); }
  else if (f.k === 'ring') { g.position.y = y + .08; const s = f.R * U * (.3 + k * .7); m.scale.setScalar(s); m.material.opacity = fade; }
  else if (f.k === 'pop') { g.position.set(x, f.y0 ?? y + 1, z); m.scale.setScalar(.5 + k * 1.2); m.material.opacity = fade; }
  else if (f.k === 'after') { g.position.y = y + .9; m.scale.set(.8, 1.8, 1); m.material.opacity = fade * .5; }
  else if (f.k === 'cut') { g.position.y = y + .8; m.material.opacity = fade; g.userData.m2.material.opacity = fade; }
  else if (f.k === 'sword') { if (k < 0 || f.t < 0) { g.visible = false; return; } g.visible = true; g.position.y = y + 4 * (1 - Math.min(1, k * 2.2)) + .6; m.material.opacity = 1 - Math.max(0, k - .5) * 2; }
  else if (f.k === 'bolt') { m.material.opacity = fade; }
  else if (f.k === 'levelup') { g.children.forEach((c, i) => { if (i < 3) { c.position.y = k * 2 * (i + 1) * .5; c.material.opacity = fade; } else c.material.opacity = fade * .3; }); }
}
// 投射物、預警、掉落物
const projObjs = new Map(), teleObjs = new Map(), dropObjs = new Map();
const iconTex = new Map();
function texOf(src) { let t = iconTex.get(src); if (!t) { t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.SRGBColorSpace; iconTex.set(src, t); } return t; }

// ───────── 主繪製 ─────────
let frame = 0, lastT = 0; R.shadowEvery = 2; const occRay = new THREE.Raycaster(), occO = new THREE.Vector3(), occV = new THREE.Vector3();
R.render = () => {
  frame++;
  const P = G.P, t = G.t, dt = Math.min(.05, t - lastT); lastT = t;
  // 鏡頭
  if (G.keys.z) cam.yaw += 1.8 * (dt || .016); if (G.keys.x) cam.yaw -= 1.8 * (dt || .016);
  const px = P.x * U, pz = P.y * U, ph = R.h(P.x, P.y);
  cam.tx += (px - cam.tx) * .15; cam.tz += (pz - cam.tz) * .15; cam.th = (cam.th ?? ph) + (ph - (cam.th ?? ph)) * .1;
  const sx = cam.shake ? (Math.random() - .5) * cam.shake * .02 : 0, sy = cam.shake ? (Math.random() - .5) * cam.shake * .02 : 0; cam.shake *= .86; if (cam.shake < .3) cam.shake = 0;
  // 防遮擋：從角色往鏡頭打射線，撞到岩石／建築就把鏡頭拉近（每 3 幀檢查一次）
  const lookY = cam.th + 1.0 + (1 - Math.min(1, cam.pitch)) * .45, dirV = occV.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
  if (frame % 3 === 0) { occRay.set(occO.set(cam.tx, lookY, cam.tz), dirV); occRay.far = cam.dist; const h = occRay.intersectObjects(R.occ, false)[0]; cam.want = h ? Math.max(2.2, h.distance - .6) : cam.dist; }
  cam.cur = Math.min(cam.want ?? cam.dist, (cam.cur ?? cam.dist) + (cam.want < (cam.cur ?? 0) ? 99 : dt * 8));
  const dd = Math.min(cam.dist, cam.cur);
  camera.position.set(cam.tx + dirV.x * dd + sx, lookY + dirV.y * dd - .4 * dd / cam.dist + sy, cam.tz + dirV.z * dd);
  { const gy = R.h(camera.position.x / U, camera.position.z / U) + .6; if (camera.position.y < gy) camera.position.y = gy; }
  camera.lookAt(cam.tx, lookY, cam.tz);
  camera.updateMatrixWorld(); frus.setFromProjectionMatrix(projM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (frame % R.shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
  sun.position.set(cam.tx - 14, cam.th + 30, cam.tz - 8); sun.target.position.set(cam.tx, cam.th, cam.tz);
  // 區域氛圍
  const z = G.zone, fogC = [0xa8b8a0, 0xa9b59a, 0x6e6560, 0xc8d6e2, 0x8a8e88, 0xb8c8a8, 0x6a7a84, 0xc0c4b0][z], fogN = [30, 30, 20, 18, 12, 32, 18, 24][z], fogF = [70, 70, 52, 50, 40, 78, 50, 64][z];
  scene.fog.color.lerp(new THREE.Color(fogC), .04); scene.background = null; if (R.skyMat) { const u = R.skyMat.uniforms; u.hor.value.copy(scene.fog.color); u.top.value.lerp(new THREE.Color([0x6f93b8, 0x7f9fc0, 0x5d5a5e, 0x9fb8d0, 0x6a6e70, 0x6a9ad0, 0x3e5a70, 0x7aa0c0][z]), .04); u.mtn.value.lerp(new THREE.Color([0x7d8a8c, 0x8a7a66, 0x4a4648, 0xb8c8d6, 0x55524e, 0x7a8a6a, 0x2e3c44, 0x5a6a5a][z]), .04); R.sky.position.copy(camera.position); } scene.fog.near += (fogN - scene.fog.near) * .04; scene.fog.far += (fogF - scene.fog.far) * .04;
  sun.color.lerp(new THREE.Color([0xfff0d8, 0xfff0d8, 0xffc8a0, 0xe8f2ff, 0xd8d0c0, 0xfff4d8, 0xc8d8e8, 0xffe8c8][z]), .04); if (R.smokes) for (const sm of R.smokes) { sm.material.opacity = .25 + Math.sin(t * .8 + sm.position.x) * .1; }
  R.waterMat.uniforms.t.value = t;
  if (R.fireLight) R.fireLight.intensity = 16 + Math.sin(t * 13) * 3 + Math.sin(t * 7.3) * 2;
  if (R.flag) R.flag.rotation.y = Math.sin(t * 1.7) * .25;
  for (const b of R.beacons) { const on = G.S.wp[b.w.id]; b.gem.position.y = 2.8 + Math.sin(t * 2) * .15; b.gem.rotation.y = t; b.gem.material.color.set(on ? 0x7fd4ff : 0x888888); b.ring.material.color.set(on ? 0x7fd4ff : 0x666666); b.ring.scale.setScalar(1 + Math.sin(t * 2) * .05); if (b.safe) b.safe.visible = !!on; }
  // Spine 圖集上傳（約 30fps）
  
  // 玩家
  const pa = P.iframe > 0 && !P.dead && P.dodgeT <= 0 ? .55 : 1;
  if (P.walk) P.walk.face = P.battle.face = faceOf(P.ang ?? 0);
  syncBoard('p_b', P.battle, px, ph, pz, P.battle?.visible !== false && !P.walk?.visible, pa);
  syncBoard('p_w', P.walk, px, ph, pz, !!P.walk?.visible, pa);
  syncShadow('p', px, ph, pz, 1.3);
  // 敵人
  for (const e of G.enemies) {
    const x = e.x * U, zz = e.y * U, y = R.h(e.x, e.y);
    if (e.sk) e.sk.face = faceOf(e.ang ?? 0) * (e.E.flip ? -1 : 1);
    syncBoard(e, e.sk, x, y, zz, !e.gone, e.dead ? .5 : 1);
    syncShadow(e, x, y, zz, e.r * U * 2.6 * (e.dead ? Math.max(0, 1 - e.deadT) : 1));
  }
  for (const n of G.npcs || []) { const x = n.x * U, zz = n.y * U, y = R.h(n.x, n.y); if (n.sk) n.sk.face = faceOf(Math.atan2(P.y - n.y, P.x - n.x)); syncBoard(n, n.sk, x, y, zz, true); syncShadow(n, x, y, zz, 1.1); }
  // 家園：作物生長、補給箱開關、獸欄寵物
  R.crops ||= PLOTS.map(p => { const g = new THREE.Group(); const x = p.x + .5, z = p.y + .5; g.position.set(x, heightAt(x, z) + .1, z); scene.add(g); return { g, key: '' }; });
  PLOTS.forEach((p, i) => {
    const st = G.S.plots?.[i], cr = R.crops[i]; const prog = st ? Math.min(1, (Date.now() - st.t0) / 1000 / CROPS[st.crop].grow) : 0;
    const stage = !st ? 'none' : prog >= 1 ? 'ripe' : prog > .5 ? 'mid' : 'sprout'; const key = (st?.crop || '') + stage;
    if (cr.key !== key) {
      cr.key = key; cr.g.clear();
      if (st) {
        const C = CROPS[st.crop], s = stage === 'sprout' ? .45 : stage === 'mid' ? .8 : 1;
        for (let k = 0; k < 4; k++) { const l = new THREE.Mesh(new THREE.ConeGeometry(.07, .55 * s, 4).translate(0, .27 * s, 0), lam(stage === 'ripe' ? 0x6a8a3a : 0x7aa84a)); l.position.set((k % 2 - .5) * .35, 0, (Math.floor(k / 2) - .5) * .35); l.rotation.z = (k - 1.5) * .15; cr.g.add(l); }
        if (stage === 'ripe') { for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.1, 0), lam(C.c, { emissive: C.c, emissiveIntensity: .15 })); b.position.set((k % 2 - .5) * .35, .5, (Math.floor(k / 2) - .5) * .35); cr.g.add(b); } const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(G.ui.iconId(st.crop)), depthWrite: false })); sp.scale.setScalar(.5); sp.position.y = 1.1; cr.g.add(sp); cr.sp = sp; } else cr.sp = null;
      }
    }
    if (cr.sp) cr.sp.position.y = 1.1 + Math.sin(t * 3 + i) * .06;
  });
  R.chestMeshes.forEach((m, i) => { const open = G.chestOpen?.(i); m.userData.lid.rotation.x = open ? -1.1 : 0; m.userData.lid.position.set(0, open ? .75 : .62, open ? -.25 : 0); m.userData.glow.visible = !open; if (!open) m.userData.glow.material.opacity = .35 + Math.sin(t * 2.5 + i) * .15; });
  if (R.steam) { R.steam.position.y = 1.5 + (t * .5 % 1) * .5; R.steam.material.opacity = .35 * (1 - t * .5 % 1); }
  for (const pe of G.petEnts || []) { const x = pe.x * U, zz = pe.y * U, y = R.h(pe.x, pe.y); if (pe.sk) pe.sk.face = faceOf(pe.ang || 0); syncBoard(pe, pe.sk, x, y, zz, true); syncShadow(pe, x, y, zz, 1); }  for (const [k, b] of boards) if (b.seen !== frame) { scene.remove(b.m); b.m.geometry.dispose(); boards.delete(k); }
  for (const [k, s] of shadows) if (s.seen !== frame) { scene.remove(s); shadows.delete(k); }
  // 精英／首領腳下光環
  R.rings ||= new Map();
  for (const e of G.enemies) if ((e.elite || e.boss) && !e.dead) { let r = R.rings.get(e); if (!r) { r = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 36), addMat(e.boss ? 0xff4a3a : 0xffb030, .8)); r.rotation.x = -Math.PI / 2; scene.add(r); R.rings.set(e, r); } r.position.set(e.x * U, R.h(e.x, e.y) + .06, e.y * U); r.scale.setScalar(e.r * U * 1.9); r.seen = frame; }
  for (const [k, r] of R.rings) if (r.seen !== frame) { scene.remove(r); R.rings.delete(k); }
  // 投射物
  for (const p of G.projs) { let s = projObjs.get(p); if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: p.c, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(s); projObjs.set(p, s); } s.position.set(p.x * U, R.h(p.x, p.y + 50) + 1.05, (p.y + 50) * U); s.scale.setScalar(p.r * U * 5); s.seen = frame; }
  for (const [k, s] of projObjs) if (s.seen !== frame) { scene.remove(s); s.material.dispose(); projObjs.delete(k); }
  // 預警圈
  for (const tl of G.tele) { let o = teleObjs.get(tl); if (!o) { o = new THREE.Group(); const c = new THREE.Color(`rgb(${tl.c})`); const edge = new THREE.Mesh(new THREE.RingGeometry(.95, 1, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, depthWrite: false })); const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .3, depthWrite: false })); const bg = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .12, depthWrite: false })); [edge, fill, bg].forEach(m => { m.rotation.x = -Math.PI / 2; o.add(m); }); o.userData.fill = fill; scene.add(o); teleObjs.set(tl, o); } o.position.set(tl.x * U, R.h(tl.x, tl.y) + .1, tl.y * U); o.scale.setScalar(tl.R * U); o.userData.fill.scale.setScalar(Math.min(1, tl.t / tl.d)); o.seen = frame; }
  for (const [k, o] of teleObjs) if (o.seen !== frame) { scene.remove(o); teleObjs.delete(k); }
  // 特效
  for (const f of G.fx) { let g = fxObjs.get(f); if (!g) { g = makeFx(f); fxObjs.set(f, g); } updFx(f, g); g.seen = frame; }
  for (const [k, g] of fxObjs) if (g.seen !== frame) { scene.remove(g); g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); fxObjs.delete(k); }
  // 掉落物
  for (const d of G.drops) {
    let o = dropObjs.get(d);
    if (!o) {
      o = new THREE.Group();
      if (d.gold) { for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .05, 10), lam(0xffcf3a, { emissive: 0x6a4a00 })); c.position.set(i * .12 - .12, .03 + i * .05, (i % 2) * .1); c.rotation.z = i * .3; o.add(c); } }
      else {
        const rar = d.item ? d.item.rar : (MATS[d.stack]?.r ?? 1), col = RAR[rar].c;
        const src = d.item ? G.ui.iconOf(G.base(d.item), d.item) : G.ui.iconId(d.stack);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texOf(src), depthWrite: true, alphaTest: .2 })); sp.scale.setScalar(.6); sp.position.y = .45; o.add(sp); o.userData.sp = sp;
        if (d.item && rar >= 2) { const beam = new THREE.Mesh(new THREE.CylinderGeometry(.09, .2, 4.5, 8, 1, true), addMat(col, .45)); beam.position.y = 2.25; o.add(beam); o.userData.beam = beam; }
        const ring = new THREE.Mesh(new THREE.RingGeometry(.28, .34, 24), addMat(col, .8)); ring.rotation.x = -Math.PI / 2; ring.position.y = .03; o.add(ring);
      }
      scene.add(o); dropObjs.set(d, o);
    }
    o.position.set(d.x * U, R.h(d.x, d.y) - d.z * U * .6, d.y * U); if (o.userData.sp) o.userData.sp.position.y = .45 + Math.sin(t * 3 + d.x) * .06; if (o.userData.beam) o.userData.beam.material.opacity = .35 + Math.sin(t * 3) * .1; o.seen = frame;
  }
  for (const [k, o] of dropObjs) if (o.seen !== frame) { scene.remove(o); o.traverse(c => { c.geometry?.dispose(); if (c.material && c.material.map !== undefined && !iconTex.has?.(c.material.map)) c.material.dispose?.(); }); dropObjs.delete(k); }
  renderer.render(scene, camera);
  drawOverlay();
};

// ───────── 座標轉換 ─────────
const v3 = new THREE.Vector3();
R.project = (px, py, hgt = 0) => { v3.set(px * U, R.h(px, py) + hgt, py * U).project(camera); return [(v3.x + 1) / 2 * VW, (1 - v3.y) / 2 * VH, v3.z < 1]; };
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
R.mouseWorld = (mx, my) => {
  // 鎖定視角時：瞄準點＝角色正前方（鏡頭朝向）
  if (R.locked) { const P = G.P, a = R.camAxes(); return { x: P.x + a.fx * 420, y: P.y + a.fy * 420 }; }
  ndc.set(mx / VW * 2 - 1, -(my / VH) * 2 + 1); ray.setFromCamera(ndc, camera);
  const hits = R.terrain ? ray.intersectObject(R.terrain, false) : [];
  if (hits.length) return { x: hits[0].point.x / U, y: hits[0].point.z / U };
  const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(cam.th || 0)), out = new THREE.Vector3(); ray.ray.intersectPlane(pl, out); return { x: out.x / U, y: out.z / U };
};
// 鏡頭相對方向：前方與右方（世界 x,y）
R.camAxes = () => ({ fx: -Math.sin(cam.yaw), fy: -Math.cos(cam.yaw), rx: Math.cos(cam.yaw), ry: -Math.sin(cam.yaw) });

// ───────── 2D 疊加層 ─────────
const weather = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: .5 + Math.random(), o: Math.random() }));
function drawOverlay() {
  const c = octx, P = G.P, t = G.t; c.setTransform(R.dpr, 0, 0, R.dpr, 0, 0); c.clearRect(0, 0, VW, VH);
  c.textAlign = 'center';
  // 敵人血條與名牌
  for (const e of G.enemies) {
    if (e.dead || e.boss || !(e.hp < e.maxHp || e.elite || e.aggro)) continue;
    const hh = e.E.fit * (e.elite ? 1.18 : 1) * .8 * 1.45 * U + .3;
    const [x, y, ok] = R.project(e.x, e.y, hh); if (!ok || x < -50 || x > VW + 50 || y < -20 || y > VH + 20) continue;
    const w = e.elite ? 80 : 56;
    c.fillStyle = 'rgba(0,0,0,.65)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 7);
    c.fillStyle = e.elite ? '#ffb030' : '#e8483a'; c.fillRect(x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 5);
    c.font = '700 12px "Noto Sans TC",sans-serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.8)';
    const label = `Lv${e.lv} ${e.elite ? `【${e.affix}】` : ''}${e.E.name}`; c.strokeText(label, x, y - 5); c.fillStyle = e.elite ? '#ffd35a' : '#f0f0f0'; c.fillText(label, x, y - 5);
    if (e.stun > 0) { c.fillStyle = '#ffe680'; for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; c.beginPath(); c.arc(x + Math.cos(a) * 18, y - 22 + Math.sin(a) * 5, 3, 0, 7); c.fill(); } }
    if (e.state === 'wind') { c.fillStyle = '#ff4a3a'; c.font = '900 20px sans-serif'; c.fillText('!', x, y - 22); }
  }
  // NPC 名牌
  for (const n of G.npcs || []) {
    const [x, y, ok] = R.project(n.x, n.y, 2.6); if (!ok) continue; const near = Math.hypot(n.x - P.x, n.y - P.y) < 110;
    c.font = '700 13px "Noto Sans TC",sans-serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(n.name, x, y); c.fillStyle = '#7fd4ff'; c.fillText(n.name, x, y);
    c.font = '500 11px "Noto Sans TC",sans-serif'; c.strokeText(n.role, x, y + 15); c.fillStyle = '#c9d3dc'; c.fillText(n.role, x, y + 15);
    if (near) { c.fillStyle = 'rgba(0,0,0,.7)'; c.beginPath(); c.roundRect(x - 38, y - 40, 76, 24, 6); c.fill(); c.fillStyle = '#ffd35a'; c.font = '700 13px "Noto Sans TC",sans-serif'; c.fillText('〔F〕對話', x, y - 23); }
    if (n.id === 'angel' && G.S.bounties.some(b => b.have >= b.n)) { c.fillStyle = '#5fe08a'; c.font = '900 26px sans-serif'; c.fillText('!', x, y - 48 + Math.sin(t * 4) * 4); }
  }
  // 信標名稱
  for (const b of R.beacons) { const [x, y, ok] = R.project((b.w.x + .5) * TILE, (b.w.y + .5) * TILE, 3.5); if (!ok || x < -80 || x > VW + 80 || y < -20 || y > VH) continue; c.font = '700 12px "Noto Sans TC",sans-serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.8)'; c.strokeText(b.w.name, x, y); c.fillStyle = G.S.wp[b.w.id] ? '#7fd4ff' : '#aaa'; c.fillText(b.w.name, x, y); }
  // 掉落裝備名稱
  for (const d of G.drops) { if (!d.item) continue; const [x, y, ok] = R.project(d.x, d.y, 1.1); if (!ok || x < -80 || x > VW + 80 || y < -20 || y > VH + 20) continue; const col = RAR[d.item.rar].c; c.font = '700 12px "Noto Sans TC",sans-serif'; const tw = c.measureText(d.item.name).width + 12; c.fillStyle = 'rgba(10,12,16,.8)'; c.fillRect(x - tw / 2, y - 13, tw, 18); c.strokeStyle = col; c.lineWidth = 1; c.strokeRect(x - tw / 2, y - 13, tw, 18); c.fillStyle = col; c.fillText(d.item.name, x, y); }
  // 傷害數字
  for (const tx of G.texts) { const k = tx.t / (tx.label ? 1.4 : .9); const [x, y0, ok] = R.project(tx.x, tx.y + (tx.label ? 0 : 0), tx.label ? 2.6 : 1.7); if (!ok) continue; const y = y0 - k * 50; c.globalAlpha = 1 - Math.max(0, k - .6) / .4; c.font = `900 ${tx.label ? 22 : tx.big ? 30 : 20}px "Noto Sans TC", sans-serif`; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(tx.v, x, y); c.fillStyle = tx.c; c.fillText(tx.v, x, y); }
  c.globalAlpha = 1;
  // 天氣
  const z = G.zone;
  if (z === 3) { c.fillStyle = 'rgba(255,255,255,.85)'; for (const w of weather) { const x = ((w.x * VW + t * 30 * w.s + Math.sin(t + w.o * 6) * 20) % VW + VW) % VW, y = ((w.y * VH + t * 70 * w.s) % VH); c.beginPath(); c.arc(x, y, 1.5 * w.s + .5, 0, 7); c.fill(); } }
  else if (z === 2) { c.fillStyle = 'rgba(255,150,80,.6)'; for (const w of weather.slice(0, 60)) { const x = ((w.x * VW + Math.sin(t * .7 + w.o * 9) * 40) % VW), y = VH - ((w.y * VH + t * 26 * w.s) % VH); c.fillRect(x, y, 2, 2); } }
  const vg = c.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .4, VW / 2, VH / 2, Math.max(VW, VH) * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)'); c.fillStyle = vg; c.fillRect(0, 0, VW, VH);
  if (P.hurtT > 0) { c.fillStyle = `rgba(200,20,20,${P.hurtT * .45})`; c.fillRect(0, 0, VW, VH); }
  if (P.hp / G.st.maxHp < .25 && !P.dead) { const a = .18 + Math.sin(t * 6) * .08; const g2 = c.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .3, VW / 2, VH / 2, Math.max(VW, VH) * .7); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, `rgba(180,0,0,${a})`); c.fillStyle = g2; c.fillRect(0, 0, VW, VH); }
  // 準星
  if (!G.ui?.blocking) { const m = R.locked ? { x: VW / 2, y: VH / 2 } : G.mouse; c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 1.5; c.beginPath(); c.arc(m.x, m.y, 9, 0, 7); c.moveTo(m.x - 15, m.y); c.lineTo(m.x - 5, m.y); c.moveTo(m.x + 5, m.y); c.lineTo(m.x + 15, m.y); c.stroke(); }
}
