// ui.js — ส่วนเสริม UI (โหลดทุกหน้า) ทำงานบนจอคอมเป็นหลัก
// 1) แถบบนของหน้าฝึก: เมนูเลือกระดับ HSK + แท็บ ฝึก/ผลของฉัน + ปุ่ม "ตั้งค่าการฝึก" (เมนูเลื่อนลง)
// 2) แปลง <select> ทุกตัวเป็น dropdown หน้าตาใหม่ (ตัว <select> เดิมยังอยู่ ซ่อนไว้ โค้ดเดิมอ่านค่าได้เหมือนเดิม)
(function () {
  var wide = function () { return window.matchMedia('(min-width:781px)').matches };

  /* ---------- 2) dropdown สวย แทน <select> ---------- */
  var openDD = null;
  function closeDD() { if (!openDD) return; openDD.dd.classList.remove('open'); openDD.menu.remove(); openDD.btn.setAttribute('aria-expanded', 'false'); openDD = null }
  function label(sel) { var o = sel.options[sel.selectedIndex]; return o ? o.textContent.trim() : '' }
  function enhance(sel) {
    if (sel.dataset.dd || sel.hasAttribute('data-native') || sel.multiple) return;
    sel.dataset.dd = '1';
    var dd = document.createElement('div'); dd.className = 'dd';
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dd-btn';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    if (sel.getAttribute('aria-label')) btn.setAttribute('aria-label', sel.getAttribute('aria-label'));
    var t = document.createElement('span'); t.className = 'dd-t'; var c = document.createElement('i'); c.className = 'dd-c';
    btn.append(t, c);
    sel.parentNode.insertBefore(dd, sel); dd.append(sel, btn);
    var last = null;
    function refresh() { var s = label(sel); if (s !== last) { t.textContent = last = s } }
    dd._refresh = refresh; refresh();
    sel.addEventListener('change', refresh);
    function open() {
      closeDD();
      var menu = document.createElement('div'); menu.className = 'dd-menu'; menu.setAttribute('role', 'listbox');
      Array.prototype.forEach.call(sel.options, function (o, i) {
        var it = document.createElement('button'); it.type = 'button'; it.className = 'dd-item' + (i === sel.selectedIndex ? ' sel act' : ''); it.disabled = o.disabled;
        it.textContent = o.textContent.trim(); it.setAttribute('role', 'option');
        it.onclick = function () { sel.selectedIndex = i; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); refresh(); closeDD(); btn.focus() };
        menu.append(it);
      });
      document.body.append(menu);
      var r = btn.getBoundingClientRect(), mh = Math.min(340, menu.scrollHeight + 14);
      menu.style.minWidth = r.width + 'px';
      var below = innerHeight - r.bottom, up = below < mh + 16 && r.top > below;
      menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + 'px';
      menu.style.top = (up ? Math.max(8, r.top - mh - 6) : r.bottom + 6) + 'px';
      menu.style.maxHeight = (up ? r.top - 16 : below - 16) + 'px';
      dd.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); openDD = { dd: dd, menu: menu, btn: btn };
      var cur = menu.querySelector('.sel'); if (cur) cur.scrollIntoView({ block: 'nearest' });
    }
    btn.onclick = function (e) { e.stopPropagation(); openDD && openDD.dd === dd ? closeDD() : open() };
    btn.addEventListener('keydown', function (e) {
      if (!openDD || openDD.dd !== dd) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open() } return }
      var items = Array.prototype.filter.call(openDD.menu.children, function (x) { return !x.disabled }), i = items.findIndex(function (x) { return x.classList.contains('act') });
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items.forEach(function (x) { x.classList.remove('act') }); var n = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]; n.classList.add('act'); n.scrollIntoView({ block: 'nearest' }) }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); var a = items[i]; if (a) a.click() }
    });
  }
  function enhanceAll(root) { if (!wide()) return; (root.querySelectorAll ? root.querySelectorAll('select') : []).forEach(enhance) }
  enhanceAll(document);
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.tagName === 'SELECT') wide() && enhance(n); else enhanceAll(n) } }) }) }).observe(document.body, { childList: true, subtree: true });
  setInterval(function () { document.querySelectorAll('.dd').forEach(function (d) { d._refresh && d._refresh() }) }, 400);   // ค่าที่โค้ดอื่นเปลี่ยนให้
  document.addEventListener('click', function (e) { if (openDD && !openDD.menu.contains(e.target)) closeDD() });
  addEventListener('resize', closeDD);
  document.addEventListener('scroll', function (e) { if (openDD && !openDD.menu.contains(e.target)) closeDD() }, true);

  /* ---------- 1) แถบบนของหน้าฝึก ---------- */
  var lv = document.getElementById('levels'), tabs = document.querySelector('.wrap > nav'), study = document.querySelector('#quiz, #fcStudy');
  /* ฝึกพิมพ์: คลิกตรงว่าง → กลับไปโฟกัสช่องพิมพ์ (Enter ใช้งานต่อได้เลย แม้ไม่มีปุ่มส่ง) */
  var ans = document.getElementById('ans');
  if (ans && wide()) document.addEventListener('click', function (e) { if (!e.target.closest('button,a,select,input,textarea,.modal,.ux-fold,.dd-menu')) ans.focus() });
  if (!lv || !tabs || !study) return;
  var bar = document.createElement('div'); bar.className = 'ui-bar';
  var sel = document.createElement('select'); sel.setAttribute('aria-label', 'ระดับ HSK');
  var sp = document.createElement('div'); sp.className = 'ui-sp';
  tabs.parentNode.insertBefore(bar, tabs);
  bar.append(sel, tabs, sp);
  var py = document.getElementById('pyMode');          // แฟลชการ์ด: เมนูพินอิน (แสดง/ไม่แสดง) อยู่แถวเดียวกับเมนูด้านบน
  if (py && wide()) bar.append(py.closest('.dd') || py);
  function syncLv() {                      // ตัวเลือกระดับ = ปุ่มระดับเดิม (กดเมนู = สั่งกดปุ่มเดิม)
    var bs = lv.querySelectorAll('button'); if (!bs.length) return;
    if (sel.options.length !== bs.length) {
      sel.textContent = '';
      bs.forEach(function (b, i) { var o = document.createElement('option'); o.value = i; o.textContent = Array.prototype.map.call(b.childNodes, function (n) { return n.textContent.replace(/\s+/g, ' ').trim() }).filter(Boolean).join(' · '); if (innerWidth < 781) o.textContent = o.textContent.split(' · ')[0]; sel.append(o) });   // มือถือ: โชว์แค่ "HSK 4" ให้พอดีแถบ
    }
    bs.forEach(function (b, i) { if (b.classList.contains('on')) sel.value = i });
    var d = sel.closest('.dd'); if (d && d._refresh) d._refresh();
  }
  sel.onchange = function () { var b = lv.querySelectorAll('button')[+sel.value]; if (b && !b.classList.contains('on')) b.click() };
  new MutationObserver(syncLv).observe(lv, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  syncLv(); enhance(sel);

  /* ปุ่ม + เมนูตั้งค่าการฝึก */
  var box = study.querySelector(':scope > .card'), ctl = box && box.querySelector('.q-ctl');
  if (!box || !ctl) return;
  var set = document.createElement('button'); set.type = 'button'; set.className = 'ui-set'; set.setAttribute('aria-expanded', 'false');
  set.innerHTML = '<span>⚙ ตั้งค่าการฝึก</span><span class="ui-sum"></span><span class="ui-arr">▾</span>';
  bar.append(set);
  var sum = set.querySelector('.ui-sum');
  function upd() {
    var t = []; ctl.querySelectorAll('select').forEach(function (s) { if (s.selectedIndex >= 0) t.push(s.options[s.selectedIndex].text.replace(/^(ด้านหน้า|พินอิน): /, '').replace(/ \(.*$/, '')) });
    var sh = ctl.querySelector('.q-chk input'); if (sh) t.push(sh.checked ? 'สุ่ม' : 'เรียง');
    var lim = ctl.querySelector('.q-lim input'); if (lim && lim.value) t.push(lim.value + ' คำ');
    sum.textContent = t.join(' · ');
    set.hidden = study.hidden;             // อยู่แท็บ "ผลของฉัน" → ซ่อนปุ่ม
  }
  function place() {
    var r = set.getBoundingClientRect(), w = Math.min(380, innerWidth - 24);
    box.style.left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12)) + 'px'; box.style.top = (r.bottom + 8) + 'px';
  }
  function popOpen(v) {
    box.classList.toggle('pop-open', v); set.setAttribute('aria-expanded', v);
    if (v) { box.classList.remove('closed'); place(); box.querySelectorAll('.dd').forEach(function (d) { d._refresh && d._refresh() }) }
  }
  set.onclick = function (e) { e.stopPropagation(); popOpen(!box.classList.contains('pop-open')) };
  document.addEventListener('click', function (e) {
    if (!box.classList.contains('pop-open')) return;
    if (box.contains(e.target) || set.contains(e.target) || (openDD && openDD.menu.contains(e.target)) || e.target.closest('.dd-menu')) return;
    popOpen(false);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !openDD) popOpen(false) });
  var w0 = innerWidth;   // มือถือ: คีย์บอร์ดขึ้น = ความสูงเปลี่ยน แต่ความกว้างเท่าเดิม → ไม่ต้องปิดชีตตั้งค่า
  addEventListener('resize', function () { if (innerWidth !== w0) { w0 = innerWidth; popOpen(false) } });
  ['restart', 'start'].forEach(function (id) { var x = document.getElementById(id); if (x) x.addEventListener('click', function () { popOpen(false) }) });
  ctl.addEventListener('input', upd); ctl.addEventListener('change', upd);
  upd(); setInterval(upd, 800);
})();

