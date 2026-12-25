/* =====================================================================
   pick.js — หน้าต่าง "เลือกคำที่จะฝึกเอง" ใช้ร่วมกันทั้ง flashcard และการฝึกพิมพ์
   ใช้งาน: PICK.open({ words, chosen, onApply })
     words   = รายการคำที่เลือกได้ (แต่ละคำมี id, zh, py, th/en)
     chosen  = Set ของ id ที่เคยเลือกไว้ (หรือ null = ยังไม่เคยเลือก → ติ๊กไว้ทั้งหมด)
     onApply = ฟังก์ชันที่ถูกเรียกเมื่อกด "ใช้คำที่เลือก" ส่ง Set ของ id กลับไป
   หน้าต่างสร้างด้วย JS เอง ไม่ต้องเพิ่ม HTML
   ===================================================================== */
const PICK = (() => {
  let box, list, cnt, okBtn, q, rows = [], onApply = null;

  // สร้าง element สั้นๆ
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };

  // สร้างหน้าต่างครั้งแรกที่เรียกใช้ (สร้างครั้งเดียวแล้วใช้ซ้ำ)
  function build() {
    box = h('div', 'modal pk-modal'); box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    const card = h('div', 'modal-card rv-card');
    const head = h('div', 'modal-head'), title = h('div', 'rv-title', 'เลือกคำที่จะฝึก');
    const x = h('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'ปิด'); x.onclick = close;
    head.append(title, x);

    // แถบเครื่องมือ: ค้นหา / เลือกทั้งหมด / ล้าง / สุ่ม N คำ
    const tools = h('div', 'pk-tools');
    q = h('input', 'pk-q'); q.type = 'search'; q.placeholder = 'ค้นหาในรายการ'; q.oninput = filter;
    const bAll = h('button', '', 'เลือกทั้งหมด'), bNone = h('button', '', 'ล้าง');
    bAll.type = bNone.type = 'button';
    bAll.onclick = () => setAll(true); bNone.onclick = () => setAll(false);
    const rn = h('input', 'pk-n'); rn.type = 'number'; rn.min = 1; rn.value = 20; rn.inputMode = 'numeric';
    const bRnd = h('button', '', 'สุ่ม'); bRnd.type = 'button';
    bRnd.onclick = () => randomPick(+rn.value || 0);
    const rw = h('span', 'pk-rnd'); rw.append(bRnd, rn, h('span', '', 'คำ'));
    tools.append(q, bAll, bNone, rw);

    list = h('div', 'pk-list');
    cnt = h('div', 'pk-cnt');
    const act = h('div', 'rv-actions');
    okBtn = h('button', 'primary', 'ใช้คำที่เลือก'); okBtn.type = 'button';
    const cancel = h('button', '', 'ยกเลิก'); cancel.type = 'button'; cancel.onclick = close;
    okBtn.onclick = apply;
    act.append(okBtn, cancel);

    card.append(head, tools, list, cnt, act); box.append(card); document.body.append(box);
    box.onclick = e => { if (e.target === box) close() };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { e.stopImmediatePropagation(); close() } }, true);
  }

  // นับจำนวนที่ติ๊กอยู่ และเปิด/ปิดปุ่มยืนยัน
  function count() {
    const n = rows.filter(r => r.cb.checked).length;
    cnt.textContent = `เลือกแล้ว ${n} จาก ${rows.length} คำ`;
    okBtn.disabled = !n;
  }
  // ซ่อนแถวที่ไม่ตรงกับคำค้น (ค้นจากตัวจีน พินอิน คำแปล)
  function filter() {
    const s = q.value.trim().toLowerCase();
    rows.forEach(r => r.el.hidden = !!s && !r.text.includes(s))
  }
  // ติ๊ก/เอาออก เฉพาะแถวที่มองเห็นอยู่ (เช่นหลังค้นหา)
  function setAll(v) { rows.forEach(r => { if (!r.el.hidden) r.cb.checked = v }); count() }
  // สุ่มเลือก n คำจากทั้งหมด (ล้างของเดิมก่อน)
  function randomPick(n) {
    const idx = rows.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[idx[i], idx[j]] = [idx[j], idx[i]] }
    const on = new Set(idx.slice(0, Math.max(0, Math.min(n, rows.length))));
    rows.forEach((r, i) => r.cb.checked = on.has(i)); count()
  }
  function apply() {
    const s = new Set(rows.filter(r => r.cb.checked).map(r => r.id));
    close(); if (onApply) onApply(s)
  }
  function close() { box.hidden = true }

  function open(opt) {
    if (!box) build();
    onApply = opt.onApply; q.value = '';
    // สร้างแถวของแต่ละคำ: ช่องติ๊ก + ตัวจีน + พินอิน + คำแปล
    rows = opt.words.map(w => {
      const lab = h('label', 'rv-item pk-row');
      const cb = h('input'); cb.type = 'checkbox'; cb.checked = opt.chosen ? opt.chosen.has(w.id) : true; cb.onchange = count;
      const d = h('div', 'rv-desc');
      d.append(h('div', 'rv-py', w.py.split('|')[0]), h('div', '', w.th || w.en));
      const zh = h('div', 'rv-zh zh', w.zh);
      lab.append(cb, zh, d);
      return { id: w.id, el: lab, cb, text: (w.zh + ' ' + w.py + ' ' + (w.th || '') + ' ' + (w.en || '')).toLowerCase() }
    });
    list.replaceChildren(...rows.map(r => r.el)); list.scrollTop = 0;
    count(); box.hidden = false; q.focus()
  }
  return { open }
})();