/* =====================================================================
   fav.js — ระบบ "ติดดาว" คำศัพท์ไว้ทบทวน (ใช้ร่วมกันทุกหน้า)
   - เก็บใน localStorage คีย์ 'hsk3-fav-v1' เป็นรูปแบบ { "ระดับ.เลขคำ": 1 }
     เช่น { "1.5": 1, "7-9.120": 1 }  (รวมทุกระดับไว้ที่เดียว)
   - แยกจากผลฝึก (hsk3-progress-v4) ล้างผลฝึกแล้วดาวไม่หาย
   - ต้องโหลดไฟล์นี้ก่อน vocab.js / app.js / flash.js / home.js
   ===================================================================== */
const FAV = (() => {
  const KEY = 'hsk3-fav-v1';

  // อ่าน/เขียน localStorage (ถ้าอ่านไม่ได้ให้ถือว่าว่าง)
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {} } catch (e) { return {} } };
  let m = read();                                           // m = ดาวทั้งหมดในหน่วยความจำ
  const write = () => { try { localStorage.setItem(KEY, JSON.stringify(m)) } catch (e) { } };
  const key = (lv, id) => lv + '.' + id;                    // สร้างคีย์จากระดับ + เลขคำ

  // รูปดาว (SVG) : ติดแล้ว = ทึบ / ยังไม่ติด = เส้นขอบ (สีมาจาก currentColor)
  const svg = (on, size) => `<svg viewBox="0 0 24 24" width="${size || 22}" height="${size || 22}" aria-hidden="true" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9 6.8 19.7l1-5.9L3.5 9.7l5.9-.8z"/></svg>`;

  // ติดดาว/เอาดาวออก แล้วคืนค่าสถานะใหม่ (อ่านใหม่ก่อนทุกครั้ง กันหลายแท็บเขียนทับกัน)
  function toggle(lv, id) {
    m = read(); const k = key(lv, id);
    if (m[k]) delete m[k]; else m[k] = 1;
    write(); return !!m[k];
  }

  // ทาสีปุ่มตามสถานะ: เปลี่ยนไอคอน / คลาส on / ข้อความอ่านออกเสียง (aria) — ไม่มีข้อความบนปุ่ม มีแต่สัญลักษณ์
  function paint(b, on) {
    b.classList.toggle('on', on);
    b.innerHTML = svg(on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? 'เอาดาวออก' : 'ติดดาว');
    b.title = on ? 'เอาดาวออก' : 'ติดดาว';
  }

  return {
    svg,
    has: (lv, id) => !!m[key(lv, id)],
    toggle,
    // จำนวนดาวของระดับ lv (ถ้าไม่ใส่ = นับทั้งหมด)
    count(lv) { m = read(); const ks = Object.keys(m); return lv == null ? ks.length : ks.filter(k => k.startsWith(lv + '.')).length },
    all: () => Object.assign({}, m),                         // สำเนาดาวทั้งหมด (ใช้ตอนสำรองข้อมูล)
    replace(obj) { m = {}; for (const k in obj || {}) if (obj[k]) m[k] = 1; write() },   // แทนที่ทั้งหมด (ใช้ตอนกู้ข้อมูล)

    /* สร้างปุ่มดาว (ไอคอนอย่างเดียว)
       - ใช้ b.bind(ระดับ, เลขคำ) บอกว่าปุ่มนี้ผูกกับคำไหน (เรียกซ้ำได้เมื่อเปลี่ยนคำ)
       - cb(ระดับ, เลขคำ, ติดอยู่ไหม) จะถูกเรียกหลังผู้ใช้กดสลับ */
    button(cb) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'star-btn';
      b._lv = null; b._id = null;
      b.bind = (lv, id) => { b._lv = lv; b._id = id; b.classList.remove('pop'); paint(b, FAV.has(lv, id)) };
      b.onclick = e => {
        e.stopPropagation();                                  // กดดาวไม่ให้ไปกดโดนแถว/การ์ดที่อยู่ข้างใต้
        if (b._id == null) return;
        const on = toggle(b._lv, b._id);
        paint(b, on); b.classList.add('pop');                 // pop = เด้งเล็กน้อยเฉพาะตอนผู้ใช้กดเอง
        if (cb) cb(b._lv, b._id, on);
      };
      paint(b, false);
      return b;
    },

    // ดาวดวงเล็กตกแต่งมุมการ์ด (ไม่ใช่ปุ่ม)
    mini() { const s = document.createElement('span'); s.className = 'star-mini'; s.innerHTML = svg(true, 14); return s }
  };
})();
