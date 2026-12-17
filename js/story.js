// Скролл сценарийі. t = 0..100: скроллдың қай жерде екені. c = секунд, тірі қозғалыс үшін.
import { Stage } from './gl.js?v=2';
import { EYES, ATLAS, HAT } from './parts.js?v=2';

// сурет: [қай жерден, қай жерге дейін керек]. Жүктеу кезегі скролл орнына қарай таңдалады
const SPRITES = {
  ata0: [0, 9], apa0: [0, 9], bala0: [0, 9], medal: [0, 11], atlas: [0, 100], 'ata-qara': [4, 89], qamyr: [5, 23],
  'ata-ush': [9, 78], 'apa-ush': [9, 79], 'bala-ush': [9, 89], kulshe: [20, 46], 'apa-otyr': [21, 34], 'ata-batty': [22, 34], 'bala-ura': [22, 95],
  oqtau: [33, 51], 'apa-bas': [34, 50], 'ata-iter': [35, 50], 'bala-iter': [36, 50], jaima: [37, 51], pyshaq: [47, 52], kesik: [48, 52],
  j1: [50, 80], j2: [50, 80], j3: [50, 80], j4: [50, 80], qazan: [54, 76], fire: [54, 74], 'ata-bylga': [57, 73], 'bala-asyl': [58, 73], 'apa-nyq': [59, 88],
  tabaq0: [73, 79], tabaq1: [77, 85], 'bala-shap': [79, 88], q1: [79, 100], q2: [79, 100], q3: [79, 100], q4: [79, 100], et1: [80, 85], et2: [80, 85],
  tabaq2: [82, 93], 'apa-quy': [86, 96], p1: [87, 94], p2: [88, 94], 'ata-shygyr': [89, 95], tabaq3: [91, 100], 'ata-bata': [94, 100], 'apa-kese': [95, 100], 'bala-toq': [95, 100],
};
const HERO = ['ata0', 'apa0', 'bala0', 'medal'];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const C = { kok: rgb('#14A3B8'), aq: rgb('#FFFFFF'), qara: rgb('#150905'), sary: rgb('#FFC640') };
const FLOUR = [.97, .93, .86], DOUGH = [.95, .88, .76], FAT = [1, .80, .34], DUSK = [.10, .05, .03];

const K = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const S = x => x * x * (3 - 2 * x);
const mix = (a, b, k) => a + (b - a) * k;
const out = x => 1 - (1 - x) ** 3;
const inn = x => x * x * x;
const back = x => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
const hump = x => 4 * x * (1 - x);
const ring = x => x <= 0 ? 0 : Math.exp(-x * 2.6) * Math.sin(x * 9);      // жерге түскендегі серіппе
// қалып ауысуы: алдымен жиырылады, дәл ең жаншылған сәтте сурет ауысады, сосын серпіледі
const swap = (t, t0, A = .17) => t < t0 - .9 ? 0 : t < t0 ? A * S((t - t0 + .9) / .9) : A * Math.exp(-(t - t0) * 2.1) * Math.cos((t - t0) * 7.5);
const float = k => k + .115 * Math.sin(2 * Math.PI * k);                  // ауада баяулау
const R = new Float32Array(8192).map((_, i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); });
const rnd = (i, n = 0) => R[(i * 61 + n * 397) & 8191];
const ZOOM = [[0, 1], [9, 1], [12, 1.035], [21, 1], [36, 1], [46, 1.04], [51, 1], [59, 1], [70, 1.045], [74, 1], [79, 1], [86, 1.03], [94, 1], [100, 1.02]];
const ATA_USH = 641 / 728;                                                // қалпағы бөлек қиылған, бойы қысқарды

