/* หน้าหลัก: สถานะรวม + คอนเทนเนอร์แต่ละระดับ (ค้นหาทั้งคลังใช้โค้ดเดียวกับ vocab.js) */
(() => {
  const KEY = 'hsk3-progress-v4', OLDKEY = 'hsk3-progress-v3', OLDKEY2 = 'hsk3-progress-v2';
  const fmt = n => n.toLocaleString('en-US');
  const $h = id => document.getElementById(id);
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch (e) { return {} } };

  function migrateIfNeeded(done) {
    let old = null, ver = 'v3';
    try {
      if (!localStorage.getItem(KEY)) {
        if (localStorage.getItem(OLDKEY)) old = JSON.parse(localStorage.getItem(OLDKEY));
        else if (localStorage.getItem(OLDKEY2)) { old = JSON.parse(localStorage.getItem(OLDKEY2)); ver = 'v2' }
      }
    } catch (e) { }
    if (!old) return done();
    const s = document.createElement('script'); s.src = 'data/migrate.js'; s.onerror = () => done();
    s.onload = () => {
      const all = {}; let moved = 0, lost = 0;
      for (const ol in old) {
        const map = MIGRATE[ver] && MIGRATE[ver][ol]; if (!map) continue;
        for (const id in old[ol]) {
          const p = old[ol][id], t = map[(+id) - 1]; if (!p) continue;
          if (!t) { lost++; continue }
          const [nl, ni] = t.split('.'); const d = all[nl] || (all[nl] = {});
          const x = d[ni] || (d[ni] = { c: 0, w: 0, ok: false, t: 0 });
          x.c += +p.c || 0; x.w += +p.w || 0;
          if ((+p.t || 0) >= x.t) { x.ok = !!p.ok; x.t = +p.t || 0 }
          moved++
        }
      }
      if (moved) { try { localStorage.setItem(KEY, JSON.stringify(all)) } catch (e) { } $h('homeMsg').textContent = 'ย้ายผลเก่ามาแล้ว ' + fmt(moved) + ' คำ' + (lost ? ' (ไม่มีในรายการใหม่ ' + fmt(lost) + ' คำ)' : '') }
      done()
    };
    document.head.append(s);
  }

  /* สรุปสถานะของหนึ่งระดับ ด้วยสูตรเดียวกับหน้าฝึกฝน */
  function summarize(d, n) {
    const v = Object.values(d || {}), ok = v.filter(p => p.ok).length;
    const c = v.reduce((s, p) => s + p.c, 0), w = v.reduce((s, p) => s + p.w, 0);
    return { fresh: n - v.length, ok, no: v.length - ok, c, w };
  }
  const pct = (c, w) => c + w ? Math.round(100 * c / (c + w)) + '%' : '–';

  function render() {
    const all = load(), box = $h('levelCards'); box.replaceChildren();
    let T = { fresh: 0, ok: 0, no: 0, c: 0, w: 0 };
    for (const [k, label, n] of LEVELS) {
      const s = summarize(all[k], n);
      for (const f in T) T[f] += s[f];
      const sec = document.createElement('section'); sec.className = 'card lvbox';
      sec.innerHTML = `
        <div class="lv-top"><div><span class="lv-name">${label}</span> <span class="lv-count">${fmt(n)} คำ</span></div>
          <a class="lv-log" href="quiz.html?lv=${k}&tab=log">ผลของฉัน ›</a></div>
        <div class="stats">
          <div><strong>${fmt(s.fresh)}</strong>ยังไม่เคยตอบ</div>
          <div><strong style="color:var(--ok)">${fmt(s.ok)}</strong>ล่าสุดตอบถูก</div>
          <div><strong style="color:var(--red)">${fmt(s.no)}</strong>ล่าสุดตอบผิด</div>
          <div><strong>${pct(s.c, s.w)}</strong>ความแม่นยำ</div>
        </div>
        <div class="lv-boxes">
          <a class="lv-tile lv-tile-main" href="quiz.html?lv=${k}"><b>✍ ฝึกพิมพ์</b><small>พิมพ์พินอิน ${fmt(n)} คำ</small></a>
          <a class="lv-tile" href="vocab.html?lv=${k}"><b>📖 คำศัพท์ทั้งหมด</b><small>ดู/ค้นหาในระดับนี้</small></a>
          <a class="lv-tile${s.no ? '' : ' dim'}" href="quiz.html?lv=${k}&mode=wrong"><b>◆ ทบทวน</b><small>${s.no ? 'ตอบผิดล่าสุด ' + fmt(s.no) + ' คำ' : 'ยังไม่มีคำที่ต้องทบทวน'}</small></a>
          <a class="lv-tile" href="flash.html?lv=${k}"><b>🗂 แฟลชการ์ด</b><small>พลิกการ์ดจำคำ</small></a>
        </div>`;
      box.append(sec);
    }
    const TOT = LEVELS.reduce((s, l) => s + l[2], 0);
    $h('aOk').textContent = fmt(T.ok); $h('aAll').textContent = fmt(TOT);
    $h('aFill').style.width = Math.max(T.ok ? 0.8 : 0, T.ok / TOT * 100).toFixed(2) + '%'; $h('aBar').setAttribute('aria-valuenow', T.ok);
  }
  migrateIfNeeded(render);
})();
