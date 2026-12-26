/* =====================================================================
   app.js — หน้าฝึกพิมพ์พินอิน (quiz.html)
   มี 2 แท็บ: "ฝึกตอบ" (ฝึกพิมพ์พินอิน) และ "ผลของฉัน" (ดูผล ทบทวน กดดูคำ + แอนิเมชันเขียน)
   ข้อมูลคำอยู่ใน data/words-<ระดับ>.js โหลดเมื่อเลือกระดับนั้น
   ===================================================================== */

/* ---------- 1) ค่าคงที่และตัวแปรกลาง ---------- */

// [รหัสระดับ, ชื่อที่แสดง, จำนวนคำ]
const LEVELS = [['1', 'HSK 1', 300], ['2', 'HSK 2', 200], ['3', 'HSK 3', 500], ['4', 'HSK 4', 1000], ['5', 'HSK 5', 1600], ['6', 'HSK 6', 1800], ['7-9', 'HSK 7–9', 5600]];
// คีย์ localStorage: KEY = ผลปัจจุบัน (v4), OLDKEY/OLDKEY2 = ผลเวอร์ชันเก่าที่ต้องย้ายมา, LASTKEY = ระดับล่าสุด
const KEY = 'hsk3-progress-v4', OLDKEY = 'hsk3-progress-v3', OLDKEY2 = 'hsk3-progress-v2', LASTKEY = 'hsk3-last-level';
const $ = id => document.getElementById(id);   // ตัวย่อ: หา element จาก id

/* all = ผลทุกระดับ  { ระดับ: { เลขคำ: {c:ครั้งที่ถูก, w:ครั้งที่ผิด, ok:ครั้งล่าสุดถูกไหม, t:เวลา} } }
   LV = ระดับที่เลือก / WORDS = คำของระดับนั้น / P = ผลของระดับนั้น (ชี้ไปที่ all[LV])
   queue = คำที่จะถามในรอบนี้ / pos = ข้อที่ถึง / cur = คำปัจจุบัน / answered = ตอบข้อนี้แล้วหรือยัง
   score = [ถูก, ผิด] ของรอบนี้ / custom = รายการคำที่กำหนดเอง (เช่นตอนกดทบทวน)
   missed = คำที่ตอบผิดในรอบนี้ / armed = ตัวนับเวลาของปุ่มล้างผล (ต้องกดสองครั้ง) */
let lastRun = null;   // ชุดคำของรอบล่าสุด (ไว้ให้กด "ฝึกชุดนี้ซ้ำ" ตอนจบรอบ)
/* ---------- โหมดหมวดหมู่ (?cat=food): ฝึกคำจากทุกระดับ HSK ในหมวดเดียวกัน ----------
   คำแต่ละคำมี w.lv (ระดับของมัน) ผลการฝึกยังเก็บแยกตามระดับเหมือนเดิม จึงไม่ปนกัน */
let CATMODE = null, ALLW = [];                                    // CATMODE = รหัสหมวด / ALLW = คำทุกระดับ (ไว้ตรวจคำพ้องรูป)
const pg = w => (all[w.lv || LV] || {})[w.id];                    // อ่านผลของคำ (ไม่สร้างใหม่)
const pcreate = w => { const o = all[w.lv || LV] || (all[w.lv || LV] = {}); return o[w.id] || (o[w.id] = { c: 0, w: 0, ok: false, t: 0 }) };   // อ่าน/สร้างผลของคำ
let selIds = new Set();   // id ของคำที่ติ๊กในตาราง "ผลของฉัน"
let pickIds = null;   // Set ของ id ที่ผู้ใช้เลือกเอง (null = ไม่ได้เลือก)
let all = {}, LV = '4', WORDS = [], P = {}, queue = [], pos = 0, cur = null, answered = false, score = [0, 0], custom = null, customWrong = false, rangeMax = 0, repeat = false, again = false, missed = new Set(), armed = 0;

const isHanzi = ch => ch >= '一' && ch <= '鿿';   // เช็กว่าเป็นตัวอักษรจีนไหม

/* ---------- 2) เก็บผล (localStorage) ---------- */

// ล้างข้อมูลที่อ่านมาให้อยู่ในรูปที่ถูกต้อง: ตัดเลขคำที่เกินช่วง และแปลงค่าเป็นตัวเลข/บูลีน
function clean(o) {
  const out = {}; for (const [k, , n] of LEVELS) {
    const src = o && o[k] || {}; out[k] = {};
    for (const id in src) { const p = src[id], i = +id; if (i >= 1 && i <= n && p) out[k][i] = { c: +p.c || 0, w: +p.w || 0, ok: !!p.ok, t: +p.t || 0 } }
  } return out
}
// อ่านผลที่บันทึกไว้ ถ้าอ่านไม่ได้ให้เริ่มว่างและขึ้นข้อความเตือน
try { all = clean(JSON.parse(localStorage.getItem(KEY) || '{}')) } catch (e) { all = clean({}); $('warn').hidden = false }

/* ---------- 3) ย้ายผลจากรายการคำเก่า (เลขคำเปลี่ยนตามไฟล์ HSK 2025) ----------
   ตาราง MIGRATE (ใน data/migrate.js) บอกว่าคำเลขเก่าไปอยู่ที่ "ระดับ.เลข" ไหนในรายการใหม่ */
