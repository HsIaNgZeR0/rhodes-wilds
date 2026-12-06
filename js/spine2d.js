import { spriteLayout } from './player-view.js';
// Spine 角色渲染：所有角色畫進同一張離屏 WebGL 圖集，再由 2D 畫布 drawImage 取用各自格子。
export const CELL = 128, SIZE = 1024, COLS = SIZE / CELL, FOOT = 16;

export class SpineAtlas {
  ready() { return this.snapshotPromise || Promise.resolve(); }
  enqueue(work) {
    this.workQueue ||= [];
    const promise = new Promise((resolve, reject) => this.workQueue.push({ work, resolve, reject }));
    this.scheduleWork(); return promise;
  }
  scheduleWork() {
    if (this.workScheduled || !this.workQueue?.length) return;
    this.workScheduled = true;
    const drain = () => {
      this.workScheduled = false; const start = performance.now();
      while (this.workQueue.length && performance.now() - start < 2) {
        const job = this.workQueue.shift(); try { job.resolve(job.work()); } catch (e) { job.reject(e); }
      }
      this.scheduleWork();
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(drain, { timeout: 50 }); else setTimeout(drain, 0);
  }
  // 專用 WebGL 畫布只畫骨架圖集；2D 主畫布直接取圖，不經 Three.js 貼圖上傳。
  constructor() {
    if (!window.spine?.webgl) throw new Error('瀏覽器不支援 WebGL');
    this.canvas = document.createElement('canvas'); this.canvas.width = SIZE; this.canvas.height = CELL;
    this.sheet = document.createElement('canvas'); this.sheet.width = this.sheet.height = CELL;
    this.rectangles = new Map(); this.snapshotPending = false;
    this.ctx = new spine.webgl.ManagedWebGLRenderingContext(this.canvas, { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, stencil: false });
    this.gl = this.ctx.gl; if (!this.gl) throw new Error('無法建立角色圖集');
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
          this.enqueue(() => {
            const bin = new spine.SkeletonBinary(new spine.AtlasAttachmentLoader(am.get(file + '.atlas')));
            const data = bin.readSkeletonData(am.get(file + '.skel'));
            const sk = new spine.Skeleton(data); sk.setToSetupPose(); sk.updateWorldTransform();
            const off = new spine.Vector2(), size = new spine.Vector2(); sk.getBounds(off, size, []);
            const root = sk.findBone('root'), head = sk.findBone('F_Head');
            return { data, w: size.x, h: size.y, cx: off.x + size.x / 2, bottom: off.y, rootX: root?.worldX || 0, rootY: root?.worldY || 0, bodyHeight: head && root ? (head.worldY - root.worldY) * 1.85 : size.y };
          }).then(res, rej);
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
    if (!this.free.length && this.next >= 128) throw new Error('圖集已滿');
    const idx = this.free.length ? this.free.pop() : this.next++;
    let info;
    try { info = await this.load(base, file); } catch (e) { this.free.push(idx); throw e; }
    return this.enqueue(() => {
    const sk = new spine.Skeleton(info.data);
    const st = new spine.AnimationState(new spine.AnimationStateData(info.data));
    st.data.defaultMix = .12;
    const names = info.data.animations.map(a => a.name);
    const find = (...c) => { for (const n of c) { const hit = names.find(x => x === n) || names.find(x => x.startsWith(n)); if (hit) return hit; } return null; };
    const fit = (opt.fit || 250) * .8;
    const layout = spriteLayout(info, fit, opt.anchorRoot, CELL, FOOT), { scale } = layout;
    const slot = { sk, st, idx, scale, face: 1, cur: '', visible: true, names, find, tint: null, ...layout };
    sk.scaleX = sk.scaleY = scale;
    this.slots.push(slot);
    this.drawn = false;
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
    // 座標隨快照一起發布，避免非同步快照期間套到另一個角色的格子。
    slot.rect = () => this.rectangles.get(slot) || { x: 0, y: 0, w: CELL, h: CELL, valid: false };
    slot.foot = layout.foot; slot.cell = CELL;
    slot.play(opt.anim || ['Idle', 'Relax', 'Default']);
    return slot;
    });
  }
  update(dt) { this.elapsed = (this.elapsed || 0) + dt; const shown = this.slots.reduce((n, s) => n + (s.visible && !s.cull ? 1 : 0), 0); if (this.drawn && this.elapsed < (shown <= 30 ? 1 / 61 : 1 / 30)) return; dt = this.elapsed; this.elapsed = 0; this.drawn = true;
    for (const s of this.slots) s.st.update(dt);
    if (this.snapshotPending) return;
    const gl = this.gl, r = this.renderer;
    // 格子身分仍保留 128 格；每張快照只緊密排列畫面內角色。
    const active = this.slots.filter(s => s.visible && !s.cull);
    const height = Math.ceil(active.length / COLS) * CELL || CELL;
    if (this.canvas.height !== height) this.canvas.height = height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // Three.js 預設開啟背面剔除；Spine 翻面後的三角形不能被剔除。
    // 圖集按照骨架插槽順序疊合，不使用 3D 深度測試。
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.CULL_FACE);
    gl.viewport(0, 0, SIZE, height);
    gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const cam = r.camera; cam.position.x = SIZE / 2; cam.position.y = height / 2; cam.viewportWidth = SIZE; cam.viewportHeight = height; cam.update();
    gl.enable(gl.SCISSOR_TEST);
    const rectangles = new Map();
    for (let i = 0; i < active.length; i++) {
      const s = active[i], x0 = (i % COLS) * CELL, y0 = Math.floor(i / COLS) * CELL;
      rectangles.set(s, { x: x0, y: height - y0 - CELL, w: CELL, h: CELL, valid: true });
      gl.scissor(x0, y0, CELL, CELL);
      s.st.apply(s.sk);
      s.sk.scaleX = s.scale * s.face; s.sk.scaleY = s.scale;
      s.sk.x = x0 + CELL / 2 - s.cx * s.scale * s.face;
      s.sk.y = y0 + s.foot - s.bottom * s.scale;
      if (s.tint) s.sk.color.set(...s.tint); else s.sk.color.set(1, 1, 1, 1);
      s.sk.updateWorldTransform();
      r.begin(); r.drawSkeleton(s.sk, true); r.end();
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.flush();
    const publish = sheet => {
      const old = this.sheet; this.sheet = sheet; this.rectangles = rectangles; this.snapshotPending = false;
      old?.close?.();
      this.onFrame?.();
    };
    const fallback = () => {
      this.fallbackSheet ||= document.createElement('canvas');
      const sheet = this.fallbackSheet; sheet.width = SIZE; sheet.height = height;
      sheet.getContext('2d').drawImage(this.canvas, 0, 0); publish(sheet);
    };
    // 不在主執行緒同步等待 GPU 畫布讀回；最多只允許一張快照處理中。
    if (typeof createImageBitmap === 'function' && !this.bitmapUnavailable) {
      this.snapshotPending = true;
      try { this.snapshotPromise = createImageBitmap(this.canvas).then(publish, () => { this.bitmapUnavailable = true; fallback(); }); }
      catch { this.bitmapUnavailable = true; fallback(); this.snapshotPromise = Promise.resolve(); }
    } else fallback();
  }
}