export class Story {
  constructor(canvas, track) {
    this.g = new Stage(canvas); this.track = track; this.canvas = canvas;
    this.t = this.target = this.v = 0; this.extra = []; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.born = null; this.on = true; this.q = 1; this.hopAt = {}; this.hits = []; this.bump = -9; this.sh = -99; this.look = this.lookTo = 0;
    this.resize(); this.measure();
    new ResizeObserver(() => { this.resize(); this.measure(); }).observe(canvas.parentElement);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.g.init(); this.lost = false; this.load(); });
  }
  resize() {
    const r = this.canvas.parentElement, w = r.clientWidth, h = r.clientHeight;
    if (!w || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    const P = this.P = w / h < .85;
    this.maxDpr = Math.min(devicePixelRatio || 1, P ? 3 : 2);
    this.g.size(w, h, Math.max(1, this.maxDpr * this.q));
    const z = P ? w / 900 : Math.min(w / 1600, h / 900);
    this.z = z; this.VW = w / z; this.VH = h / z;
    this.s = P ? Math.min(1, this.VH * .42 / 800) : 1;
    this.G = this.VH / 2 - (P ? 300 * Math.min(1, this.VH / 1800) : 100);
    this.dx = P ? 0 : Math.min(120, (this.VW - 1600) * .18);
  }
  // орындар алдын ала есептеледі: скролл кезінде браузерден орын сұралмайды
  measure() { const r = this.track.getBoundingClientRect(); this.top = r.top + scrollY; this.len = r.height - this.h; }
  scroll() {
    this.target = Math.min(1, Math.max(0, (scrollY - this.top) / this.len)) * 100;
    this.on = scrollY < this.top + this.len + this.h + 40;
  }
  yOf(t) { return this.top + this.len * t / 100; }

  async load() {
    const g = this.g, first = this.born === null, idle = () => new Promise(r => (window.requestIdleCallback || setTimeout)(r, window.requestIdleCallback ? { timeout: 120 } : 16));
    this.queue = [];
    const put = (n, b) => { g.add(n, b, n === 'medal'); if (n === 'atlas') g.atlas(n, ATLAS); };
    await Promise.all(HERO.map(async n => put(n, await g.fetch(`img/${n}.webp?v=2`, true))));
    if (first) this.born = performance.now() / 1000;
    const left = new Set(Object.keys(SPRITES).filter(n => !HERO.includes(n)));
    const far = n => { const [a, b] = SPRITES[n], t = this.target; return t < a ? a - t : t > b ? 60 + t - b : 0; };
    const work = async () => {
      while (left.size) {
        let n = null; for (const x of left) if (n === null || far(x) < far(n)) n = x;
        left.delete(n);
        for (let k = 0; k < 3; k++) try { const b = await g.fetch(`img/${n}.webp?v=2`); await new Promise(ok => this.queue.push([n, b, ok, put])); break; } catch (e) { await new Promise(r => setTimeout(r, 700 * (k + 1))); }
      }
    };
    this.ready = Promise.all([g.rest(idle), ...Array.from({ length: 5 }, work)]);
  }
  pump() { const x = this.queue?.shift(); if (x && !this.lost) { x[3](x[0], x[1]); x[2](); } }     // кадрына бір сурет қана

  // құрылғы үлгермесе ғана айқындық сәл түседі (ешқашан 1,9 есе тығыздықтан төмен емес); көмектеспесе, қайтарылады
  adapt(ms) {
    if (this.locked || ms > 250) return; (this.ms ||= []).push(ms); if (this.ms.length < 70) return;
    const m = this.ms.sort((a, b) => a - b)[35]; this.ms = [];
    if (this.was) { if (m > this.was * .88) { this.q = this.qWas; this.locked = true; } this.was = 0; }
    else if (m > 21 && this.maxDpr * this.q * .8 > 1.9) { this.was = m; this.qWas = this.q; this.q *= .8; }
    else return;
    this.g.size(this.w, this.h, Math.max(1, this.maxDpr * this.q));
  }

  addKazy(now) { this.extra.push({ at: now, i: this.extra.length }); this.bump = now + .55; }
  tap(cx, cy, now) {
    const n = this.hit(cx, cy); if (this.t > 95.5 && now - this.sh > 1.2) this.sh = now;
    if (n) this.hopAt[n] = now; return n;
  }
  hit(cx, cy) {
    const x = (cx - this.w / 2) / this.zz, y = (cy - this.h / 2) / this.zz;
    for (let i = this.hits.length - 1; i >= 0; i--) { const h = this.hits[i]; if (Math.abs(x - h[1]) < h[3] / 2 && y > h[2] - h[4] && y < h[2]) return h[0]; }
    return null;
  }

  frame(now, dt) {
    if (this.lost) return;
    const d = this.target - this.t, g = this.g;
    this.t += Math.abs(d) < .002 ? d : d * (1 - Math.exp(-dt * 9));
    this.v += (d - this.v) * (1 - Math.exp(-dt * 14)); this.look += (this.lookTo - this.look) * (1 - Math.exp(-dt * 5));
    const t = this.t, c = this.c = this.calm ? 0 : now; this.now = now; this.hits.length = 0;
    let z = 1; for (let i = 1; i < ZOOM.length; i++) if (t <= ZOOM[i][0]) { z = mix(ZOOM[i - 1][1], ZOOM[i][1], S(K(t, ZOOM[i - 1][0], ZOOM[i][0]))); break; }
    const shake = this.calm ? 0 : ring((t - 9) * .9) * 26 + ring((t - 21.4) * .9) * 12 + ring((t - 59) * .9) * 10 + ring((t - 76) * .9) * 16 + ring((now - this.bump) * 2.6) * 5;
    this.zz = this.z * z; g.cam[0] = this.look * 9; g.cam[1] = -shake; g.cam[2] = this.zz;
    this.bg(t, now);
    if (t < 23) this.A(t, c, now);
    if (t >= 9.25 && t < 60) this.B(t, c);
    if (t >= 50.4 && t < 79) this.Cc(t, c, now);
    if (t >= 73) this.D(t, c, now);
    g.end();
  }

  // ---------- құралдар
  bg(t, now) {
    const { VW, VH } = this, B = this.sB(), Q = this.sC(), D = this.sD();
    const w = [[9, 13.5, 'kok', 'aq', B.x, B.y], [53, 58, 'aq', 'qara', Q.x, Q.y], [71.5, 75.5, 'qara', 'sary', Q.x, Q.y - 300], [93.6, 97.4, 'sary', 'kok', D.x, D.y - 200]];
    let a = null; for (const x of w) if (t > x[0]) a = x;
    const k = a ? K(t, a[0], a[1]) : 1;
    this.g.begin(now, a ? C[a[k < 1 ? 2 : 3]] : C.kok);
    if (k < 1) this.g.draw(null, { p: 'bg', x: 0, y: 0, py: .5, w: VW + 160, h: VH + 160, tint: C[a[2]], glow: C[a[3]], k: out(k) * Math.hypot(VW, VH) * 1.15, cx: a[4], cy: a[5] });
  }
  shadow(x, y, w, a = .3) { this.g.draw(null, { p: 'shadow', x, y, py: .5, w, h: w * .2, a, tint: DUSK }); }
  drop(x, y, r, tint, a = 1, add = false, soft = .75) { this.g.dot(x, y, r, tint, a, add, soft); }
  puff(x, y, k, s, col = FLOUR, n = 10) {                                  // табан астынан шыққан тозаң
    if (k <= 0 || k >= 1) return;
    for (let i = 0; i < n; i++) { const d = (i / (n - 1) - .5) * 2, r = out(k) * (90 + 70 * rnd(i, 90)) * s; this.drop(x + d * r, y - (1 - Math.abs(d)) * r * .35 - 26 * k * s * rnd(i, 91), (12 + 20 * rnd(i, 92)) * (1 + k) * s, col, .75 * (1 - k), false, .08); }
  }
  // тыныс алу, скроллға қарай шалқаю, тінтуірге қарай бұрылу
  live(p, o) {
    const c = this.c, b = Math.sin(c * 2.1 + p);
    o.sy = (o.sy || 1) * (1 + .009 * b); o.sx = (o.sx || 1) * (1 - .006 * b);
    o.bend = (o.bend || 0) + .016 * Math.sin(c * 1.1 + p) + .022 * this.look + Math.max(-.14, Math.min(.14, this.v * .014));
    return o;
  }
  // кейіпкер: суреті, көз жұмуы, басқанда секіруі
  cook(n, o, seed, shut = 0) {
    const g = this.g, T = g.tex[n]; if (!T) return;
    const who = n[0] === 'b' ? 'bala' : n.slice(0, 3), h = o.h, w = h * T.ar, age = this.now - (this.hopAt[who] ?? -9);
    this.hits.push([who, o.x, o.y + (1 - (o.py ?? 1)) * h, w, h]);
    if (age < 1.4) { const q = ring((age - .44) * 2.4) * .16, pre = age < .1 ? age : 0; o.y -= hump(Math.min(1, age / .44)) * h * .2; o.sx = (o.sx || 1) * (1 + q + pre); o.sy = (o.sy || 1) * (1 - q - pre); if (age < .5) shut = 1; }
    g.draw(n, o);
    const E = EYES[n]; if (!E) return;
    const P = 2.9 + seed * .8, f = (this.c + seed * 1.7 + .6) % P, a = Math.max(shut, this.calm || f > .17 ? 0 : Math.min(1, hump(f / .17) * 2.6));
    if (a > .02) g.draw('z-' + n, { ...o, w, h, rect: E, a: (o.a ?? 1) * a, now: true });
  }
  // ауадағы кейіпкер: қол-аяғы сермеледі, жылдамдығына қарай созылады, атаның қалпағы кешігіп жүреді
  air(n, o, vy = 0) {
    const c = this.c, g = this.g, ph = o.h;
    const k = Math.max(-1, Math.min(1, vy)), f = Math.abs(k);
    o.sy = (o.sy || 1) * (1 + .13 * f); o.sx = (o.sx || 1) * (1 - .08 * f); o.py = .5;
    o.bend = (o.bend || 0) + .07 * Math.sin(c * 5.2 + ph) - .05 * k; o.jelly = .55; o.r = (o.r || 0) + .05 * Math.sin(c * 3.1 + ph);
    if (n === 'ata') o.h *= ATA_USH;
    this.cook(n + '-ush', o, ph % 3, 0);
    const T = g.tex['ata-ush'];
    if (n === 'ata' && T) {
      const w = o.h * T.ar, X = (HAT[0] - .5) * w, Y = (HAT[1] - .5) * o.h * o.sy + k * 46 - 10 - 14 * Math.sin(c * 4), r = o.r, cs = Math.cos(r), sn = Math.sin(r);
      g.draw('qalpaq', { x: o.x + cs * X - sn * Y, y: o.y + sn * X + cs * Y, py: .5, h: HAT[2] * o.h, r: r + .3 * Math.sin(c * 2.3 + ph) + k * .35, tint: o.tint, glow: o.glow });
    }
  }
  // ауада айналған жұқа зат: қырымен де көрінеді
  tumble(n, o, ph) { const f = Math.cos(ph); o.sx = (o.sx || 1) * (.30 + .70 * Math.abs(f)); o.bend = (o.bend || 0) + .16 * Math.sin(ph * 1.3); this.g.draw(n, o); }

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
    if (t < 11) {                                                        // артындағы шаңырақ өрнегі
      const k = K(t, 9, 11), r = P ? 900 : 1010, mx = P ? 0 : 300 + this.dx;
      g.draw('medal', { p: 'mask', x: mx - this.look * 16, y: P ? this.G - 380 * this.s : 0, py: .5, w: r * (1 + k * .4), r: t * .05 + (c % 6283) * .015, a: .17 * (1 - k) });
    }
    if (t < 9.25) {
      const age = this.born === null ? 0 : now - this.born, fear = K(t, 5.5, 9);
      [['ata', 0, .05], ['apa', .9, .22], ['bala', 2.1, .42]].forEach(([n, ph, d]) => {
        const [x, y, h] = H[n], q = this.calm ? 1 : K(age, d, d + .46), land = age - d - .46;
        const sq = this.calm ? 0 : ring(land * 1.7) * .17, up = n === 'ata' && t > 4.3, e = n === 'ata' ? swap(t, 4.3) : 0;
        const jit = fear * 2.6 * Math.sin(c * 47 + ph * 9) * (this.calm ? 0 : 1);
        this.shadow(x, y - 4, h * (n === 'apa' ? .95 : .5) * (.4 + .6 * q), .34 * q);
        if (land < 1) this.puff(x, y - 6, land / .55, 1, [1, 1, 1], 8);
        this.cook(up ? 'ata-qara' : n + '0', this.live(ph, { x: x + jit, y: y - (1 - q * q) * VH * 1.1, h: up ? h * 1.07 : h, sx: (1 + sq + e) * (1 - .1 * (q < 1 ? 1 : 0)), sy: (1 - sq - e) * (1 + .14 * (q < 1 ? 1 : 0)) * (1 - fear * (n === 'apa' ? .05 : .09)), bend: fear * (n === 'bala' ? .05 : -.03) }), ph, n === 'ata' ? 0 : K(t, 8.1, 8.7));
      });
    }
    if (t > 5) {                                                          // қамырдың көлеңкесі мен өзі
      const f = inn(K(t, 5.8, 9)), w = 600 * B.s * (P ? 1.15 : 1), by = B.y + 190 * B.s;
      const hit = t - 9, q = ring(hit * .75) * .34, m = S(K(t, 20.6, 22.2)), st = t < 9 ? .16 * f : 0;
      this.shadow(B.x, by - 12, w * 1.25 * f * (1 + Math.max(0, q) * .6), .42 * f * (1 - K(m, .6, 1)));
      if (m < 1) g.draw('qamyr', { x: B.x, y: mix(-VH / 2 - 100, by, f), w, sx: (1 + q - st * .6) * (1 + m * .75), sy: (1 - q + st) * (1 - m * .5), a: 1 - K(m, .55, 1), jelly: hit > 0 ? .9 * Math.exp(-hit * .45) : 0, r: (1 - f) * -.7 });
    }
    if (t > 9 && t < 17) for (let i = 0; i < 34; i++) {                   // ұн тозаңы
      const u = K(t, 9, 12.5 + rnd(i) * 4), an = Math.PI * (1 + rnd(i, 1)), r = (260 + 620 * rnd(i, 2)) * out(u);
      this.drop(B.x + Math.cos(an) * r, B.y + 170 * B.s + Math.sin(an) * r * .75 + 260 * u * u, (12 + 46 * rnd(i, 3)) * (1 + u), FLOUR, .8 * (1 - u), false, .1);
    }
  }
  // ауада ұшу: a нүктесінен b нүктесіне
  fly(n, t, t0, t1, a, b, h, A, turn) {
    const u = float(K(t, t0, t1));
    this.air(n, { x: mix(a[0], b[0], u), y: mix(a[1], b[1], u) - A * hump(u) - h * .5, h, r: turn * Math.sin(u * Math.PI * 2) }, (u - .5) * 2);
  }

  // ---------- 1–2. Қамыр мен жайма
  B(t, c) {
    const g = this.g, H = this.hero(), B = this.sB(), { x: X, y: Y, s } = B, { P, VH } = this;
    const at = (x, y) => [X + x * s, Y + y * s], up = P ? VH * .30 : 195, big = P ? 1.1 : 1;
    const roll = K(t, 36.5, 47), grow = S(roll), cy = Y + 205 * s;
    const beat = Math.abs(Math.sin(c * 3.2 + t * .6));

    if (t > 20.6 && t < 52) {                                             // нан
      const m = S(K(t, 20.6, 22.2)), land = ring((t - 21.4) * .9) * .16, thin = S(K(t, 37.5, 45)), w = 900 * s * mix(1, 1.2, grow);
      const kick = t > 23 && t < 33 ? Math.max(0, .3 - beat) * 3 : 0;      // Ерке түскен сайын қамыр дір етеді
      this.shadow(X, cy - 18 * s, w * 1.12, .3 * m * (1 - K(t, 50.5, 52)));
      if (thin < 1) g.draw('kulshe', { x: X, y: cy, w, sx: mix(.62, 1, m) * (1 + land + kick * .012), sy: mix(1.5, 1, m) * (1 - land - kick * .03) * mix(1, .84, grow), a: K(m, 0, .45), jelly: kick * .7 + 1.2 * Math.max(0, land) });
      const cut = K(t, 48.5, 50.3), gone = K(t, 50.6, 52);
      if (thin > 0) {
        const o = { x: X, y: cy + 4 * s, w: w * 1.02, sy: .9 };
        if (cut < 1) g.draw('jaima', { ...o, a: thin });
        if (cut > 0) g.draw('kesik', { ...o, a: 1 - gone, p: cut < 1 ? 'reveal' : 'sprite', k: cut * 1.02 });
      }
    }
    const ataIn = at(-310, 20), apaIn = at(0, 60), balaIn = at(305, 40);
    if (t < 22.6) this.fly('ata', t, 9.25, 22.6, H.ata, ataIn, 520 * s * big, up, 1.1);
    else if (t < 33.2) {                                                   // Сапар ата қамырға басымен кірген
      const w = Math.sin(c * 7), w2 = Math.sin(c * 9.3 + 1), e = ring((t - 22.6) * .9) * .24, pre = swap(t, 33.2, .22) * (t < 33.2 ? 1 : 0);
      this.shadow(ataIn[0], ataIn[1] - 4 * s, 330 * s, .4);
      g.draw('ata-batty', { x: ataIn[0], y: ataIn[1] + 6 * s, h: 400 * s, r: .05 * w + e * .6, bend: .12 * w + .05 * w2 + e, jelly: .5, sx: 1 + e + pre, sy: 1 - e - pre });
      for (let i = 0; i < 9; i++) this.drop(ataIn[0] + (i - 4) * 30 * s, ataIn[1] + (8 + (i % 2) * 8) * s, (20 + 9 * (i % 3)) * s, DOUGH, .85, false, .25);
      this.puff(ataIn[0], ataIn[1], K(t, 22.6, 25), s * 1.3);
      // қалпағы кейін түседі
      const f = K(t, 22.8, 25.6), hy = mix(-VH * .55, ataIn[1] + 96 * s, f * f), q = ring((t - 25.6) * .9);
      this.shadow(ataIn[0] + 52 * s, ataIn[1] + 92 * s, 150 * s * f, .34 * f);
      g.draw('qalpaq', { x: ataIn[0] + 52 * s, y: hy - hump(K(t, 25.6, 27)) * 34 * s, py: .94, h: 138 * s, r: (1 - f) * 5 - .12, sx: 1 + q * .16, sy: 1 - q * .16 });
    }
    if (t < 22) this.fly('bala', t, 9.25, 22, H.bala, balaIn, 400 * s * big, up * .9, -1.6);
    if (t < 21.4) this.fly('apa', t, 9.25, 21.4, H.apa, apaIn, 540 * s * big, up * .8, .25);
    else if (t < 34.2) {                                                   // Бибі апа отыра кетеді, күлкіден селкілдейді
      const q = ring((t - 21.4) * .9) * .2 + swap(t, 34.2) * .8, l = .012 * Math.sin(c * 13) * (.5 + .5 * Math.sin(c * 1.3));
      this.shadow(apaIn[0], apaIn[1] - 14 * s, 430 * s, .35);
      this.cook('apa-otyr', this.live(1, { x: apaIn[0], y: apaIn[1], h: 500 * s, sx: 1 + q - l, sy: 1 - q + l }), 1);
      this.puff(apaIn[0], apaIn[1] + 10 * s, K(t, 21.4, 24), s * 2.3, FLOUR, 14);
    }
    if (t >= 22 && t < 34) {                                               // Ерке: батут
      const q = Math.max(0, .3 - beat) * .55, air = beat > .3 ? .05 : 0;
      this.shadow(balaIn[0], balaIn[1] - 6 * s, 210 * s * (1 - beat * .4), .34);
      this.cook('bala-ura', { x: balaIn[0], y: balaIn[1] - beat * 160 * s, h: 370 * s, sx: 1 + q - air, sy: 1 - q + air, r: .14 * Math.sin(c * 1.6 + t * .3), bend: .05 * Math.cos(c * 6.4) }, 2);
    }

    if (t >= 33 && t < 53) {                                               // оқтау жаяды
      const st = roll * 3, o = .5 - .5 * Math.cos(2 * Math.PI * st), near = mix(.94, 1.08, o), push = roll > 0 && roll < 1 ? Math.sin(2 * Math.PI * st) : 0;
      const fall = K(t, 33.6, 36), inY = fall * fall, leave = inn(K(t, 47.2, 50.6)), q = ring((t - 36) * .9);
      const pinW = 900 * s * near, py = mix(-VH * .9, mix(-30, 62, o) * s, inY) + Y - leave * VH * 1.3 - hump(K(t, 36, 37)) * 26 * s;
      const hop = (from, to, t0, t1) => { const k = S(K(t, t0, t1)); return [mix(from[0], to[0], k), mix(from[1], to[1], k) - 280 * s * hump(k)]; };
      const ataH = 405 * s * near, balaH = 335 * s * near, apaH = 540 * s * near, off = inn(K(t, 47.8, 51.6)) * VH * 1.6, oops = swap(t, 47.8 + .9, .12) * (off < 5 ? 1 : 0);
      const aT = [X - pinW / 2 + 14 * s, py], bT = [X + pinW / 2 - 14 * s, py];
      if (t >= 34.2) {                                                     // апа оқтаудың артында
        const pY = mix(Y + 60 * s, py + 12 * s, inY) - hump(K(t, 34.2, 36.2)) * 130 * s;
        if (off < 5) this.cook('apa-bas', { x: X, y: pY, py: .70, h: apaH, clip: pY + 8 * s, sx: 1 + .03 * Math.abs(push) + q * .06, sy: 1 - .06 * Math.abs(push) - q * .06, bend: .04 * push + .01 * Math.sin(c * 2) }, 1, K(Math.abs(push), .8, .95));
        else this.air('apa', { x: X, y: Y - off - 120 * s, h: 520 * s, r: .2 + off * .0006 }, -1);
      }
      this.shadow(X, py + 56 * s * near, pinW * 1.02, .4 * inY * Math.max(0, 1 - leave * 3));
      g.draw('oqtau', { x: X, y: py, py: .5, w: pinW, r: (1 - inY) * .8 + leave * 1.4 + q * .03, sy: 1 + .035 * Math.sin(st * 26), sx: 1 - .02 * Math.abs(push) });
      if (roll > 0 && roll < 1) for (let i = 0; i < 12; i++) {              // оқтау астынан ұшқан ұн
        const f = (st * 2.4 + rnd(i)) % 1, e = i % 2 ? 1 : -1; this.drop(X + e * pinW * (.08 + .42 * rnd(i, 4)), py + (50 - 70 * hump(f)) * s, (7 + 15 * rnd(i, 5)) * s * (1 + f), FLOUR, .7 * Math.abs(push) * (1 - f), false, .1);
      }
      const a0 = hop(ataIn, [aT[0] - ataH * .39, aT[1] + ataH * .62], 33.2, 36.2), kA = K(t, 33.2, 36.2);
      if (kA < .86) this.air('ata', { x: a0[0], y: a0[1] - ataH * .5, h: 500 * s, r: Math.PI * (1 + kA * 1.16) }, kA * 2 - 1);
      else if (off < 5) { const l = ring((t - 35.8) * .9) * .14 + oops; this.shadow(a0[0], a0[1] - 4, 300 * s, .3); this.puff(a0[0], a0[1], K(t, 35.8, 37.8), s); this.cook('ata-iter', { x: a0[0], y: a0[1], h: ataH, bend: -.07 * push + .012 * Math.sin(c * 21) * Math.abs(push), sx: 1 + .03 * push + l, sy: 1 - .02 * push - l }, 0); }
      else this.air('ata', { x: a0[0] + off * .12, y: a0[1] - off * .95 - 160 * s, h: 500 * s, r: off * .002 }, -1);
      const b0 = hop(balaIn, [bT[0] + balaH * .40, bT[1] + balaH * .63], 33.6, 36.4), kB = K(t, 33.6, 36.4), slip = roll > 0 && roll < 1 ? 7 * Math.sin(c * 17) * Math.abs(push) * s : 0;
      if (kB < .88) this.air('bala', { x: b0[0], y: b0[1] - balaH * .5, h: 390 * s, r: kB * 6.28 }, kB * 2 - 1);
      else if (off < 5) { const l = ring((t - 36.1) * .9) * .14 + oops; this.shadow(b0[0], b0[1] - 4, 260 * s, .3); this.puff(b0[0], b0[1], K(t, 36.1, 38), s); this.cook('bala-iter', { x: b0[0] + slip, y: b0[1], h: balaH, bend: .09 * push, sx: 1 + .04 * push + l, sy: 1 - .02 * push - l }, 2); }
      else this.air('bala', { x: b0[0] - off * .1, y: b0[1] - off * 1.1 - 150 * s, h: 390 * s, r: -off * .004 }, -1);
    }
    if (t > 46.8 && t < 52.4) {                                            // пышақ тіліп өтеді
      const w = 1100 * s, e = S(K(t, 46.8, 48.5)), k = K(t, 48.5, 50.3), l = inn(K(t, 50.4, 52.4)), chop = k > 0 && k < 1 ? Math.abs(Math.sin(k * Math.PI * 8)) : k >= 1 ? 0 : 1;
      const x = X - w / 2 + k * w, y = cy - 175 * s + Math.abs(k - .5) * -20 * s;
      g.draw('pyshaq', { x: mix(X + w * .3, x, e) + l * 300 * s, y: mix(-VH * .7, y + 130 * s, e) - chop * 95 * s * e - l * VH, px: .03, py: .97, w: 520 * s, r: .1 - .2 * chop + (1 - e) * .8 + l });
      if (k > 0 && k < 1) for (let i = 0; i < 7; i++) this.drop(x + (rnd(i, 6) - .5) * 90 * s, y + (130 - 90 * (1 - chop) * rnd(i, 7)) * s, (6 + 10 * rnd(i, 8)) * s, FLOUR, .7 * (1 - chop), false, .15);
    }
  }

  // ---------- 3. Ұшқан тілімдер мен қазан
  Cc(t, c, now) {
    const g = this.g, B = this.sB(), Q = this.sC(), { x: X, s } = Q, { P, VH, VW } = this;
    const boil = K(t, 58, 62) * (1 - K(t, 71, 73)), land = ring((t - 59) * .9), rat = this.calm ? 0 : boil * Math.sin(c * 37) * Math.max(0, Math.sin(c * 2.3));
    const Kw = 800 * s, Kh = Kw * .6316, rise = K(t, 54, 59);
    const y0 = Q.y + (1 - back(rise)) * VH * .95 + inn(K(t, 71.6, 75.6)) * VH * 1.2 - Math.abs(rat) * 3, top = y0 - Kh, br = top + Kh * .19;
    const fl = .85 + .15 * Math.sin(now * 13) * Math.sin(now * 7.3), hot = K(t, 56, 59) * (1 - K(t, 71.6, 73.2));
    const tint = [1 - .06 * hot, 1 - .2 * hot, 1 - .3 * hot], glow = [.30 * hot * fl, .10 * hot * fl, 0], lit = { tint, glow };
    if (hot > 0) g.draw('fire', { p: 'fire', x: X, y: y0 + 70 * s, w: Kw * 1.75, h: Kw * .98, a: hot * .95 * fl });
    const come = (t0, n, x, y, h) => {                                    // жоғарыдан секіріп түсу, соңында қайта ұшу
      const k = K(t, t0, t0 + 3), off = inn(K(t, 71, 74.6));
      if (k <= 0 || off >= 1) return false;
      if (k < 1 || off > .004) { this.air(n, { x, y: y - (1 - k * k) * VH * 1.1 - off * VH * 1.4 - h * .5, h: h * 1.08, r: (1 - k) * 1.4 - off * 1.2, ...lit }, k < 1 ? 1 : -1); return false; }
      return ring((t - t0 - 3) * .9) * .17 + swap(t, 71.6, .15);
    };
    // Ерке қазанның арғы жиегіне асылып тұр, анда-санда тығылып қалады
    const bx = X + Kw * .17, by = top + Kh * .035, bq = come(58.4, 'bala', bx, by + 60 * s, 350 * s), hide = this.calm ? 0 : S(K(Math.sin(c * .9), .90, .985)) * 130 * s;
    if (bq !== false) this.cook('bala-asyl', this.live(2, { x: bx + 10 * s * Math.sin(c * 1.2), y: by + hide + 5 * s * Math.sin(c * 3), py: .40, h: 390 * s, sy: 1 - bq, sx: 1 + bq, clip: by + 44 * s, r: .06 * Math.sin(c * 1.7), ...lit }), 2);

    if (t > 54) {
      g.draw('qazan', { p: boil > 0 ? 'broth' : 'sprite', k: boil, x: X, y: y0, w: Kw, r: rat * .004, sx: 1 + land * .035, sy: 1 - land * .05, tint, glow: [.16 * hot * fl, .05 * hot * fl, 0] });
      if (boil > 0) for (let i = 0; i < 22; i++) {                          // көпіршік пен шашыраған май
        const f = c * (.7 + rnd(i) * .9) + rnd(i, 1), p = f % 1, j = i + Math.floor(f) * 23, an = rnd(j, 2) * 6.28, q = Math.sqrt(rnd(j, 3)) * .34;
        const x = X + Math.cos(an) * Kw * q, y = br + Math.sin(an) * Kh * q * .36, r = (6 + 15 * rnd(i, 4)) * s;
        this.drop(x, y, r * Math.min(1, p * 1.5), [1, .84, .42], .75 * boil * (1 - inn(p)), false, .55); this.drop(x - r * .25, y - r * .25, r * .3 * p, [1, 1, .9], .8 * boil * (1 - p), false, .4);
        if (i < 10) this.drop(x, y - hump(p) * (36 + 70 * rnd(j, 5)) * s, (4 + 3 * rnd(j, 6)) * s, FAT, boil * (1 - p * p), false, .5);
      }
    }
    for (let i = 0, N = P ? 18 : 26; i < N; i++) {                          // жайма тілімдері
      const a = rnd(i, 7) * 6.28, r = Math.sqrt(rnd(i, 8)), near = rnd(i, 9), f0 = 58.6 + i / N * 5.4, d = K(t, f0, f0 + 2.6);
      const tx = X + (rnd(i, 14) - .62) * Kw * .5, ty = br + (rnd(i, 15) - .5) * Kh * .1;
      const u = S(K(t, 50.4 + rnd(i, 12) * 1.4, 56 + rnd(i, 13) * 2)); if (u <= 0) continue;
      if (d < 1) {
        const hx = B.x + Math.cos(a) * r * 440 * B.s, hy = B.y + 10 + Math.sin(a) * r * 170 * B.s, ox = (rnd(i, 10) - .5) * Math.min(VW * .95, 1500), oy = -VH * (.12 + .33 * rnd(i, 11));
        const swirl = Math.sin(u * Math.PI) * 130 * (near - .5);
        this.tumble('j' + (1 + i % 4), { x: mix(mix(hx, ox, u), tx, S(d)) + swirl + 16 * Math.sin(c * .9 + i * 2) * u * (1 - d), y: mix(mix(hy, oy, u) + Math.sin(c * 1.4 + i) * 20 * u, ty, inn(d)), py: .5, w: 150 * B.s * mix(.95, .75 + .65 * near, u), r: (rnd(i, 16) - .5) * 5 * (u + d * 1.5) + Math.sin(c + i) * .16 * u, clip: d > .75 ? ty + 12 * s : 1e6, tint: [1.12 - .12 * hot, 1.1 - .28 * hot, 1.22 - .5 * hot] }, u * (3 + 3 * near) + d * 5 + .5 * Math.sin(c * 1.6 + i) * u);
      }
      const sp = K(t, f0 + 2.5, f0 + 4.1);
      if (sp > 0 && sp < 1) for (let j = 0; j < 8; j++) this.drop(tx + (rnd(i * 5 + j) - .5) * 230 * sp * s, ty - hump(sp) * (60 + 110 * rnd(j, i)) * s, (10 - 7 * sp) * s, FAT, 1, false, .55);
    }
    const ax = X - Kw * .37, ay = top + Kh * .20, aq = come(57.4, 'ata', ax, ay, 430 * s);      // ата қазанның жиегінде, ожаумен бұлғайды
    if (aq !== false) this.cook('ata-bylga', this.live(0, { x: ax, y: ay, px: .30, py: .985, h: 455 * s, sx: 1 + aq, sy: 1 - aq, r: .05 * Math.sin(c * 2.6), bend: .07 * Math.sin(c * 2.6 + 1), ...lit }), 0);
    const px = X + Kw * (P ? .46 : .66), pY = Q.y + 22 * s, ph = (P ? 440 : 520) * s, pq = come(59.4, 'apa', px, pY, ph);
    if (pq !== false) this.cook('apa-nyq', this.live(1, { x: px, y: pY, h: ph, sx: 1 + pq, sy: 1 - pq - .012 * Math.max(0, Math.sin(c * 5)), ...lit }), 1);
    if (hot > 0) {
      g.draw('fire', { p: 'fire', x: X, y: y0 + 78 * s, w: Kw * 1.2, h: Kw * .36, a: hot * .9 * fl });
      for (let i = 0; i < 34; i++) { const p = (now * (.16 + .26 * rnd(i, 20)) + rnd(i, 21)) % 1; this.drop(X + (rnd(i, 22) - .5) * Kw * 1.5 + Math.sin(now * 2 + i) * 34 * p, y0 - p * VH * .8, (2 + 5 * rnd(i, 23)) * (1 - p * .7), [1, .55 - .25 * p, .12], hot * (1 - p), true, .15); }
      g.draw(null, { p: 'steam', x: X, y: br + 20 * s, w: Kw * .95, h: 640 * s, tint: [1, .88, .74], a: .30 * hot });
    }
  }

  // ---------- 4–5. Табақ: ет, тұздық, соңы
  D(t, c, now) {
    const g = this.g, { x: X, y: Y, s } = this.sD(), { P, VH, VW } = this;
    const end = S(K(t, 94, 97)), W = 1000 * s * (1 + .04 * end), u = W / 1000, fell = K(t, 73, 76), ba = now - this.bump;
    const bump = ring(ba * 2.6) * .035, cheer = ba > 0 && ba < .5 ? hump(ba / .5) * 30 * u : 0;                    // қазы қосылғанда бәрі селк етеді
    const q = ring((t - 76) * .9) * .08 + bump, y0 = Y - (1 - fell * fell) * VH * 1.2, T = (x, y) => [X + x * u, Y + y * u];

    if (t > 94) g.draw('medal', { p: 'mask', x: X - this.look * 16, y: Y - 400 * u, py: .5, w: (P ? 900 : 940) * mix(.5, 1, back(K(t, 94.5, 98.5))), r: t * .05 + (c % 6283) * .03, a: .22 * K(t, 94.8, 97) });
    if (t > 96.3 && !this.shOn) { this.shOn = true; this.sh = now; } else if (t < 93) this.shOn = false;
    this.shashu(now, 0, u);

    const jump = (t0, n, x, y, h) => {
      const k = K(t, t0, t0 + 2.4); if (k <= 0) return false;
      if (k < 1) { this.air(n, { x, y: y - (1 - k * k) * VH * 1.1 - h * .5, h: h * 1.05, r: (1 - k) * 1.2 }, 1); return false; }
      return ring((t - t0 - 2.4) * .9) * .16;
    };
    const hopY = (t0, A) => hump(K(t, t0, t0 + 1.4)) * A, sway = end * .035 * Math.sin(c * 2.4);
    const aP = T(-325, -262), pP = T(335, -250), bP = T(20, -270), low = end * -34 * u, mid = T(20, 0)[0];
    const aq = jump(76.4, 'ata', aP[0], aP[1], 520 * u);
    if (aq !== false) {
      const n = t < 89.2 ? 'ata-qara' : t < 95 ? 'ata-shygyr' : 'ata-bata', hula = n === 'ata-shygyr';
      const e = aq + swap(t, 89.2) + swap(t, 95);
      this.cook(n, this.live(0, { x: aP[0] + (hula ? 9 * u * Math.sin(c * 5) : 0), y: aP[1] - hopY(94.3, 170 * u) + low - cheer, h: (n === 'ata-qara' ? 560 : hula ? 520 : 410) * u, sx: 1 + e, sy: 1 - e, r: hula ? .06 * Math.sin(c * 5) : sway, bend: hula ? .07 * Math.sin(c * 5 + 1.2) : 0 }), 0);
      const f = K(t, 87, 89.1);                                             // атаға арналған шеңбер
      if (f > 0 && t < 89.2) g.draw('p1', { x: aP[0] + 4 * u, y: mix(-VH * .75, aP[1] - 285 * u, f * f), py: .5, w: 215 * u, sy: mix(1, .38, f), r: (1 - f) * 2 });
    }
    const pq = jump(77, 'apa', pP[0], pP[1], 520 * u);
    if (pq !== false) {
      const n = t < 87 ? 'apa-nyq' : t < 95.2 ? 'apa-quy' : 'apa-kese', e = pq + swap(t, 87) + swap(t, 95.2), go = S(K(t, 94.4, 96.2)), pour = n === 'apa-quy' ? K(t, 87.6, 88.4) * (1 - K(t, 93.4, 94.2)) : 0;
      this.cook(n, this.live(1, { x: mix(pP[0], mid, go), y: pP[1] - hopY(94.5, 150 * u) + low - cheer * .7, h: (n === 'apa-kese' ? 430 : 540) * u, sx: 1 + e, sy: 1 - e, r: -.05 * pour + .012 * pour * Math.sin(c * 3) + sway }), 1);
    }
    const ride = K(t, 79, 82.6), offK = K(t, 86.4, 88.6);
    if (offK >= 1) {
      const ura = t < 95.4, b = ura ? Math.abs(Math.sin(c * 3)) : 0, e = swap(t, 95.4) + (ura ? Math.max(0, .3 - b) * .4 : ring((t - 88.6) * .9) * .1), k2 = S(K(t, 94.6, 96.4));
      this.cook(ura ? 'bala-ura' : 'bala-toq', this.live(2, { x: mix(bP[0], T(345, 0)[0], k2), y: bP[1] - b * 64 * u * (1 - k2) - hopY(94.6, 170 * u) + low, h: (ura ? 390 : 340) * u, sx: 1 + e, sy: 1 - e, r: sway }), 2);
    }

    this.shadow(X, Y - 16 * u, W * 1.14 * fell, .42 * fell);                // табақ пен ас
    this.puff(X, Y - 10 * u, K(t, 76, 78.6), u * 4.2, [1, .93, .74], 16);
    const o = { x: X, y: y0, w: W, sx: 1 + q, sy: 1 - q }, n1 = K(t, 77.4, 79), n2 = K(t, 82.4, 84.4), n3 = K(t, 91, 93);
    if (n1 < 1) g.draw('tabaq0', o);
    if (n1 > 0 && n2 < 1) g.draw('tabaq1', { ...o, a: n1 });
    if (n2 > 0 && n3 < 1) g.draw('tabaq2', { ...o, a: n2 });
    if (n3 > 0) g.draw('tabaq3', { ...o, a: n3 });

    const rain = (N, t0, span, dur, names, size, fade, seed, rx, yy, flat) => {
      const fa = 1 - K(t, fade[0], fade[1]); if (fa <= 0 || t < t0) return;
      for (let i = 0; i < N; i++) {
        const a = t0 + i / N * span, d = K(t, a, a + dur); if (d <= 0) break;
        const x = X + (rnd(i, seed) - .5) * rx * u, ty = Y - (yy + 70 * (1 - Math.abs(rnd(i, seed) - .5) * 2) - 60 * rnd(i, seed + 1)) * u, l = t - a - dur, b = d >= 1 ? ring(l * 1.1) * .22 : -.1 * d;
        this.tumble(names[i % names.length], { x, y: mix(-VH * .75, ty, d * d) - (d >= 1 ? hump(K(l, 0, .7)) * 34 * u : 0), py: .5, w: size * u * (.85 + .3 * rnd(i, seed + 2)), r: (rnd(i, seed + 3) - .5) * (2 + 7 * (1 - d)), sx: 1 + b, sy: (1 - b) * (flat ? mix(1, .62, K(d, .5, 1)) : 1), a: fa }, (1 - d) * (4 + 5 * rnd(i, seed + 4)));
      }
    };
    rain(P ? 14 : 18, 75.4, 2.2, 1.8, ['j1', 'j2', 'j3', 'j4'], 150, [78.4, 79.6], 30, 640, 265);
    rain(P ? 13 : 17, 80, 2.6, 1.9, ['q1', 'et2', 'q2', 'q3', 'et1', 'q4'], 128, [83.6, 85], 40, 560, 310);
    rain(P ? 14 : 18, 88.2, 3.2, 1.9, ['p1', 'p2', 'p1'], 104, [92, 93.4], 50, 560, 340, true);

    if (t > 79.5) for (const e of this.extra) {                             // түймемен қосылған қазы
      const age = now - e.at, d = K(age, 0, .55), b = d >= 1 ? ring((age - .55) * 2.2) * .26 : -.12 * d, i = e.i;
      const a = i * 2.399, r = Math.sqrt((i % 14 + .6) / 14), lift = Math.floor(i / 14) * 34;
      const x = X + Math.cos(a) * r * 230 * u, ty = Y - (330 + 95 * (1 - r) - Math.sin(a) * r * 62 + lift) * u + (d >= 1 ? bump * 160 * u : 0);
      if (d >= 1) this.shadow(x, ty + 46 * u, 130 * u, .5);
      g.draw('q' + (1 + i % 4), { x, y: mix(-VH * .7, ty, d * d) - hump(K(age, .55, .8)) * 40 * u, py: .5, w: 122 * u, r: (rnd(i, 60) - .5) * 1.6 + (1 - d) * 5, sx: 1 + b, sy: 1 - b });
      const f = K(age, .55, 1.05); if (f > 0 && f < 1) for (let j = 0; j < 9; j++) this.drop(x + (rnd(j, i + 61) - .5) * 260 * out(f) * u, ty - hump(f) * (40 + 90 * rnd(j, i + 62)) * u + 60 * f * u, (9 - 6 * f) * u, FAT, 1 - f * f, false, .5);
    }
    if (ride > 0 && offK < 1) {                                             // Ерке қазыға мініп түседі
      const k = out(ride), gal = ride >= 1 ? Math.abs(Math.sin(c * 4)) : 0, l = ring((t - 82.6) * .9) * .12 + (ride >= 1 ? Math.max(0, .25 - gal) * .3 : 0);
      const x = mix(VW * .62, X + 60 * u, k), y = mix(-VH * .55, Y - 372 * u, k) - 130 * hump(k) * u - gal * 20 * u - hump(offK) * 260 * u - cheer;
      if (offK < .5) this.cook('bala-shap', { x, y, h: 400 * u, r: -.35 * (1 - k) + .07 * Math.sin(c * 4) + offK, sx: 1 + l + swap(t, 87.5, .12), sy: 1 - l - swap(t, 87.5, .12), bend: .06 * Math.sin(c * 4 + 1) }, 2);
      else this.air('bala', { x, y: y - 150 * u, h: 390 * u, r: (offK - .5) * 6.3, a: 1 - K(offK, .92, 1) }, offK * 4 - 3);
    }
    if (t > 88 && t < 94.4) {                                               // апа тұздық құяды
      const a = K(t, 88, 88.6) * (1 - K(t, 93.4, 94.2)), gr = K(t, 88, 89.4), [sx, sy] = T(335 - 540 * .615 * .45, -250 - 540 * .70 + 10);
      g.draw(null, { p: 'sauce', x: sx, y: sy, py: 0, w: 92 * u, h: 270 * u, k: Math.max(.02, gr * 1.02), a });
      if (gr >= 1) for (let i = 0; i < 12; i++) { const f = c * (1.3 + rnd(i, 70)) + rnd(i, 71), p = f % 1, j = i + Math.floor(f) * 13; this.drop(sx + (rnd(j, 72) - .5) * 170 * p * u, sy + (262 - hump(p) * (30 + 70 * rnd(j, 73)) + 22 * p) * u, (8 - 5 * p) * u, [.95, .62, .14], a * (1 - p * p), false, .5); }
    }
    const st = K(t, 84, 87) * .2 + end * .16;
    if (st > 0) g.draw(null, { p: 'steam', x: X, y: Y - 350 * u, w: W * .8, h: 560 * u, a: st });
    this.shashu(now, 1, u);
  }
  // шашу: той-думанда шашылатын тәттілер мен тиын
  shashu(now, front, u) {
    const age = now - this.sh; if (this.calm || age < 0 || age > 5.5) return;
    const { VW, VH } = this, w0 = Math.min(VW, 1900);
    for (let i = front ? 0 : 1, N = this.P ? 34 : 46; i < N; i += 3) for (let j = i; j <= i + (front ? 1 : 0); j += 2) {
      const a = age - rnd(j, 80) * 1.7; if (a <= 0) continue;
      const y = -VH / 2 - 90 + (170 + 130 * rnd(j, 81)) * a + (front ? 330 : 250) * a * a; if (y > VH / 2 + 120) continue;
      const n = 1 + j % 8, coin = n === 4 || n === 8;
      this.tumble('s' + n, { x: (rnd(j, 82) - .5) * w0 * 1.02 + (rnd(j, 83) - .5) * 160 * a, y, py: .5, w: (front ? 88 : 62) * Math.max(.8, u), r: rnd(j, 84) * 6.3 + (rnd(j, 85) - .5) * 6 * a, now: true }, coin ? a * 7 + j : 0);
    }
  }
}
