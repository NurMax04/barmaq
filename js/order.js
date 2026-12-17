// Тапсырыс. Баға мен нөмірді осы жерден өзгертіңіз.
const PHONE = '';                 // мысалы '77001234567'. Бос тұрса, WhatsApp кімге жіберуді өзі сұрайды
const PER = 4500;                 // бір адамға, теңге
const NEED = [['Жайма', 120, 'г'], ['Ет', 250, 'г'], ['Қазы', 80, 'г'], ['Сорпа', 1, 'кесе']];
const SIDES = [
  { id: 'kazy', img: 'q1', name: 'Қосымша қазы', note: 'бір тілім', price: 900 },
  { id: 'tuzdyq', img: 'piyaz-kese', name: 'Қосымша тұздық', note: 'пиязы мол', price: 700 },
  { id: 'kese', img: 'kese', name: 'Ақ сорпа', note: 'бір кесе', price: 600 },
  { id: 'bauyrsaq', img: 'bauyrsaq', name: 'Бауырсақ', note: 'бір табақша', price: 1200 },
];
const MIN = 2, MAX = 20;
const $ = s => document.querySelector(s), fmt = n => n.toLocaleString('ru-RU').replace(/ /g, ' ');
const q = Object.fromEntries(SIDES.map(s => [s.id, 0]));
let n = 6;

$('#sides').innerHTML = SIDES.map(s => `<div class="side"><img src="img/${s.img}.webp" alt="" loading="lazy"><span>${s.name}<small>${s.note}</small></span><span>${fmt(s.price)} ₸</span>
<span class="qty"><button type="button" data-s="${s.id}" data-d="-1" aria-label="${s.name}: азайту">−</button><output data-o="${s.id}">0</output><button type="button" data-s="${s.id}" data-d="1" aria-label="${s.name}: қосу">+</button></span></div>`).join('');

const kg = g => g >= 1000 ? `${(g / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} кг` : `${g} г`;
const total = () => n * PER + SIDES.reduce((a, s) => a + q[s.id] * s.price, 0);
const size = () => n <= 4 ? 'Шағын табақ. Бір үйдің адамдарына жетеді.' : n <= 8 ? 'Орта табақ. Бәрі бір табақтан жейді.' : n <= 14 ? 'Бас табақ. Екі адам көтереді.' : 'Екі бас табақ. Есікті кеңірек ашып қойыңыз.';
let shown = '', wasN = n, wasSum = 0, raf = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// сан өзгерген жағына қарай домалайды, сома санап шығады
const roll = (el, d) => calm || el.animate([{ transform: `translateY(${d * 45}%) scale(.8,1.15)`, opacity: 0 }, { transform: `translateY(${d * -7}%) scale(1.08,.94)`, opacity: 1, offset: .6 }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.3,1)' });
function sum(to) {
  const from = wasSum, t0 = performance.now(); wasSum = to; cancelAnimationFrame(raf);
  if (calm || !from) return void ($('#sum').textContent = fmt(to) + ' ₸');
  const f = t => { const k = Math.min(1, (t - t0) / 380), e = 1 - (1 - k) ** 3; $('#sum').textContent = fmt(k < 1 ? Math.round((from + (to - from) * e) / 100) * 100 : to) + ' ₸'; if (k < 1) raf = requestAnimationFrame(f); };
  raf = requestAnimationFrame(f);
}
function draw() {
  if (n !== wasN) { roll($('#adam'), Math.sign(n - wasN)); wasN = n; }
  $('#adam').textContent = n; $('#size').textContent = size();
  $('.dish').style.setProperty('--k', (n - MIN) / (MAX - MIN));
  $('#need').innerHTML = NEED.map(([a, b, u]) => `<div><dt>${a}</dt><dd>${u === 'г' ? kg(b * n) : b * n + ' ' + u}</dd></div>`).join('');
  sum(total());
  document.querySelectorAll('[data-o]').forEach(o => { const v = q[o.dataset.o], w = +o.textContent; if (v !== w) { roll(o, Math.sign(v - w)); o.textContent = v; } });
  document.querySelectorAll('.count button').forEach(b => b.disabled = b.dataset.d < 0 ? n <= MIN : n >= MAX);
  const on = SIDES.filter(s => q[s.id]), key = on.map(s => s.id).join();
  if (key !== shown) { shown = key; const box = $('.adds'); [...box.children].forEach(i => on.some(s => s.id === i.dataset.i) || i.remove()); on.forEach(s => { if (!box.querySelector(`[data-i=${s.id}]`)) { const i = new Image(); i.src = `img/${s.img}.webp`; i.alt = ''; i.dataset.i = s.id; box.append(i); } }); }
}
$('#form').addEventListener('click', e => {
  const b = e.target.closest('button[data-d]'); if (!b) return;
  const d = +b.dataset.d;
  if (b.dataset.s) q[b.dataset.s] = Math.max(0, Math.min(40, q[b.dataset.s] + d)); else n = Math.max(MIN, Math.min(MAX, n + d));
  draw();
});
addEventListener('kazy', () => { q.kazy = Math.min(40, q.kazy + 1); draw(); });
$('#form').addEventListener('submit', e => {
  e.preventDefault();
  const lines = [`Сәлеметсіз бе! ${n} адамға бесбармақ керек.`, ...SIDES.filter(s => q[s.id]).map(s => `${s.name}: ${q[s.id]}`), `Барлығы: ${fmt(total())} ₸`];
  open(`https://wa.me/${PHONE}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
});
draw();
