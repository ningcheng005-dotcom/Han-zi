/* ฝึกจำตัวจีน 新HSK 3.0 — แยกระดับ ข้อมูลคำอยู่ใน data/words-<ระดับ>.js (โหลดเมื่อเลือกระดับ) */
const LEVELS = [['2', 'HSK 2', 772], ['3', 'HSK 3', 973], ['4', 'HSK 4', 1000], ['5', 'HSK 5', 1071], ['6', 'HSK 6', 1140], ['7-9', 'HSK 7–9', 5636]];
const KEY = 'hsk3-progress-v2', LASTKEY = 'hsk3-last-level';
const $ = id => document.getElementById(id);
let all = {}, LV = '4', WORDS = [], P = {}, queue = [], pos = 0, cur = null, answered = false, score = [0, 0], custom = null, repeat = false, again = false, missed = new Set(), armed = 0;

const isHanzi = ch => ch >= '\u4e00' && ch <= '\u9fff';

/* ---------- เก็บผล: all[ระดับ][เลขคำ]={c:ถูก,w:ผิด,ok:ล่าสุดถูกไหม,t:เวลา} ---------- */
function clean(o) {
  const out = {}; for (const [k, , n] of LEVELS) {
    const src = o && o[k] || {}; out[k] = {};
    for (const id in src) { const p = src[id], i = +id; if (i >= 1 && i <= n && p) out[k][i] = { c: +p.c || 0, w: +p.w || 0, ok: !!p.ok, t: +p.t || 0 } }
  } return out
}
try { all = clean(JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) { all = clean({}); $('warn').hidden = false }
function save() { try { localStorage.setItem(KEY, JSON.stringify(all)) } catch (e) { $('warn').hidden = false } }

/* ---------- เลือกระดับ + โหลดข้อมูล ---------- */
function loadLevel(lv, done) {
  if (HSK_DATA[lv]) return done();
  const s = document.createElement('script'); s.src = 'data/words-' + lv + '.js';
  s.onload = done; s.onerror = () => { $('empty').hidden = false; $('play').hidden = true; $('empty').textContent = 'โหลดไฟล์ data/words-' + lv + '.js ไม่ได้ ตรวจว่าเก็บไฟล์ครบทุกโฟลเดอร์' };
  document.head.append(s);
}
function setLevel(lv) {
  loadLevel(lv, () => {
    LV = lv; try { localStorage.setItem(LASTKEY, lv) } catch (e) { }
    WORDS = HSK_DATA[lv].map(r => ({ id: r[0], zh: r[1], py: r[2], pos: r[3], en: r[5] || r[4] }));
    P = all[lv];
    document.querySelectorAll('#levels button').forEach(b => b.classList.toggle('on', b.dataset.lv === lv));
    $('from').max = $('to').max = WORDS.length; $('from').value = 1; $('to').value = WORDS.length;
    stats(); if (!$('log').hidden) table(); start();
  });
}
for (const [k, label, n] of LEVELS) { const b = document.createElement('button'); b.textContent = `${label} (${n})`; b.dataset.lv = k; b.onclick = () => setLevel(k); $('levels').append(b) }

/* ---------- พินอิน ---------- */
const MARKS = ['', '̄', '́', '̌', '̀'];
const strip = s => s.normalize('NFD').replace(/[̀́̄̌]/g, '').normalize('NFC');
function base(s) { return s.toLowerCase().replace(/u:|v/g, 'ü').normalize('NFC').replace(/[\s'’·\-\/.…()（）]/g, '') }
function fromNumbers(s) {
  return s.replace(/([a-zü]+)([0-5])/g, (m, letters, n) => {
    const run = letters.match(/[aeiouü]+(?=[^aeiouü]*$)/);
    if (!run || n === '0' || n === '5') return letters;
    let i = run[0].search(/[ae]/);
    if (i < 0) i = run[0].startsWith('ou') ? 0 : run[0].length - 1;
    i += run.index;
    return (letters.slice(0, i + 1) + MARKS[n] + letters.slice(i + 1)).normalize('NFC');
  });
}
/* answer อาจมีหลายแบบคั่นด้วย | */
function matches(input, answer, needTone) {
  return answer.split('|').some(ans => {
    let a = fromNumbers(base(input)), b = base(ans);
    if (!needTone) { a = strip(a).replace(/[0-5]/g, ''); b = strip(b) }
    return a === b
  });
}

/* ---------- ฝึกตอบ ---------- */
function inSet(w, m) {
  const p = P[w.id];
  if (m === 'new') return !p; if (m === 'wrong') return p && !p.ok; if (m === 'right') return p && p.ok;
  if (m === 'ever') return p && p.w > 0; if (m === 'done') return !!p; return true
}
function start() {
  let list; repeat = again; again = false; missed = new Set();
  if (custom) { list = custom; custom = null }
  else {
    const a = +$('from').value || 1, b = +$('to').value || WORDS.length, m = $('mode').value;
    list = WORDS.filter(w => w.id >= Math.min(a, b) && w.id <= Math.max(a, b) && inSet(w, m))
  }
  queue = list.slice();
  if ($('shuffle').checked) for (let i = queue.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[queue[i], queue[j]] = [queue[j], queue[i]] }
  pos = 0; score = [0, 0]; show();
}
function el(tag, text, cls) { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e }

function show() {
  cur = queue[pos]; answered = false;
  $('empty').hidden = !!cur; $('play').hidden = !cur;
  if (!cur) {
    $('empty').textContent = queue.length ? `จบรอบแล้ว ตอบถูก ${score[0]} ข้อ ผิด ${score[1]} ข้อ กด “เริ่มรอบใหม่” เพื่อฝึกต่อ` : 'ไม่มีคำในชุดนี้ ลองเปลี่ยนชุดคำหรือช่วงข้อ';
    if (missed.size) {
      const list = [...missed], b = el('button', `ทบทวนข้อที่ผิดในรอบนี้ (${list.length})`, 'primary');
      b.type = 'button'; b.onclick = () => review(list); $('empty').append(document.createElement('br'), b)
    }
    return
  }
  $('meta').textContent = `HSK ${LEVELS.find(l => l[0] === LV)[1].slice(4)} · ${pos + 1} / ${queue.length} · คำที่ ${cur.id}`;
  $('hanzi').textContent = cur.zh;
  $('ans').value = ''; $('ans').readOnly = false; $('result').hidden = true;
  $('send').textContent = 'ส่งคำตอบ'; $('giveup').hidden = false; $('ans').focus();
}
function grade(gaveUp) {
  if (!cur || answered) return;
  const input = $('ans').value.trim();
  if (!gaveUp && !input) { $('ans').focus(); return }
  const same = WORDS.filter(w => w.zh === cur.zh);
  const ok = !gaveUp && same.some(w => matches(input, w.py, false));
  const p = P[cur.id] || (P[cur.id] = { c: 0, w: 0, ok: false, t: 0 });
  p[ok ? 'c' : 'w']++; p.ok = ok; p.t = Date.now(); save();
  score[ok ? 0 : 1]++; answered = true;
  if (!ok) { missed.add(cur); if (repeat) queue.push(cur) }
  const r = $('result'); r.className = ok ? 'ok' : 'no'; r.hidden = false; r.replaceChildren();
  r.append(el('b', ok ? '✓ ถูกต้อง' : gaveUp ? 'เฉลย (นับเป็นตอบผิด)' : '✗ ยังไม่ถูก', 't'));
  if (input && !ok) r.append(el('div', 'คำตอบของคุณ: ' + input, 'hint'));
  for (const w of same) {
    r.append(el('div', w.py.split('|').join('  /  '), 'py'), el('div', w.en, 'en'));
    if (w.pos) r.append(el('div', w.pos, 'pos'));
  }
  $('ans').readOnly = true; $('giveup').hidden = true;
  $('send').textContent = pos + 1 < queue.length ? 'ข้อถัดไป →' : 'ดูสรุปรอบนี้';
  $('send').focus({ preventScroll: true });
  stats();
}
function act(){if(!cur)return;if(answered){pos++;show()}else grade(!$('ans').value.trim())}
$('send').onclick = act;
$('ans').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat && !e.isComposing) act() });
$('send').addEventListener('keydown', e => { if (e.repeat) e.preventDefault() });
$('giveup').onclick = () => grade(true);
$('start').onclick = start;

/* ---------- ดูความหมายตัวอักษรจีนเดี่ยว (Modal ในหน้าผลของฉัน) ---------- */
function getCharInfo(ch) {
  if (typeof CHAR_DATA !== 'undefined' && CHAR_DATA[ch]) {
    const [py, mean, lv] = CHAR_DATA[ch];
    return { py, mean, lv };
  }
  const match = WORDS.find(w => w.zh === ch);
  if (match) return { py: match.py, mean: match.en, lv: LV };
  return null;
}

function renderCharDetail(ch) {
  const body = $('cmBody');
  body.replaceChildren();
  const info = getCharInfo(ch);

  const card = el('div', '', 'cm-detail');
  card.append(el('div', ch, 'cm-big zh'));

  const right = el('div', '', 'cm-info');
  if (info) {
    right.append(el('div', info.py.split('|').join('  /  '), 'py'));
    right.append(el('div', info.mean, 'en'));
    if (info.lv) right.append(el('span', `คำเดี่ยวใน HSK ${info.lv}`, 'cm-badge'));
  } else {
    right.append(el('div', 'ไม่พบข้อมูลตัวอักษรนี้', 'hint'));
  }
  card.append(right);
  body.append(card);

  const lvLabel = LEVELS.find(l => l[0] === LV)[1];
  const related = WORDS.filter(w => w.zh.includes(ch) && w.zh !== ch).slice(0, 10);
  if (related.length) {
    body.append(el('div', `คำศัพท์ที่มี “${ch}” ใน ${lvLabel}`, 'cm-rel-title'));
    const list = el('div', '', 'cm-rel');
    for (const rw of related) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'cm-rel-item';
      const desc = el('div', '', 'cm-rel-desc');
      desc.append(el('span', rw.py.split('|')[0], 'cm-rel-py'), document.createTextNode(rw.en));
      item.append(el('span', rw.zh, 'cm-rel-zh zh'), desc);
      item.onclick = () => openCharModal(rw.zh, ch);
      list.append(item);
    }
    body.append(list);
  }
}