/* ---------- แฟลชการ์ด: เล่นด้วยเมาส์/จอสัมผัสเหมือนแฟลชการ์ดจริง ----------
   แตะ/คลิก = พลิก · ปัดขวา = จำได้ (2) · ปัดซ้าย = ยังไม่จำ (1) · ปัดขึ้น = ถัดไป · ปัดลง = ก่อนหน้า
   (เรียกผ่านปุ่มเดิมที่ซ่อนอยู่ จึงใช้ตรรกะเดิมของหน้าทั้งหมด) */
(function () {
  var fc = document.getElementById('fc'), box = fc && fc.closest('.fc-play');
  if (!fc || !box || !document.getElementById('yes')) return;
  var sx, sy, dx = 0, dy = 0, down = false, moved = false, TH = innerWidth < 781 ? 80 : 120;   // มือถือ: ปัดสั้นลงเพราะจอแคบ
  function reset() { box.style.transition = 'transform .18s'; box.style.transform = ''; box.classList.remove('sw-r', 'sw-l', 'sw-u', 'sw-d'); setTimeout(function () { box.style.transition = '' }, 200) }
  box.addEventListener('pointerdown', function (e) {
    if (e.button > 0 || e.target.closest('button,a,input,select,.dd')) return;
    down = true; moved = false; sx = e.clientX; sy = e.clientY; dx = dy = 0; box.style.transition = 'none';
  });
  addEventListener('pointermove', function (e) {
    if (!down) return; dx = e.clientX - sx; dy = e.clientY - sy;
    if (!moved && Math.hypot(dx, dy) > 10) { moved = true; try { box.setPointerCapture(e.pointerId) } catch (x) { } }
    if (!moved) return;
    var h = Math.abs(dx) >= Math.abs(dy);
    box.style.transform = h ? 'translate(' + dx + 'px,' + dy * .2 + 'px) rotate(' + dx / 60 + 'deg)' : 'translateY(' + dy + 'px)';
    box.classList.toggle('sw-r', h && dx > 70); box.classList.toggle('sw-l', h && dx < -70);
    box.classList.toggle('sw-u', !h && dy < -70); box.classList.toggle('sw-d', !h && dy > 70);
  });
  function end() {
    if (!down) return; down = false;
    if (!moved) return;
    var h = Math.abs(dx) >= Math.abs(dy), id = null;
    if (h && dx > TH) id = 'yes'; else if (h && dx < -TH) id = 'no'; else if (!h && dy < -TH) id = 'next'; else if (!h && dy > TH) id = 'prev';
    reset();
    if (id) document.getElementById(id).click();
  }
  addEventListener('pointerup', end); addEventListener('pointercancel', function () { down = false; reset() });
  box.addEventListener('click', function (e) {
    if (e.target.closest('.fc-rate,.fc-nav')) return;     // คลิกจากโค้ด (ปุ่มที่ซ่อนอยู่) ปล่อยผ่าน
    if (moved) { e.stopImmediatePropagation(); e.preventDefault(); moved = false; return }     // ลากเสร็จ ไม่นับเป็นการแตะพลิก
    if (e.target.closest('button,a,input,select,.dd,.dd-menu')) return;
    fc.classList.remove('fx-flip'); void fc.offsetWidth; fc.classList.add('fx-flip');          // เอฟเฟกต์พลิก
    if (!fc.contains(e.target)) fc.click();                                                      // แตะตรงไหนของการ์ดก็พลิก
  }, true);
  fc.addEventListener('animationend', function (e) { if (e.animationName === 'fc-flip') fc.classList.remove('fx-flip') });
})();

