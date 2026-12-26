const LEVELS = [['1', 'HSK 1', 300], ['2', 'HSK 2', 200], ['3', 'HSK 3', 500], ['4', 'HSK 4', 1000], ['5', 'HSK 5', 1600], ['6', 'HSK 6', 1800], ['7-9', 'HSK 7–9', 5600]];
const FKEY = 'hsk3-flash-v1', LASTKEY = 'hsk3-last-level';
const $ = id => document.getElementById(id);
let LV = '1', WORDS = [], S = {}, deck = [], i = 0, flipped = false, curStar = null;
let base = [], chosen = null;   // base = คำในชุดก่อนจำกัดจำนวน / chosen = Set ของ id ที่ผู้ใช้เลือกเอง (null = ไม่ได้เลือก)   // curStar = ปุ่มดาวของการ์ดที่แสดงอยู่
const saved = () => { try { return JSON.parse(localStorage.getItem(FKEY) || '{}') } catch (e) { return {} } };
let all = saved();
const save = () => { try { localStorage.setItem(FKEY, JSON.stringify(all)) } catch (e) { } };
// สถานะการ์ดของคำ w ('n' ใหม่ / 'l' ยังไม่จำ / 'k' จำได้) — อ่าน/เขียนตามระดับของคำเอง จึงใช้ข้ามระดับในโหมดหมวดหมู่ได้
const st = w => (all[w.lv] || {})[w.id] || 'n';
const setSt = (w, v) => { (all[w.lv] || (all[w.lv] = {}))[w.id] = v };
let rev = null;       // โหมดทบทวน: Set ของ 'ระดับ|id' ที่ส่งมาจากแท็บ "ผลของฉัน" (null = ไม่ได้ทบทวน)
let CATMODE = null;   // รหัสหมวด (ถ้าเปิดแบบ ?cat=...)