function migrateOld(oldObj, ver, cb) {
  const run = () => {
    let moved = 0, lost = 0;                                   // moved = ย้ายได้กี่คำ / lost = ไม่มีในรายการใหม่
    for (const ol in oldObj || {}) {
      const map = MIGRATE[ver] && MIGRATE[ver][ol]; if (!map) continue;
      for (const id in oldObj[ol]) {
        const p = oldObj[ol][id], t = map[(+id) - 1]; if (!p) continue;
        if (!t) { lost++; continue }                           // คำนี้ถูกตัดออกจากรายการใหม่
        const [nl, ni] = t.split('.'), d = all[nl]; if (!d) continue;
        const x = d[ni] || (d[ni] = { c: 0, w: 0, ok: false, t: 0 });
        x.c += +p.c || 0; x.w += +p.w || 0;                    // รวมจำนวนครั้งที่ถูก/ผิด
        if ((+p.t || 0) >= x.t) { x.ok = !!p.ok; x.t = +p.t || 0 }   // ใช้สถานะของครั้งล่าสุด
        moved++
      }
    } cb(moved, lost)
  };
  if (typeof MIGRATE !== 'undefined') return run();            // ตารางโหลดไว้แล้ว
  const s = document.createElement('script'); s.src = 'data/migrate.js'; s.onload = run; s.onerror = () => cb(-1, 0); document.head.append(s)
}
// ถ้ายังไม่มีผลเวอร์ชันใหม่แต่มีของเก่า (v3 หรือ v2) ให้เตรียมย้าย
let pendingMig = null, pendingVer = 'v3';
try {
  if (!localStorage.getItem(KEY)) {
    if (localStorage.getItem(OLDKEY)) pendingMig = JSON.parse(localStorage.getItem(OLDKEY));
    else if (localStorage.getItem(OLDKEY2)) { pendingMig = JSON.parse(localStorage.getItem(OLDKEY2)); pendingVer = 'v2' }
  }
} catch (e) { }
// บันทึกผลทุกระดับลง localStorage
function save() { try { localStorage.setItem(KEY, JSON.stringify(all)) } catch (e) { $('warn').hidden = false } }

/* ---------- 4) เลือกระดับ + โหลดข้อมูล ---------- */

// โหลดไฟล์คำศัพท์ของระดับ (ถ้ายังไม่เคยโหลด) แล้วเรียก done
function loadLevel(lv, done) {
  if (HSK_DATA[lv]) return done();
  const s = document.createElement('script'); s.src = 'data/words-' + lv + '.js';
  s.onload = done; s.onerror = () => { $('empty').hidden = false; $('play').hidden = true; $('empty').textContent = 'โหลดไฟล์ data/words-' + lv + '.js ไม่ได้ ตรวจว่าเก็บไฟล์ครบทุกโฟลเดอร์' };
  document.head.append(s);
}
// เปลี่ยนระดับ: โหลด -> แปลงข้อมูลเป็น WORDS -> ตั้ง P -> รีเซ็ตช่วงข้อ -> อัปเดตสถิติ -> เริ่มรอบใหม่
function setLevel(lv, cb) {
  loadLevel(lv, () => {
    LV = lv; try { localStorage.setItem(LASTKEY, lv) } catch (e) { }
    // en = คำแปลที่แสดง (ใช้ไทยก่อน ถ้าไม่มีใช้อังกฤษ), eng = อังกฤษดั้งเดิม
    WORDS = HSK_DATA[lv].map(r => ({ id: r[0], lv, zh: r[1], py: r[2], pos: r[3], en: r[5] || r[4] }));
    P = all[lv];
    document.querySelectorAll('#levels button').forEach(b => b.classList.toggle('on', b.dataset.lv === lv));
    pickIds = null; selIds = new Set(); updPick(); setRange(true);
    stats(); if (!$('log').hidden) table(); start();
    if (cb) cb();
  });
}
// โหมดหมวดหมู่: โหลดทุกระดับ แล้วเลือกเฉพาะคำในหมวดนี้ (ข้ามระดับ)
function setCat(code) {
  // code === 'fav' = โหมดพิเศษ "คำที่ติดดาวทั้งหมด" (รวมทุกระดับ ไม่แบ่งระดับ)
  const cat = code === 'fav' ? ['fav', 'คำที่ติดดาวทั้งหมด', '⭐'] : typeof TAGS !== 'undefined' && TAGS.cats.find(c => c[0] === code);
  if (!cat) return false;
  const chain = LEVELS.map(l => l[0]);
  const next = () => {
    const lv = chain.shift();
    if (!lv) {
      ALLW = []; for (const [k] of LEVELS) for (const r of HSK_DATA[k]) ALLW.push({ id: r[0], lv: k, zh: r[1], py: r[2], pos: r[3], en: r[5] || r[4] });
      WORDS = code === 'fav' ? ALLW.filter(w => FAV.has(w.lv, w.id)) : UNIQ.merge(ALLW.filter(w => ((TAGS.d[w.lv][w.id] || '').split('|')[0]) === code));   // ตัวจีนเดียวกันหลายระดับ → รวมเป็นข้อเดียว (โหมดดาวไม่รวม)
      CATMODE = code; LV = LEVELS[0][0];
      $('levels').hidden = true; $('reset').hidden = true; $('selFlash').hidden = true;
      $('catBar').hidden = false; $('catName').textContent = `${cat[2]} ${cat[1]}`; $('catN').textContent = `${WORDS.length.toLocaleString('en-US')} คำ · ทุกระดับ HSK`;
      $('catFlash').href = 'flash.html?cat=' + code; if (code === 'fav') { $('catFlash').textContent = '🃏 Flashcard คำที่ติดดาว'; $('catBar').querySelector('a[href="cats.html"]').hidden = true }
      pickIds = null; selIds = new Set(); updPick(); setRange(true); stats(); start();
      const m = qp.get('mode'); if (m && ['all', 'new', 'wrong', 'right', 'fav', 'cover'].includes(m)) { $('mode').value = m; setRange(true); start(true) }
      if (qp.get('tab') === 'log') tab(true);
      return
    }
    loadLevel(lv, next)
  };
  next(); return true
}
// สร้างปุ่มเลือกระดับ
for (const [k, label, n] of LEVELS) { const b = document.createElement('button'); b.innerHTML = `${label}<small>${n.toLocaleString('en-US')} คำ</small>`; b.dataset.lv = k; b.onclick = () => setLevel(k); $('levels').append(b) }

/* ---------- 5) ตรวจพินอิน ---------- */

