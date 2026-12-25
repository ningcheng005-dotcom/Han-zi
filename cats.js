/* =====================================================================
   cats.js — หน้า "หมวดหมู่คำศัพท์" (เมนู sidebar ข้ามระดับ HSK)
   - รายชื่อหมวดและจำนวนคำมาจาก data/tags.js (ตัวแปร TAGS) ไม่ต้องโหลดไฟล์คำศัพท์ก่อน
   - เมื่อเลือกหมวดจึงโหลดไฟล์คำศัพท์ทุกระดับมาแสดงรายการ
   - ปุ่ม "ฝึกพิมพ์/Flashcard หมวดนี้" ส่งรหัสหมวดไปหน้านั้นผ่าน ?cat=รหัส
   ===================================================================== */
const LEVELS = [['1', 'HSK 1', 300], ['2', 'HSK 2', 200], ['3', 'HSK 3', 500], ['4', 'HSK 4', 1000], ['5', 'HSK 5', 1600], ['6', 'HSK 6', 1800], ['7-9', 'HSK 7–9', 5600]];
const $ = id => document.getElementById(id);
const PAGE = 120;                       // แสดงทีละกี่คำ (กดปุ่ม "แสดงเพิ่ม" เพื่อดูต่อ)
let ALL = null, cur = null, shown = 0, rows = [];

// สร้าง element สั้นๆ
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };

// ---------- 1) โหลดคำศัพท์ทุกระดับ (ครั้งแรกที่เลือกหมวด) ----------
function loadAll(done) {
  if (ALL) return done();
  const chain = LEVELS.map(l => l[0]);
  const next = () => {
    const lv = chain.shift();
    if (!lv) {
      ALL = []; for (const [k] of LEVELS) for (const r of HSK_DATA[k]) ALL.push({ id: r[0], lv: k, zh: r[1], py: r[2], pos: r[3], en: r[4], th: r[5] || r[4] });
      return done()
    }
    if (HSK_DATA[lv]) return next();
    const s = document.createElement('script'); s.src = 'data/words-' + lv + '.js'; s.onload = next;
    s.onerror = () => { $('cList').textContent = 'โหลด data/words-' + lv + '.js ไม่ได้'; };
    document.head.append(s)
  };
  next()
}

// ---------- 2) เมนู sidebar ----------
// จำนวนคำของแต่ละหมวด นับจาก TAGS โดยตรง
function counts() {
  const n = {}; for (const lv in TAGS.d) for (const id in TAGS.d[lv]) { const c = TAGS.d[lv][id].split('|')[0]; if (c) n[c] = (n[c] || 0) + 1 }
  return n
}
function buildNav() {
  const n = counts(), nav = $('catNav'); nav.replaceChildren();
  for (const [code, name, ic] of TAGS.cats) {
    const a = h('a', 'cat-item'); a.href = '?cat=' + code; a.dataset.cat = code;
    a.append(h('span', 'cat-ic', ic), h('span', 'cat-nm', name), h('span', 'cat-n', (n[code] || 0).toLocaleString('en-US')));
    a.onclick = e => { e.preventDefault(); select(code); closeMenu() };
    nav.append(a)
  }
}
function openMenu() { $('catSide').classList.add('open'); $('catScrim').hidden = false }
function closeMenu() { $('catSide').classList.remove('open'); $('catScrim').hidden = true }
$('catMenu').onclick = () => $('catSide').classList.contains('open') ? closeMenu() : openMenu();
$('catScrim').onclick = closeMenu;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu() });