function stats() {
  const k = WORDS.filter(w => st(w) === 'k').length, l = WORDS.filter(w => st(w) === 'l').length;
  $('fNew').textContent = WORDS.length - k - l; $('fLearn').textContent = l; $('fKnow').textContent = k;
  $('fPct').textContent = WORDS.length ? Math.round(100 * k / WORDS.length) + '%' : '–';
}
// สร้างสำรับการ์ดใหม่: กรองตามชุด → (สุ่ม) → จำกัดจำนวน หรือเอาเฉพาะคำที่เลือกเอง
// โหมด "ฝึกให้ครบ (ไม่ซ้ำ)": การ์ดที่ตอบแล้วจะไม่ถูกหยิบมาอีกจนกว่าจะเริ่มรอบครบใหม่
let _cw = null, _cs = null;
function coverFirst() { if (_cw !== WORDS) { _cw = WORDS; _cs = new Set(UNIQ.coverStat(WORDS).first.keys()) } return _cs }
function updCover() {
  const on = $('deck').value === 'cover'; $('coverInfo').hidden = !on; if (!on) return;
  const c = UNIQ.coverStat(WORDS);
  $('coverTxt').textContent = c.left ? `คำไม่ซ้ำทั้งหมด ${c.total.toLocaleString('en-US')} คำ · ฝึกแล้ว ${c.done.toLocaleString('en-US')} · เหลือ ${c.left.toLocaleString('en-US')} คำ` : `🎉 ฝึกครบทั้ง ${c.total.toLocaleString('en-US')} คำแล้ว กด "เริ่มรอบครบใหม่" เพื่อฝึกวนอีกรอบ`
}
$('coverReset').onclick = () => { UNIQ.seen.reset(WORDS); pick(true) };
function pick(keepChosen) {
  if (keepChosen !== true) { chosen = null; rev = null }   // เปลี่ยนชุด/ระดับ → ล้างคำที่เลือกเองทิ้ง
  const m = $('deck').value;
  base = WORDS.filter(w => { const s = st(w); return m === 'all' || (m === 'todo' && s !== 'k') || (m === 'new' && s === 'n') || (m === 'learn' && s === 'l') || (m === 'know' && s === 'k') || (m === 'star' && FAV.has(w.lv, w.id)) || (m === 'cover' && coverFirst().has(w.lv + '|' + w.zh) && !UNIQ.seen.has(w.lv, w.zh)) });
  deck = base.slice();
  if (rev) deck = deck.filter(w => rev.has(w.lv + '|' + w.id));   // ทบทวน: เอาเฉพาะคำที่ส่งมาจากแท็บผลของฉัน
  else if (chosen) deck = deck.filter(w => chosen.has(w.id));   // เลือกเอง: เอาเฉพาะคำที่ติ๊ก
  if ($('shuf').checked) for (let a = deck.length - 1; a > 0; a--) { const b = Math.floor(Math.random() * (a + 1)); [deck[a], deck[b]] = [deck[b], deck[a]] }
  const lim = Math.floor(+$('lim').value);
  if (!chosen && !rev && lim > 0) deck = deck.slice(0, lim);       // จำกัดจำนวน (สุ่มก่อนตัด จึงได้ N คำแบบสุ่ม)
  updCover();
  $('pickBtn').classList.toggle('on', !!chosen);
  $('pickBtn').textContent = chosen ? `เลือกคำเอง (${deck.length})` : 'เลือกคำเอง';
  $('pickClr').hidden = !chosen && !rev; $('pickClr').textContent = rev ? 'ออกจากโหมดทบทวน' : 'ล้างที่เลือก';
  i = 0; flipped = false; draw();
}
let peek = null;   // การ์ดที่กด "ดูพินอิน" ไปแล้ว (รีเซ็ตเมื่อเปลี่ยนใบ เพราะเทียบกับ deck[i])
function div(cls, text) { const d = document.createElement('div'); d.className = cls; d.textContent = text; return d }
function draw() {
  const c = $('fc'); c.replaceChildren();
  if (!deck.length) { c.append(div('fc-th', rev ? 'ทบทวนครบแล้ว 🎉' : 'จำได้ครบแล้ว 🎉'), div('fc-en', rev ? 'กด "ออกจากโหมดทบทวน" เพื่อกลับไปชุดปกติ' : 'กด "เริ่มใหม่" หรือเปลี่ยนชุดการ์ดด้านบน')); ['prev', 'flip', 'next', 'no', 'yes'].forEach(x => $(x).disabled = true); return }
  ['prev', 'flip', 'next', 'no', 'yes'].forEach(x => $(x).disabled = false);
  const w = deck[i], s = st(w);
  c.append(div('fc-idx', `${UNIQ.lvText(w)} · ${i + 1} / ${deck.length} · คำที่ ${w.id}`));   // บรรทัดบนสุด เหมือนหน้าฝึกพิมพ์: ระดับ · ลำดับ · เลขคำ
  // ปุ่มดาวบนการ์ด (มุมซ้ายบน) กดแล้วไม่พลิกการ์ด; คีย์ลัด S ก็ได้
  curStar = FAV.button(); curStar.bind(w.lv, w.id); curStar.classList.add('fc-star'); c.append(curStar);
  if (s !== 'n') c.append(div('fc-tag', s === 'k' ? 'จำได้แล้ว' : 'ยังไม่จำ'));
  const front = $('side').value;
  if (!flipped) {
    if (front === 'zh') {
      const z = div('fc-zh zh', w.zh); z.lang = 'zh-CN'; c.append(z);
      // พินอินด้านหน้า: แสดงเสมอ / กดปุ่มดูเฉพาะใบนี้ / ไม่แสดง (ตัวจีนอย่างเดียว)
      const pm = $('pyMode').value, pyTxt = w.py.split('|').join(' / ');
      if (pm === 'on' || (pm === 'hint' && peek === w)) c.append(div('fc-py', pyTxt));
      else if (pm === 'hint') {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'fc-peek'; b.textContent = '💡 ดูพินอิน';
        b.onclick = e => { e.stopPropagation(); peek = w; draw() };   // กดแล้วไม่พลิกการ์ด
        c.append(b);
      }
    }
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
  setSt(deck[i], v); save(); stats();
  for (const a of (deck[i].alts || [deck[i]])) UNIQ.seen.mark(a.lv, a.zh);   // จำว่าฝึกแล้ว (โหมดฝึกให้ครบ)
  const m = $('deck').value; updCover();
  if (v === 'k' || (m === 'know' && v === 'l') || (m === 'new') || (m === 'cover')) {   // กด 'จำได้' = ผ่าน เอาออกจากสำรับทุกโหมด ส่วน 'ยังไม่จำ' วนอยู่ต่อ
    deck.splice(i, 1); if (i >= deck.length) i = 0; flipped = false; draw();
  } else go(1);
}
$('fc').onclick = () => { if (deck.length) { flipped = !flipped; draw() } };
$('flip').onclick = $('fc').onclick; $('prev').onclick = () => go(-1); $('next').onclick = () => go(1);
$('no').onclick = () => rate('l'); $('yes').onclick = () => rate('k');
$('restart').onclick = () => pick(true); $('deck').onchange = () => pick(); $('side').onchange = draw; $('pyMode').onchange = () => { try { localStorage.setItem('hsk3-flash-py', $('pyMode').value) } catch (e) { } draw() };
try { const pv = localStorage.getItem('hsk3-flash-py'); $('pyMode').value = pv === 'on' ? 'on' : 'off' } catch (e) { }   // ค่าเดิม 'กดดูได้' (hint) ถูกยกเลิกแล้ว → ถือเป็นไม่แสดง catch (e) { }   // จำตัวเลือกพินอินที่เลือกไว้
 $('shuf').onchange = () => pick(true);
$('lim').onchange = () => pick(true);
// ปุ่ม "เลือกคำเอง": เปิดรายการคำในชุดปัจจุบันให้ติ๊ก
$('pickBtn').onclick = () => PICK.open({ words: base, chosen, onApply: set => { chosen = set; pick(true) } });
$('pickClr').onclick = () => { chosen = null; rev = null; pick() };
document.addEventListener('keydown', e => {
  if ($('fcStudy').hidden || WM.isOpen()) return;   // อยู่แท็บผลของฉัน หรือเปิดป๊อปอัปอยู่: ไม่รับคีย์ลัดของการ์ด
  if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('fc').onclick() }
  else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1);
  else if (e.key === '1') rate('l'); else if (e.key === '2') rate('k');
  else if ((e.key === 's' || e.key === 'S') && curStar) curStar.click();
});