const MARKS = ['', '̄', '́', '̌', '̀'];   // เครื่องหมายวรรณยุกต์ 1-4 (ตัวรวมสำหรับใส่บนสระ)
// ตัดวรรณยุกต์ออก เหลือแต่ตัวอักษรฐาน
const strip = s => s.normalize('NFD').replace(/[̀́̄̌]/g, '').normalize('NFC');
// ทำให้สตริงเทียบกันได้: ตัวพิมพ์เล็ก, v/u: -> ü, ตัดช่องว่างและเครื่องหมาย
function base(s) { return s.toLowerCase().replace(/u:|v/g, 'ü').normalize('NFC').replace(/[\s'’·\-\/.…()（）]/g, '') }
// แปลงพินอินแบบเลข (ni3 hao3) เป็นแบบมีวรรณยุกต์ (nǐ hǎo) โดยวางเครื่องหมายบนสระตามกฎ
function fromNumbers(s) {
  return s.replace(/([a-zü]+)([0-5])/g, (m, letters, n) => {
    const run = letters.match(/[aeiouü]+(?=[^aeiouü]*$)/);     // กลุ่มสระท้ายพยางค์
    if (!run || n === '0' || n === '5') return letters;        // เสียงเบา ไม่ต้องใส่เครื่องหมาย
    let i = run[0].search(/[ae]/);                             // กฎ: มี a หรือ e ใส่ที่นั่นก่อน
    if (i < 0) i = run[0].startsWith('ou') ? 0 : run[0].length - 1;   // ou ใส่ที่ o, ไม่งั้นใส่ที่สระตัวท้าย
    i += run.index;
    return (letters.slice(0, i + 1) + MARKS[n] + letters.slice(i + 1)).normalize('NFC');
  });
}
// ตรวจคำตอบ: answer อาจมีหลายแบบคั่นด้วย | หรือ / (เช่น shéi/shuí) ตอบแบบใดแบบหนึ่งก็ถูก
// needTone=false = ไม่สนวรรณยุกต์
function matches(input, answer, needTone) {
  return answer.split(/[|\/]/).some(ans => {
    let a = fromNumbers(base(input)), b = base(ans);
    if (!needTone) { a = strip(a).replace(/[0-5]/g, ''); b = strip(b) }
    // ü นับเป็น u: พิมพ์ lu / lv / lü ถูกหมด (เทียบแบบไม่สนจุดสองจุด)
    a = a.replace(/ü/g, 'u'); b = b.replace(/ü/g, 'u');
    return a === b
  });
}

/* ---------- 6) ฝึกตอบ ---------- */

// เช็กว่าคำ w อยู่ในชุดคำ m ไหม (ทุกคำ/ยังไม่เคยตอบ/ตอบผิดล่าสุด/ตอบถูกล่าสุด/เคยผิด/ตอบแล้ว)
function inSet(w, m) {
  if (m === 'fav') return FAV.has(w.lv || LV, w.id);       // ชุด "คำที่ติดดาว"
  if (m === 'cover') return coverFirst().has(w.lv + '|' + w.zh) && !UNIQ.seen.has(w.lv || LV, w.zh);   // ชุด "ฝึกให้ครบ": ตัวจีนไม่ซ้ำ + ยังไม่เคยฝึกในรอบนี้
  const p = pg(w);
  if (m === 'new') return !p; if (m === 'wrong') return p && !p.ok; if (m === 'right') return p && p.ok;
  if (m === 'ever') return p && p.w > 0; if (m === 'done') return !!p; return true
}
/* ช่อง "ข้อ ถึง" นับตามจำนวนคำในชุดที่เลือก (เช่น ผิด 50 คำ ก็ใส่ได้ไม่เกิน 50) */
/* ---------- โหมด "ฝึกให้ครบ (ไม่ซ้ำ)" ----------
   ดึงเฉพาะคำที่ยังไม่เคยฝึก (ตัวจีนซ้ำนับคำเดียว) ฝึกไปเรื่อยๆ จนครบทุกคำ จึงไม่วนซ้ำคำเดิม */
let _cw = null, _cs = null;
function coverFirst() { if (_cw !== WORDS) { _cw = WORDS; _cs = new Set(UNIQ.coverStat(WORDS).first.keys()) } return _cs }
function updCover() {
  const on = $('mode').value === 'cover'; $('coverInfo').hidden = !on; if (!on) return;
  const c = UNIQ.coverStat(WORDS);
  $('coverTxt').textContent = c.left ? `คำไม่ซ้ำทั้งหมด ${c.total.toLocaleString('en-US')} คำ · ฝึกแล้ว ${c.done.toLocaleString('en-US')} · เหลือ ${c.left.toLocaleString('en-US')} คำ` : `🎉 ฝึกครบทั้ง ${c.total.toLocaleString('en-US')} คำแล้ว กด "เริ่มรอบครบใหม่" เพื่อฝึกวนอีกรอบ`
}
$('coverReset').onclick = () => { UNIQ.seen.reset(WORDS); setRange(true); updCover(); start() };
function setRange(reset) {
  const n = WORDS.filter(w => inSet(w, $('mode').value)).length, f = $('from'), t = $('to');
  const wasMax = +t.value >= rangeMax; rangeMax = n;
  f.min = t.min = n ? 1 : 0; f.max = t.max = n;
  if (reset || wasMax) { f.value = n ? 1 : 0; t.value = n } else clampRange(true)
}
// บังคับค่าในช่องให้อยู่ระหว่าง 1 ถึง rangeMax
function clampRange(full) {
  for (const e of [$('from'), $('to')]) {
    if (e.value === '' && !full) continue;
    let v = Math.floor(+e.value) || 0;
    if (v > rangeMax) v = rangeMax;
    if ((full || e.value !== '') && v < 1 && rangeMax) v = 1;
    e.value = v
  }
}
['from', 'to'].forEach(id => { $(id).addEventListener('input', () => clampRange(false)); $(id).addEventListener('change', () => clampRange(true)) });
$('mode').onchange = () => { pickIds = null; setRange(true); updPick(); updCover() };

/* ---------- เลือกจำนวนคำ / เลือกคำเอง ---------- */
// อัปเดตหน้าตาปุ่ม "เลือกคำเอง"
function updPick() {
  const on = !!pickIds;
  $('pickBtn').classList.toggle('on', on); $('pickClr').hidden = !on;
  $('pickBtn').textContent = on ? `เลือกคำเอง (${pickIds.size})` : 'เลือกคำเอง';
}
// เปิดรายการคำในชุดที่เลือกอยู่ (ตามช่วง "ข้อ ถึง" ปัจจุบัน) ให้ติ๊กเลือก
$('pickBtn').onclick = () => {
  const set = WORDS.filter(w => inSet(w, $('mode').value));
  PICK.open({ words: set, chosen: pickIds, onApply: s => { pickIds = s; updPick(); start() } })
};
$('pickClr').onclick = () => { pickIds = null; updPick(); start() };
$('lim').onchange = () => { if (!pickIds) start() };

// เริ่มรอบใหม่: เลือกคำตามชุดและช่วงข้อ (หรือใช้ custom) แล้วสุ่มถ้าติ๊กไว้
function start(preview) {
  let list, wrongRun = false, useLimit = false; repeat = again; again = false; missed = new Set();
  if (custom) { list = custom; wrongRun = customWrong; custom = null; customWrong = false }
  else {
    const m = $('mode').value; wrongRun = m === 'wrong';
    const set = WORDS.filter(w => inSet(w, m));
    setRange(false); clampRange(true);
    const a = +$('from').value || 1, b = +$('to').value || set.length;
    list = pickIds ? set.filter(w => pickIds.has(w.id)) : set.slice(Math.min(a, b) - 1, Math.max(a, b))   // เลือกเอง → เอาเฉพาะคำที่ติ๊ก
    useLimit = !pickIds
  }
  queue = list.slice();
  if ($('shuffle').checked) for (let i = queue.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[queue[i], queue[j]] = [queue[j], queue[i]] }   // สลับลำดับแบบ Fisher-Yates
  const lim = Math.floor(+$('lim').value);
  if (useLimit && lim > 0) { queue = queue.slice(0, lim); list = queue }   // จำกัดจำนวนข้อ (สุ่มก่อนตัด จึงได้ N คำแบบสุ่ม)
  lastRun = { list: list.slice(), repeat };   // จำชุดคำของรอบนี้ไว้ฝึกซ้ำ
  pos = 0; score = [0, 0]; show();
  if (preview && wrongRun && list.length) openReview(list)   // โหมดทบทวนคำผิด: โชว์รายการก่อนเริ่ม
}

/* ---------- 7) หน้าต่างแสดงคำที่จะทบทวน ---------- */

let rvWords = [], rvCbs = [];   // คำในหน้าต่างทบทวน + ช่องติ๊กของแต่ละคำ
function rvCount() { const n = rvCbs.filter(c => c.checked).length; $('rvStart').disabled = !n; $('rvStart').textContent = n === rvWords.length ? 'เริ่มทบทวน' : `เริ่มทบทวน (${n} คำ)` }
function openReview(list) {
  $('rvTitle').textContent = `ทบทวนคำที่เคยตอบผิด (${list.length} คำ) · ติ๊กเลือกคำที่จะฝึกได้`;
  rvWords = list.slice().sort((a, b) => a.id - b.id); rvCbs = [];
  $('rvList').replaceChildren(...rvWords.map(w => {
    const it = document.createElement('label'); it.className = 'rv-item pk-row';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = true; cb.onchange = rvCount; rvCbs.push(cb);   // ติ๊กไว้ทุกคำก่อน
    const d = document.createElement('div'); d.className = 'rv-desc';
    d.append(el('div', w.py.split('|')[0], 'rv-py'), el('div', w.en));
    const p = pg(w);
    it.append(cb, el('div', w.zh, 'rv-zh zh'), d, el('div', p && p.w ? `ผิด ${p.w}` : '', 'rv-n'));
    return it
  }));
  rvCount();
  $('rvList').scrollTop = 0;
  $('ans').blur(); $('reviewModal').hidden = false; $('rvStart').focus()
}
function closeReview() { $('reviewModal').hidden = true; if (cur && !answered) $('ans').focus() }
// เริ่มทบทวน: ถ้าติ๊กไม่ครบ ให้เริ่มรอบใหม่เฉพาะคำที่ติ๊ก
$('rvStart').onclick = () => {
  const sub = rvWords.filter((w, i) => rvCbs[i].checked); closeReview();
  if (sub.length && sub.length < rvWords.length) { custom = sub; customWrong = false; start(false) }
}; $('rvCancel').onclick = closeReview; $('rvClose').onclick = closeReview;
$('reviewModal').onclick = e => { if (e.target === $('reviewModal')) closeReview() };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('reviewModal').hidden) closeReview() });
// สร้าง element พร้อมข้อความและคลาส
function el(tag, text, cls) { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e }