/* ======================================================================
   มือถือ (จอ <= 780px): หน้าฝึกพอดีจอ ไม่เลื่อน · ไม่มีปุ่ม · คีย์บอร์ดขึ้นแล้วการ์ดยังเห็นครบ
   - ความสูงหน้า = ความสูง "ส่วนที่มองเห็นจริง" (visualViewport) จึงไม่ถูกคีย์บอร์ดบัง
   - ตอนคีย์บอร์ดขึ้น: ซ่อนแถบบน/ล่าง ล็อกหน้าไม่ให้เลื่อน (เลื่อนได้เฉพาะในการ์ดถ้าเนื้อหายาว)
   - ฝึกพิมพ์: Enter/ปุ่มส่งของคีย์บอร์ด = ตรวจ (ว่าง = ดูเฉลย) · เฉลยแล้วแตะการ์ดตรงไหนก็ได้ = ข้อถัดไป
   ====================================================================== */
(function () {
  var mq = window.matchMedia('(max-width:780px)');
  var quiz = document.getElementById('quiz'), fcs = document.getElementById('fcStudy'), study = quiz || fcs;
  if (!study) return;
  var root = document.documentElement, vv = window.visualViewport, maxH = 0;
  var ans = document.getElementById('ans');
  if (ans) { ans.setAttribute('enterkeyhint', 'go'); ans.setAttribute('inputmode', 'text') }

  // เปิดโหมด "พอดีจอ" เฉพาะแท็บฝึก (แท็บ "ผลของฉัน" เป็นตารางยาว ต้องเลื่อนได้)
  function fit() {
    if (!mq.matches) { root.classList.remove('m-fit', 'kb'); root.style.removeProperty('--vvh'); root.style.removeProperty('--vvt'); return }
    var h = vv ? vv.height : innerHeight;
    maxH = Math.max(maxH, innerHeight, h);
    root.style.setProperty('--vvh', Math.round(h) + 'px');
    root.style.setProperty('--vvt', Math.round(vv ? vv.offsetTop : 0) + 'px');
    root.classList.toggle('m-fit', !study.hidden);
    root.classList.toggle('kb', h < maxH - 120);                 // ความสูงหดเกิน 120px = คีย์บอร์ดขึ้น
    if (root.classList.contains('m-fit') && root.classList.contains('kb')) window.scrollTo(0, 0);
  }
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit) }
  addEventListener('resize', fit); addEventListener('orientationchange', function () { maxH = 0; setTimeout(fit, 300) });
  new MutationObserver(fit).observe(study, { attributes: true, attributeFilter: ['hidden'] });
  mq.addEventListener && mq.addEventListener('change', fit);
  fit(); setInterval(fit, 700);

  // ล็อกการเลื่อนหน้า (นอกการ์ด/เมนู) ตอนอยู่โหมดพอดีจอ — กันหน้าเด้งขึ้นลงตอนพิมพ์
  document.addEventListener('touchmove', function (e) {
    if (!root.classList.contains('m-fit')) return;
    if (e.target.closest('.card-play, .ux-fold, .modal, .dc-ov, .dd-menu') && !e.target.closest('.fc-play')) return;
    if (e.target.closest('.fc-play')) return;       // แฟลชการ์ด: ใช้ท่าทางปัดของเราเอง
    e.preventDefault();
  }, { passive: false });

  if (!ans) return;
  // คีย์บอร์ดมือถือบางรุ่น Enter มาตอนกำลังพิมพ์ (isComposing) แล้วโค้ดเดิมข้าม → ส่งเองผ่านปุ่มส่งที่ซ่อนอยู่
  ans.addEventListener('keydown', function (e) {
    if (!mq.matches || ans.readOnly) return;
    if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) { e.preventDefault(); e.stopImmediatePropagation(); var s = document.getElementById('send'); s && s.click() }
  }, true);
  // เฉลยแล้ว (ช่องพิมพ์ readonly + คีย์บอร์ดหุบ) → แตะการ์ดตรงไหนก็ได้ = ข้อถัดไป
  var play = document.querySelector('.card-play');
  if (play) play.addEventListener('click', function (e) {
    if (!mq.matches || !ans.readOnly || e.target.closest('button,a,.q-star,.modal')) return;
    var s = document.getElementById('send'); s && s.click();
  });
  // แตะที่ว่างของการ์ดตอนยังไม่ตอบ = เรียกคีย์บอร์ดกลับมา
  if (play) play.addEventListener('click', function (e) {
    if (!mq.matches || ans.readOnly || e.target.closest('button,a,input,.q-star')) return;
    ans.focus();
  });
})();
