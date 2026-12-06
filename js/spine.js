// Spine 角色渲染：所有角色畫進同一張離屏 WebGL 圖集，再由 2D 畫布 drawImage 取用各自格子。
export const CELL = 384, SIZE = 3072, COLS = SIZE / CELL, FOOT = 45;

export class SpineAtlas {
  // three：Three.js 的 WebGLRenderer。Spine 直接畫進同一個 GL 環境的渲染目標，省掉每幀「畫布→CPU→貼圖」的大量複製（舊版卡頓主因）
  constructor(three, THREE) {
    if (!window.spine?.webgl) throw new Error('瀏覽器不支援 WebGL');
    this.three = three;
    this.canvas = three.domElement;
    const gl = three.getContext();
    this.gl = gl;
    this.rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    this.texture = this.rt.texture;
    this.ctx = new spine.webgl.ManagedWebGLRenderingContext(gl);
    this.renderer = new spine.webgl.SceneRenderer(this.canvas, this.ctx, true);
    this.cache = new Map(); this.slots = []; this.free = []; this.next = 0;
  }
  load(base, file) {
    const key = base + file;
    if (this.cache.has(key)) return this.cache.get(key);
    const p = new Promise((res, rej) => {
      const am = new spine.webgl.AssetManager(this.ctx, base);
      am.loadBinary(file + '.skel'); am.loadTextureAtlas(file + '.atlas');
      const t0 = performance.now();
      const wait = () => {
        if (am.isLoadingComplete()) {
          try {
            const bin = new spine.SkeletonBinary(new spine.AtlasAttachmentLoader(am.get(file + '.atlas')));
            const data = bin.readSkeletonData(am.get(file + '.skel'));
            const sk = new spine.Skeleton(data); sk.setToSetupPose(); sk.updateWorldTransform();
            const off = new spine.Vector2(), size = new spine.Vector2(); sk.getBounds(off, size, []);
            res({ data, w: size.x, h: size.y, cx: off.x + size.x / 2, bottom: off.y });
          } catch (e) { rej(e); }
        } else if (am.hasErrors() || performance.now() - t0 > 45000) rej(new Error('模型載入失敗 ' + file));
        else setTimeout(wait, 30);
      };
      wait();
    });
    this.cache.set(key, p);
    return p;
  }
  // 建立實例：height 為角色在畫面上的像素高
  async create(base, file, opt = {}) {
    if (!this.free.length && this.next >= COLS * COLS) throw new Error('圖集已滿');
    const idx = this.free.length ? this.free.pop() : this.next++;
    let info;
    try { info = await this.load(base, file); } catch (e) { this.free.push(idx); throw e; }
    const sk = new spine.Skeleton(info.data);
    const st = new spine.AnimationState(new spine.AnimationStateData(info.data));
    st.data.defaultMix = .12;
    const names = info.data.animations.map(a => a.name);
    const find = (...c) => { for (const n of c) { const hit = names.find(x => x === n) || names.find(x => x.startsWith(n)); if (hit) return hit; } return null; };
    const fit = (opt.fit || 250) * 1.2;
    const scale = Math.min(fit / Math.max(60, info.h), (CELL - 20) / Math.max(60, info.w));
    const slot = { sk, st, idx, scale, face: 1, cur: '', visible: true, names, find, tint: null, cx: info.cx, bottom: info.bottom };
    sk.scaleX = sk.scaleY = scale;
    this.slots.push(slot);
    slot.play = (name, loop = true, speed = 1, then) => {
      const n = find(...[].concat(name)); if (!n) return 0;
      if (slot.cur === n && loop) { const e = st.getCurrent(0); if (e) e.timeScale = speed; return 0; }
      slot.cur = n;
      const e = st.setAnimation(0, n, loop); e.timeScale = speed;
      if (!loop && then) { const t = find(...[].concat(then)); if (t) { st.addAnimation(0, t, true, 0); } slot.cur = n + '#'; }
      return info.data.findAnimation(n).duration / speed;
    };
    slot.dur = name => { const n = find(...[].concat(name)); return n ? info.data.findAnimation(n).duration : 0; };
    // 死亡、遠離與切換幹員可能重複回收，格子只能歸還一次。
    slot.dispose = () => { const i = this.slots.indexOf(slot); if (i < 0) return; this.slots.splice(i, 1); this.free.push(idx); };
    slot.rect = () => ({ x: (idx % COLS) * CELL, y: SIZE - (Math.floor(idx / COLS) + 1) * CELL, w: CELL, h: CELL });
    slot.foot = FOOT; slot.cell = CELL;
    slot.play(opt.anim || ['Idle', 'Relax', 'Default']);
    return slot;
  }
  update(dt) { this.elapsed = (this.elapsed || 0) + dt; if (this.drawn && this.elapsed < 1 / 30) return; dt = this.elapsed; this.elapsed = 0; this.drawn = true;
    const gl = this.gl, r = this.renderer, T = this.three;
    T.setRenderTarget(this.rt); const fb = T.properties.get(this.rt).__webglFramebuffer;
    T.resetState(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    // Three.js 預設開啟背面剔除；Spine 翻面後的三角形不能被剔除。
    // 圖集按照骨架插槽順序疊合，不使用 3D 深度測試。
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.viewport(0, 0, SIZE, SIZE);
    gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const cam = r.camera; cam.position.x = SIZE / 2; cam.position.y = SIZE / 2; cam.viewportWidth = SIZE; cam.viewportHeight = SIZE; cam.update();
    gl.enable(gl.SCISSOR_TEST);
    for (const s of this.slots) {
      s.st.update(dt);
      if (!s.visible || s.cull) continue;
      const x0 = (s.idx % COLS) * CELL, y0 = Math.floor(s.idx / COLS) * CELL;
      gl.scissor(x0, y0, CELL, CELL);
      s.st.apply(s.sk);
      s.sk.scaleX = s.scale * s.face; s.sk.scaleY = s.scale;
      s.sk.x = x0 + CELL / 2 - s.cx * s.scale * s.face;
      s.sk.y = y0 + FOOT - s.bottom * s.scale;
      if (s.tint) s.sk.color.set(...s.tint); else s.sk.color.set(1, 1, 1, 1);
      s.sk.updateWorldTransform();
      r.begin(); r.drawSkeleton(s.sk, true); r.end();
    }
    gl.disable(gl.SCISSOR_TEST);
    T.resetState(); T.setRenderTarget(null);
  }
}
