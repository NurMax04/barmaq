import { Story } from './story.js?v=2';
import { EYES, ATLAS } from './parts.js?v=2';
import './order.js?v=2';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
// бес бармақ, бес қадам: санамақтағы саусақ аттарымен
const STEPS = [['Қамыр', 'Бас бармақ', 9, 24], ['Жайма', 'Балан үйрек', 34, 43], ['Сорпа', 'Ортан терек', 53, 65], ['Ет', 'Шылдыр шүмек', 73, 84], ['Тұздық', 'Кішкентай бөбек', 87.4, 91]];
const THEME = [[-1, 'kok'], [10, 'aq'], [53.8, 'qara'], [72.3, 'sary'], [94.5, 'kok']];

// мағыналы сөздерді әріпке бөлу; экран оқығышқа тақырып бүтін қалады
$$('[data-fx]').forEach(el => {
  const h = el.closest('h2'); h.setAttribute('aria-label', h.textContent.trim()); let i = 0;
  el.innerHTML = el.textContent.split(' ').map(w => `<span class="w" aria-hidden="true">${[...w].map(ch => `<i style="--i:${i++}">${ch}</i>`).join('')}</span>`).join(' ');
});

const top = $('.top'), track = $('.track'), caps = $$('.cap').map(el => ({ el, a: +el.dataset.from, b: +el.dataset.to, l: +(el.dataset.l2 || el.dataset.from) }));
const ol = $('.steps'), fingers = $$('#alaqan rect'), label = $('#qadam'), stage = $('.stage');
let story, theme = '', step = -2, far = false;
STEPS.forEach(([n, f, , at]) => {
  const li = document.createElement('li'), b = document.createElement('button');
  b.type = 'button'; b.textContent = n; b.title = f; b.onclick = () => story && scrollTo({ top: story.yOf(at), behavior: 'smooth' });
  li.append(b); ol.append(li);
});
const lis = [...ol.children];

function ui(t, below) {
  for (const c of caps) { const on = t >= c.a && t < c.b && !below; if (on !== c.on) c.el.classList.toggle('on', c.on = on); const said = on && t >= c.l; if (said !== c.said) c.el.classList.toggle('said', c.said = said); }
  let th = below; if (!th) for (const x of THEME) if (t >= x[0]) th = x[1];
  if (th !== theme) document.body.dataset.theme = theme = th;
  let s = -1; STEPS.forEach((x, i) => { if (t >= x[2]) s = i; });
  if (s !== step) {
    step = s; document.body.classList.toggle('pisip', s >= 0);
    fingers.forEach((f, i) => f.classList.toggle('on', i <= s));
    lis.forEach((l, i) => i === s ? l.setAttribute('aria-current', 'step') : l.removeAttribute('aria-current'));
    label.textContent = s < 0 ? 'Бес бармақ, бес қадам' : `${STEPS[s][1]}: ${STEPS[s][0].toLowerCase()}`;
  }
}

// бөлімдердің орны бір рет өлшенеді, скролл кезінде емес
let parts = [];
const measure = () => { parts = [['footer', 'kok'], ['.sybaga', 'sary'], ['.order', 'aq']].map(([q, th]) => [$(q).getBoundingClientRect().top + scrollY, th]); story?.measure(); };
const below = () => { for (const [y, th] of parts) if (y - scrollY < 44) return th; return ''; };

try {
  story = window.story = new Story($('#sahna'), track);
  measure(); new ResizeObserver(measure).observe(document.body);
  let last = performance.now();
  const tick = ms => {
    requestAnimationFrame(tick);
    const raw = ms - last, dt = Math.min(.05, raw / 1000); last = ms;
    story.scroll(); story.pump();
    if (story.on) { story.adapt(raw); story.frame(ms / 1000, dt); }
    ui(story.t, story.on && story.target < 100 ? '' : below());
    const f = parts[2][0] - scrollY < -30;                                // төменде тақырып мәтінге мінбесін
    if (f !== far) top.classList.toggle('off', far = f);
  };
  ui(0, '');
  story.scroll(); story.load().then(() => { story.scroll(); story.t = story.target; requestAnimationFrame(tick); });

  // кейіпкерді басса секіреді, тінтуірге қарай бұрылады
  const cv = $('#sahna'), xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('click', e => { if (story.tap(...xy(e), performance.now() / 1000)) navigator.vibrate?.(12); });
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    stage.addEventListener('pointermove', e => { story.lookTo = e.clientX / innerWidth * 2 - 1; if (e.target === cv) cv.style.cursor = story.hit(...xy(e)) ? 'pointer' : ''; }, { passive: true });
    stage.addEventListener('pointerleave', () => { story.lookTo = 0; });
  }
} catch (e) {                                  // WebGL2 жоқ құрылғы: дайын сурет
  console.warn(e); story = null; $('#sahna').hidden = true; $('.nogl').hidden = false; track.style.height = '100vh'; ui(0, '');
  $('.bar').hidden = true;
}

// қазы қосу түймесі: сахнада түседі, тапсырысқа да қосылады
$('#kazy').onclick = () => {
  if (!story || story.extra.length >= 40) return;
  story.addKazy(performance.now() / 1000); $('#kazyN').textContent = story.extra.length; dispatchEvent(new CustomEvent('kazy'));
  const h = $('#kazy').closest('.cap').querySelector('h2');
  setTimeout(() => { navigator.vibrate?.(18); h.classList.remove('hit'); void h.offsetWidth; h.classList.add('hit'); }, 550);
};
$$('a[href="#pisiru"]').forEach(a => a.onclick = e => { e.preventDefault(); if (story) scrollTo({ top: story.yOf(24), behavior: 'smooth' }); });

// сыбаға бөліміндегі Бибі апа да көзін жұмып қояды
const who = $('.who');
new IntersectionObserver(async (es, io) => {
  if (!es[0].isIntersecting) return; io.disconnect();
  const im = new Image(); im.src = 'img/atlas.webp?v=2'; await im.decode();
  const E = EYES['apa-kese'], A = ATLAS['z-apa-kese'], cv = document.createElement('canvas'), W = im.naturalWidth, H = im.naturalHeight;
  cv.width = Math.round(A[2] * W); cv.height = Math.round(A[3] * H); cv.getContext('2d').drawImage(im, Math.round(A[0] * W), Math.round(A[1] * H), cv.width, cv.height, 0, 0, cv.width, cv.height);
  cv.style.cssText = `left:${E[0] * 100}%;top:${E[1] * 100}%;width:${E[2] * 100}%;height:${E[3] * 100}%`; cv.setAttribute('aria-hidden', 'true'); who.append(cv);
}, { rootMargin: '300px' }).observe(who);
