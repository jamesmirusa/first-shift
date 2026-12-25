// The opening film. Frames were rendered from a 3D scene made for this site; scrolling moves
// the camera. A shader blends neighbouring frames and grades them like a colorist would:
// slope, offset and power per act, then halation, grain and vignette. The marks on the filmed
// contract are live: they follow the paper with camera tracking data and take their colors
// from the same check that runs further down the page.
const VERT = "#version 300 es\nin vec2 p;out vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0,1);}";
const FRAG = `#version 300 es
precision highp float;in vec2 v;out vec4 o;
uniform sampler2D A,B;uniform float mixv,time,grain,bloom,fade;uniform vec2 scale,shift,res;uniform vec3 slope,offs,power;uniform float sat;
float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
vec3 tx(vec2 u,float l){return mix(textureLod(A,u,l).rgb,textureLod(B,u,l).rgb,mixv);}
void main(){vec2 u=(v-.5)*scale+.5+shift;u.y=1.-u.y;vec2 c=u-.5;float d=dot(c,c);
 vec3 k=vec3(tx(u+c*d*.004,0.).r,tx(u,0.).g,tx(u-c*d*.004,0.).b);
 vec3 g=tx(u,4.)*.5+tx(u,5.5)*.5;float y=dot(g,vec3(.2126,.7152,.0722));k+=g*vec3(1.12,.92,.78)*smoothstep(.42,.95,y)*bloom;
 k=pow(max(k*slope+offs,0.),power);float l=dot(k,vec3(.2126,.7152,.0722));k=mix(vec3(l),k,sat);
 float m=max(k.r,max(k.g,k.b));if(m>.78){float q=.78+.22*(1.-exp(-(m-.78)/.22));k=mix(k*q/m,vec3(q),smoothstep(.95,1.7,m)*.7);}
 float vg=smoothstep(1.25,.25,length((v-.5)*vec2(res.x/res.y,1.)*vec2(.9,1.15)));k*=mix(.62,1.,vg);
 k+=(h(v*res*.5+fract(time)*61.)-.5)*grain*(1.-l*.6);k=mix(k,vec3(1.,.93,.86),fade);o=vec4(k,1.);}`;

const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const at = (keys, x) => { // piecewise eased interpolation over [position, value]
  let i = 0; while (i < keys.length - 2 && x > keys[i + 1][0]) i += 1;
  const [x0, a] = keys[i], [x1, b] = keys[i + 1]; const t = ease(Math.min(1, Math.max(0, (x - x0) / (x1 - x0))));
  return Array.isArray(a) ? a.map((n, k) => lerp(n, b[k], t)) : lerp(a, b, t);
};
const FRAMES = [[0, 0], [0.1, 3], [0.4, 32], [0.6, 33.6], [0.8, 68], [1, 95]];
const GRADE = {
  slope: [[0, [1.02, 1.0, 1.02]], [0.4, [1.04, 1.02, 1.0]], [0.72, [1.22, 1.27, 1.32]], [1, [1.3, 1.17, 1.1]]],
  offs: [[0, [-0.012, -0.006, 0.006]], [0.4, [-0.01, -0.006, 0]], [0.72, [-0.016, -0.004, 0.01]], [1, [0.01, 0.002, -0.004]]],
  power: [[0, [1.1, 1.07, 1.02]], [0.4, [1.06, 1.05, 1.04]], [0.72, [1.02, 0.97, 0.93]], [1, [0.98, 1.0, 1.02]]],
  sat: [[0, 1.08], [0.4, 0.96], [0.72, 1.12], [1, 1.16]],
};

export class Film {
  constructor(root) {
    this.root = root; this.stage = root.querySelector(".stage"); this.canvas = root.querySelector("canvas"); this.svg = root.querySelector(".tracked");
    this.chapters = [...root.querySelectorAll("[data-in]")]; this.clock = root.querySelector("#shift-clock"); this.rail = root.querySelector(".film-rail i");
    this.still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.p = 0; this.target = 0; this.pointer = [0, 0]; this.drift = [0, 0]; this.blobs = new Map(); this.bitmaps = new Map(); this.levels = {}; this.settle = 1;
    this.pickSet();
  }

  pickSet() { this.tall = innerWidth / innerHeight < 0.8; this.set = this.tall ? "tall" : "wide"; this.step = this.tall ? 2 : 1; this.size = this.tall ? [496, 880] : [1280, 720]; }

