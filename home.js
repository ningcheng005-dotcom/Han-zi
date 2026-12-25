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
        <div class="lv-top"><div><span class="lv-name">${label}</span> <span class="lv-count">${fmt(n)} คำ</span> <a class="lv-fav" data-lv="${k}" href="vocab.html?lv=${k}&fav=1" hidden></a> <button type="button" class="lv-uniq" data-lv="${k}" title="ดูตัวจีนใหม่ของระดับนี้ (ไม่ซ้ำกับระดับก่อนหน้า)">🔢 ไม่ซ้ำ</button></div>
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
      sec.querySelector('.lv-uniq').onclick = () => { if (window.showUniqList) window.showUniqList(k); };   // เปิดป๊อปอัปตัวจีนไม่ซ้ำของระดับนี้
      box.append(sec);
    }
    const TOT = LEVELS.reduce((s, l) => s + l[2], 0);
    $h('aOk').textContent = fmt(T.ok); $h('aAll').textContent = fmt(TOT);
    $h('aFill').style.width = Math.max(T.ok ? 0.8 : 0, T.ok / TOT * 100).toFixed(2) + '%'; $h('aBar').setAttribute('aria-valuenow', T.ok);
  }

  /* ---------- สรุปคำที่ติดดาว ---------- */
  // อัปเดตกล่อง "คำที่ติดดาว" ด้านบน + ป้าย ★ จำนวนในการ์ดแต่ละระดับ (ไม่ต้องวาดการ์ดใหม่ทั้งหมด)
  function renderFav() {
    const total = FAV.count();
    $h('favIc').innerHTML = FAV.svg(total > 0, 22);
    $h('favIc').classList.toggle('on', total > 0);
    $h('favN').textContent = fmt(total);          // ตัวเลขจำนวนคำที่ติดดาวบนปุ่มในแถบบน
    $h('favView').title = total ? 'ดูคำที่ติดดาวทั้งหมด' : 'ยังไม่มีคำที่ติดดาว กดดาวที่คำเพื่อเก็บไว้ทบทวน';
    document.querySelectorAll('.lv-fav').forEach(a => {
      const c = FAV.count(a.dataset.lv);
      a.hidden = !c; a.innerHTML = FAV.svg(true, 14) + ' ' + fmt(c);
      a.title = 'คำที่ติดดาวใน ' + a.dataset.lv;
    });
  }
  $h('favView').onclick = () => { if (window.showFavList) window.showFavList(); };
  window.onFavChange = renderFav;        // vocab.js เรียกทุกครั้งที่กดดาวในป๊อปอัป

  migrateIfNeeded(() => { render(); renderFav(); });
})();


// ---------- sidebar หมวดหมู่ (เปิดจากปุ่มวงกลมบนแถบบน) ----------
// รายชื่อหมวด/จำนวนคำมาจาก TAGS (data/tags.js) แตะหมวดแล้วไปหน้า cats.html
(function () {
  const $h = id => document.getElementById(id);
  if (typeof TAGS === 'undefined') return
  const n = {};
  for (const lv in TAGS.d) for (const id in TAGS.d[lv]) { const c = TAGS.d[lv][id].split('|')[0]; if (c) n[c] = (n[c] || 0) + 1 }
  const list = $h('cdList');
  // แต่ละหมวดเป็นลิงก์ไปหน้า cats.html?cat=รหัส (ดูคำทั้งหมดของหมวดเต็มหน้าจอ มีปุ่มฝึกพิมพ์/Flashcard อยู่ในหน้านั้น)
  for (const [code, name, ic] of TAGS.cats) {
    const a = document.createElement('a'); a.className = 'cd-row'; a.href = 'cats.html?cat=' + code;
    a.innerHTML = '<span class="cat-ic">' + ic + '</span><span class="cat-nm">' + name + '</span><span class="cat-n">' + (n[code] || 0).toLocaleString('en-US') + '</span>';
    list.append(a);
  }
  const side = $h('catDrawer'), scrim = $h('cdScrim');
  // sidebar อยู่ใต้แถบบน (navbar): วัดขอบล่างของ navbar แล้วใช้เป็นตำแหน่งบนของ sidebar และฉากหลัง
  const place = () => { const nb = document.querySelector('.topnav'); document.documentElement.style.setProperty('--cd-top', (nb ? Math.max(0, Math.round(nb.getBoundingClientRect().bottom)) : 0) + 'px') };
  const set = on => { side.classList.toggle('open', on); scrim.hidden = !on; if (on) place() };   // วัดตำแหน่งหลังล็อกหน้าแล้ว
  window.addEventListener('resize', () => { if (side.classList.contains('open')) place() });
  // เมนู "หมวดหมู่" ในแถบบน/แท็บล่างของหน้าหลัก = เปิด sidebar หมวดหมู่ (หน้าอื่นเป็นลิงก์ไปหน้า cats.html ตามปกติ)
  document.querySelectorAll('[data-nav="cats"]').forEach(a => { a.onclick = e => { e.preventDefault(); set(!side.classList.contains('open')) } });
  $h('cdClose').onclick = () => set(false);
  scrim.onclick = () => set(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && side.classList.contains('open')) set(false) });
})();
