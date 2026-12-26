// decomp.js — แผนผังส่วนประกอบของตัวจีน (mind map): ตัวกลาง → ส่วนประกอบ → ส่วนประกอบย่อย
// ข้อมูลอยู่ใน data/decomp.js: DECOMP[ตัว] = "โครงสร้าง+ส่วนประกอบ|บทบาท|หมายเหตุ", COMP[ส่วน] = "พินอิน|ความหมาย"
// บทบาท (หนึ่งตัวอักษรต่อหนึ่งส่วนประกอบ): r = ส่วนเรียงหมวด/ราก (部首), m = บอกความหมาย, s = บอกเสียง, x = อื่นๆ
// ใช้: DECOMP_UI.view(ตัว, onPick) คืน element ใส่ในป๊อปอัปได้เลย (onPick(ตัว) = เมื่อกดส่วนประกอบที่เป็นตัวอักษรในพจนานุกรม)
var DECOMP_UI = (function () {
  var NS = 'http://www.w3.org/2000/svg';
  var STRUCT = {
    '⿰': 'ซ้าย – ขวา', '⿱': 'บน – ล่าง', '⿲': 'ซ้าย – กลาง – ขวา', '⿳': 'บน – กลาง – ล่าง', '⿴': 'ล้อมรอบทั้งสี่ด้าน',
    '⿵': 'ล้อมสามด้าน (เปิดล่าง)', '⿶': 'ล้อมสามด้าน (เปิดบน)', '⿷': 'ล้อมสามด้าน (เปิดขวา)', '⿸': 'ล้อมมุมบนซ้าย',
    '⿹': 'ล้อมมุมบนขวา', '⿺': 'ล้อมมุมล่างซ้าย', '⿻': 'ซ้อนทับกัน'
  };
  var ROLE = { c: ['ตัวที่กำลังดู', 'rr'], r: ['รากศัพท์ (部首)', 'rr'], m: ['บอกความหมาย', 'rm'], s: ['บอกเสียง', 'rs'], x: ['ส่วนประกอบ', 'rx'] };
  var COL = { r: '#c62828', m: '#2e7d32', s: '#1565c0', x: '#6d6d7a' };
  var el = function (tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e };
  var sv = function (tag, attrs, text) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e };
  var has = function () { return typeof DECOMP !== 'undefined' };
  function parse(ch) {
    if (!has() || !DECOMP[ch]) return null;
    var p = DECOMP[ch].split('|'), ids = p[0], comps = Array.from(ids).slice(1);
    return { ch: ch, st: ids[0], comps: comps.map(function (c, i) { return { c: c, role: (p[1] || '')[i] || 'x' } }), note: p[2] || '' };
  }
  function info(c) {   // พินอิน + ความหมายของส่วนประกอบ (จากพจนานุกรมตัวอักษรก่อน แล้วตาราง COMP)
    if (typeof CHAR_DATA !== 'undefined' && CHAR_DATA[c]) return { py: CHAR_DATA[c][0].split('|')[0], mean: CHAR_DATA[c][1].split(';')[0].replace(/ \(.*$/, ''), real: true };
    if (typeof COMP !== 'undefined' && COMP[c]) { var q = COMP[c].split('|'); return { py: q[0], mean: q[1] || '', real: false } }
    return { py: '', mean: '', real: false };
  }
  var cut = function (s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s };

  // ---- วาดแผนผัง (SVG) ----
  // ตำแหน่งตายตัวตามบทบาท: "รากศัพท์ (สีแดง)" อยู่เหนือตัวกลางเสมอ · ส่วนอื่นเรียงเป็นโค้งใต้ตัวกลาง (ซ้าย→ขวาตามลำดับ)
  // ส่วนประกอบย่อย (ชั้นนอก) กางออกนอกตัวกลางจากส่วนที่แยกต่อได้ → ตำแหน่งไม่ขยับเมื่อมีชั้นย่อย
  function slots(d) {
    var n = d.comps.length, ang = [], ri = d.comps.findIndex(function (k) { return k.role === 'r' });
    if (ri >= 0 && n > 1) {
      var rest = d.comps.map(function (_, i) { return i }).filter(function (i) { return i !== ri }), k = rest.length;
      var arr = k === 1 ? [90] : k === 2 ? [145, 35] : k === 3 ? [160, 90, 20] : rest.map(function (_, t) { return 165 - t * 150 / (k - 1) });
      ang[ri] = -90; rest.forEach(function (i, t) { ang[i] = arr[t] });
    } else if (n === 1) ang = [ri >= 0 ? -90 : 90];
    else if (n === 2) ang = [180, 0];
    else if (n === 3) ang = [-90, 30, 150];
    else ang = d.comps.map(function (_, i) { return -90 + i * 360 / n });
    return ang;
  }
  function map(d, onSel) {
    var deep = d.comps.some(function (k) { var q = parse(k.c); return q && q.comps.length });
    var W = 760, H = 640, cx = W / 2, cy = 320,   /* ขนาดผืนผ้าใบและตำแหน่งตัวกลางตายตัวทุกตัวอักษร */  RX = 235, RY = 150, D = 128;
    var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'dc-svg', role: 'img', 'aria-label': 'แผนผังส่วนประกอบของ ' + d.ch });
    var ang = slots(d), lines = sv('g', {}), nodeG = sv('g', {});
    function pill(x, y, c, role, small) {
      var inf = info(c), w = small ? 96 : 122, h = small ? 66 : 82, g = sv('g', { class: 'dc-node', 'data-c': c, transform: 'translate(' + (x - w / 2) + ',' + (y - h / 2) + ')' });
      g.append(sv('rect', { width: w, height: h, rx: 12, fill: 'var(--card, #fff)', stroke: COL[role] || '#999', 'stroke-width': 1.8 }));
      g.append(sv('text', { x: w / 2, y: small ? 26 : 32, 'text-anchor': 'middle', 'font-size': small ? 23 : 30, class: 'zh', fill: 'currentColor' }, c));
      var mean = (inf.mean || '').replace(/\s*[(（].*$/, '');
      g.append(sv('text', { x: w / 2, y: small ? 43 : 53, 'text-anchor': 'middle', 'font-size': small ? 11.5 : 13.5, 'font-weight': 700, fill: COL[role] || '#777' }, inf.py));
      g.append(sv('text', { x: w / 2, y: small ? 58 : 71, 'text-anchor': 'middle', 'font-size': small ? 11 : 12.5, fill: 'currentColor', 'fill-opacity': .72 }, cut(mean, small ? 10 : 13)));
      g.onclick = function () { onSel(c, role) };
      g.style.cursor = 'pointer';
      return g;
    }
    d.comps.forEach(function (k, i) {
      var a = ang[i] * Math.PI / 180, x = cx + RX * Math.cos(a), y = cy + RY * Math.sin(a);
      lines.append(sv('line', { x1: cx, y1: cy, x2: x, y2: y, stroke: COL[k.role] || '#999', 'stroke-width': 2, 'stroke-opacity': .75 }));
      nodeG.append(pill(x, y, k.c, k.role, false));
      var sub = parse(k.c);                       // ส่วนประกอบที่แยกต่อได้ → กางออกด้านนอก
      if (sub && sub.comps.length) {
        var m = sub.comps.length, sp = m > 3 ? .55 : .9;
        sub.comps.forEach(function (s, j) {
          var b = a + (j - (m - 1) / 2) * sp, sx = x + D * 1.15 * Math.cos(b), sy = y + D * .85 * Math.sin(b);
          sx = Math.max(52, Math.min(W - 52, sx)); sy = Math.max(36, Math.min(H - 36, sy));
          lines.append(sv('line', { x1: x, y1: y, x2: sx, y2: sy, stroke: COL[s.role] || '#999', 'stroke-width': 1.4, 'stroke-opacity': .6, 'stroke-dasharray': '4 4' }));
          nodeG.append(pill(sx, sy, s.c, s.role, true));
        });
      }
    });
    svg.append(lines);
    var c = sv('g', { class: 'dc-center', 'data-c': d.ch, style: 'cursor:pointer' }); c.onclick = function () { onSel(d.ch, 'c') }; c.append(sv('circle', { cx: cx, cy: cy, r: 46, fill: '#c62828' }), sv('text', { x: cx, y: cy + 16, 'text-anchor': 'middle', 'font-size': 48, class: 'zh', fill: '#fff' }, d.ch));
    svg.append(c, nodeG);
    return svg;
  }
  // ตัวอื่นที่ใช้ส่วนประกอบเดียวกัน (คำนวณจากข้อมูลเอง)
  function others(ch, comps) {
    var out = {}; if (!has()) return out;
    comps.forEach(function (k) {
      var arr = [];
      for (var x in DECOMP) { if (x === ch) continue; if (Array.from(DECOMP[x].split('|')[0]).slice(1).indexOf(k.c) >= 0) arr.push(x) }
      if (arr.length) out[k.c] = arr
    });
    return out;
  }
  function full(ch, onPick) {   // เนื้อหาเต็ม (แผนผัง + รายการ + ที่มา) ใช้ในหน้าต่างเต็มจอ
    var d = parse(ch), box = el('div', '', 'dc-box');
    if (!d) { box.append(el('div', 'ตัวนี้เป็นตัวพื้นฐาน หรือยังไม่มีข้อมูลการแยกส่วนประกอบ', 'hint')); return box }
    var det = el('div', '', 'dc-det'), svg;
    function select(c, role) {   // แตะส่วนประกอบ (ในแผนผังหรือรายการ) → แสดงรายละเอียดเต็ม: พินอิน ความหมาย บทบาท
      var inf = info(c), r = ROLE[role] || ROLE.x, sub = parse(c);
      det.textContent = ''; det.dataset.role = role;
      var top = el('div', '', 'dc-det-top'); top.append(el('span', c, 'dc-det-zh zh'));
      var tx = el('div', '', 'dc-det-tx');
      tx.append(el('div', inf.py || '—', 'dc-det-py'), el('div', inf.mean || 'ยังไม่มีคำแปลของส่วนนี้ (เป็นเพียงชิ้นส่วนของตัวอักษร)', 'dc-det-mean'));
      var bd = el('span', r[0], 'dc-badge ' + r[1]); tx.append(bd); top.append(tx); det.append(top);
      if (role === 'c') det.append(el('div', 'ประกอบด้วย ' + d.comps.map(function (k) { return k.c }).join(' + ') + ' · โครงสร้าง ' + (STRUCT[d.st] || ''), 'dc-det-sub'));
      else if (role === 's') det.append(el('div', 'ส่วนนี้ช่วย “บอกเสียง” ของตัว ' + d.ch + ' (ออกเสียงใกล้เคียง ' + (inf.py || 'ส่วนนี้') + ')', 'dc-det-sub'));
      else if (role === 'm') det.append(el('div', 'ส่วนนี้ช่วย “บอกความหมาย” ของตัว ' + d.ch, 'dc-det-sub'));
      else if (role === 'r') det.append(el('div', 'รากศัพท์/หมวดของตัวนี้ (部首) ใช้ค้นในพจนานุกรม', 'dc-det-sub'));
      if (role === 'c' && d.note) det.append(el('div', '💡 ' + d.note, 'dc-det-note'));
      if (role !== 'c' && sub && sub.comps.length && onPick) { var go = el('button', 'ดูส่วนประกอบของ ' + c + ' ›', 'dc-det-go'); go.type = 'button'; go.onclick = function () { onPick(c) }; det.append(go) }
      if (svg) svg.querySelectorAll('.dc-node,.dc-center').forEach(function (n) { n.classList.toggle('sel', n.getAttribute('data-c') === c) });
      box.querySelectorAll('.dc-row').forEach(function (n) { n.classList.toggle('sel', n.getAttribute('data-c') === c) });
    }
    var wrap = el('div', '', 'dc-map'); svg = map(d, select); wrap.append(svg); box.append(wrap);
    var tag = el('div', '', 'dc-struct'); tag.append(document.createTextNode('โครงสร้าง ' + (STRUCT[d.st] || '') + ' · ' + d.comps.length + ' ส่วน'));
    box.append(tag, det);
    var list = el('div', '', 'dc-list');
    d.comps.forEach(function (k) {
      var inf = info(k.c), r = ROLE[k.role] || ROLE.x, row = el('div', '', 'dc-row pick');
      row.setAttribute('data-c', k.c);
      row.append(el('span', k.c, 'dc-zh zh'));
      var t = el('div', '', 'dc-txt'); t.append(el('b', (inf.py ? inf.py + '  ' : '') + inf.mean));
      var bd = el('span', r[0], 'dc-badge ' + r[1]); t.append(bd); row.append(t);
      row.onclick = function () { select(k.c, k.role) };
      list.append(row);
    });
    box.append(list);
    if (d.note) { var n = el('div', '', 'dc-note'); n.append(el('b', '💡 ที่มา/ตัวช่วยจำ  '), document.createTextNode(d.note)); box.append(n) }
    var first = d.comps.find(function (k) { return k.role === 'r' }) || d.comps[0]; select(first.c, first.role);
    var oth = others(ch, d.comps), keys = Object.keys(oth);
    if (keys.length) {
      var o = el('div', '', 'dc-others');
      keys.forEach(function (c) {
        o.append(el('div', 'ตัวอื่นที่มี “' + c + '”', 'dc-oh'));
        var row = el('div', '', 'dc-chips');
        oth[c].slice(0, 14).forEach(function (x) {
          var b = el('button', x, 'dc-chip zh'); b.type = 'button'; b.title = info(x).py + ' ' + info(x).mean;
          if (onPick) b.onclick = function () { onPick(x) }; row.append(b)
        });
        o.append(row)
      });
      box.append(o)
    }
    return box;
  }
  // ---- หน้าต่างเต็มจอ: กดปุ่มแล้วค่อยเปิด ----
  function openFull(ch) {
    var ov = el('div', '', 'dc-ov'), head = el('div', '', 'dc-ov-h'), body = el('div', '', 'dc-ov-b');
    var title = el('div', '', 'dc-ov-t'), close = el('button', '✕', 'dc-ov-x'); close.type = 'button'; close.setAttribute('aria-label', 'ปิด');
    head.append(title, close); ov.append(head, body); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    function show(c) {   // กดส่วนประกอบ/ตัวอื่น → เปลี่ยนเนื้อหาในหน้าต่างนี้เลย
      title.textContent = '🧩 ส่วนประกอบของ ' + c; body.textContent = ''; body.append(full(c, show)); body.scrollTop = 0;
    }
    function done() { document.removeEventListener('keydown', key, true); document.documentElement.classList.remove('dc-lock'); ov.remove() }
    function key(e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); done() } }
    close.onclick = done;
    ov.addEventListener('click', function (e) { if (e.target === ov) done() });
    document.addEventListener('keydown', key, true);
    document.documentElement.classList.add('dc-lock');
    show(ch); document.body.append(ov); close.focus();
  }
  // ใช้ใน popup: แสดงแค่ปุ่ม กดแล้วเปิดแผนผังเต็มจอ (ไม่ใช้ onPick ของ popup เดิม เพราะเปลี่ยนตัวในหน้าต่างเต็มจอเอง)
  function view(ch) {
    if (!has()) return document.createDocumentFragment();
    var box = el('div', '', 'dc-box'), ok = !!DECOMP[ch];
    if (!ok) { box.append(el('div', 'ตัวนี้เป็นตัวพื้นฐาน หรือยังไม่มีข้อมูลการแยกส่วนประกอบ', 'hint')); return box }
    var b = el('button', '🧩 ดูส่วนประกอบของตัวอักษร  ⤢', 'dc-open'); b.type = 'button';
    b.onclick = function () { openFull(ch) };
    box.append(b); return box;
  }
  return { view: view, open: openFull, has: function (ch) { return has() && !!DECOMP[ch] } };
})();