/* ---------- 8) แสดงโจทย์ / ตรวจคำตอบ ---------- */

// ปุ่มดาวบนการ์ดโจทย์: กดติดดาวคำที่กำลังฝึกได้เลย
const qStar = FAV.button(() => { setRange(false) });   // ถ้าชุดคำคือ "ติดดาว" จำนวนข้อให้ปรับตาม
$('qStarSlot').append(qStar);

// แสดงข้อปัจจุบัน (หรือสรุปผลถ้าหมดแล้ว)
function show() {
  cur = queue[pos]; answered = false;
  $('empty').hidden = !!cur; $('play').hidden = !cur;
  if (!cur) {                                                  // หมดโจทย์: แสดงสรุปรอบ
    $('empty').textContent = queue.length ? `จบรอบแล้ว ตอบถูก ${score[0]} ข้อ ผิด ${score[1]} ข้อ กด “เริ่มรอบใหม่” เพื่อฝึกต่อ` : 'ไม่มีคำในชุดนี้ ลองเปลี่ยนชุดคำหรือช่วงข้อ';
    if (lastRun && lastRun.list.length) {                      // ปุ่ม "ฝึกชุดนี้ซ้ำ": เริ่มใหม่ด้วยชุดคำเดิม (สุ่มลำดับใหม่ถ้าติ๊กสุ่มไว้)
      const r = el('button', `ฝึกชุดนี้ซ้ำ (${lastRun.list.length} คำ)`, missed.size ? '' : 'primary');
      r.type = 'button'; r.onclick = () => { custom = lastRun.list.slice(); customWrong = false; again = lastRun.repeat; start(false) };
      $('empty').append(document.createElement('br'), r)
    }
    if (missed.size) {                                         // มีข้อที่ผิด: ใส่ปุ่มทบทวนข้อที่ผิดในรอบนี้
      const list = [...missed], b = el('button', `ทบทวนข้อที่ผิดในรอบนี้ (${list.length})`, 'primary');
      b.type = 'button'; b.onclick = () => review(list); $('empty').append(document.createElement('br'), b)
    }
    return
  }
  qStar.bind(cur.lv || LV, cur.id);                                       // ผูกดาวกับคำของข้อนี้
  $('meta').textContent = `${UNIQ.lvText(cur)} · ${pos + 1} / ${queue.length} · คำที่ ${cur.id}`;
  $('hanzi').textContent = cur.zh;
  $('ans').value = ''; $('ans').readOnly = false; $('result').hidden = true;
  $('send').textContent = 'ส่งคำตอบ'; $('giveup').hidden = false; $('ans').focus();
}
// ตรวจคำตอบ (gaveUp = กด "ไม่รู้" นับเป็นผิด)
function grade(gaveUp) {
  if (!cur || answered) return;
  const input = $('ans').value.trim();
  if (!gaveUp && !input) { $('ans').focus(); return }           // ยังไม่พิมพ์อะไร ไม่ตรวจ
  const same = (CATMODE ? ALLW : WORDS).filter(w => w.zh === cur.zh);              // คำที่เขียนเหมือนกันแต่อ่านต่าง (ตัวพ้องรูป)
  const ok = !gaveUp && same.some(w => matches(input, w.py, false));
  for (const a of (cur.alts || [cur])) UNIQ.seen.mark(a.lv || LV, a.zh);   // จำว่าตัวจีนนี้ฝึกแล้ว (ใช้กับโหมดฝึกให้ครบ)
  const p = pcreate(cur);
  p[ok ? 'c' : 'w']++; p.ok = ok; p.t = Date.now(); save();     // บันทึกผล
  score[ok ? 0 : 1]++; answered = true;
  if (!ok) { missed.add(cur); if (repeat) queue.push(cur) }     // รอบทบทวน: ข้อผิดวนมาถามใหม่ท้ายคิว
  const r = $('result'); r.className = ok ? 'ok' : 'no'; r.hidden = false; r.replaceChildren();
  r.append(el('b', ok ? '✓ ถูกต้อง' : gaveUp ? 'เฉลย (นับเป็นตอบผิด)' : '✗ ยังไม่ถูก', 't'));
  if (input && !ok) r.append(el('div', 'คำตอบของคุณ: ' + input, 'hint'));
  for (const w of same) {                                       // แสดงเฉลย: พินอิน คำแปล ชนิดคำ
    r.append(el('div', w.py.split('|').join('  /  '), 'py'), el('div', w.en, 'en'));
    if (w.pos) r.append(el('div', w.pos, 'pos'));
  }
  $('ans').readOnly = true; $('giveup').hidden = true;
  $('send').textContent = pos + 1 < queue.length ? 'ข้อถัดไป →' : 'ดูสรุปรอบนี้';
  $('send').focus({ preventScroll: true });
  stats();
}
// ปุ่มส่ง/Enter: ยังไม่ตอบ = ตรวจ, ตอบแล้ว = ไปข้อถัดไป
function act() { if (!cur || !$('reviewModal').hidden) return; if (answered) { pos++; show() } else grade(!$('ans').value.trim()) }
$('send').onclick = act;
$('ans').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat && !e.isComposing) act() });   // กดค้าง Enter ไม่นับซ้ำ
$('send').addEventListener('keydown', e => { if (e.repeat) e.preventDefault() });
$('giveup').onclick = () => grade(true);
$('start').onclick = () => start(true);

