// catpick.js — หน้าหมวดหมู่: แต่ละหมวดเป็นการ์ดเหมือนหน้าหลัก (ชื่อ+จำนวนคำ, ผลของฉัน, สถิติ, ปุ่ม 4 ช่อง)
// ต่างจากหน้าหลักตรงที่ไม่มีแถบค้นหาทั้งคลัง และไม่มีปุ่ม "ไม่ซ้ำ" (ใช้กับระดับ HSK เท่านั้น)
// ใช้ร่วมกับ vocab.js: ปุ่ม "คำศัพท์ทั้งหมด" สั่งให้ #catSel เปลี่ยนค่า แล้ว vocab.js แสดงรายการคำของหมวดนั้น
(function () {
  var sel = document.getElementById('catSel'); if (!sel || typeof TAGS === 'undefined') return;
  var KEY = 'hsk3-progress-v4', LV = ['1', '2', '3', '4', '5', '6', '7-9'];
  var fmt = function (n) { return n.toLocaleString('en-US') };
  var wrap = document.querySelector('.cats-page .wrap');
  var box = document.createElement('div'); box.id = 'levelCards'; box.className = 'cat-cards';
  var ctl = document.querySelector('.cats-page .v-controls');
  wrap.insertBefore(box, ctl);
  var listOn = new URLSearchParams(location.search).get('cat');   // เปิดจากลิงก์ ?cat= = โชว์รายการคำเลย
  document.querySelector('.cat-bar2').classList.add('has-tiles');
  function setList(on) { document.body.classList.toggle('cats-list-off', !on) }
  setList(!!listOn);

  // ---- โหลดคำทุกระดับ (เพื่อนับสถานะของแต่ละหมวด) ----
  var ALL = null;
  function loadAll(done) {
    var chain = LV.slice();
    (function next() {
      var lv = chain.shift();
      if (!lv) { ALL = []; LV.forEach(function (k) { HSK_DATA[k].forEach(function (r) { ALL.push({ id: r[0], lv: k, zh: r[1], py: r[2], pos: r[3], en: r[4], th: r[5] || r[4] }) }) }); return done() }
      if (HSK_DATA[lv]) return next();
      var s = document.createElement('script'); s.src = 'data/words-' + lv + '.js'; s.onload = next; s.onerror = next; document.head.append(s)
    })()
  }
  var load = function () { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch (e) { return {} } };
  var pct = function (c, w) { return c + w ? Math.round(100 * c / (c + w)) + '%' : '–' };

  function render() {
    var prog = load(), byCat = {};
    ALL.forEach(function (w) { var c = ((TAGS.d[w.lv] || {})[w.id] || '').split('|')[0]; if (c) (byCat[c] || (byCat[c] = [])).push(w) });
    box.replaceChildren();
    TAGS.cats.forEach(function (cat) {
      var code = cat[0], words = UNIQ.merge(byCat[code] || []), n = words.length;
      var v = words.map(function (w) { return (prog[w.lv] || {})[w.id] }).filter(Boolean);
      var ok = v.filter(function (p) { return p.ok }).length, no = v.length - ok;
      var c = v.reduce(function (s, p) { return s + p.c }, 0), wr = v.reduce(function (s, p) { return s + p.w }, 0);
      var stars = (typeof FAV !== 'undefined') ? words.filter(function (w) { return (w.alts || [w]).some(function (a) { return FAV.has(a.lv, a.id) }) }).length : 0;
      var sec = document.createElement('section'); sec.className = 'card lvbox' + (sel.value === code && listOn ? ' on' : ''); sec.dataset.cat = code;
      sec.innerHTML =
        '<div class="lv-top"><div><span class="lv-name"></span> <span class="lv-count">' + fmt(n) + ' คำ</span> ' +
        '<a class="lv-fav" href="quiz.html?cat=' + code + '&mode=fav"' + (stars ? '' : ' hidden') + '>' + (stars && FAV.svg ? FAV.svg(true, 14) + ' ' + fmt(stars) : '') + '</a></div>' +
        '<a class="lv-log" href="quiz.html?cat=' + code + '&tab=log">ผลของฉัน ›</a></div>' +
        '<div class="stats">' +
        '<div><strong>' + fmt(n - v.length) + '</strong>ยังไม่เคยตอบ</div>' +
        '<div><strong style="color:var(--ok)">' + fmt(ok) + '</strong>ล่าสุดตอบถูก</div>' +
        '<div><strong style="color:var(--red)">' + fmt(no) + '</strong>ล่าสุดตอบผิด</div>' +
        '<div><strong>' + pct(c, wr) + '</strong>ความแม่นยำ</div></div>' +
        '<div class="lv-boxes">' +
        '<a class="lv-tile lv-tile-main" href="quiz.html?cat=' + code + '"><b>✍ ฝึกพิมพ์</b><small>พิมพ์พินอิน ' + fmt(n) + ' คำ</small></a>' +
        '<a class="lv-tile cat-words" href="?cat=' + code + '"><b>📖 คำศัพท์ทั้งหมด</b><small>ดู/ค้นหาในหมวดนี้</small></a>' +
        '<a class="lv-tile' + (no ? '' : ' dim') + '" href="quiz.html?cat=' + code + '&mode=wrong"><b>◆ ทบทวน</b><small>' + (no ? 'ตอบผิดล่าสุด ' + fmt(no) + ' คำ' : 'ยังไม่มีคำที่ต้องทบทวน') + '</small></a>' +
        '<a class="lv-tile" href="flash.html?cat=' + code + '"><b>🗂 แฟลชการ์ด</b><small>พลิกการ์ดจำคำ</small></a></div>';
      sec.querySelector('.lv-name').textContent = cat[2] + ' ' + cat[1];
      sec.querySelector('.cat-words').onclick = function (e) {
        e.preventDefault(); listOn = code; sel.value = code; sel.onchange && sel.onchange(); setList(true);
        box.querySelectorAll('.lvbox').forEach(function (x) { x.classList.toggle('on', x === sec) });
        var g = document.querySelector('.cats-page .v-controls'); if (g && g.scrollIntoView) g.scrollIntoView({ behavior: 'smooth', block: 'start' })
      };
      box.append(sec)
    })
  }
  loadAll(render);
  window.addEventListener('pageshow', function (e) { if (e.persisted && ALL) render() });   // กลับมาจากหน้าฝึก = อัปเดตสถิติ
  var old = window.onFavChange; window.onFavChange = function () { if (old) old(); if (ALL) render() };
})();
