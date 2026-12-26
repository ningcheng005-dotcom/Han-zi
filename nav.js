/* =====================================================================
   nav.js — แถบเมนูบนที่ "เหมือนกันทุกหน้า" (ใส่ไว้ต้น <body> ของทุกไฟล์ .html)
   - จอคอม: แถบด้านบน มีโลโก้ + ลิงก์ไปทุกหน้า + ปุ่มติดดาว (เฉพาะหน้าหลัก) + ปุ่มสลับธีม
   - มือถือ: ด้านบนเหลือโลโก้/ปุ่ม ส่วนลิงก์ย้ายไปแถบแท็บด้านล่าง (ตำแหน่งเดิมทุกหน้า)
   - หน้าปัจจุบันถูกไฮไลต์อัตโนมัติจากชื่อไฟล์
   - ปุ่มสลับธีมใช้ id="theme" เหมือนเดิม ให้สคริปต์ของแต่ละหน้าผูกการทำงานเอง
   ===================================================================== */
(function () {
  // ค่าเริ่มต้น: ธีมมืด (ยกเว้นผู้ใช้เคยเลือกธีมสว่างไว้เอง)
  try { if (localStorage.getItem('theme') !== 'light') document.documentElement.dataset.theme = 'dark' } catch (e) { document.documentElement.dataset.theme = 'dark' }
  // เมนูทั้งหมด: [รหัสหน้า(ชื่อไฟล์), ข้อความ, ไอคอน]
  const LINKS = [['index', 'หน้าหลัก', '🏠'], ['vocab', 'คลังคำศัพท์', '📖'], ['cats', 'หมวดหมู่', '🗂️'], ['quiz', 'ฝึกพิมพ์', '✍️'], ['flash', 'แฟลชการ์ด', '🃏']];
  const file = (location.pathname.split('/').pop() || 'index.html').replace(/\.html?$/, '') || 'index';
  const cur = LINKS.some(l => l[0] === file) ? file : 'index';
  const isHome = document.body.classList.contains('home');

  const top = document.createElement('header');
  top.className = 'topnav';
  top.innerHTML =
    '<a class="tn-brand" href="index.html"><span class="tn-logo">汉</span><span class="tn-name">ฝึกจำตัวจีน<small>HSK 3.0</small></span></a>' +
    '<nav class="tn-links" aria-label="เมนูหลัก">' +
    LINKS.map(l => '<a href="' + l[0] + '.html" data-nav="' + l[0] + '"' + (l[0] === cur ? ' class="on" aria-current="page"' : '') + '>' + l[1] + '</a>').join('') +
    '</nav>' +
    '<div class="tn-right">' +
    (isHome ? '<button type="button" id="favView" class="tn-circ" title="ดูคำที่ติดดาวทั้งหมด" aria-label="คำที่ติดดาว"><span class="fav-ic" id="favIc"></span><span class="nav-badge" id="favN">0</span></button>' : '') +
    '<button type="button" id="theme" class="tn-circ" title="สลับธีมสว่าง/มืด" aria-label="สลับธีม">🌙</button>' +
    '</div>';
  document.body.prepend(top);

  // แถบแท็บด้านล่าง (แสดงเฉพาะมือถือ ผ่าน CSS)
  const tabs = document.createElement('nav');
  tabs.className = 'tabbar'; tabs.setAttribute('aria-label', 'เมนูหลัก (มือถือ)');
  tabs.innerHTML = LINKS.map(l => '<a href="' + l[0] + '.html" data-nav="' + l[0] + '"' + (l[0] === cur ? ' class="on" aria-current="page"' : '') + '><span class="tb-ic">' + l[2] + '</span><span class="tb-tx">' + l[1] + '</span></a>').join('');
  document.body.append(tabs);
})();