/* ---------- 9) ป๊อปอัปดูคำ + ความหมายตัวอักษรเดี่ยว (หน้าผลของฉัน) ---------- */

// หาข้อมูลตัวอักษรเดี่ยว: พจนานุกรม CHAR_DATA ก่อน ถ้าไม่มีหาจากคำในระดับนี้
function getCharInfo(ch) {
  if (typeof CHAR_DATA !== 'undefined' && CHAR_DATA[ch]) {
    const [py, mean, lv] = CHAR_DATA[ch];
    return { py, mean, lv };
  }
  const match = WORDS.find(w => w.zh === ch);
  if (match) return { py: match.py, mean: match.en, lv: match.lv || LV };
  return null;
}

// แสดงรายละเอียดของตัวอักษรที่เลือก + รายการคำที่มีตัวนี้ในระดับ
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
  if (window.DECOMP_UI) body.append(DECOMP_UI.view(ch, c => renderCharDetail(c)));   // แผนผังส่วนประกอบของตัวจีน (decomp.js)

  const lvLabel = CATMODE ? 'หมวดนี้' : LEVELS.find(l => l[0] === LV)[1];
  const related = WORDS.filter(w => w.zh.includes(ch) && w.zh !== ch).slice(0, 10);   // คำที่มีตัวนี้ (ไม่รวมตัวเดี่ยว) สูงสุด 10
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
      item.onclick = () => openCharModal(rw.zh, ch);            // กดคำในรายการ = เปิดป๊อปอัปของคำนั้น
      list.append(item);
    }
    body.append(list);
  }
}

