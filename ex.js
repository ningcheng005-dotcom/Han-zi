/* =====================================================================
   ex.js — ประโยคตัวอย่างของคำศัพท์ (แสดงในป๊อปอัปรายละเอียดคำทุกหน้า)
   ข้อมูลอยู่ใน data/ex-<ระดับ>.js รูปแบบ:  HSK_EX['1'] = { id: ["ประโยคจีน", "พินอิน", "แปลไทย"], ... }
   (id = เลขคำเดียวกับใน data/words-<ระดับ>.js) — ระดับไหนยังไม่มีไฟล์ ป๊อปอัปจะไม่แสดงส่วนตัวอย่าง
   ไฟล์ข้อมูลถูกโหลดเองตอนเปิดป๊อปอัปคำของระดับนั้นครั้งแรก (ไม่ต้องเพิ่ม <script> ในหน้า HTML)
   วิธีใช้:
     const box = EX.box(afterEl);       // สร้างกล่องตัวอย่างต่อท้าย element ที่ระบุ (ทำครั้งเดียว)
     EX.show(box, lv, id);              // แสดงตัวอย่างของคำ (ไม่มี = ซ่อนกล่อง) ;  EX.show(box) = ซ่อน
   ===================================================================== */
var HSK_EX = window.HSK_EX || {};
const EX = (() => {
  const loading = {};   // ระดับ → สัญญาโหลดไฟล์ (โหลดครั้งเดียว; ไม่มีไฟล์ = ถือว่าว่าง)
  function load(lv) {
    if (HSK_EX[lv]) return Promise.resolve();
    if (loading[lv]) return loading[lv];
    return loading[lv] = new Promise(res => {
      const s = document.createElement('script'); s.src = `data/ex-${lv}.js`;
      s.onload = res; s.onerror = res;   // 404 ก็ไปต่อ (แค่ไม่มีตัวอย่าง)
      document.head.append(s);
    });
  }
  function box(after) {
    const b = document.createElement('div'); b.className = 'ex-box'; b.hidden = true;
    after.insertAdjacentElement('afterend', b); return b;
  }
  function show(b, lv, id) {
    b.hidden = true; b.replaceChildren();
    if (!lv || !id) return;
    const key = b.dataset.k = lv + '|' + id;   // กันผลของคำเก่ามาทับเมื่อกดเปลี่ยนคำเร็วๆ
    load(lv).then(() => {
      const e = (HSK_EX[lv] || {})[id];
      if (!e || b.dataset.k !== key) return;
      const mk = (cls, t) => { const d = document.createElement('div'); d.className = cls; d.textContent = t; return d };
      const zh = mk('ex-zh zh', e[0]); zh.lang = 'zh-CN';
      b.append(mk('ex-title', 'ตัวอย่างประโยค'), zh, mk('ex-py', e[1]), mk('ex-th', e[2]));
      b.hidden = false;
    });
  }
  return { box, show };
})();