// โหมดหมวดหมู่: โหลดทุกระดับ แล้วเลือกคำในหมวดนั้น (ข้ามระดับ)
function setCat(code) {
  // code === 'fav' = โหมดพิเศษ "คำที่ติดดาวทั้งหมด" (รวมทุกระดับ ไม่แบ่งระดับ)
  const cat = code === 'fav' ? ['fav', 'คำที่ติดดาวทั้งหมด', '⭐'] : typeof TAGS !== 'undefined' && TAGS.cats.find(c => c[0] === code);
  if (!cat) return false;
  const chain = LEVELS.map(l => l[0]);
  const next = () => {
    const lv = chain.shift();
    if (!lv) {
      const tmp = [];
      for (const [k] of LEVELS) for (const r of HSK_DATA[k]) if (code === 'fav' ? FAV.has(k, r[0]) : (TAGS.d[k][r[0]] || '').split('|')[0] === code) tmp.push({ id: r[0], lv: k, zh: r[1], py: r[2], pos: r[3], en: r[4], th: r[5] || r[4] });
      WORDS = code === 'fav' ? tmp : UNIQ.merge(tmp);   // ตัวจีนเดียวกันหลายระดับ → รวมเป็นใบเดียว
      CATMODE = code; LV = LEVELS[0][0];
      $('levels').hidden = true; $('catBar').hidden = false;
      $('catName').textContent = `${cat[2]} ${cat[1]}`; $('catN').textContent = `${WORDS.length.toLocaleString('en-US')} คำ · ทุกระดับ HSK`;
      $('catQuiz').href = 'quiz.html?cat=' + code; if (code === 'fav') { $('catQuiz').textContent = '⌨ ฝึกพิมพ์คำที่ติดดาว'; $('catBar').querySelector('a[href="cats.html"]').hidden = true }
      stats(); pick(); return
    }
    if (HSK_DATA[lv]) return next();
    const sc = document.createElement('script'); sc.src = 'data/words-' + lv + '.js'; sc.onload = next;
    sc.onerror = () => { $('fc').textContent = 'โหลด data/words-' + lv + '.js ไม่ได้' }; document.head.append(sc)
  };
  next(); return true
}
function setLevel(lv) {
  const run = () => {
    LV = lv; try { localStorage.setItem(LASTKEY, lv) } catch (e) { }
    WORDS = HSK_DATA[lv].map(r => ({ id: r[0], lv, zh: r[1], py: r[2], pos: r[3], en: r[4], th: r[5] || r[4] }));
    S = all[lv] || (all[lv] = {});
    document.querySelectorAll('#levels button').forEach(b => b.classList.toggle('on', b.dataset.lv === lv));
    stats();
    if (urlIds) { chosen = urlIds; urlIds = null; pick(true) } else pick();   // มาจากหน้าผลของฉัน: ฝึกเฉพาะคำที่ส่งมา
  };
  if (HSK_DATA[lv]) return run();
  const s = document.createElement('script'); s.src = 'data/words-' + lv + '.js'; s.onload = run;
  s.onerror = () => { $('fc').textContent = 'โหลด data/words-' + lv + '.js ไม่ได้' }; document.head.append(s);
}
for (const [k, label, n] of LEVELS) { const b = document.createElement('button'); b.innerHTML = `${label}<small>${n.toLocaleString('en-US')} คำ</small>`; b.dataset.lv = k; b.onclick = () => setLevel(k); $('levels').append(b) }
const qp = new URLSearchParams(location.search);
// ?ids=1,5,9 = ฝึกเฉพาะคำที่ส่งมาจากหน้าผลของฉัน (ใช้ชุด "ทุกคำ" เพื่อไม่ให้คำที่จำได้แล้วหายไป)
let urlIds = null;
if (qp.get('ids')) { urlIds = new Set(qp.get('ids').split(',').map(Number).filter(Boolean)); $('deck').value = 'all' }
if (qp.get('deck') === 'star') $('deck').value = 'star';   // ?deck=star = เริ่มด้วยชุดที่ติดดาว
let last = qp.get('lv'); if (!LEVELS.some(l => l[0] === last)) { try { last = localStorage.getItem(LASTKEY) } catch (e) { } }
if (!(qp.get('cat') && setCat(qp.get('cat')))) setLevel(LEVELS.some(l => l[0] === last) ? last : '1');