// ปุ่มดาวในป๊อปอัป (ไอคอนอย่างเดียว) — สร้างครั้งเดียว ผูกกับคำใหม่ทุกครั้งที่เปิด
const cmStar = FAV.button();
$('cmStarSlot').append(cmStar);
const cmEx = EX.box($('cmWordInfo'));   // ประโยคตัวอย่างใต้พินอิน/คำแปล (ex.js)
const cmInfo = INFO.button();              // ปุ่มระดับภาษา (หน้าปุ่มดาว)
$('cmInfoSlot').append(cmInfo);

// เปิดป๊อปอัปของคำ word (targetChar = ตัวอักษรที่อยากเลือกไว้ก่อน)
function openCharModal(word, targetChar) {
  const chars = [...new Set([...word].filter(isHanzi))];        // ตัวอักษรจีนไม่ซ้ำในคำ
  if (!chars.length) return;
  const active = chars.includes(targetChar) ? targetChar : chars[0];

  $('cmWord').textContent = word;
  // รายละเอียดของคำ: พินอิน · คำแปล · ชนิดคำ (ถ้ามีหลายความหมายคั่นด้วย |)
  const entries = WORDS.filter(w => w.zh === word);
  $('cmWordInfo').textContent = entries.length
    ? entries.map(e => `${e.py.split('|')[0]} · ${e.en}${e.pos ? ' · ' + e.pos : ''}`).join(' | ')
    : 'กดเลือกตัวอักษรด้านล่างเพื่อดูความหมายเดี่ยว';

  // ปุ่มดาวของคำนี้ (ผูกกับคำแรกที่ตรงกับตัวอักษรในระดับนี้)
  if (entries.length) { cmStar.bind(entries[0].lv || LV, entries[0].id); cmInfo.bind(entries[0].lv || LV, entries[0].id, entries[0].zh, entries[0].py); $('cmStarSlot').hidden = false; $('cmInfoSlot').hidden = false } else { $('cmStarSlot').hidden = true; $('cmInfoSlot').hidden = true }

  EX.show(cmEx, entries[0] && (entries[0].lv || LV), entries[0] && entries[0].id);
  // ปุ่มดูลำดับการเขียนของทั้งคำ (ปุ่มเดียวด้านบน)
  $('cmStroke').onclick = () => openStroke(word);

  // แท็บตัวอักษรให้เลือกดูทีละตัว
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
  INFO.close();
  $('charModal').hidden = true;
  if (!$('log').hidden) table();     // วาดตารางใหม่ เผื่อกดดาวในป๊อปอัป
}
$('cmClose').onclick = closeCharModal;
$('charModal').onclick = e => { if (e.target === $('charModal')) closeCharModal() };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('charModal').hidden) closeCharModal();
});

/* ---------- 10) แอนิเมชันลำดับการเขียน (Hanzi Writer ต้องต่ออินเทอร์เน็ต) ---------- */

const HW_URL = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3/dist/hanzi-writer.min.js';
// hwLoading = สัญญาโหลดไลบรารี / WRITERS = ตัวเขียนของแต่ละตัวอักษร / strokeText = คำที่กำลังแสดง
// playTok, buildTok = "เลขรอบ" ใช้ยกเลิกการเล่น/สร้างรอบเก่าเมื่อมีรอบใหม่
let hwLoading = null, WRITERS = [], strokeText = '', playTok = 0, buildTok = 0;

// โหลดไลบรารีจาก CDN ครั้งเดียว
function loadHW() {
  if (window.HanziWriter) return Promise.resolve();
  if (hwLoading) return hwLoading;
  hwLoading = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = HW_URL; s.onload = res;
    s.onerror = () => { hwLoading = null; rej(); };
    document.head.append(s);
  });
  return hwLoading;
}
// อ่านสีจาก CSS variable (ให้เส้นเข้ากับธีมสว่าง/มืด)
const cssVar = (n, d) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d;
const wait = ms => new Promise(r => setTimeout(r, ms));
// เล่นแอนิเมชันตัวเดียว (timeout 20 วิ กันค้าง)
const playOne = o => o.err ? Promise.resolve() : Promise.race([new Promise(r => o.w.animateCharacter({ onComplete: r })), wait(20000)]);
// เล่นทุกตัวต่อกันทีละตัว (หยุดทันทีถ้ามีรอบใหม่เริ่ม)
async function playAll() {
  const t = ++playTok;
  for (const o of WRITERS) { if (t !== playTok) return; o.w.hideCharacter(); await playOne(o); await wait(250); }
}
// สร้างช่องวาดให้ตัวอักษรแต่ละตัวของ strokeText แล้วเริ่มเล่น
function buildWriters() {
  const t = ++buildTok; playTok++;
  const box = $('swBox'); box.replaceChildren(); WRITERS = [];
  $('swMsg').textContent = 'กำลังโหลดข้อมูลการเขียน…';
  loadHW().then(() => {
    if (t !== buildTok) return;                                  // มีรอบใหม่แล้ว ทิ้งรอบนี้
    $('swMsg').textContent = '';
    const dark = document.documentElement.dataset.theme === 'dark', speed = +$('swSpeed').value;
    for (const ch of [...strokeText].filter(isHanzi)) {
      const cell = el('div', '', 'sw-cell'), canvas = el('div', '', 'sw-canvas');
      cell.append(canvas, el('div', 'กดเพื่อเล่นซ้ำ', 'sw-tip')); box.append(cell);
      const o = { err: false };
      o.w = HanziWriter.create(canvas, ch, {
        width: 150, height: 150, padding: 8, showOutline: true, showCharacter: false,
        strokeColor: cssVar('--ink', '#222'), radicalColor: cssVar('--red', '#9b1c1c'),
        outlineColor: dark ? '#4a4238' : '#ddd', strokeAnimationSpeed: speed, delayBetweenStrokes: 250,
        // ตัวที่ไลบรารีไม่มีข้อมูลเส้น: แสดงตัวอักษรธรรมดาแทน
        onLoadCharDataError: () => { o.err = true; canvas.textContent = ch; canvas.classList.add('sw-fail'); $('swMsg').textContent = 'บางตัวอักษรไม่มีข้อมูลการเขียน'; }
      });
      cell.onclick = () => { playTok++; o.w.hideCharacter(); playOne(o); };   // กดช่องเพื่อเล่นซ้ำเฉพาะตัวนั้น
      WRITERS.push(o);
    }
    playAll();
  }).catch(() => { if (t === buildTok) $('swMsg').textContent = 'โหลดตัวแสดงลำดับการเขียนไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'; });
}
function openStroke(text) {
  if (![...text].some(isHanzi)) return;
  strokeText = text; $('swTitle').textContent = text; $('strokeModal').hidden = false; buildWriters();
}
function closeStroke() { buildTok++; playTok++; $('strokeModal').hidden = true; $('swBox').replaceChildren(); WRITERS = []; }
$('swClose').onclick = closeStroke;
$('strokeModal').onclick = e => { if (e.target === $('strokeModal')) closeStroke(); };
$('swReplay').onclick = () => { if (WRITERS.length) playAll(); };
$('swSpeed').onchange = buildWriters;
// Esc ขณะเปิดแอนิเมชัน: ปิดแค่แอนิเมชัน (ใช้ capture + stopImmediatePropagation กันไม่ให้ป๊อปอัปคำด้านหลังปิดตามไปด้วย)
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('strokeModal').hidden) { closeStroke(); e.stopImmediatePropagation(); }
}, true);

