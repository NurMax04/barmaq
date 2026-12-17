// Скролл сценарийі. t = 0..100: скроллдың қай жерде екені. c = секунд, тірі қозғалыс үшін.
import { Stage } from './gl.js';

const SPRITES = ['ata0','apa0','bala0','medal','ata-qara','qamyr','ata-ush','apa-ush','bala-ush','ata-batty','kulshe','apa-otyr','bala-ura',
  'oqtau','ata-iter','apa-bas','bala-iter','jaima','kesik','j1','j2','j3','j4','qazan','fire','ata-bylga','apa-nyq','bala-asyl',
  'tabaq0','tabaq1','tabaq2','tabaq3','q1','q2','q3','q4','et1','et2','bala-shap','p1','p2','ata-shygyr','apa-quy','ata-bata','apa-kese','bala-toq'];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
export const COLOR = { kok: '#14A3B8', aq: '#FFFFFF', qara: '#150905', sary: '#FFC640' };
const C = Object.fromEntries(Object.entries(COLOR).map(([k, v]) => [k, rgb(v)]));

const K = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const S = x => x * x * (3 - 2 * x);
const mix = (a, b, k) => a + (b - a) * k;
const out = x => 1 - (1 - x) ** 3;
const inn = x => x * x * x;
const back = x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
const hump = x => 4 * x * (1 - x);
const ring = x => x <= 0 ? 0 : Math.exp(-x * 2.6) * Math.sin(x * 9);      // серіппе
const float = k => k + .115 * Math.sin(2 * Math.PI * k);                  // ауада баяулау
const rnd = (i, n = 0) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };

export class Story {
  constructor(canvas, track) {
    this.g = new Stage(canvas); this.track = track; this.canvas = canvas;
    this.t = this.target = 0; this.extra = []; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.born = null; this.on = true;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
    if (w === this.w && h === this.h) return;
    this.w = w; this.h = h;
    this.g.size(w, h, Math.min(devicePixelRatio || 1, w < 700 ? 2.5 : 2));
    const P = this.P = w / h < .85;
    const z = P ? w / 900 : Math.min(w / 1600, h / 900);
    this.g.cam = [0, 0, z]; this.z = z;
    this.VW = w / z; this.VH = h / z;
    this.s = P ? Math.min(1, this.VH * .42 / 800) : 1;
    this.G = this.VH / 2 - (P ? 300 * Math.min(1, this.VH / 1800) : 100);
    this.dx = P ? 0 : Math.min(120, (this.VW - 1600) * .18);
  }
  async load(progress) {
    let n = 0;
    const get = async name => {
      const im = new Image(); im.src = `img/${name}.webp`;
      await im.decode(); this.g.add(name, im); progress(++n / SPRITES.length, name);
    };
    await Promise.all(SPRITES.slice(0, 4).map(get));
    this.born = performance.now() / 1000;
    this.ready = (async () => { for (let i = 4; i < SPRITES.length; i += 4) await Promise.all(SPRITES.slice(i, i + 4).map(get)); })();
  }
  scroll() {
    const r = this.track.getBoundingClientRect(), len = r.height - this.h;
    this.target = Math.min(1, Math.max(0, -r.top / len)) * 100;
    this.on = r.bottom > -40;
  }
  yOf(t) { const r = this.track.getBoundingClientRect(); return scrollY + r.top + (r.height - this.h) * t / 100; }
  addKazy() { this.extra.push({ at: performance.now() / 1000, i: this.extra.length }); }

  frame(now, dt) {
    const d = this.target - this.t;
    this.t += Math.abs(d) < .002 ? d : d * (1 - Math.exp(-dt * 9));
    const t = this.t, c = this.calm ? 0 : now;
    this.v = mix(this.v || 0, d, .2);
    this.g.begin(now);
    this.bg(t, now);
    this.A(t, c, now); this.B(t, c); this.Cc(t, c, now); this.D(t, c, now);
  }