/* ---------- แท็บ "ผลของฉัน / ทบทวน" ---------- */
// แสดงรายการคำใน WORDS (ระดับที่เลือก หรือหมวดที่เปิด) ตามสถานะการ์ด; ผลเก็บใน hsk3-flash-v1 (แยกจากผลฝึกพิมพ์)
const LGPAGE = 100; let lgList = [], lgShown = 0;
function lgFilter() {
  const f = $('lgFilter').value;
  return WORDS.filter(w => { const s = st(w); return f === 'seen' ? s !== 'n' : f === 'star' ? FAV.has(w.lv, w.id) : s === f });
}
let lgSel = new Set();   // 'ระดับ|id' ของคำที่ติ๊กในตาราง
const lgKey = w => w.lv + '|' + w.id;
function lgDraw(from, to) {
  const tb = $('lgRows');
  for (const w of lgList.slice(from, to)) {
    const tr = document.createElement('tr'), s = st(w);
    tr.style.cursor = 'pointer';
    tr.onclick = () => WM.open(w.zh, [...w.zh].find(ch => ch >= '\u4e00' && ch <= '\u9fff'));   // กดแถว = เปิดป๊อปอัปรายละเอียด + ลำดับการเขียน (เหมือนหน้าฝึกพิมพ์)
    // ช่องติ๊กเลือกคำ (กดแล้วไม่เปิดป๊อปอัป)
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = lgSel.has(lgKey(w)); cb.className = 'sel-cb';
    cb.onclick = e => e.stopPropagation();
    cb.onchange = () => { cb.checked ? lgSel.add(lgKey(w)) : lgSel.delete(lgKey(w)); lgUpdSel() };
    const c0 = document.createElement('td'); c0.className = 'sel-td'; c0.append(cb);
    c0.onclick = e => { e.stopPropagation(); if (e.target !== cb) cb.click() };
    const c1 = document.createElement('td'); c1.className = 'zh clickable'; c1.lang = 'zh-CN'; c1.textContent = w.zh;
    const c2 = document.createElement('td'); c2.append(div('', w.py.split('|').join(' / ')), div('hint', w.th)); c2.firstChild.style.color = 'var(--red)'; c2.lastChild.style.textAlign = 'left';
    const c3 = document.createElement('td');
    const lab = div('', s === 'k' ? 'จำได้แล้ว' : s === 'l' ? 'ยังไม่จำ' : 'ยังไม่เคยดู'); lab.style.marginBottom = '4px'; lab.style.color = s === 'k' ? 'var(--ok)' : s === 'l' ? 'var(--red)' : 'var(--mut)';
    const tg = document.createElement('button'); tg.type = 'button'; tg.textContent = s === 'k' ? '→ ยังไม่จำ' : '→ จำได้แล้ว';
    tg.onclick = e => { e.stopPropagation(); setSt(w, s === 'k' ? 'l' : 'k'); save(); stats(); lgRender() };   // สลับสถานะได้จากตรงนี้เลย
    c3.append(lab, tg);
    // ดาว: กดสลับได้ในตาราง (ถ้าอยู่ตัวกรอง "ติดดาว" แล้วเอาดาวออก แถวจะหายทันที)
    const sb = FAV.button((lv, id, on) => { if ($('lgFilter').value === 'star' && !on) lgRender() });
    sb.bind(w.lv, w.id); const c4 = document.createElement('td'); c4.append(sb);
    c4.onclick = e => e.stopPropagation();
    tr.append(c0, c1, c2, c3, c4); tb.append(tr);
  }
}
function lgUpdSel() {
  const shown = new Set(lgList.map(lgKey));
  for (const k of [...lgSel]) if (!shown.has(k)) lgSel.delete(k);
  const n = lgSel.size;
  $('lgSelBar').hidden = !n; $('lgSelN').textContent = `เลือกแล้ว ${n} คำ`;
  $('lgSelAll').checked = !!lgList.length && n === lgList.length; $('lgSelAll').indeterminate = n > 0 && n < lgList.length;
}
function lgRender() {
  lgList = lgFilter(); lgShown = Math.min(LGPAGE, lgList.length);
  $('lgRows').replaceChildren(); lgDraw(0, lgShown);
  $('lgCount').textContent = lgList.length ? `${lgList.length.toLocaleString('en-US')} คำ` : 'ไม่มีคำในรายการนี้';
  $('lgMore').hidden = lgShown >= lgList.length; $('lgReview').disabled = !lgList.length; lgUpdSel();
}
$('lgMore').onclick = () => { const to = Math.min(lgShown + LGPAGE, lgList.length); lgDraw(lgShown, to); lgShown = to; $('lgMore').hidden = to >= lgList.length };
$('lgFilter').onchange = () => { lgSel = new Set(); lgRender() };
$('lgSelAll').onchange = () => { lgSel = $('lgSelAll').checked ? new Set(lgList.map(lgKey)) : new Set(); lgRender() };
$('lgSelClr').onclick = () => { lgSel = new Set(); lgRender() };
// ทบทวนเฉพาะคำที่ติ๊ก
$('lgSelReview').onclick = () => {
  if (!lgSel.size) return;
  rev = new Set(lgSel); chosen = null; $('deck').value = 'all'; showTab(false); pick(true);
};
// ป๊อปอัปรายละเอียดคำ (wordmodal.js): ค้นคำที่เกี่ยวข้องจากชุดที่เปิดอยู่ และวาดตารางใหม่เมื่อปิด เผื่อกดดาวในป๊อปอัป
WM.source = () => ({ words: WORDS, label: CATMODE ? 'หมวดนี้' : LEVELS.find(l => l[0] === LV)[1] });
WM.onClose = () => { if (!$('fcLog').hidden) lgRender() };
function showTab(log) {
  $('fcStudy').hidden = log; $('fcLog').hidden = !log;
  $('tabCard').classList.toggle('on', !log); $('tabLog').classList.toggle('on', log);
  if (log) lgRender();
}
$('tabCard').onclick = () => showTab(false); $('tabLog').onclick = () => showTab(true);
// "ทบทวนรายการนี้": เอาคำในรายการที่กรองอยู่ไปเปิดเป็นสำรับ (ชุด "ทุกคำ" เพื่อให้เห็นครบทุกใบ)
$('lgReview').onclick = () => {
  if (!lgList.length) return;
  rev = new Set(lgList.map(w => w.lv + '|' + w.id)); chosen = null;
  $('deck').value = 'all'; showTab(false); pick(true);
};
$('lgReset').onclick = () => {
  if (!confirm('ล้างผลแฟลชการ์ดของชุดนี้ทั้งหมด (ยังไม่จำ / จำได้แล้ว)? ดาวและผลฝึกพิมพ์ไม่หาย')) return;
  for (const w of WORDS) for (const a of (w.alts || [w])) if (all[a.lv]) delete all[a.lv][a.id];
  save(); stats(); lgRender(); $('lgMsg').textContent = 'ล้างผลการ์ดชุดนี้แล้ว';
};
// เปลี่ยนระดับ/หมวด แล้วแท็บผลของฉันเปิดอยู่ → วาดรายการใหม่
document.getElementById('levels').addEventListener('click', () => setTimeout(() => { if (!$('fcLog').hidden) lgRender() }, 80));
if (qp.get('tab') === 'log') setTimeout(() => showTab(true), 150);

const T = document.documentElement;
try { if (localStorage.getItem('theme') === 'dark') T.dataset.theme = 'dark' } catch (e) { }
$('theme').onclick = () => { const d = T.dataset.theme === 'dark'; d ? delete T.dataset.theme : T.dataset.theme = 'dark'; try { localStorage.setItem('theme', d ? 'light' : 'dark') } catch (e) { } };