/* ---------- 11) ผลของฉัน (สถิติ + ตาราง) ---------- */

// อัปเดตกล่องสถิติ 4 ช่อง
function stats() {
  const v = WORDS.map(pg).filter(Boolean), ok = v.filter(p => p.ok).length;
  const c = v.reduce((s, p) => s + p.c, 0), w = v.reduce((s, p) => s + p.w, 0);
  $('sNew').textContent = WORDS.length - v.length; $('sOk').textContent = ok; $('sNo').textContent = v.length - ok;   // ยังไม่เคยตอบ / ล่าสุดถูก / ล่าสุดผิด
  $('sPct').textContent = c + w ? Math.round(100 * c / (c + w)) + '%' : '–';                                           // ความแม่นยำ = ถูก/(ถูก+ผิด)
  setRange(false); updCover()
}
// รายการคำตามตัวกรอง เรียงตามเวลาตอบล่าสุด (ใหม่อยู่บน)
// (คำที่ติดดาวแต่ยังไม่เคยตอบไม่มีข้อมูลใน P จึงใช้ค่าเริ่มต้น t=0)
const listed = () => WORDS.filter(w => inSet(w, $('filter').value)).sort((a, b) => ((pg(b) || {}).t || 0) - ((pg(a) || {}).t || 0));
// วาดตารางผลของฉัน: กดที่แถวใดๆ = เปิดป๊อปอัปรายละเอียดคำ + ปุ่มดูแอนิเมชันเขียน
function table() {
  const list = listed(); $('count').textContent = list.length ? `${list.length} คำ (ตอบล่าสุดอยู่บน) · กดที่แถวเพื่อดูรายละเอียดและลำดับการเขียน` : 'ยังไม่มีคำในรายการนี้';
  $('review').disabled = !list.length;
  $('rows').replaceChildren(...list.map(w => {
    const tr = document.createElement('tr'), mid = el('td', w.py.split('|')[0]);
    mid.append(el('div', w.en, 'hint'));
    const zhTd = el('td', w.zh, 'zh clickable');
    tr.style.cursor = 'pointer';
    tr.onclick = () => openCharModal(w.zh, [...w.zh].find(isHanzi));
    const p = pg(w) || { c: 0, w: 0 };
    // คอลัมน์ดาว: กดสลับได้ในตารางเลย (ถ้าอยู่ในตัวกรอง "ติดดาว" แล้วเอาดาวออก แถวจะหายทันที)
    const sb = FAV.button((lv, id, on) => { if ($('filter').value === 'fav' && !on) table() });
    sb.bind(w.lv || LV, w.id);
    const starTd = document.createElement('td'); starTd.append(sb);
    // ช่องติ๊กเลือกคำ (กดแล้วไม่เปิดป๊อปอัปของแถว)
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = selIds.has(w.id); cb.className = 'sel-cb';
    cb.onclick = e => e.stopPropagation();
    cb.onchange = () => { cb.checked ? selIds.add(w.id) : selIds.delete(w.id); updSel(list) };
    const cbTd = document.createElement('td'); cbTd.className = 'sel-td'; cbTd.append(cb);
    cbTd.onclick = e => { e.stopPropagation(); if (e.target !== cb) cb.click() };   // กดพื้นที่รอบช่องติ๊กก็ติ๊กได้
    tr.append(cbTd, zhTd, mid, el('td', p.c), el('td', p.w), starTd); return tr
  }));
  updSel(list)
}
// อัปเดตแถบ "เลือกแล้ว N คำ" และช่องติ๊กทั้งหมด (เอาเฉพาะคำที่ยังอยู่ในรายการที่แสดง)
function updSel(list) {
  list = list || listed();
  const shown = new Set(list.map(w => w.id));
  for (const id of [...selIds]) if (!shown.has(id)) selIds.delete(id);
  const n = selIds.size;
  $('selBar').hidden = !n; $('selN').textContent = `เลือกแล้ว ${n} คำ`;
  $('selAll').checked = !!list.length && n === list.length; $('selAll').indeterminate = n > 0 && n < list.length
}
$('selAll').onchange = () => { const list = listed(); selIds = $('selAll').checked ? new Set(list.map(w => w.id)) : new Set(); table() };
$('selClr').onclick = () => { selIds = new Set(); table() };
const selWords = () => listed().filter(w => selIds.has(w.id));
// ฝึกพิมพ์เฉพาะคำที่ติ๊ก
$('selType').onclick = () => { const l = selWords(); if (l.length) { custom = l; customWrong = false; tab(false); start(false) } };
// ส่งคำที่ติ๊กไปฝึก flashcard (ส่งเลขคำผ่าน URL)
$('selFlash').onclick = () => { const l = selWords(); if (l.length) location.href = `flash.html?lv=${encodeURIComponent(LV)}&ids=${l.map(w => w.id).join(',')}` };
// สลับแท็บ ฝึกตอบ / ผลของฉัน
function tab(log) { $('log').hidden = !log; $('quiz').hidden = log; $('tabLog').classList.toggle('on', log); $('tabQuiz').classList.toggle('on', !log); if (log) table() }
$('tabQuiz').onclick = () => tab(false); $('tabLog').onclick = () => tab(true);
$('filter').onchange = () => { selIds = new Set(); table() };
// ทบทวนรายการที่กำหนด (ใช้กับ "เริ่มทบทวน" และข้อที่ผิดในรอบ)
function review(list) { custom = list; customWrong = true; again = true; tab(false); start(true) }
$('review').onclick = () => { const list = listed(); const f = $('filter').value; if (f === 'wrong') review(list); else { custom = list; customWrong = f === 'ever'; tab(false); start(true) } };

