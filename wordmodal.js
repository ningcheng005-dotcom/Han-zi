/* =====================================================================
   wordmodal.js — ป๊อปอัปรายละเอียดคำ + ดูลำดับการเขียน (แอนิเมชัน)
   ใช้ในหน้า flash.html (ทำงานเหมือนป๊อปอัปในหน้าฝึกพิมพ์ quiz.html ทุกอย่าง)
   วิธีใช้:
     WM.source = () => ({ words: WORDS, label: 'HSK 4' });   // บอกว่าจะค้นคำที่เกี่ยวข้องจากไหน
     WM.open('不断');                                          // เปิดป๊อปอัปของคำ
     WM.onClose = () => {...}                                  // เรียกเมื่อปิดป๊อปอัป (เช่นวาดรายการใหม่เผื่อกดดาว)
   ต้องมี element ของป๊อปอัป (#charModal, #strokeModal) ในหน้า และโหลด data/chars.js, fav.js, info.js ก่อน
   ===================================================================== */
const WM = (() => {
  const $ = id => document.getElementById(id);
  const isHanzi = ch => ch >= '\u4e00' && ch <= '\u9fff';
  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e };
  const HW_URL = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3/dist/hanzi-writer.min.js';   // ไลบรารีแอนิเมชันเขียน (ต้องใช้อินเทอร์เน็ต)
  const api = { source: () => ({ words: [], label: '' }), onClose: null };
  const words = () => api.source().words || [];

  // ข้อมูลตัวอักษรเดี่ยว: พจนานุกรม CHAR_DATA ก่อน ถ้าไม่มีหาจากคำเดี่ยวในรายการ
  function getCharInfo(ch) {
    if (typeof CHAR_DATA !== 'undefined' && CHAR_DATA[ch]) { const [py, mean, lv] = CHAR_DATA[ch]; return { py, mean, lv } }
    const m = words().find(w => w.zh === ch);
    return m ? { py: m.py, mean: m.th || m.en, lv: m.lv } : null;
  }
  function renderCharDetail(ch) {
    const body = $('cmBody'); body.replaceChildren();
    const info = getCharInfo(ch);
    const card = el('div', '', 'cm-detail'); card.append(el('div', ch, 'cm-big zh'));
    const right = el('div', '', 'cm-info');
    if (info) {
      right.append(el('div', info.py.split('|').join('  /  '), 'py'), el('div', info.mean, 'en'));
      if (info.lv) right.append(el('span', `คำเดี่ยวใน HSK ${info.lv}`, 'cm-badge'));
    } else right.append(el('div', 'ไม่พบข้อมูลตัวอักษรนี้', 'hint'));
    card.append(right); body.append(card);
    if (window.DECOMP_UI) body.append(DECOMP_UI.view(ch, c => renderCharDetail(c)));   // แผนผังส่วนประกอบของตัวจีน (decomp.js) กดส่วนประกอบ = ดูตัวนั้นต่อ
    const related = words().filter(w => w.zh.includes(ch) && w.zh !== ch).slice(0, 10);   // คำที่มีตัวนี้ (ไม่รวมตัวเดี่ยว) สูงสุด 10
    if (related.length) {
      body.append(el('div', `คำศัพท์ที่มี “${ch}” ใน ${api.source().label}`, 'cm-rel-title'));
      const list = el('div', '', 'cm-rel');
      for (const rw of related) {
        const item = document.createElement('button'); item.type = 'button'; item.className = 'cm-rel-item';
        const desc = el('div', '', 'cm-rel-desc');
        desc.append(el('span', rw.py.split('|')[0], 'cm-rel-py'), document.createTextNode(rw.th || rw.en));
        item.append(el('span', rw.zh, 'cm-rel-zh zh'), desc);
        item.onclick = () => open(rw.zh, ch);   // กดคำในรายการ = เปิดป๊อปอัปของคำนั้น
        list.append(item);
      }
      body.append(list);
    }
  }
  // ปุ่มดาว + ปุ่มระดับภาษา ในหัวป๊อปอัป (สร้างครั้งเดียว ผูกกับคำใหม่ทุกครั้งที่เปิด)
  const cmStar = FAV.button(); $('cmStarSlot').append(cmStar);
  const cmInfo = INFO.button(); $('cmInfoSlot').append(cmInfo);
  const cmEx = EX.box($('cmWordInfo'));   // ประโยคตัวอย่างใต้พินอิน/คำแปล (ex.js)

  function open(word, targetChar) {
    const chars = [...new Set([...word].filter(isHanzi))];
    if (!chars.length) return;
    const active = chars.includes(targetChar) ? targetChar : chars[0];
    $('cmWord').textContent = word;
    const entries = words().filter(w => w.zh === word);
    $('cmWordInfo').textContent = entries.length
      ? entries.map(e => `${e.py.split('|')[0]} · ${e.en}${e.pos ? ' · ' + e.pos : ''}`).join(' | ')
      : 'กดเลือกตัวอักษรด้านล่างเพื่อดูความหมายเดี่ยว';
    if (entries.length) { cmStar.bind(entries[0].lv, entries[0].id); cmInfo.bind(entries[0].lv, entries[0].id, entries[0].zh, entries[0].py); $('cmStarSlot').hidden = false; $('cmInfoSlot').hidden = false }
    else { $('cmStarSlot').hidden = true; $('cmInfoSlot').hidden = true }
    EX.show(cmEx, entries[0] && entries[0].lv, entries[0] && entries[0].id);
    $('cmStroke').onclick = () => openStroke(word);
    const tabs = $('cmTabs'); tabs.replaceChildren();
    for (const ch of chars) {
      const b = el('button', ch, 'zh'); b.type = 'button'; b.classList.toggle('on', ch === active);
      b.onclick = () => { tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); renderCharDetail(ch) };
      tabs.append(b);
    }
    renderCharDetail(active);
    $('charModal').hidden = false;
  }
  function close() { INFO.close(); $('charModal').hidden = true; if (api.onClose) api.onClose() }
  $('cmClose').onclick = close;
  $('charModal').onclick = e => { if (e.target === $('charModal')) close() };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('charModal').hidden) close() });

  /* ---------- แอนิเมชันลำดับการเขียน (Hanzi Writer) ---------- */
  let hwLoading = null, WRITERS = [], strokeText = '', playTok = 0, buildTok = 0;
  function loadHW() {
    if (window.HanziWriter) return Promise.resolve();
    if (hwLoading) return hwLoading;
    hwLoading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = HW_URL; s.onload = res; s.onerror = () => { hwLoading = null; rej() }; document.head.append(s) });
    return hwLoading;
  }
  const cssVar = (n, d) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const playOne = o => o.err ? Promise.resolve() : Promise.race([new Promise(r => o.w.animateCharacter({ onComplete: r })), wait(20000)]);
  async function playAll() { const t = ++playTok; for (const o of WRITERS) { if (t !== playTok) return; o.w.hideCharacter(); await playOne(o); await wait(250) } }
  function buildWriters() {
    const t = ++buildTok; playTok++;
    const box = $('swBox'); box.replaceChildren(); WRITERS = [];
    $('swMsg').textContent = 'กำลังโหลดข้อมูลการเขียน…';
    loadHW().then(() => {
      if (t !== buildTok) return;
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
          onLoadCharDataError: () => { o.err = true; canvas.textContent = ch; canvas.classList.add('sw-fail'); $('swMsg').textContent = 'บางตัวอักษรไม่มีข้อมูลการเขียน' }
        });
        cell.onclick = () => { playTok++; o.w.hideCharacter(); playOne(o) };
        WRITERS.push(o);
      }
      playAll();
    }).catch(() => { if (t === buildTok) $('swMsg').textContent = 'โหลดตัวแสดงลำดับการเขียนไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่' });
  }
  function openStroke(text) { if (![...text].some(isHanzi)) return; strokeText = text; $('swTitle').textContent = text; $('strokeModal').hidden = false; buildWriters() }
  function closeStroke() { buildTok++; playTok++; $('strokeModal').hidden = true; $('swBox').replaceChildren(); WRITERS = [] }
  $('swClose').onclick = closeStroke;
  $('strokeModal').onclick = e => { if (e.target === $('strokeModal')) closeStroke() };
  $('swReplay').onclick = () => { if (WRITERS.length) playAll() };
  $('swSpeed').onchange = buildWriters;
  // Esc ขณะเปิดแอนิเมชัน: ปิดแค่แอนิเมชัน (capture กันป๊อปอัปคำด้านหลังปิดตาม)
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('strokeModal').hidden) { closeStroke(); e.stopImmediatePropagation() } }, true);

  api.open = open; api.isOpen = () => !$('charModal').hidden || !$('strokeModal').hidden;
  return api;
})();