  async start() {
    this.initGl();
    if (this.still) this.root.classList.add("is-still");
    addEventListener("resize", () => this.resize());
    addEventListener("scroll", () => this.read(), { passive: true });
    addEventListener("pointermove", (e) => { this.pointer = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5]; }, { passive: true });
    new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.loop(); }).observe(this.stage);
    this.resize(); this.read(); this.p = this.target;
    fetch(`film/track-${this.set}.json`).then((r) => r.json()).then((t) => { this.track = t; this.dirty = true; }).catch(() => {});
    await this.load(0); this.dirty = true; this.root.classList.add("is-ready");
    if (this.still) { this.draw(0); return; }
    const last = 95, order = [];
    for (const s of [16, 8, 4, 2, 1]) if (s >= this.step) for (let f = 0; f <= last; f += s) if (!order.includes(f)) order.push(f);
    order.push(last);
    const worker = async () => { while (order.length) await this.load(order.shift()); };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }

  async load(f) {
    if (this.blobs.has(f)) return;
    try { const r = await fetch(`film/${this.set}/${String(f).padStart(3, "0")}.webp`); if (r.ok) { this.blobs.set(f, await r.blob()); this.dirty = true; } } catch { /* the nearest loaded frame is shown */ }
  }

  initGl() {
    const gl = this.canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) { this.flat = this.canvas.getContext("2d"); return; }
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram(); gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.info(gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = new Proxy({}, { get: (o, n) => (n in o ? o[n] : (o[n] = gl.getUniformLocation(prog, n))) });
    this.tex = [0, 1].map((i) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return { t, f: -1 }; });
    gl.uniform1i(this.u.A, 0); gl.uniform1i(this.u.B, 1); this.gl = gl;
  }

  resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight, dpr = Math.min(devicePixelRatio || 1, 1.5, 1600 / w);
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    const over = 1.05, [iw, ih] = this.size, k = Math.max(w / iw, h / ih) * over; this.cover = [w, h, iw * k, ih * k];
    this.read(); this.dirty = true;
  }

  read() { const box = this.root.getBoundingClientRect(); const len = box.height - innerHeight; this.target = this.still || len <= 0 ? 0 : Math.min(1, Math.max(0, -box.top / len)); }

  loop() {
    if (this.running) return; this.running = true; let last = performance.now(), tick = 0;
    const run = (now) => {
      if (!this.visible) { this.running = false; return; }
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const before = this.p; this.p += (this.target - this.p) * (1 - Math.exp(-dt * 7)); if (Math.abs(this.target - this.p) < 0.0002) this.p = this.target;
      const settle = 1 - Math.min(1, Math.abs(this.p - before) / Math.max(dt, 0.001) / 0.03); this.settle += (settle - this.settle) * (1 - Math.exp(-dt * 9));
      for (const i of [0, 1]) this.drift[i] += (this.pointer[i] - this.drift[i]) * (1 - Math.exp(-dt * 2.5));
      tick += dt; const moving = this.p !== before || Math.abs(this.pointer[0] - this.drift[0]) > 0.002;
      if (!this.still && (moving || this.dirty || tick > 0.084)) { tick = 0; this.dirty = false; this.draw(now / 1000); }
      if (this.still) { this.running = false; return; }
      requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }

  nearest(f, dir) { for (let i = f; i >= 0 && i <= 95; i += dir) if (this.blobs.has(i)) return i; return null; }

  async decode(f) {
    if (f === null || this.bitmaps.has(f)) return; this.bitmaps.set(f, null);
    const bitmap = await createImageBitmap(this.blobs.get(f)); this.bitmaps.set(f, bitmap); this.dirty = true;
    if (this.bitmaps.size > 14) for (const [k, b] of this.bitmaps) if (b && Math.abs(k - this.frame) > 7 && k !== this.shownA && k !== this.shownB) { b.close(); this.bitmaps.delete(k); }
  }

  draw(time) {
    const f = this.frame = at(FRAMES, this.p); let a = this.nearest(Math.floor(f), -1), b = this.nearest(Math.min(95, Math.floor(f) + 1), 1); if (a === null) a = b; if (b === null) b = a; if (a === null) { this.overlay(f, 0, 0); return; }
    const dir = this.target >= this.p ? 1 : -1; for (const n of [a, b, this.nearest(Math.max(0, Math.min(95, Math.floor(f) + dir * 3)), dir)]) if (n !== null) this.decode(n).catch(() => {});
    if (this.bitmaps.get(a)) this.shownA = a; if (this.bitmaps.get(b)) this.shownB = b;
    const A = this.shownA ?? this.shownB, B = this.shownB ?? this.shownA; if (A === undefined || !this.bitmaps.get(A) || !this.bitmaps.get(B)) { this.overlay(f, 0, 0); return; }
    // two frames blend only while the camera moves; at rest the nearest frame stands alone
    let mix = A === B ? 0 : Math.min(1, Math.max(0, (f - A) / (B - A))); mix = ease(Math.min(1, Math.max(0, (mix - 0.25) / 0.5))); mix = lerp(mix, Math.round(mix), this.settle); const [w, h, cw, ch] = this.cover; const sx = -this.drift[0] * 0.018, sy = this.drift[1] * 0.018;
    if (this.gl) {
      const gl = this.gl, u = this.u; gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      [A, B].forEach((n, i) => { const t = this.tex[i]; if (t.f === n) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, this.bitmaps.get(n)); gl.generateMipmap(gl.TEXTURE_2D); t.f = n; });
      gl.uniform1f(u.mixv, mix); gl.uniform1f(u.time, time % 100); gl.uniform1f(u.grain, 0.055); gl.uniform1f(u.bloom, at([[0, 0.35], [0.4, 0.05], [0.7, 0.4], [1, 0.26]], this.p)); gl.uniform1f(u.fade, 0);
      gl.uniform2f(u.scale, w / cw, h / ch); gl.uniform2f(u.shift, -sx, sy); gl.uniform2f(u.res, this.canvas.width, this.canvas.height);
      gl.uniform3fv(u.slope, at(GRADE.slope, this.p)); gl.uniform3fv(u.offs, at(GRADE.offs, this.p)); gl.uniform3fv(u.power, at(GRADE.power, this.p)); gl.uniform1f(u.sat, at(GRADE.sat, this.p));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else if (this.flat) { const s = this.canvas.width / w; this.flat.drawImage(this.bitmaps.get(mix < 0.5 ? A : B), ((w - cw) / 2 + sx * cw) * s, ((h - ch) / 2 + sy * ch) * s, cw * s, ch * s); }
    this.overlay(A + mix * (B - A), sx, sy);
  }

  setLevels(levels) { this.levels = levels; this.marksKey = null; this.dirty = true; }

  overlay(f, sx, sy) {
    const p = this.p;
    for (const c of this.chapters) {
      const [a, b] = [Number(c.dataset.in), Number(c.dataset.out)]; const inn = a <= 0 ? 1 : Math.min(1, Math.max(0, (p - a) / 0.05)), out = b >= 1 ? 0 : Math.min(1, Math.max(0, (p - b) / 0.045)); const v = ease(inn) * (1 - ease(out));
      if (c.v === v) continue; c.v = v; c.style.opacity = v.toFixed(3); c.style.transform = `translate3d(0,${((1 - ease(inn)) * 26 - ease(out) * 26).toFixed(1)}px,0)`; c.style.visibility = v < 0.01 ? "hidden" : "visible";
    }
    const hour = at([[0, 3.2], [40, 4.4], [94.8, 7.001]], Math.min(94.8, f)); const text = `${Math.floor(hour)}:${String(Math.floor((hour % 1) * 60)).padStart(2, "0")} AM`; if (this.clock.textContent !== text) this.clock.textContent = text;
    this.stage.style.setProperty("--shade", at([[0, 1], [0.14, 1], [0.3, 0.25], [0.6, 0.25], [0.74, 0.8], [0.86, 0.6], [1, 0.85]], p).toFixed(3));
    this.rail.style.transform = `scaleX(${p.toFixed(4)})`;
    // marks on the filmed page
    const show = Math.min(1, Math.max(0, (p - 0.36) / 0.03)) * (1 - Math.min(1, Math.max(0, (p - 0.615) / 0.025))); this.svg.style.opacity = show.toFixed(3);
    if (!show || !this.track) return;
    const [w, h, cw, ch] = this.cover; this.svg.style.transform = `translate(${((w - cw) / 2 + sx * cw).toFixed(2)}px,${((h - ch) / 2 + sy * ch).toFixed(2)}px)`; this.svg.style.width = `${cw}px`; this.svg.style.height = `${ch}px`;
    const i = Math.min(58, Math.floor(f)), t = Math.min(1, f - i), F = this.track[i], G = this.track[i + 1]; const key = `${f.toFixed(3)}|${p.toFixed(4)}|${cw}`; if (key === this.marksKey) return; this.marksKey = key;
    let n = 0; const paths = [];
    for (const c of Object.keys(F)) {
      const level = this.levels[c]; const sweep = Math.min(1, Math.max(0, (p - 0.39 - n * 0.011) / 0.05)); n += 1; if (!level || !F[c].length) continue;
      const total = F[c].length;
      F[c].forEach((q, j) => { const g = (G[c] && G[c][j]) || q; const z = q.map((x, k) => lerp(x, g[k], t)); const s = Math.min(1, Math.max(0, sweep * total - j)); if (!s) return;
        const pt = (ax, ay, bx, by) => `${(lerp(ax, bx, s) * 1000).toFixed(1)} ${(lerp(ay, by, s) * 1000).toFixed(1)}`; paths.push([level, `M${(z[0] * 1000).toFixed(1)} ${(z[1] * 1000).toFixed(1)}L${pt(z[0], z[1], z[2], z[3])}L${pt(z[6], z[7], z[4], z[5])}L${(z[6] * 1000).toFixed(1)} ${(z[7] * 1000).toFixed(1)}Z`]); });
    }
    while (this.svg.childNodes.length < paths.length) this.svg.append(document.createElementNS("http://www.w3.org/2000/svg", "path")); while (this.svg.childNodes.length > paths.length) this.svg.lastChild.remove();
    paths.forEach(([l, d], k) => { const e = this.svg.childNodes[k]; e.setAttribute("class", `t-${l}`); e.setAttribute("d", d); });
  }

  // Where to scroll to see a moment of the film.
  scrollFor(p) { const box = this.root.getBoundingClientRect(); return scrollY + box.top + p * (box.height - innerHeight); }
}
