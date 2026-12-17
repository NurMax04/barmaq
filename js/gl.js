// Спрайт қозғалтқышы. Әр сурет торға бөлінген төртбұрыш, сондықтан иіледі, жаншылады, жарық түседі.
// Жылдамдық үшін: әр эффектке бөлек шейдер, бір суретке бір ғана uniform шақыруы, бөлшектер бір-ақ сызылады,
// шу алдын ала есептелген текстурадан алынады.
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 q;            // 0..1, y төмен қарай
uniform vec4 uCam;                       // x, y, NDC масштабы
uniform vec4 U[8];                       // 0 орны,өлшемі  1 пивот,масштаб  2 cos,sin,иілу,дірілдеу  3 бөлігі  4 түс,a  5 жарық,k  6 clip,уақыт,c  7 атластағы орны
out vec2 vUv; out vec2 vW; out vec2 vT;
void main(){
  vec2 g = U[3].xy + q * U[3].zw;
  vec2 p = (g - U[1].xy) * U[0].zw * U[1].zw;
  float t = U[1].y - g.y, T = U[6].y;
  p.x += U[2].z * t * abs(t) * U[0].w + U[2].w * sin(T*9. + g.y*5.) * U[0].z * .02;
  p.y += U[2].w * sin(T*11. + g.x*6.) * U[0].w * .03;
  vec2 w = U[0].xy + vec2(U[2].x*p.x - U[2].y*p.y, U[2].y*p.x + U[2].x*p.y);
  vUv = g; vW = w; vT = U[7].xy + q * U[7].zw;
  gl_Position = vec4((w - uCam.xy) * uCam.zw, 0., 1.);
}`;
const HEAD = `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vW; in vec2 vT; out vec4 o;
uniform sampler2D uTex, uNoise; uniform vec4 U[8];
#define TINT U[4].rgb
#define A U[4].a
#define GLOW U[5].rgb
#define KK U[5].a
#define CLIP U[6].x
#define T U[6].y
float fbm(vec2 p){ return texture(uNoise, p*.125).r; }
`;
const PAINT = `
  c.rgb = c.rgb*TINT + GLOW * c.a * smoothstep(.1, 1., vUv.y) * (.35 + .65*c.r);
  o = c * A * (1. - smoothstep(CLIP-5., CLIP+1., vW.y));`;
const FS = {
  sprite: `void main(){ vec4 c = texture(uTex, vT); ${PAINT} }`,
  // солдан оңға ашылады (пышақ тілген із)
  reveal: `void main(){ vec4 c = texture(uTex, vUv); ${PAINT} o *= 1. - smoothstep(KK-.012, KK+.004, vUv.x); }`,
  // сорпаның беті толқиды, қазанның өзі қозғалмайды
  broth: `void main(){ vec2 d = (vUv - vec2(.5,.185)) / vec2(.385,.125); float m = smoothstep(1., .72, length(d)) * KK;
    vec2 u = vUv + m * (vec2(fbm(vUv*vec2(9.,22.) + vec2(T*.5, T*.25)), fbm(vUv*vec2(8.,24.) - vec2(T*.35, T*.5) + 4.)) - .5) * vec2(.035,.03);
    vec4 c = texture(uTex, u); float g = fbm(vUv*vec2(14.,40.) + vec2(-T*.6, T*.9));
    c.rgb += m * smoothstep(.62,.80,g) * vec3(.34,.24,.08); ${PAINT} }`,
  shadow: `void main(){ float d = length(vUv-.5)*2.; float a = max(0., 1.-d); a = a*sqrt(a)*A; o = vec4(TINT*a, a); }`,
  mask: `void main(){ float a = texture(uTex, vUv).r * A; o = vec4(TINT*a, a); }`,
  fire: `void main(){ vec2 u = vUv; float up = 1.-u.y;
    float n1 = fbm(vec2(u.x*5., u.y*3. + T*1.7)), n2 = fbm(vec2(u.x*7.+4., u.y*4. + T*2.3));
    u += vec2((n1-.5)*.17, (n2-.5)*.30) * up;
    vec3 c = texture(uTex, clamp(u, .002, .998)).rgb;
    float f = smoothstep(0.,.12,vUv.x)*smoothstep(1.,.88,vUv.x)*smoothstep(0.,.2,vUv.y)*smoothstep(1.,.8,vUv.y);
    o = vec4(c*A*f*(1.05+.35*n1), 0.); }`,
  steam: `void main(){ vec2 u = vUv;
    float a = fbm(vec2(u.x*3. + sin(u.y*4.+T*.6)*.35, u.y*2.4 + T*.42));
    a = smoothstep(.46, .80, a) * smoothstep(0., .35, u.y) * smoothstep(1., .72, u.y) * smoothstep(0., .3, u.x) * smoothstep(1., .7, u.x) * A;
    o = vec4(TINT*a, a); }`,
  sauce: `void main(){ float y = vUv.y, x = (vUv.x-.5)*2.;
    float wv = sin(y*9. - T*13.)*.10 + sin(y*21. - T*21.)*.05;
    float wd = mix(.62, .36, smoothstep(0., .6, y)) + sin(y*14.-T*16.)*.05;
    float d = abs(x - wv*.8)/wd;
    float a = (1. - smoothstep(.88, 1., d)) * (1.-smoothstep(KK-.02, KK, y)) * A;
    vec3 c = mix(vec3(.93,.56,.08), vec3(.52,.21,.02), d*d) + vec3(.5,.46,.34) * smoothstep(.35, .0, abs(x - wv*.8 + wd*.35));
    a *= .93; o = vec4(c*a, a); }`,
  // фон: жаңа түс ортадан жайылады
  bg: `void main(){ vec2 d = vW - U[6].zw; float an = atan(d.y, d.x);
    float e = KK * (1. + .05*sin(an*7.+T*.8) + .035*sin(an*13.-T*1.1));
    o = vec4(mix(TINT, GLOW, smoothstep(e+2., e-2., length(d))), 1.); }`,
};
const DOT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 q; layout(location=1) in vec4 P; layout(location=2) in vec4 C; layout(location=3) in float S;
uniform vec4 uCam; out vec2 v; out vec4 c; out float s;
void main(){ v = q*2.-1.; c = C; s = S; gl_Position = vec4((P.xy + v*P.z - uCam.xy)*uCam.zw, 0., 1.); s = P.w; c.a = C.a; c.rgb *= C.a; c.a *= S; }`;
const DOT_FS = `#version 300 es
precision mediump float;
in vec2 v; in vec4 c; in float s; out vec4 o;
void main(){ o = c * smoothstep(1., s, length(v)); }`;

