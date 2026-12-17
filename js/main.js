import { Story } from './story.js';
import './order.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
// бес бармақ, бес қадам: санамақтағы саусақ аттарымен
const STEPS = [['Қамыр', 'Бас бармақ', 9, 24], ['Жайма', 'Балан үйрек', 34, 43], ['Сорпа', 'Ортан терек', 53, 65], ['Ет', 'Шылдыр шүмек', 73, 84], ['Тұздық', 'Кішкентай бөбек', 87.4, 91]];
const THEME = [[-1, 'kok'], [10, 'aq'], [53.8, 'qara'], [72.3, 'sary'], [94.5, 'kok']];

const top = $('.top'), track = $('.track'), caps = $$('.cap').map(el => ({ el, a: +el.dataset.from, b: +el.dataset.to, l: +(el.dataset.l2 || el.dataset.from) }));
const ol = $('.steps'), fingers = $$('#alaqan rect'), label = $('#qadam');
let story;
STEPS.forEach(([n, f, , at]) => {
  const li = document.createElement('li'), b = document.createElement('button');
  b.type = 'button'; b.textContent = n; b.title = f; b.onclick = () => story && scrollTo({ top: story.yOf(at), behavior: 'smooth' });
  li.append(b); ol.append(li);
});
const lis = [...ol.children];
let theme = '', step = -2;

function ui(t, below) {
  for (const c of caps) { const on = t >= c.a && t < c.b && !below; if (on !== c.on) c.el.classList.toggle('on', c.on = on); const said = on && t >= c.l; if (said !== c.said) c.el.classList.toggle('said', c.said = said); }
  let th = below || THEME.reduce((r, x) => t >= x[0] ? x[1] : r, 'kok');
  if (th !== theme) document.body.dataset.theme = theme = th;
  const s = STEPS.reduce((r, x, i) => t >= x[2] ? i : r, -1);
  if (s !== step) {
    step = s; document.body.classList.toggle('pisip', s >= 0);
    fingers.forEach((f, i) => f.classList.toggle('on', i <= s));
    lis.forEach((l, i) => i === s ? l.setAttribute('aria-current', 'step') : l.removeAttribute('aria-current'));
    label.textContent = s < 0 ? 'Бес бармақ, бес қадам' : `${STEPS[s][1]}: ${STEPS[s][0].toLowerCase()}`;
  }
}

// бөлімдердегі тақырып түсі
const below = () => { for (const [id, th] of [['footer', 'kok'], ['.sybaga', 'sary'], ['.order', 'aq']]) if ($(id).getBoundingClientRect().top < 44) return th; return ''; };

try {
  story = new Story($('#sahna'), track);
  window.story = story;
  let last = performance.now(), live = false;
  const tick = ms => {
    requestAnimationFrame(tick);
    const dt = Math.min(.05, (ms - last) / 1000); last = ms;
    story.scroll();
    const b = story.on && story.target < 100 ? '' : below();
    if (story.on) story.frame(ms / 1000, dt);
    ui(story.t, b);
    const far = $('.order').getBoundingClientRect().top < -30;        // төменде тақырып мәтінге мінбесін
    if (far !== tick.far) top.classList.toggle('off', tick.far = far);
  };
  ui(0, '');
  story.load(() => {}).then(() => { if (!live) { live = true; story.scroll(); story.t = story.target; requestAnimationFrame(tick); } });
} catch (e) {                                  // WebGL2 жоқ құрылғы: дайын сурет
  console.warn(e); $('#sahna').hidden = true; $('.nogl').hidden = false; track.style.height = '100vh'; ui(0, '');
  $('.bar').hidden = true;
}

// қазы қосу түймесі: сахнада түседі, тапсырысқа да қосылады
$('#kazy').onclick = () => { if (!story || story.extra.length >= 40) return; story.addKazy(); $('#kazyN').textContent = story.extra.length; dispatchEvent(new CustomEvent('kazy')); };
$$('a[href="#pisiru"]').forEach(a => a.onclick = e => { e.preventDefault(); if (story) scrollTo({ top: story.yOf(24), behavior: 'smooth' }); });