  // ---------- фон
  bg(t, now) {
    const { VW, VH } = this, B = this.sB(), Q = this.sC(), D = this.sD();
    const R = Math.hypot(VW, VH) * 1.15;
    const w = [[9, 13.5, 'kok', 'aq', B.x, B.y], [53, 58, 'aq', 'qara', Q.x, Q.y], [71.5, 75.5, 'qara', 'sary', Q.x, Q.y - 300], [93.6, 97.4, 'sary', 'kok', D.x, D.y - 200]];
    let a = w[0]; for (const x of w) if (t >= x[0]) a = x;
    const k = K(t, a[0], a[1]);
    this.g.draw(null, { mode: 6, x: 0, y: 0, py: .5, w: VW + 4, h: VH + 4, tint: C[a[2]], glow: C[a[3]], k: k <= 0 ? 0 : out(k) * R, cx: a[4], cy: a[5] });
  }
  shadow(x, y, w, a = .3, tint = [.10, .05, .03]) { this.g.draw(null, { mode: 1, x, y, py: .5, w, h: w * .2, a, tint }); }
  drop(x, y, r, tint, a = 1, add = false, soft = .75) { this.g.draw(null, { mode: 5, x, y, py: .5, w: r * 2, h: r * 2, tint, a, k: soft, glow: [add ? 0 : 1, 0, 0] }); }
  // тыныс алу
  live(c, p, o) { const b = Math.sin(c * 2.1 + p); return { ...o, sy: (o.sy || 1) * (1 + .007 * b), sx: (o.sx || 1) * (1 - .005 * b), bend: (o.bend || 0) + .012 * Math.sin(c * 1.3 + p) + Math.max(-.12, Math.min(.12, this.v * .012)) }; }

  // ---------- сахналардың орны
  sB() { const { P, G, dx } = this; return P ? { x: 0, y: G - 330, s: .74 } : { x: 190 + dx, y: G - 205, s: .86 }; }
  sC() { const { P, G, dx } = this; return P ? { x: -20, y: G - 40, s: .92 } : { x: 185 + dx, y: G + 12, s: .92 }; }
  sD() { const { P, G, dx } = this; return P ? { x: 0, y: G - 30 + Math.max(0, 1800 - this.VH) * .25, s: .86 * Math.min(1, this.VH / 1780) } : { x: 225 + dx, y: G + 22, s: .95 }; }
  hero() {
    const { P, G, s, dx } = this;
    return P ? { ata: [-322 * s, G, 800 * s], apa: [-18 * s, G + 14, 712 * s], bala: [300 * s, G + 24, 540 * s] }
             : { ata: [10 + dx, G - 28, 690], apa: [300 + dx, G - 8, 615], bala: [596 + dx, G + 8, 465] };
  }

  // ---------- 0. Үшеуі тұр, аспаннан қамыр құлайды
  A(t, c, now) {
    const g = this.g, H = this.hero(), B = this.sB(), { VH, P } = this;
    if (t < 13) {                                                        // артындағы шаңырақ өрнегі
      const k = K(t, 9, 11), r = P ? 900 : 1010, mx = P ? 0 : 300 + this.dx;
      g.draw('medal', { mode: 7, x: mx, y: P ? this.G - 380 * this.s : 0, py: .5, w: r * (1 + k * .4), r: t * .05 + (c % 6283) * .015, tint: [1, 1, 1], a: .17 * (1 - k) });
    }
    if (t < 9.25) {
      const age = this.born === null ? 0 : now - this.born;
      [['ata', 0, .05], ['apa', .9, .22], ['bala', 2.1, .42]].forEach(([n, ph, d]) => {
        const [x, y, h] = H[n], q = this.calm ? 1 : K(age, d, d + .5), land = age - d - .5;
        const sq = this.calm ? 0 : ring(land * 1.6) * .13;
        this.shadow(x, y - 4, h * (n === 'apa' ? .95 : .5) * (.4 + .6 * q), .34 * q);
        const up = n === 'ata' && t > 4.3, pop = up ? ring((t - 4.3) * 1.1) * .1 : 0;
        const fear = K(t, 5.5, 9);
        g.draw(up ? 'ata-qara' : n + '0', this.live(c, ph, { x, y: y - (1 - q * q) * VH * 1.1, h: up ? h * 1.07 : h, sx: 1 + sq - pop, sy: (1 - sq + pop) * (1 - fear * (n === 'apa' ? .05 : .09)), bend: fear * (n === 'bala' ? .05 : -.03) }));
      });
    }
    // қамырдың көлеңкесі мен өзі
    if (t > 5 && t < 23) {
      const f = inn(K(t, 5.8, 9)), w = 600 * B.s * (P ? 1.15 : 1), by = B.y + 190 * B.s;
      this.shadow(B.x, by - 12, w * 1.25 * f, .42 * f);
      const hit = t - 9, q = ring(hit * .75) * .3, m = S(K(t, 20.6, 22.2));
      const y = mix(-VH / 2 - 100, by, f);
      if (m < 1) g.draw('qamyr', { x: B.x, y, w, sx: (1 + q) * (1 + m * .75), sy: (1 - q) * (t < 9 ? 1.08 : 1) * (1 - m * .5), a: 1 - K(m, .55, 1), jelly: hit > 0 ? .5 * Math.exp(-hit * .5) : 0, r: (1 - f) * -.5 });
    }
    // ұн тозаңы
    if (t > 9 && t < 17) for (let i = 0; i < 26; i++) {
      const u = K(t, 9, 12.5 + rnd(i) * 4), an = Math.PI * (1 + rnd(i, 1)), R = (260 + 620 * rnd(i, 2)) * out(u);
      this.drop(B.x + Math.cos(an) * R, B.y + 170 * B.s + Math.sin(an) * R * .75 + 260 * u * u, (14 + 46 * rnd(i, 3)) * (1 + u), [.97, .93, .86], .8 * (1 - u), false, .1);
    }
  }

