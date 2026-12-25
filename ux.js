// ux.js — ทำให้การ์ด "ตั้งค่าการฝึก" พับเก็บได้บนมือถือ (จอกว้างแสดงเต็มเหมือนเดิม)
// สรุปค่าที่เลือกไว้ในแถบเดียว กดเพื่อเปิด/ปิด จำสถานะไว้ใน localStorage
(function () {
  var box = document.querySelector('#fcStudy > .card, #quiz > .card'); if (!box) return;
  var ctl = box.querySelector('.q-ctl'); if (!ctl) return;
  var KEY = 'hsk3-ux-fold', saved = null;
  try { saved = localStorage.getItem(KEY) } catch (e) { }
  box.classList.add('ux-fold');
  if (saved !== 'open') box.classList.add('closed');          // ค่าเริ่มต้น: พับเก็บ
  var b = document.createElement('button'); b.type = 'button'; b.className = 'ux-toggle';
  b.innerHTML = '<span>⚙ ตั้งค่า</span><span class="ux-sum"></span><span class="ux-arr">▾</span>';
  box.insertBefore(b, box.firstChild);
  var sum = b.querySelector('.ux-sum');
  function upd() {
    var t = [];
    ctl.querySelectorAll('select').forEach(function (s) { if (s.selectedIndex >= 0) t.push(s.options[s.selectedIndex].text.replace(/^(ด้านหน้า|พินอิน): /, '').replace(/ \(.*\)$/, '')) });
    var sh = ctl.querySelector('.q-chk input'); if (sh) t.push(sh.checked ? 'สุ่ม' : 'เรียง');
    var lim = ctl.querySelector('.q-lim input'); if (lim && lim.value) t.push(lim.value + ' คำ');
    sum.textContent = t.join(' · ');
    b.setAttribute('aria-expanded', !box.classList.contains('closed'));
  }
  b.onclick = function () {
    box.classList.toggle('closed'); upd();
    try { localStorage.setItem(KEY, box.classList.contains('closed') ? 'closed' : 'open') } catch (e) { }
  };
  ctl.addEventListener('input', upd); ctl.addEventListener('change', upd);
  setTimeout(upd, 0); setInterval(upd, 1500);                  // ค่าที่โค้ดอื่นเปลี่ยนให้ (เช่น เลือกคำเอง)
  // กด "เริ่ม" แล้วพับกลับ เพื่อให้เห็นการ์ดเต็มจอ
  ['restart', 'start'].forEach(function (id) {
    var x = document.getElementById(id); if (x) x.addEventListener('click', function () { box.classList.add('closed'); upd() })
  });
})();