const ONE = [1, 1, 1], NIL = [0, 0, 0], ALL = [0, 0, 1, 1], MAXDOT = 400;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.tex = {}; this.cam = [0, 0, 1];
    this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!this.gl) throw new Error('webgl2');
    this.u = new Float32Array(32); this.d = new Float32Array(MAXDOT * 9); this.nd = 0;
    this.init();
  }
  init() {
    const gl = this.gl; this.p = {}; this.tex = {}; this.cur = this.prog = null; this.nd = 0;
    this.pv = this.build('sprite'); this.build('shadow'); this.build('mask'); this.build('dot');
    const X = 10, Y = 16, v = [], ix = [];
    for (let y = 0; y <= Y; y++) for (let x = 0; x <= X; x++) v.push(x / X, y / Y);
    for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const a = y * (X + 1) + x, b = a + X + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    this.count = ix.length;
    const buf = (t, d, u) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b; };
    this.vaoDot = gl.createVertexArray(); gl.bindVertexArray(this.vaoDot);
    buf(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.dotBuf = buf(gl.ARRAY_BUFFER, this.d.byteLength, gl.DYNAMIC_DRAW);
    [[1, 4, 0], [2, 4, 16], [3, 1, 32]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(l, 1); });
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    buf(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);   // қосылатын жарық: alpha = 0
    this.noise(); this.premul = this.testPremul();
    if (this.w) this.size(this.w, this.h, this.dpr);
  }
  // қалған шейдерлер суреттермен бірге, бос уақытта дайындалады
  async rest(idle) { for (const n of ['reveal', 'broth', 'fire', 'steam', 'sauce', 'bg']) { await idle(); if (!this.gl.isContextLost()) this.build(n); } }
  build(n) {
    if (this.p[n]) return this.p[n];
    const gl = this.gl, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
    const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, n === 'dot' ? DOT_VS : VS), b = sh(gl.FRAGMENT_SHADER, n === 'dot' ? DOT_FS : HEAD + FS[n]);
    gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(n + ': ' + gl.getShaderInfoLog(a) + gl.getShaderInfoLog(b) + gl.getProgramInfoLog(p));
    gl.useProgram(p); this.prog = null;
    gl.uniform1i(gl.getUniformLocation(p, 'uTex'), 0); gl.uniform1i(gl.getUniformLocation(p, 'uNoise'), 1);
    return this.p[n] = { p, U: gl.getUniformLocation(p, 'U[0]'), cam: gl.getUniformLocation(p, 'uCam'), f: -1 };
  }
  noise() {                                                              // 128×128 қайталанатын шу, 3 қабат
    const N = 128, px = new Uint8Array(N * N), lat = new Float32Array(32 * 32);
    for (let i = 0; i < lat.length; i++) { const s = Math.sin(i * 127.1) * 43758.5453; lat[i] = s - Math.floor(s); }
    const n = (x, y, P) => { const X = x * P / N, Y = y * P / N, i = X | 0, j = Y | 0; let f = X - i, g = Y - j; f *= f * (3 - 2 * f); g *= g * (3 - 2 * g);
      const a = (u, w) => lat[((w + j) % P) * 32 + (u + i) % P]; return (a(0, 0) * (1 - f) + a(1, 0) * f) * (1 - g) + (a(0, 1) * (1 - f) + a(1, 1) * f) * g; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) px[y * N + x] = 255 * (n(x, y, 8) * .55 + n(x, y, 16) * .3 + n(x, y, 32) * .15);
    const gl = this.gl; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0);
  }
  // createImageBitmap мөлдірлікті дұрыс көбейте ме? Кей ескі Safari көбейтпейді, онда кәдімгі <img> жолымен жүреміз
  async testPremul() {
    try {
      const b = await createImageBitmap(new ImageData(new Uint8ClampedArray([255, 0, 0, 128]), 1, 1), { premultiplyAlpha: 'premultiply' });
      const gl = this.gl, t = gl.createTexture(), f = gl.createFramebuffer(), o = new Uint8Array(4);
      gl.bindTexture(gl.TEXTURE_2D, t); this.cur = null; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, o); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
      return Math.abs(o[0] - 128) < 6;
    } catch { return false; }
  }
  async fetch(url, high) {                                               // жүктеу мен ашу: негізгі ағыннан тыс
    if (await this.premul) { const r = await fetch(url, { priority: high ? 'high' : 'low' }); if (!r.ok) throw new Error(url); return createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' }); }
    const im = new Image(); im.src = url; await im.decode(); return im;
  }
  add(name, bmp, gray) {
    const gl = this.gl, t = gl.createTexture(), w = bmp.width, h = bmp.height;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !(bmp instanceof ImageBitmap));
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gray ? gl.R8 : gl.RGBA8, w, h);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gray ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D); bmp.close?.();
    this.cur = t; this.tex[name] = { t, uv: ALL, ar: w / h, at: performance.now() / 1000, warm: false };
  }
  atlas(name, map) { const a = this.tex[name]; for (const n in map) this.tex[n] = { ...a, uv: map[n], ar: map[n][4], warm: true }; }
  size(w, h, dpr) {
    const c = this.canvas; this.w = w; this.h = h; this.dpr = dpr;
    const W = Math.round(w * dpr), H = Math.round(h * dpr); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    this.gl.viewport(0, 0, W, H);
  }
  begin(time, rgb) {
    const g = this.gl; this.time = time; this.f = (this.f || 0) + 1; this.nd = 0;
    this.cz = [this.cam[0], this.cam[1], 2 * this.cam[2] / this.w, -2 * this.cam[2] / this.h];
    g.clearColor(rgb[0], rgb[1], rgb[2], 1); g.clear(g.COLOR_BUFFER_BIT);
  }
  end() { this.flush(); for (const n in this.tex) { const t = this.tex[n]; if (!t.warm) { t.warm = true; this.paint('sprite', t, { x: this.cam[0], y: this.cam[1], w: 2, h: 2 }, 0); break; } } }
  use(n) {
    const g = this.gl, p = this.p[n] || this.build(n);
    if (this.prog !== p) { g.useProgram(p.p); this.prog = p; }
    if (p.f !== this.f) { g.uniform4fv(p.cam, this.cz); p.f = this.f; }
    return p;
  }
  // тамшы, ұн, ұшқын: жиналады да бір шақырумен сызылады
  dot(x, y, r, c, a, glow, soft) {
    if (a <= .004 || r <= .05) return; if (this.nd === MAXDOT) this.flush();
    const d = this.d; let i = this.nd++ * 9; d[i++] = x; d[i++] = y; d[i++] = r; d[i++] = soft; d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i++] = a; d[i] = glow ? 0 : 1;
  }
  flush() {
    const n = this.nd; if (!n) return; this.nd = 0;
    const g = this.gl; this.use('dot'); g.bindVertexArray(this.vaoDot); g.bindBuffer(g.ARRAY_BUFFER, this.dotBuf);
    g.bufferSubData(g.ARRAY_BUFFER, 0, this.d, 0, n * 9); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n); g.bindVertexArray(this.vao);
  }
  // o: x,y (пивот), h не w, px,py пивот, r, sx,sy, bend, a, tint, glow, clip, k, jelly, rect, p (шейдер)
  draw(name, o) {
    let a = o.a === undefined ? 1 : o.a; if (a <= .003) return;
    const t = name ? this.tex[name] : null; if (name && !t) return;
    if (t) { const age = this.time - t.at; if (age < .22 && !o.now) a *= Math.max(0, age / .22); }
    const ar = t ? t.ar : 1, w = o.w || o.h * ar, h = o.h || o.w / ar;
    const r = Math.hypot(w * (o.sx || 1), h * (o.sy || 1)), c = this.cam;
    if (Math.abs(o.x - c[0]) - r > this.w / 2 / c[2] || Math.abs(o.y - c[1]) - r > this.h / 2 / c[2]) return;
    if (this.nd) this.flush();
    this.paint(o.p || 'sprite', t, o, a, w, h);
  }
  paint(prog, t, o, a, w = o.w, h = o.h) {
    const g = this.gl, p = this.use(prog), u = this.u;
    if (t && this.cur !== t.t) { g.bindTexture(g.TEXTURE_2D, t.t); this.cur = t.t; }
    const T = o.tint || ONE, G = o.glow || NIL, R = o.rect || ALL, r = o.r || 0;
    u[0] = o.x; u[1] = o.y; u[2] = w; u[3] = h;
    u[4] = o.px === undefined ? .5 : o.px; u[5] = o.py === undefined ? 1 : o.py; u[6] = o.sx === undefined ? 1 : o.sx; u[7] = o.sy === undefined ? 1 : o.sy;
    u[8] = r ? Math.cos(r) : 1; u[9] = r ? Math.sin(r) : 0; u[10] = o.bend || 0; u[11] = o.jelly || 0;
    u[12] = R[0]; u[13] = R[1]; u[14] = R[2]; u[15] = R[3];
    u[16] = T[0]; u[17] = T[1]; u[18] = T[2]; u[19] = a;
    u[20] = G[0]; u[21] = G[1]; u[22] = G[2]; u[23] = o.k || 0;
    u[24] = o.clip === undefined ? 1e6 : o.clip; u[25] = this.time % 3600; u[26] = o.cx || 0; u[27] = o.cy || 0;
    const V = t ? t.uv : ALL; u[28] = V[0]; u[29] = V[1]; u[30] = V[2]; u[31] = V[3];
    g.uniform4fv(p.U, u); g.drawElements(g.TRIANGLES, this.count, g.UNSIGNED_SHORT, 0);
  }
}