  // ауада ұшу: a нүктесінен b нүктесіне
  fly(n, t, t0, t1, a, b, h, A, turn, c) {
    const k = K(t, t0, t1), u = float(k);
    this.g.draw(n + '-ush', { x: mix(a[0], b[0], u), y: mix(a[1], b[1], u) - A * hump(u) - h * .5, py: .5, h, r: turn * Math.sin(u * Math.PI * 2) + .05 * Math.sin(c * 2 + h), sy: 1 + .06 * Math.cos(u * Math.PI), bend: .05 * Math.sin(c * 3 + h) });
  }

  // ---------- 1–2. Қамыр мен жайма
  B(t, c) {
    if (t < 9.25 || t > 60) return;
    const g = this.g, H = this.hero(), B = this.sB(), { x: X, y: Y, s } = B, { P, VH } = this;
    const at = (x, y) => [X + x * s, Y + y * s];
    const up = P ? VH * .30 : 245;

    // нан
    const roll = K(t, 36.5, 47), w0 = 900 * s, grow = S(roll);
    const hole = t > 21.4 && t < 34;
    if (t > 20.6 && t < 52) {
      const m = S(K(t, 20.6, 22.2)), land = ring((t - 21.4) * .9) * .12, thin = S(K(t, 37.5, 45));
      const w = w0 * mix(1, 1.2, grow), cy = Y + 205 * s;
      const bounce = t > 23 && t < 33 ? .6 + .4 * Math.abs(Math.sin(c * 3.2)) : 0;
      this.shadow(X, cy - 18 * s, w * 1.12, .3 * m * (1 - K(t, 50.5, 52)));
      if (thin < 1) g.draw('kulshe', { x: X, y: cy, w, sx: mix(.62, 1, m) * (1 + land), sy: mix(1.5, 1, m) * (1 - land) * mix(1, .84, grow), a: K(m, 0, .45), jelly: bounce * .35 });
      const cut = K(t, 48.6, 49.6), gone = K(t, 50.6, 52);
      if (thin > 0) {
        g.draw('jaima', { x: X, y: cy + 4 * s, w: w * 1.02, sy: .9, a: thin * (1 - cut) });
        if (cut > 0) g.draw('kesik', { x: X, y: cy + 4 * s, w: w * 1.02, sy: .9, a: cut * (1 - gone) });
      }
    }

    const ataIn = at(-310, 20), apaIn = at(0, 60), balaIn = at(305, 40);
    const L = [-560, 250], Rr = [575, 235];
    // Сапар ата: қамырға басымен кіреді
    if (t < 22.6) this.fly('ata', t, 9.25, 22.6, H.ata, ataIn, 520 * s * (P ? 1.1 : 1), up, 1.1, c);
    else if (t < 34) {
      const w = Math.sin(c * 7);
      const e = ring((t - 22.6) * .9) * .2;
      this.shadow(ataIn[0], ataIn[1] - 4 * s, 330 * s, .4);
      g.draw('ata-batty', { x: ataIn[0], y: ataIn[1] + 6 * s, h: 400 * s, r: .05 * w + e * .6, bend: .09 * w + e, sx: 1 + e, sy: 1 - e });
      for (let i = 0; i < 9; i++) this.drop(ataIn[0] + (i - 4) * 30 * s, ataIn[1] + (8 + (i % 2) * 8) * s, (20 + 9 * (i % 3)) * s, [.95, .88, .76], .85, false, .25);
    }
    // Ерке: батут
    if (t < 22) this.fly('bala', t, 9.25, 22, H.bala, balaIn, 400 * s * (P ? 1.1 : 1), up * .9, -1.6, c);
    // Бибі апа: отыра кетеді
    if (t < 21.4) this.fly('apa', t, 9.25, 21.4, H.apa, apaIn, 540 * s * (P ? 1.1 : 1), up * .8, .25, c);
    else if (t < 34.2) { const q = ring((t - 21.4) * .9) * .16; this.shadow(apaIn[0], apaIn[1] - 14 * s, 430 * s, .35); g.draw('apa-otyr', this.live(c, 1, { x: apaIn[0], y: apaIn[1], h: 500 * s, sx: 1 + q, sy: 1 - q })); }
    if (t >= 22 && t < 34) {
      const b = Math.abs(Math.sin(c * 3.2 + t * .6)), q = Math.max(0, .25 - b) * .5;
      this.shadow(balaIn[0], balaIn[1] - 6 * s, 210 * s * (1 - b * .4), .34);
      g.draw('bala-ura', { x: balaIn[0], y: balaIn[1] - b * 150 * s, h: 370 * s, sx: 1 + q, sy: 1 - q, r: .12 * Math.sin(c * 1.6 + t * .3) });
    }

    // оқтау жаяды
    if (t >= 33 && t < 56) {
      const st = roll * 3, o = .5 - .5 * Math.cos(2 * Math.PI * st), near = mix(.94, 1.08, o);
      const inY = back(K(t, 33.6, 36.2)), leave = inn(K(t, 48, 51.5));
      const pinW = 900 * s * near, py = mix(-VH * .9, mix(-30, 62, o) * s, inY) + Y - leave * VH * 1.3;
      const push = roll > 0 && roll < 1 ? Math.sin(2 * Math.PI * st) : 0;
      // секіріп орнына тұру
      const hop = (from, to, t0, t1) => { const k = S(K(t, t0, t1)); return [mix(from[0], to[0], k), mix(from[1], to[1], k) - 260 * s * hump(k)]; };
      const ataH = 405 * s * near, balaH = 335 * s * near, apaH = 540 * s * near;
      const gx = X, aT = [gx - pinW / 2 + 14 * s, py], bT = [gx + pinW / 2 - 14 * s, py];
      const ap = K(t, 34.2, 36.2), off = inn(K(t, 48.6, 52.5)) * VH * 1.6;
      const fall = out(K(t, 34.2, 36.4));
      if (t >= 34.2 && t < 53) {                                        // апа оқтаудың артында
        const pY = mix(Y + 60 * s, py + 12 * s, inY), p = hump(ap) * 130 * s;
        if (off < 5) g.draw('apa-bas', this.live(c, 1, { x: gx, y: pY - p, py: .70, h: apaH, clip: pY - p + 8 * s, sy: 1 - .04 * Math.abs(push), bend: 0 }));
        else g.draw('apa-ush', { x: gx, y: pY - off - 120 * s, py: .5, h: 520 * s, r: .2 });
      }
      this.shadow(gx, py + 56 * s * near, pinW * 1.02, .4 * inY * (1 - leave * 3));
      g.draw('oqtau', { x: gx, y: py, py: .5, w: pinW, r: (1 - inY) * .7 + leave * 1.4, sy: 1 + .03 * Math.sin(st * 20) });
      if (t < 53) {
        const a0 = hop(ataIn, [aT[0] - ataH * .39, aT[1] + ataH * .62], 33.2, 36.2), kA = K(t, 33.2, 36.2);
        if (kA < .8) g.draw('ata-ush', { x: a0[0], y: a0[1] - ataH * .5, py: .5, h: 500 * s, r: Math.PI * (1 + kA * 1.25) });
        else if (off < 5) { this.shadow(a0[0], a0[1] - 4, 300 * s, .3); g.draw('ata-iter', { x: a0[0], y: a0[1], h: ataH, bend: -.05 * push, sx: 1 + .02 * push }); }
        else g.draw('ata-ush', { x: a0[0] + off * .12, y: a0[1] - off * .95 - 160 * s, py: .5, h: 500 * s, r: off * .002 });
        const b0 = hop(balaIn, [bT[0] + balaH * .40, bT[1] + balaH * .63], 33.6, 36.4), kB = K(t, 33.6, 36.4);
        if (kB < .85) g.draw('bala-ush', { x: b0[0], y: b0[1] - balaH * .5, py: .5, h: 390 * s, r: kB * 6.28 });
        else if (off < 5) { this.shadow(b0[0], b0[1] - 4, 260 * s, .3); g.draw('bala-iter', { x: b0[0], y: b0[1], h: balaH, bend: .06 * push, sx: 1 + .03 * push }); }
        else g.draw('bala-ush', { x: b0[0] - off * .1, y: b0[1] - off * 1.1 - 150 * s, py: .5, h: 390 * s, r: -off * .004 });
      }
    }
  }