/* ---------- 12) สำรอง / กู้ / ล้างข้อมูล ---------- */

// สำรองข้อมูล: ดาวน์โหลดเป็นไฟล์ JSON (ใส่ _v:4 ไว้บอกเวอร์ชัน)
$('export').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(Object.assign({ _v: 4, _fav: FAV.all() }, all))], { type: 'application/json' })); a.download = 'hsk3-progress.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) };
$('importBtn').onclick = () => $('file').click();
// กู้ข้อมูล: ไฟล์ _v:4 ใช้ตรงๆ ส่วนไฟล์เก่า (v3/v2) ย้ายผ่านตาราง MIGRATE
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const raw = JSON.parse(await f.text());
    if (raw && raw._v === 4) {
      const data = clean(raw); if (!Object.values(data).some(l => Object.keys(l).length)) throw 0;
      all = data; P = all[LV]; if (raw._fav) FAV.replace(raw._fav); save(); stats(); table(); start(); $('msg').textContent = 'กู้ข้อมูลแล้ว (ทุกระดับ)'
    } else {
      all = clean({}); migrateOld(raw, raw && raw._v === 3 ? 'v3' : 'v2', (m, l) => {
        if (m < 0 || !m) { $('msg').textContent = 'อ่านไฟล์สำรองไม่ได้'; return }
        P = all[LV]; save(); stats(); table(); start();
        $('msg').textContent = 'กู้ไฟล์สำรองแบบเก่าแล้ว (ย้ายได้ ' + m + ' คำ' + (l ? ', ไม่มีในรายการใหม่ ' + l + ' คำ' : '') + ')'
      })
    }
  }
  catch (err) { $('msg').textContent = 'อ่านไฟล์สำรองไม่ได้' } e.target.value = ''
};
// ล้างผลระดับนี้: ต้องกดซ้ำภายใน 4 วิเพื่อยืนยัน กันกดพลาด
$('reset').onclick = () => {
  const b = $('reset');
  if (!armed) { b.textContent = 'กดอีกครั้งเพื่อยืนยันการล้าง'; armed = setTimeout(() => { armed = 0; b.textContent = 'ล้างผลระดับนี้' }, 4000); return }
  clearTimeout(armed); armed = 0; b.textContent = 'ล้างผลระดับนี้'; all[LV] = {}; P = all[LV]; save(); stats(); table(); start(); $('msg').textContent = 'ล้างผลของระดับนี้แล้ว'
};

/* ---------- 13) เริ่มต้นหน้า (boot) ---------- */

const CATQ = new URLSearchParams(location.search).get('cat');   // ?cat=รหัสหมวด = โหมดหมวดหมู่ (ข้ามระดับ)
let last = '4'; try { last = localStorage.getItem(LASTKEY) || '4' } catch (e) { }   // ระดับเริ่มต้น = ล่าสุดที่เปิด
const qp = new URLSearchParams(location.search);
if (LEVELS.some(l => l[0] === qp.get('lv'))) last = qp.get('lv');                  // ?lv= ใน URL มาก่อน
// เปิดระดับ แล้วทำตาม ?mode= (เริ่มทบทวนทันที) และ ?tab=log (เปิดแท็บผลของฉัน)
const boot = () => CATQ && setCat(CATQ) ? 0 : setLevel(LEVELS.some(l => l[0] === last) ? last : '4', () => {
  const m = qp.get('mode');
  if (m && ['all', 'new', 'wrong', 'right', 'fav', 'cover'].includes(m)) { $('mode').value = m; setRange(true); start(true) }
  if (qp.get('tab') === 'log') tab(true)
});
// ถ้ามีผลเก่ารอย้าย ให้ย้ายก่อนแล้วค่อยเริ่ม
if (pendingMig) migrateOld(pendingMig, pendingVer, (m, l) => { if (m > 0) { save(); alert('ย้ายผลเก่ามาแล้ว ' + m + ' คำ' + (l ? ' (ไม่มีในรายการใหม่ ' + l + ' คำ จึงตัดออก)' : '')); $('msg').textContent = 'ย้ายผลเก่ามาแล้ว ' + m + ' คำ' + (l ? ' (ไม่มีในรายการใหม่ ' + l + ' คำ จึงตัดออก)' : '') } boot() }); else boot();

/* ---------- 14) ธีมสว่าง/มืด ---------- */
const T = document.documentElement;
try { if (localStorage.getItem('theme') === 'dark') T.dataset.theme = 'dark' } catch (e) { }   // อ่านธีมที่เคยเลือก
if ($('theme')) $('theme').onclick = () => { const d = T.dataset.theme === 'dark'; d ? delete T.dataset.theme : T.dataset.theme = 'dark'; try { localStorage.setItem('theme', d ? 'light' : 'dark') } catch (e) { } };
