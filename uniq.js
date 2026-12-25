/* =====================================================================
   uniq.js — รวมคำที่ "ตัวจีนเหมือนกัน" ให้เหลือรายการเดียว (ใช้ตอนข้ามระดับ HSK)
   ตัวอย่าง: 好 อยู่ทั้ง HSK 1 (hǎo ดี) และ HSK 5 (hào ชอบ) → รวมเป็น 好 หนึ่งใบ ป้าย "HSK 1 · 5"

   UNIQ.merge(list)  รับรายการคำ {id, lv, zh, py, pos, en, th} คืนรายการที่ตัวจีนไม่ซ้ำ
       - คำที่ถูกเก็บไว้ = ตัวแรกที่เจอในรายการ (id/lv ของมันใช้เก็บผลฝึกและดาว)
       - w.lvs  = ระดับทั้งหมดที่คำนี้อยู่ (เรียงจากน้อยไปมาก)
       - w.alts = รายการคำเดิมทั้งหมดที่ถูกรวม
       - py/th/en/pos ถูกรวมให้ครบทุกความหมาย (พินอินคั่นด้วย | จึงตอบอย่างใดอย่างหนึ่งได้)
   UNIQ.lvText(w)   ข้อความระดับ เช่น "HSK 1 · 5" (ใช้ได้กับคำที่ไม่ได้ merge ด้วย)
   ===================================================================== */
const UNIQ = (() => {
  const ORDER = ['1', '2', '3', '4', '5', '6', '7-9'];
  const NAME = { '7-9': '7–9' };                       // ชื่อที่แสดงของระดับ 7-9
  const uniq = a => [...new Set(a.filter(Boolean))];

  // รวมคำที่ตัวจีนเหมือนกันเป็นรายการเดียว
  function combine(c) {
    const alts = c.alts, pys = uniq(alts.flatMap(w => w.py.split('|')));
    const samePy = uniq(alts.map(w => w.py)).length === 1;
    c.py = pys.join('|');
    // พินอินต่างกัน: ใส่ (พินอิน) นำหน้าแต่ละความหมาย / พินอินเดียวกัน: ต่อความหมายด้วย ;
    // (บางหน้าไม่มี th จึงข้ามค่าที่ว่างไป ไม่ให้ขึ้นคำว่า undefined)
    const join = f => samePy ? uniq(alts.map(f)).join('; ') : uniq(alts.filter(w => f(w)).map(w => `(${w.py.split('|')[0]}) ${f(w)}`)).join(' / ');
    c.th = join(w => w.th); c.en = join(w => w.en);
    c.pos = uniq(alts.map(w => w.pos)).join(', ')
  }
  function merge(list) {
    const map = new Map(), out = [];
    for (const w of list) {
      const g = map.get(w.zh);
      if (!g) { const c = Object.assign({}, w); c.lvs = [w.lv]; c.alts = [w]; map.set(w.zh, c); out.push(c) }
      else { g.alts.push(w); if (!g.lvs.includes(w.lv)) g.lvs.push(w.lv) }
    }
    for (const c of out) { c.lvs.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)); if (c.alts.length > 1) combine(c) }
    return out
  }
  /* ---------- โหมด "ฝึกให้ครบ (ไม่ซ้ำ)" ----------
     จำว่าตัวจีนไหน "ฝึกผ่านแล้ว" ในรอบนี้ เก็บใน localStorage แยกตามระดับ (คีย์ = ระดับ + ตัวจีน)
     ตัวจีนเดียวกันที่อยู่ระดับเดียวกันหลายแถว (เช่น 本) จึงนับเป็นคำเดียว */
  const SKEY = 'hsk3-seen-v1';
  let store = null;
  const load = () => { if (!store) { try { store = JSON.parse(localStorage.getItem(SKEY)) || {} } catch (e) { store = {} } } return store };
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(store)) } catch (e) { } };
  const seen = {
    has: (lv, zh) => !!(load()[lv] && load()[lv][zh]),
    mark(lv, zh) { const s = load(); (s[lv] || (s[lv] = {}))[zh] = 1; save() },
    // เริ่มรอบใหม่: ล้างสถานะ "ฝึกแล้ว" ของคำในรายการที่ส่งมา
    reset(words) { const s = load(); for (const w of words) for (const a of (w.alts || [w])) if (s[a.lv]) delete s[a.lv][a.zh]; save() }
  };
  // นับคำไม่ซ้ำในรายการ (ตัวจีนซ้ำในระดับเดียวกันนับครั้งเดียว) และจำนวนที่ฝึกแล้ว
  function coverStat(words) {
    const first = new Map(); for (const w of words) { const k = w.lv + '|' + w.zh; if (!first.has(k)) first.set(k, w) }
    let done = 0; for (const w of first.values()) if (seen.has(w.lv, w.zh)) done++;
    return { total: first.size, done, left: first.size - done, first }
  }
  const lvText = w => 'HSK ' + (w.lvs || [w.lv]).map(l => NAME[l] || l).join(' · ');
  return { merge, lvText, seen, coverStat }
})();
