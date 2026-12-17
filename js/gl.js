// Спрайт қозғалтқышы: әр сурет торға бөлінген төртбұрыш, сондықтан иіледі, жаншылады, жарық түседі.
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 q;            // 0..1, y төмен қарай
uniform vec2 uRes, uPos, uSize, uPivot, uScale;
uniform vec4 uCam;                       // x, y, zoom, -
uniform float uRot, uBend, uTime, uJelly;
out vec2 vUv; out vec2 vW;
void main(){
  vec2 p = (q - uPivot) * uSize;
  float t = (uPivot.y - q.y);            // табанынан биіктігі
  p *= uScale;
  p.x += uBend * t * abs(t) * uSize.y;
  p.x += uJelly * sin(uTime*9. + q.y*5.) * uSize.x * .02;
  p.y += uJelly * sin(uTime*11. + q.x*6.) * uSize.y * .03;
  float c = cos(uRot), s = sin(uRot);
  vec2 w = uPos + vec2(c*p.x - s*p.y, s*p.x + c*p.y);
  vUv = q; vW = w;
  vec2 v = (w - uCam.xy) * uCam.z / uRes * 2.;
  gl_Position = vec4(v.x, -v.y, 0., 1.);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vW; out vec4 o;
uniform sampler2D uTex;
uniform int uMode;
uniform float uA, uTime, uClip, uK;
uniform vec3 uTint, uGlow; uniform vec2 uC;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return n(p)*.55 + n(p*2.1+3.)*.3 + n(p*4.3+9.)*.15; }
void main(){
  if(uMode==0){                          // сурет
    vec4 c = texture(uTex, vUv);
    c.rgb = c.rgb*uTint + uGlow * c.a * smoothstep(.1, 1., vUv.y) * (.35 + .65*c.r);
    float k = uA * (1. - smoothstep(uClip-5., uClip+1., vW.y));
    o = c*k;
  } else if(uMode==1){                   // жердегі көлеңке
    float d = length(vUv-.5)*2.;
    float a = pow(max(0., 1.-d), 1.7) * uA;
    o = vec4(uTint*a, a);
  } else if(uMode==2){                   // от: суретті шумен тербетеміз
    vec2 u = vUv; float up = 1.-u.y;
    float w = fbm(vec2(u.x*5., u.y*3. + uTime*1.7)) - .5;
    u.x += w*.11*up; u.y += (fbm(vec2(u.x*7.+4., u.y*4. + uTime*2.3))-.5)*.22*up;
    vec3 c = texture(uTex, clamp(u, .002, .998)).rgb;
    float f = smoothstep(0.,.12,vUv.x)*smoothstep(1.,.88,vUv.x)*smoothstep(0.,.2,vUv.y)*smoothstep(1.,.8,vUv.y);
    o = vec4(c*uA*f*1.15, 0.);
  } else if(uMode==3){                   // бу
    vec2 u = vUv;
    float a = fbm(vec2(u.x*3. + sin(u.y*4.+uTime*.6)*.35, u.y*2.4 + uTime*.42));
    a = smoothstep(.42, .85, a) * smoothstep(0., .35, u.y) * smoothstep(1., .72, u.y);
    a *= smoothstep(0., .3, u.x) * smoothstep(1., .7, u.x) * uA;
    o = vec4(uTint*a, a);
  } else if(uMode==4){                   // құйылған тұздық
    float y = vUv.y, x = (vUv.x-.5)*2.;
    float wv = sin(y*9. - uTime*13.)*.10 + sin(y*21. - uTime*21.)*.05;
    float wd = mix(.62, .36, smoothstep(0., .6, y)) + sin(y*14.-uTime*16.)*.05;
    float d = abs(x - wv*.8)/wd;
    float a = (1. - smoothstep(.88, 1., d)) * smoothstep(uK-1.02, uK-1., y) * (1.-smoothstep(uK-.02, uK, y)) * uA;
    vec3 c = mix(vec3(.93,.56,.08), vec3(.52,.21,.02), d*d);
    c += vec3(.5,.46,.34) * smoothstep(.35, .0, abs(x - wv*.8 + wd*.35));
    a *= .93; o = vec4(c*a, a);
  } else if(uMode==6){                   // фон: жаңа түс ортадан жайылады
    vec2 d = vW - uC; float an = atan(d.y, d.x), l = length(d);
    float e = uK * (1. + .05*sin(an*7.+uTime*.8) + .035*sin(an*13.-uTime*1.1) + .05*(n(vec2(an*3., 4.))-.5));
    float m = smoothstep(e+2., e-2., l);
    o = vec4(mix(uTint, uGlow, uK<=0. ? 0. : m), 1.);
  } else if(uMode==7){                   // өрнек маскасы
    float a = texture(uTex, vUv).a * uA; o = vec4(uTint*a, a);
  } else {                               // тамшы, ұн, ұшқын
    float d = length(vUv-.5)*2.;
    float a = smoothstep(1., uK, d) * uA;
    o = vec4(uTint*a, a*uGlow.r);
  }
}`;

export class Stage {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.canvas = canvas; this.tex = {}; this.cam = [0, 0, 1];
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    this.u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const a = gl.getActiveUniform(p, i); this.u[a.name] = gl.getUniformLocation(p, a.name);
    }
    const X = 10, Y = 16, v = [], ix = [];
    for (let y = 0; y <= Y; y++) for (let x = 0; x <= X; x++) v.push(x / X, y / Y);
    for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const a = y * (X + 1) + x, b = a + X + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    this.count = ix.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }
  add(name, bmp) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.tex[name] = { t, ar: bmp.width / bmp.height };
  }
  size(w, h, dpr) {
    const c = this.canvas; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    this.w = w; this.h = h; this.gl.viewport(0, 0, c.width, c.height); this.gl.uniform2f(this.u.uRes, w, h);
  }
  begin(time) {
    const g = this.gl, u = this.u; g.clear(g.COLOR_BUFFER_BIT);
    g.uniform4f(u.uCam, this.cam[0], this.cam[1], this.cam[2], 0); g.uniform1f(u.uTime, time);
  }
  // o: x,y (пивот), h не w, px,py пивот, r, sx,sy, bend, a, tint, glow, clip, mode, k, jelly
  draw(name, o) {
    const a = o.a === undefined ? 1 : o.a; if (a <= .003) return;
    const g = this.gl, u = this.u, t = name ? this.tex[name] : null; if (name && !t) return;
    const ar = t ? t.ar : 1, w = o.w || o.h * ar, h = o.h || o.w / ar;
    const r = Math.hypot(w * (o.sx || 1), h * (o.sy || 1)) * this.cam[2];
    const X = (o.x - this.cam[0]) * this.cam[2], Y = (o.y - this.cam[1]) * this.cam[2];
    if (X + r < -this.w / 2 || X - r > this.w / 2 || Y + r < -this.h / 2 || Y - r > this.h / 2) return;
    if (t && this.cur !== t.t) { g.bindTexture(g.TEXTURE_2D, t.t); this.cur = t.t; }
    const T = o.tint || [1, 1, 1], G = o.glow || [0, 0, 0];
    g.uniform2f(u.uPos, o.x, o.y); g.uniform2f(u.uSize, w, h);
    g.uniform2f(u.uPivot, o.px === undefined ? .5 : o.px, o.py === undefined ? 1 : o.py);
    g.uniform2f(u.uScale, o.sx === undefined ? 1 : o.sx, o.sy === undefined ? 1 : o.sy);
    g.uniform1f(u.uRot, o.r || 0); g.uniform1f(u.uBend, o.bend || 0); g.uniform1f(u.uJelly, o.jelly || 0);
    g.uniform1f(u.uA, a); g.uniform1f(u.uClip, o.clip === undefined ? 1e6 : o.clip); g.uniform1f(u.uK, o.k || 0);
    g.uniform3f(u.uTint, T[0], T[1], T[2]); g.uniform3f(u.uGlow, G[0], G[1], G[2]); g.uniform1i(u.uMode, o.mode || 0);
    if (o.mode === 6) g.uniform2f(u.uC, o.cx, o.cy);
    g.drawElements(g.TRIANGLES, this.count, g.UNSIGNED_SHORT, 0);
  }
}