function openCharModal(word, targetChar) {
  const chars = [...new Set([...word].filter(isHanzi))];
  if (!chars.length) return;
  const active = chars.includes(targetChar) ? targetChar : chars[0];

  $('cmWord').textContent = word;
  const entries = WORDS.filter(w => w.zh === word);
  $('cmWordInfo').textContent = entries.length
    ? entries.map(e => `${e.py.split('|')[0]} · ${e.en}`).join(' | ')
    : 'กดเลือกตัวอักษรด้านล่างเพื่อดูความหมายเดี่ยว';

  const tabs = $('cmTabs');
  tabs.replaceChildren();
  for (const ch of chars) {
    const b = el('button', ch, 'zh');
    b.type = 'button';
    b.classList.toggle('on', ch === active);
    b.onclick = () => {
      tabs.querySelectorAll('button').forEach(btn => btn.classList.toggle('on', btn === b));
      renderCharDetail(ch);
    };
    tabs.append(b);
  }

  renderCharDetail(active);
  $('charModal').hidden = false;
}

function closeCharModal() {
  $('charModal').hidden = true;
}
$('cmClose').onclick = closeCharModal;
$('charModal').onclick = e => { if (e.target === $('charModal')) closeCharModal() };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('charModal').hidden) closeCharModal();
});