  // ұшқан тілімдер мен қазан
  Cc(t, c, now) {
    if (t < 50.4 || t > 79) return;
    const g = this.g, B = this.sB(), Q = this.sC(), { x: X, s } = Q, { P, VH, VW } = this;
    const Kw = 800 * s, Kh = Kw * .6316;
    const y0 = Q.y + (1 - back(K(t, 54, 59))) * VH * .95 + inn(K(t, 71.6, 75.6)) * VH * 1.2, top = y0 - Kh, br = top + Kh * .19;
    const fl = .85 + .15 * Math.sin(now * 13) * Math.sin(now * 7.3), hot = K(t, 56, 59) * (1 - K(t, 71.6, 73.2));
    const lit = { tint: [1 - .06 * hot, 1 - .2 * hot, 1 - .3 * hot], glow: [.30 * hot * fl, .10 * hot * fl, 0] };
    const N = P ? 18 : 26;

    if (t > 54) {
      g.gl.blendFunc(g.gl.ONE, g.gl.ONE);
      g.draw('fire', { mode: 2, x: X, y: y0 + 70 * s, w: Kw * 1.75, h: Kw * .98, a: hot * .95 * fl });
      g.gl.blendFunc(g.gl.ONE, g.gl.ONE_MINUS_SRC_ALPHA);
    }
    const come = (t0, n, x, y, h) => {                                  // жоғарыдан секіріп түсу, соңында қайта ұшу
      const k = K(t, t0, t0 + 3), off = inn(K(t, 71, 74.6));
      if (k <= 0 || off >= 1) return false;
      if (k < 1 || off > .01) { g.draw(n + '-ush', { x, y: y - (1 - k * k) * VH * 1.1 - off * VH * 1.4 - h * .5, py: .5, h: h * 1.08, r: (1 - k) * 1.4 - off * 1.2, ...lit }); return false; }
      return ring((t - t0 - 3) * .9) * .13;
    };
    // Ерке қазанның арғы жиегіне асылып тұр
    const bx = X + Kw * .17, by = top + Kh * .035, bq = come(58.4, 'bala', bx, by + 60 * s, 350 * s);
    if (bq !== false) g.draw('bala-asyl', this.live(c, 2, { x: bx, y: by, py: .40, h: 390 * s, sy: 1 - bq, sx: 1 + bq, clip: by + 44 * s, r: .04 * Math.sin(c * 1.7), ...lit }));

    if (t > 54) {
      g.draw('qazan', { x: X, y: y0, w: Kw, tint: lit.tint, glow: [.16 * hot * fl, .05 * hot * fl, 0] });
      const boil = K(t, 58, 62) * (1 - K(t, 71, 73));                    // көпіршік
      for (let i = 0; i < 16; i++) {
        const p = (c * (.7 + rnd(i) * .8) + rnd(i, 1)) % 1, an = rnd(i + Math.floor(c * (.7 + rnd(i) * .8) + rnd(i, 1)) * 17, 2) * 6.28, q = Math.sqrt(rnd(i, 3)) * .33;
        const x = X + Math.cos(an) * Kw * q, y = br + Math.sin(an) * Kh * q * .36;
        this.drop(x, y, (5 + 13 * rnd(i, 4)) * hump(p) * s, [1, .84, .42], .8 * boil, false, .55);
        if (i < 7) this.drop(x, y - hump(p) * (30 + 50 * rnd(i, 5)) * s, 5 * s, [1, .78, .3], boil * (1 - p), false, .5);
      }
    }
    // жайма тілімдері
    for (let i = 0; i < N; i++) {
      const a = rnd(i, 7) * 6.28, r = Math.sqrt(rnd(i, 8)), w = 150 * B.s * (.85 + .4 * rnd(i, 9));
      const hx = B.x + Math.cos(a) * r * 440 * B.s, hy = B.y + 10 + Math.sin(a) * r * 170 * B.s;
      const ox = (rnd(i, 10) - .5) * Math.min(VW * .95, 1500), oy = -VH * (.12 + .33 * rnd(i, 11));
      const u = S(K(t, 50.4 + rnd(i, 12) * 1.4, 56 + rnd(i, 13) * 2)), f0 = 58.6 + i / N * 5.4, d = K(t, f0, f0 + 2.6), e = inn(d);
      if (u <= 0) continue;
      const tx = X + (rnd(i, 14) - .62) * Kw * .5, ty = br + (rnd(i, 15) - .5) * Kh * .1;
      const x = mix(mix(hx, ox, u), tx, S(d)), y = mix(mix(hy, oy, u) + Math.sin(c * 1.4 + i) * 12 * u, ty, e);
      if (d < 1) g.draw('j' + (1 + i % 4), { x, y, py: .5, w, r: (rnd(i, 16) - .5) * 5 * (u + d * 1.5) + Math.sin(c + i) * .12 * u, bend: .12 * Math.sin(c * 2 + i), clip: d > .75 ? ty + 12 * s : 1e6, tint: [1.12 - .12 * hot, 1.1 - .28 * hot, 1.22 - .5 * hot] });
      const sp = K(t, f0 + 2.5, f0 + 4.1);
      if (sp > 0 && sp < 1) for (let j = 0; j < 5; j++) this.drop(tx + (rnd(i * 5 + j) - .5) * 190 * sp * s, ty - hump(sp) * (60 + 90 * rnd(j, i)) * s, (9 - 6 * sp) * s, [1, .76, .28], 1, false, .55);
    }
    // ата қазанның жиегінде тұрып, ожаумен бұлғайды
    const ax = X - Kw * .37, ay = top + Kh * .20, aq = come(57.4, 'ata', ax, ay, 430 * s);
    if (aq !== false) g.draw('ata-bylga', this.live(c, 0, { x: ax, y: ay, px: .30, py: .985, h: 455 * s, sx: 1 + aq, sy: 1 - aq, r: .035 * Math.sin(c * 2.6), bend: .04 * Math.sin(c * 2.6 + 1), ...lit }));
    const px = X + Kw * (P ? .46 : .66), pY = Q.y + 22 * s, ph = (P ? 440 : 520) * s, pq = come(59.4, 'apa', px, pY, ph);
    if (pq !== false) g.draw('apa-nyq', this.live(c, 1, { x: px, y: pY, h: ph, sx: 1 + pq, sy: 1 - pq, ...lit }));

    if (hot > 0) {
      g.gl.blendFunc(g.gl.ONE, g.gl.ONE);                                // алдыңғы жалын мен ұшқын
      g.draw('fire', { mode: 2, x: X, y: y0 + 78 * s, w: Kw * 1.2, h: Kw * .36, a: hot * .9 * fl });
      for (let i = 0; i < 22; i++) { const p = (now * (.18 + .22 * rnd(i, 20)) + rnd(i, 21)) % 1; this.drop(X + (rnd(i, 22) - .5) * Kw * 1.5 + Math.sin(now * 2 + i) * 26, y0 - p * VH * .75, (2 + 4 * rnd(i, 23)) * (1 - p), [1, .5, .12], hot * (1 - p), true, .2); }
      g.gl.blendFunc(g.gl.ONE, g.gl.ONE_MINUS_SRC_ALPHA);
      g.draw(null, { mode: 3, x: X, y: br + 20 * s, w: Kw * .95, h: 640 * s, tint: [1, .88, .74], a: .30 * hot });
    }
  }

