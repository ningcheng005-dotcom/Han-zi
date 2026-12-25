/* =====================================================================
   info.js — ปุ่ม "ระดับภาษา" + แผงด้านข้าง (side panel)
   แสดงว่าคำนี้ใช้ในชีวิตประจำวัน / ภาษาปาก / ภาษาเขียน-ทางการ และสุภาพมากแค่ไหน
   ข้อมูลมาจาก data/tags.js (ตัวแปร TAGS) — ติดป้ายโดย Claude จากความรู้ทั่วไป ไม่ใช่ข้อมูลทางการ

   วิธีใช้:
     const b = INFO.button();          // สร้างปุ่ม (ใส่ใน element ที่ต้องการ)
     b.bind(lv, id, zh, py);           // ผูกกับคำที่กำลังเปิดดู (ถ้าแผงเปิดอยู่จะอัปเดตตาม)
     INFO.close();                     // ปิดแผง (เรียกเมื่อปิดหน้าต่างคำ)
   ต้องโหลด data/tags.js ก่อนไฟล์นี้
   ===================================================================== */
const INFO = (() => {
  let panel, body, titleEl, cur = null, anchorBtn = null, anchorModal = null, mo = null;
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };

  // ตำแหน่งของตัวชี้บนแถบสเกล (เปอร์เซ็นต์จากซ้าย) ตามค่าป้าย
  const REG_POS = { s: 10, c: 28, '': 50, w: 76, a: 92 };
  const POL_POS = { r: 8, '': 50, u: 72, h: 90 };

  // อ่านป้ายของคำจาก TAGS: "หมวด|ระดับภาษา|ความสุภาพ|หมายเหตุ"
  function read(lv, id) {
    const raw = typeof TAGS !== 'undefined' && TAGS.d[lv] && TAGS.d[lv][id];
    if (!raw) return { cat: '', reg: '', pol: '', note: '' };
    const p = raw.split('|'); return { cat: p[0] || '', reg: p[1] || '', pol: p[2] || '', note: p.slice(3).join('|') }
  }

  // แถบสเกล: ซ้าย ←→ ขวา มีจุดบอกตำแหน่ง
  function meter(left, right, pos) {
    const m = h('div', 'in-meter'), bar = h('div', 'in-bar'), dot = h('span', 'in-dot');
    dot.style.left = pos + '%'; bar.append(dot);
    const lab = h('div', 'in-lab'); lab.append(h('span', '', left), h('span', '', right));
    m.append(bar, lab); return m
  }
  // ส่วนหนึ่งของแผง: หัวข้อ + ป้ายสี + สเกล + คำอธิบาย
  function section(title, badge, cls, meterEl, text) {
    const s = h('section', 'in-sec');
    s.append(h('div', 'in-h', title));
    s.append(h('div', 'in-badge ' + cls, badge));
    if (meterEl) s.append(meterEl);
    if (text) s.append(h('p', 'in-p', text));
    return s
  }

  // สร้างเนื้อหาของแผงจากคำที่ผูกไว้
  function render() {
    if (!panel || !cur) return;
    const t = read(cur.lv, cur.id), R = TAGS.reg, P = TAGS.pol;
    titleEl.replaceChildren(h('span', 'zh', cur.zh || ''), h('small', '', cur.py ? ' ' + cur.py.split('|')[0] : ''));
    const parts = [];
    // 1) ภาษาพูด/ภาษาเขียน
    parts.push(section('การใช้งาน',
      t.reg ? R[t.reg] : 'ยังไม่มีป้ายเฉพาะ',
      t.reg ? 'in-r-' + t.reg : 'in-r-n',
      meter('ภาษาพูด', 'ภาษาเขียน', REG_POS[t.reg]),
      t.reg ? '' : 'คำนี้ยังไม่ถูกติดป้ายเด่นชัด ส่วนใหญ่ใช้ได้ทั้งในการพูดและการเขียน'));
    // 2) ความสุภาพ
    parts.push(section('ความสุภาพ',
      t.pol ? P[t.pol] : 'เป็นกลาง (ใช้ได้ทั่วไป)',
      t.pol ? 'in-p-' + t.pol : 'in-p-n',
      meter('หยาบ', 'สุภาพ / ยกย่อง', POL_POS[t.pol]),
      ''));
    // 3) หมายเหตุการใช้
    if (t.note) { const s = h('section', 'in-sec'); s.append(h('div', 'in-h', 'หมายเหตุการใช้'), h('p', 'in-p', t.note)); parts.push(s) }
    // 4) หมวดหมู่ (กดไปหน้าหมวดหมู่ได้)
    const cat = typeof TAGS !== 'undefined' && TAGS.cats.find(c => c[0] === t.cat);
    if (cat) {
      const s = h('section', 'in-sec'); s.append(h('div', 'in-h', 'หมวดหมู่'));
      const a = h('a', 'in-cat', `${cat[2]} ${cat[1]}`); a.href = 'cats.html?cat=' + cat[0]; s.append(a); parts.push(s)
    }
    parts.push(h('p', 'in-warn', 'ป้ายนี้ประเมินโดย Claude จากความรู้ทั่วไป ไม่ใช่ข้อมูลทางการ อาจคลาดเคลื่อนได้'));
    body.replaceChildren(...parts);
    place()
  }

  // วางแผงให้อยู่ข้างกล่องคำศัพท์: ขวา → ซ้าย → ถ้าไม่พอ (มือถือ/จอแคบ) แสดงเป็นแผ่นเลื่อนจากด้านล่าง
  function place() {
    if (!panel || panel.hidden) return;
    const card = anchorModal && anchorModal.querySelector('.modal-card');
    const r = card && card.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, W = 330, gap = 14;
    panel.classList.remove('in-side', 'in-sheet');
    panel.style.cssText = '';
    if (r && vw - r.right - gap - 12 >= W) {            // มีที่ว่างด้านขวา
      panel.classList.add('in-side');
      panel.style.left = (r.right + gap) + 'px'; panel.style.top = r.top + 'px'; panel.style.width = W + 'px'; panel.style.maxHeight = Math.min(r.height, vh - 24) + 'px'
    } else if (r && r.left - gap - 12 >= W) {           // มีที่ว่างด้านซ้าย
      panel.classList.add('in-side');
      panel.style.left = (r.left - gap - W) + 'px'; panel.style.top = r.top + 'px'; panel.style.width = W + 'px'; panel.style.maxHeight = Math.min(r.height, vh - 24) + 'px'
    } else panel.classList.add('in-sheet')              // ไม่พอที่ → แผ่นด้านล่าง
  }

  function build() {
    panel = h('aside', 'in-panel'); panel.hidden = true; panel.setAttribute('role', 'complementary'); panel.setAttribute('aria-label', 'ระดับภาษาและความสุภาพ');
    const head = h('div', 'in-head');
    titleEl = h('div', 'in-title');
    const x = h('button', 'in-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'ปิด'); x.onclick = close;
    head.append(h('div', 'in-cap', 'ระดับภาษา'), x);
    body = h('div', 'in-body');
    panel.append(head, titleEl, body); document.body.append(panel);
    addEventListener('resize', place);
    // Esc: ปิดแผงก่อน (ไม่ปิดหน้าต่างคำตามไปด้วย)
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { e.stopImmediatePropagation(); close() } }, true);
  }

  function open() {
    if (!panel) build();
    anchorModal = anchorBtn && anchorBtn.closest('.modal');
    if (mo) mo.disconnect();
    // ถ้าหน้าต่างคำถูกปิด แผงปิดตามอัตโนมัติ
    if (anchorModal) { mo = new MutationObserver(() => { if (anchorModal.hidden) close() }); mo.observe(anchorModal, { attributes: true, attributeFilter: ['hidden'] }) }
    panel.hidden = false; render(); if (anchorBtn) anchorBtn.classList.add('on'); panel.focus && panel.setAttribute('tabindex', '-1')
  }
  function close() {
    if (panel) panel.hidden = true;
    if (mo) { mo.disconnect(); mo = null }
    document.querySelectorAll('.info-btn.on').forEach(b => b.classList.remove('on'))
  }

  // สร้างปุ่มไอคอนฟองคำพูด
  function button() {
    const b = h('button', 'info-btn'); b.type = 'button'; b.title = 'ระดับภาษาและความสุภาพของคำนี้'; b.setAttribute('aria-label', 'ระดับภาษาและความสุภาพ');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5z"/><path d="M8.5 8h7M8.5 11.5h4"/></svg>';
    b.onclick = e => { e.stopPropagation(); anchorBtn = b; if (!panel || panel.hidden || cur !== b._w) { b.classList.add('on'); open() } else close() };
    b.bind = (lv, id, zh, py) => {
      cur = { lv, id, zh, py }; b._w = cur; anchorBtn = b;
      if (panel && !panel.hidden) render()   // แผงเปิดอยู่ → อัปเดตตามคำใหม่
    };
    return b
  }
  return { button, close }
})(); 