// หลังโหลดคำแล้ว นับจำนวนคำของทุกหมวดใหม่แบบไม่นับตัวจีนซ้ำ (ให้ตัวเลขตรงกับรายการ)
function refreshCounts() {
  const seen = {};
  for (const w of ALL) { const c = (TAGS.d[w.lv][w.id] || '').split('|')[0]; if (c) (seen[c] || (seen[c] = new Set())).add(w.zh) }
  document.querySelectorAll('.cat-item').forEach(a => { const n = a.querySelector('.cat-n'); if (n && seen[a.dataset.cat]) n.textContent = seen[a.dataset.cat].size.toLocaleString('en-US') })
}
// ---------- 3) เลือกหมวด + แสดงรายการ ----------
function select(code) {
  const cat = TAGS.cats.find(c => c[0] === code) || TAGS.cats[0];
  cur = cat[0];
  history.replaceState(null, '', '?cat=' + cur);
  document.querySelectorAll('.cat-item').forEach(a => a.classList.toggle('on', a.dataset.cat === cur));
  $('cTitle').textContent = `${cat[2]} ${cat[1]}`;
  $('cQuiz').href = 'quiz.html?cat=' + cur; $('cFlash').href = 'flash.html?cat=' + cur;
  $('cSearch').value = ''; $('cList').textContent = 'กำลังโหลด…'; $('cMore').hidden = true;
  loadAll(() => {
    rows = UNIQ.merge(ALL.filter(w => (TAGS.d[w.lv][w.id] || '').split('|')[0] === cur));   // ตัวจีนเดียวกันหลายระดับ → รวมเป็นแถวเดียว
    refreshCounts();
    $('cCount').textContent = `${rows.length.toLocaleString('en-US')} คำ · ทุกระดับ HSK`;
    draw()
  })
}

// ค้นหาในหมวด (ตัวจีน/พินอิน/คำแปล)
const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ü|v/g, 'u');
function filtered() {
  const q = norm($('cSearch').value.trim());
  return q ? rows.filter(w => w.zh.includes(q) || norm(w.py).includes(q) || norm(w.th).includes(q) || norm(w.en).includes(q)) : rows
}
function row(w) {
  const t = (TAGS.d[w.lv][w.id] || '').split('|');   // [หมวด, ภาษา, สุภาพ, หมายเหตุ]
  const el = h('div', 'cat-row');
  const zh = h('div', 'cat-zh zh', w.zh); zh.lang = 'zh-CN';
  const mid = h('div', 'cat-mid'); mid.append(h('div', 'cat-py', w.py.split('|').join(' / ')), h('div', 'cat-th', w.th));
  const tags = h('div', 'cat-tags'); tags.append(h('span', 'cat-lv', UNIQ.lvText(w)));   // ป้ายระดับ (ถ้าอยู่หลายระดับ เช่น HSK 1 · 5)
  if (t[1] && t[1] !== 'c') tags.append(h('span', 'cat-tag in-r-' + t[1], TAGS.reg[t[1]]));
  if (t[2]) tags.append(h('span', 'cat-tag in-p-' + t[2], TAGS.pol[t[2]]));
  const sb = FAV.button(); sb.bind(w.lv, w.id);
  el.append(zh, mid, tags, sb); return el
}
// วาดรายการ (ทีละ PAGE คำ)
function draw() {
  const list = filtered(); shown = Math.min(PAGE, list.length);
  $('cList').replaceChildren(...list.slice(0, shown).map(row));
  $('cEmpty').hidden = !!list.length; more(list)
}
function more(list) { $('cMore').hidden = shown >= list.length; $('cMore').textContent = `แสดงเพิ่ม (เหลือ ${(list.length - shown).toLocaleString('en-US')} คำ)` }
$('cMore').onclick = () => { const list = filtered(), end = Math.min(shown + PAGE, list.length); $('cList').append(...list.slice(shown, end).map(row)); shown = end; more(list) };
$('cSearch').oninput = draw;

// ---------- 4) เริ่มต้น ----------
buildNav();
const q0 = new URLSearchParams(location.search).get('cat');
select(TAGS.cats.some(c => c[0] === q0) ? q0 : TAGS.cats[0][0]);

// ธีมสว่าง/มืด
const T = document.documentElement;
try { if (localStorage.getItem('theme') === 'dark') T.dataset.theme = 'dark' } catch (e) { }
$('theme').onclick = () => { const d = T.dataset.theme === 'dark'; d ? delete T.dataset.theme : T.dataset.theme = 'dark'; try { localStorage.setItem('theme', d ? 'light' : 'dark') } catch (e) { } };
