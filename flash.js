const LEVELS = [['1', 'HSK 1', 300], ['2', 'HSK 2', 200], ['3', 'HSK 3', 500], ['4', 'HSK 4', 1000], ['5', 'HSK 5', 1600], ['6', 'HSK 6', 1800], ['7-9', 'HSK 7–9', 5600]];
const FKEY = 'hsk3-flash-v1', LASTKEY = 'hsk3-last-level';
const $ = id => document.getElementById(id);
let LV = '1', WORDS = [], S = {}, deck = [], i = 0, flipped = false;
const saved = () => { try { return JSON.parse(localStorage.getItem(FKEY) || '{}') } catch (e) { return {} } };
let all = saved();
const save = () => { try { localStorage.setItem(FKEY, JSON.stringify(all)) } catch (e) { } };
const st = w => S[w.id] || 'n';

function stats() {
  const k = WORDS.filter(w => st(w) === 'k').length, l = WORDS.filter(w => st(w) === 'l').length;
  $('fNew').textContent = WORDS.length - k - l; $('fLearn').textContent = l; $('fKnow').textContent = k;
  $('fPct').textContent = WORDS.length ? Math.round(100 * k / WORDS.length) + '%' : '–';
}
function pick() {
  const m = $('deck').value;
  deck = WORDS.filter(w => { const s = st(w); return m === 'all' || (m === 'todo' && s !== 'k') || (m === 'new' && s === 'n') || (m === 'learn' && s === 'l') || (m === 'know' && s === 'k') });
  if ($('shuf').checked) for (let a = deck.length - 1; a > 0; a--) { const b = Math.floor(Math.random() * (a + 1)); [deck[a], deck[b]] = [deck[b], deck[a]] }
  i = 0; flipped = false; draw();
}
function div(cls, text) { const d = document.createElement('div'); d.className = cls; d.textContent = text; return d }
function draw() {
  const c = $('fc'); c.replaceChildren();
  if (!deck.length) { c.append(div('fc-th', 'ไม่มีการ์ดในชุดนี้'), div('fc-en', 'ลองเปลี่ยนชุดการ์ดด้านบน')); ['prev', 'flip', 'next', 'no', 'yes'].forEach(x => $(x).disabled = true); return }
  ['prev', 'flip', 'next', 'no', 'yes'].forEach(x => $(x).disabled = false);
  const w = deck[i], s = st(w);
  c.append(div('fc-idx', `${i + 1} / ${deck.length}`));
  if (s !== 'n') c.append(div('fc-tag', s === 'k' ? 'จำได้แล้ว' : 'ยังไม่จำ'));
  const front = $('side').value;
  if (!flipped) {
    if (front === 'zh') { const z = div('fc-zh zh', w.zh); z.lang = 'zh-CN'; c.append(z) }
    else { c.append(div('fc-th', w.th)); if (w.pos) c.append(div('fc-pos', w.pos)) }
    c.append(div('fc-hint', 'แตะเพื่อพลิกดูเฉลย'));
  } else {
    const z = div('fc-zh sm zh', w.zh); z.lang = 'zh-CN'; c.append(z);
    c.append(div('fc-py', w.py.split('|').join(' / ')), div('fc-th', w.th), div('fc-en', w.en));
    if (w.pos) c.append(div('fc-pos', w.pos));
  }
}
function go(d) { if (!deck.length) return; i = (i + d + deck.length) % deck.length; flipped = false; draw() }
function rate(v) {
  if (!deck.length) return;
  S[deck[i].id] = v; all[LV] = S; save(); stats();
  const m = $('deck').value;
  if ((m === 'todo' && v === 'k') || (m === 'learn' && v === 'k') || (m === 'know' && v === 'l') || (m === 'new')) {
    deck.splice(i, 1); if (i >= deck.length) i = 0; flipped = false; draw();
  } else go(1);
}
$('fc').onclick = () => { if (deck.length) { flipped = !flipped; draw() } };
$('flip').onclick = $('fc').onclick; $('prev').onclick = () => go(-1); $('next').onclick = () => go(1);
$('no').onclick = () => rate('l'); $('yes').onclick = () => rate('k');
$('restart').onclick = pick; $('deck').onchange = pick; $('side').onchange = draw; $('shuf').onchange = pick;
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('fc').onclick() }
  else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1);
  else if (e.key === '1') rate('l'); else if (e.key === '2') rate('k');
});

function setLevel(lv) {
  const run = () => {
    LV = lv; try { localStorage.setItem(LASTKEY, lv) } catch (e) { }
    WORDS = HSK_DATA[lv].map(r => ({ id: r[0], zh: r[1], py: r[2], pos: r[3], en: r[4], th: r[5] || r[4] }));
    S = all[lv] || (all[lv] = {});
    document.querySelectorAll('#levels button').forEach(b => b.classList.toggle('on', b.dataset.lv === lv));
    stats(); pick();
  };
  if (HSK_DATA[lv]) return run();
  const s = document.createElement('script'); s.src = 'data/words-' + lv + '.js'; s.onload = run;
  s.onerror = () => { $('fc').textContent = 'โหลด data/words-' + lv + '.js ไม่ได้' }; document.head.append(s);
}
for (const [k, label, n] of LEVELS) { const b = document.createElement('button'); b.innerHTML = `${label}<small>${n.toLocaleString('en-US')} คำ</small>`; b.dataset.lv = k; b.onclick = () => setLevel(k); $('levels').append(b) }
const qp = new URLSearchParams(location.search);
let last = qp.get('lv'); if (!LEVELS.some(l => l[0] === last)) { try { last = localStorage.getItem(LASTKEY) } catch (e) { } }
setLevel(LEVELS.some(l => l[0] === last) ? last : '1');

const T = document.documentElement;
try { if (localStorage.getItem('theme') === 'dark') T.dataset.theme = 'dark' } catch (e) { }
$('theme').onclick = () => { const d = T.dataset.theme === 'dark'; d ? delete T.dataset.theme : T.dataset.theme = 'dark'; try { localStorage.setItem('theme', d ? 'light' : 'dark') } catch (e) { } };