/* ---------- ผลของฉัน ---------- */
function stats() {
  const v = Object.values(P), ok = v.filter(p => p.ok).length;
  const c = v.reduce((s, p) => s + p.c, 0), w = v.reduce((s, p) => s + p.w, 0);
  $('sNew').textContent = WORDS.length - v.length; $('sOk').textContent = ok; $('sNo').textContent = v.length - ok;
  $('sPct').textContent = c + w ? Math.round(100 * c / (c + w)) + '%' : '–';
}
const listed = () => WORDS.filter(w => inSet(w, $('filter').value)).sort((a, b) => P[b.id].t - P[a.id].t);
function table() {
  const list = listed(); $('count').textContent = list.length ? `${list.length} คำ (ตอบล่าสุดอยู่บน) · กดที่คำจีนเพื่อดูความหมายทีละตัว` : 'ยังไม่มีคำในรายการนี้';
  $('review').disabled = !list.length;
  $('rows').replaceChildren(...list.map(w => {
    const tr = document.createElement('tr'), mid = el('td', w.py.split('|')[0]);
    mid.append(el('div', w.en, 'hint'));
    const zhTd = el('td', w.zh, 'zh clickable');
    zhTd.title = 'คลิกเพื่อดูความหมายทีละตัว';
    zhTd.onclick = () => openCharModal(w.zh, [...w.zh].find(isHanzi));
    tr.append(zhTd, mid, el('td', P[w.id].c), el('td', P[w.id].w)); return tr
  }));
}
function tab(log) { $('log').hidden = !log; $('quiz').hidden = log; $('tabLog').classList.toggle('on', log); $('tabQuiz').classList.toggle('on', !log); if (log) table() }
$('tabQuiz').onclick = () => tab(false); $('tabLog').onclick = () => tab(true);
$('filter').onchange = table;
function review(list) { custom = list; again = true; tab(false); start() }
$('review').onclick = () => { const list = listed(); if ($('filter').value === 'wrong') review(list); else { custom = list; tab(false); start() } };

$('export').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(all)], { type: 'application/json' })); a.download = 'hsk3-progress.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) };
$('importBtn').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const data = clean(JSON.parse(await f.text())); if (!Object.values(data).some(l => Object.keys(l).length)) throw 0;
    all = data; P = all[LV]; save(); stats(); table(); start(); $('msg').textContent = 'กู้ข้อมูลแล้ว (ทุกระดับ)'
  }
  catch (err) { $('msg').textContent = 'อ่านไฟล์สำรองไม่ได้' } e.target.value = ''
};
$('reset').onclick = () => {
  const b = $('reset');
  if (!armed) { b.textContent = 'กดอีกครั้งเพื่อยืนยันการล้าง'; armed = setTimeout(() => { armed = 0; b.textContent = 'ล้างผลระดับนี้' }, 4000); return }
  clearTimeout(armed); armed = 0; b.textContent = 'ล้างผลระดับนี้'; all[LV] = {}; P = all[LV]; save(); stats(); table(); start(); $('msg').textContent = 'ล้างผลของระดับนี้แล้ว'
};
let last = '4'; try { last = localStorage.getItem(LASTKEY) || '4' } catch (e) { }
setLevel(LEVELS.some(l => l[0] === last) ? last : '4');

const T = document.documentElement; 
try { if (localStorage.getItem('theme') === 'dark') T.dataset.theme = 'dark' } catch (e) { } 
$('theme').onclick = () => { const d = T.dataset.theme === 'dark'; d ? delete T.dataset.theme : T.dataset.theme = 'dark'; try { localStorage.setItem('theme', d ? 'light' : 'dark') } catch (e) { } };