  // ---------- 4–5. Табақ: ет, тұздық, соңы
  D(t, c, now) {
    if (t < 73) return;
    const g = this.g, { x: X, y: Y, s } = this.sD(), { P, VH } = this;
    const end = S(K(t, 94, 97)), W = 1000 * s * (1 + .04 * end), u = W / 1000;
    const inn1 = K(t, 73, 76), q = ring((t - 76) * .9) * .06, y0 = Y - (1 - inn1 * inn1) * VH * 1.2;
    const T = (x, y) => [X + x * u, Y + y * u];

    if (t > 94) g.draw('medal', { mode: 7, x: X, y: Y - 400 * u, py: .5, w: (P ? 900 : 940) * mix(.5, 1, back(K(t, 94.5, 98.5))), r: t * .05 + (c % 6283) * .015, tint: [1, 1, 1], a: .22 * K(t, 94.8, 97) });

    // табақтың артындағылар
    const jump = (t0, n, x, y, h, from = -VH * 1.1) => {
      const k = K(t, t0, t0 + 2.4);
      if (k <= 0) return false;
      if (k < 1) { g.draw(n + '-ush', { x, y: y + (1 - k * k) * from - h * .5, py: .5, h: h * 1.05, r: (1 - k) * 1.2 }); return false; }
      return ring((t - t0 - 2.4) * .9) * .12;
    };
    const swap = t0 => t < t0 ? 0 : ring((t - t0) * 1.3) * .12;
    const hopY = (t0, A) => hump(K(t, t0, t0 + 1.4)) * A;
    const aP = T(-325, -262), pP = T(335, -250), bP = T(20, -270), low = end * -34 * u;
    const aq = jump(76.4, 'ata', aP[0], aP[1], 520 * u);
    if (aq !== false) {
      const n = t < 89.2 ? 'ata-qara' : t < 95 ? 'ata-shygyr' : 'ata-bata', h = t < 89.2 ? 560 : t < 95 ? 520 : 410;
      const e = aq + swap(89.2) + swap(95);
      g.draw(n, this.live(c, 0, { x: aP[0], y: aP[1] - hopY(94.3, 170 * u) + low, h: h * u, sx: 1 + e, sy: 1 - e, r: n === 'ata-shygyr' ? .05 * Math.sin(c * 5) : 0 }));
    }
    const pq = jump(77, 'apa', pP[0], pP[1], 520 * u);
    if (pq !== false) {
      const n = t < 87 ? 'apa-nyq' : t < 95.2 ? 'apa-quy' : 'apa-kese', h = n === 'apa-kese' ? 430 : 540, e = pq + swap(87) + swap(95.2);
      const fx = n === 'apa-kese' ? mix(pP[0], T(20, 0)[0], S(K(t, 94.4, 96.2))) : pP[0];
      g.draw(n, this.live(c, 1, { x: n === 'apa-kese' ? fx : pP[0] + (t > 94.4 ? (T(20, 0)[0] - pP[0]) * S(K(t, 94.4, 96.2)) : 0), y: pP[1] - hopY(94.5, 150 * u) + low, h: h * u, sx: 1 + e, sy: 1 - e }));
    }
    const ride = K(t, 79, 82.6), offK = K(t, 86.4, 88.6);
    if (offK >= 1) {
      const n = t < 95.4 ? 'bala-ura' : 'bala-toq', b = n === 'bala-ura' ? Math.abs(Math.sin(c * 3)) * 60 * u : 0, e = swap(95.4);
      const k2 = S(K(t, 94.6, 96.4)), x = mix(bP[0], T(345, 0)[0], k2);
      g.draw(n, this.live(c, 2, { x, y: bP[1] - b * (1 - k2) - hopY(94.6, 170 * u) + low, h: (n === 'bala-ura' ? 390 : 340) * u, sx: 1 + e, sy: 1 - e }));
    }

    // табақ пен ас
    this.shadow(X, Y - 16 * u, W * 1.14 * inn1, .42 * inn1);
    const o = { x: X, y: y0, w: W, sx: 1 + q, sy: 1 - q };
    const n1 = K(t, 77.4, 79), n2 = K(t, 82.4, 84.4), n3 = K(t, 91, 93);
    if (n1 < 1) g.draw('tabaq0', o);
    if (n1 > 0 && n2 < 1) g.draw('tabaq1', { ...o, a: n1 });
    if (n2 > 0 && n3 < 1) g.draw('tabaq2', { ...o, a: n2 });
    if (n3 > 0) g.draw('tabaq3', { ...o, a: n3 });

    const rain = (N, t0, span, dur, names, size, fade, seed, rx, yy) => {
      for (let i = 0; i < N; i++) {
        const a = t0 + i / N * span, d = K(t, a, a + dur); if (d <= 0) continue;
        const fa = 1 - K(t, fade[0], fade[1]); if (fa <= 0) return;
        const x = X + (rnd(i, seed) - .5) * rx * u, ty = Y - (yy + 70 * (1 - Math.abs(rnd(i, seed) - .5) * 2) - 60 * rnd(i, seed + 1)) * u;
        const b = d >= 1 ? ring((t - a - dur) * 1.2) * .16 : 0;
        g.draw(names[i % names.length], { x, y: mix(-VH * .75, ty, d * d), py: .5, w: size * u * (.85 + .3 * rnd(i, seed + 2)), r: (rnd(i, seed + 3) - .5) * (2 + 7 * (1 - d)), sx: 1 + b, sy: 1 - b, a: fa });
      }
    };
    rain(P ? 14 : 18, 75.4, 2.2, 1.8, ['j1', 'j2', 'j3', 'j4'], 150, [78.4, 79.6], 30, 640, 265);
    rain(P ? 13 : 17, 80, 2.6, 1.9, ['q1', 'et2', 'q2', 'q3', 'et1', 'q4'], 128, [83.6, 85], 40, 560, 310);
    rain(P ? 14 : 18, 88.2, 3.2, 1.9, ['p1', 'p2', 'p1'], 104, [92, 93.4], 50, 560, 340);

    // түймемен қосылған қазы
    if (t > 79.5) this.extra.forEach(e => {
      const age = now - e.at, d = K(age, 0, .55), b = ring((age - .55) * 2.2) * .22, i = e.i;
      const a = i * 2.399, r = Math.sqrt((i % 14 + .6) / 14), lift = Math.floor(i / 14) * 34;
      const x = X + Math.cos(a) * r * 230 * u, ty = Y - (330 + 95 * (1 - r) - Math.sin(a) * r * 62 + lift) * u;
      if (d >= 1) this.shadow(x, ty + 46 * u, 130 * u, .5);
      g.draw('q' + (1 + i % 4), { x, y: mix(-VH * .7, ty, d * d), py: .5, w: 122 * u, r: (rnd(i, 60) - .5) * 1.6 + (1 - d) * 5, sx: 1 + b, sy: 1 - b });
    });

    // Ерке қазыға мініп түседі
    if (ride > 0 && offK < 1) {
      const k = out(ride), x = mix(this.VW * .62, X + 60 * u, k), gal = ride >= 1 ? Math.abs(Math.sin(c * 4)) * 16 * u : 0;
      const y = mix(-VH * .55, Y - 372 * u, k) - 130 * hump(k) * u - gal - hump(offK) * 260 * u;
      if (offK < .55) g.draw('bala-shap', { x, y, py: 1, h: 400 * u, r: -.35 * (1 - k) + .05 * Math.sin(c * 4) + offK });
      else g.draw('bala-ush', { x, y: y - 150 * u, py: .5, h: 390 * u, r: offK * 5, a: 1 - K(offK, .9, 1) });
    }
    // апа тұздық құяды
    if (t > 88 && t < 94.4) {
      const a = K(t, 88, 88.6) * (1 - K(t, 93.4, 94.2)), grow = K(t, 88, 89.4) * (1.02);
      const [sx, sy] = T(335 - 540 * .615 * .45, -250 - 540 * .70);
      g.draw(null, { mode: 4, x: sx, y: sy, py: 0, w: 92 * u, h: 270 * u, k: Math.max(.02, grow), a });
    }
    const st = K(t, 84, 87) * .2 + end * .16;
    g.draw(null, { mode: 3, x: X, y: Y - 350 * u, w: W * .8, h: 560 * u, tint: [1, 1, 1], a: st });
  }
}
