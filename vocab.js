/* =====================================================================
   vocab.js — ค้นหา / ดูคำศัพท์ / ดูลำดับการเขียน
   ไฟล์นี้ใช้ร่วมกัน 2 หน้า
     1) vocab.html : ดูคำศัพท์ "ทีละระดับ" (SCOPE = 'level')
     2) index.html : ค้นหา "ทุกระดับ" แล้วแสดงผลในป๊อปอัป (SCOPE = 'all')
   ===================================================================== */

/* ---------- 1) ค่าคงที่ และตัวแปรกลาง ---------- */

// รายการระดับ: [รหัสระดับ, ชื่อที่แสดง, จำนวนคำ]
const LEVELS = [['1', 'HSK 1', 300], ['2', 'HSK 2', 200], ['3', 'HSK 3', 500], ['4', 'HSK 4', 1000], ['5', 'HSK 5', 1600], ['6', 'HSK 6', 1800], ['7-9', 'HSK 7–9', 5600]];
const TOTAL = LEVELS.reduce((s, l) => s + l[2], 0);   // จำนวนคำรวมทุกระดับ
const LASTKEY = 'hsk3-last-level';                      // คีย์ localStorage จำระดับล่าสุดที่เปิด
const PAGE = 120;                                       // แสดงทีละกี่คำ (กด "แสดงเพิ่ม" เพื่อดูต่อ)
const HW_URL = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3/dist/hanzi-writer.min.js'; // ไลบรารีแอนิเมชันเขียนตัวจีน (ต้องใช้อินเทอร์เน็ต)
const $ = id => document.getElementById(id);            // ตัวย่อ: หา element จาก id
const isHanzi = ch => ch >= '\u4e00' && ch <= '\u9fff'; // เช็กว่าเป็นตัวอักษรจีนไหม

/* ทำให้ข้อความ "ค้นง่าย": ตัดวรรณยุกต์ ช่องว่าง เครื่องหมาย และเปลี่ยนเป็นตัวพิมพ์เล็ก
   เช่น "ài rén" -> "airen", "lǜ" -> "lu" (ü นับเป็น u) ทำให้พิมพ์ lu / lv / lü ก็ค้นเจอทั้งหมด */
const norm = s => String(s).normalize('NFD').replace(/u\u0308|u:|v/gi, 'u').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s'’·\-\/.…()（）,，;；|]/g, '');

// LV = ระดับที่เปิดอยู่ (หน้า vocab) / WORDS = คำของระดับนั้น / ALL = คำทุกระดับรวมกัน
// FILTERED = รายการที่ผ่านการค้นหาแล้ว / shown = แสดงไปแล้วกี่คำ / GLOBAL = โหมดค้นทุกระดับหรือไม่
// modalIdx = ลำดับคำที่เปิดอยู่ในป๊อปอัป / selectedChar = ตัวอักษรที่เลือกดูเดี่ยว / tok = ตัวกันโหลดซ้อน
let singleMode = false;   // true = คำที่เปิดอยู่มีตัวจีนตัวเดียว (ซ่อนแท็บและการ์ดตัวอักษร เหลือแค่รายการคำที่เกี่ยวข้อง)
let LV = '4', WORDS = [], ALL = [], FILTERED = [], shown = 0, GLOBAL = false, modalIdx = -1, selectedChar = null, tok = 0;
const BYLV = {};   // แคชคำที่แปลงรูปแล้วของแต่ละระดับ จะได้ไม่ต้องแปลงซ้ำ

// โหมดของหน้า: หน้าหลักตั้ง window.VOCAB_SCOPE='all' ไว้ ถ้าไม่ตั้งถือเป็น 'level'
const SCOPE = window.VOCAB_SCOPE || 'level';

// สร้าง element พร้อมข้อความและคลาส (ใช้ textContent จึงปลอดภัยจากการแทรก HTML)
function el(tag, text, cls) { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }
// หาชื่อระดับที่แสดงจากรหัส เช่น '7-9' -> 'HSK 7–9'
const lvLabel = lv => LEVELS.find(l => l[0] === lv)[1];

/* ---------- 2) โหลดข้อมูลคำศัพท์ ---------- */

// โหลดไฟล์ data/words-<ระดับ>.js ด้วยการแทรก <script> (โหลดครั้งเดียว ครั้งต่อไปใช้ของเดิม)
function loadLevel(lv, done, fail) {
    if (HSK_DATA[lv]) return done();                       // เคยโหลดแล้ว ไปต่อได้เลย
    const s = document.createElement('script'); s.src = 'data/words-' + lv + '.js';
    s.onload = done;
    s.onerror = () => {                                    // โหลดไม่ได้: แจ้งข้อความผิดพลาด
        (fail || (() => { }))();
        $('grid').replaceChildren(); $('vEmpty').hidden = false;
        $('vEmpty').textContent = 'โหลดไฟล์ data/words-' + lv + '.js ไม่ได้';
    };
    document.head.append(s);
}

// แปลงแถวข้อมูล [id, zh, py, pos, en, th] เป็น object พร้อมคีย์สำหรับค้นหา w.k
function build(lv) {
    if (BYLV[lv]) return BYLV[lv];
    return BYLV[lv] = HSK_DATA[lv].map(r => {
        const w = { id: r[0], zh: r[1], py: r[2], pos: r[3], en: r[4], th: r[5] || r[4], lv };
        w.k = [w.zh, norm(w.py), norm(w.th), norm(w.en)]; // เก็บเวอร์ชันที่ตัดวรรณยุกต์แล้วไว้เทียบตอนค้น
        return w;
    });
}

// โหลดทุกระดับต่อกันทีละไฟล์ แล้วรวมเป็น ALL (ใช้ตอนค้นทั้งคลังที่หน้าหลัก)
function loadAll(done) {
    let i = 0;
    const next = () => {
        if (i >= LEVELS.length) { ALL = LEVELS.flatMap(l => build(l[0])); return done(); }
        loadLevel(LEVELS[i++][0], next, () => { $('vCount').textContent = ''; });
    };
    next();
}

// เลือกระดับ (หน้า vocab): โหลดข้อมูล -> จำระดับ -> ไฮไลต์ปุ่ม -> วาดรายการ
function setLevel(lv, done) {
    loadLevel(lv, () => {
        LV = lv;
        try { localStorage.setItem(LASTKEY, lv); } catch (e) { }
        WORDS = build(lv);
        document.querySelectorAll('#levels button').forEach(b => b.classList.toggle('on', b.dataset.lv === lv));
        renderGrid();
        if (done) done();
    });
}

// สร้างปุ่มเลือกระดับ (มีเฉพาะหน้า vocab.html ที่มี #levels)
if ($('levels')) for (const [k, label, n] of LEVELS) {
    const b = document.createElement('button');
    b.innerHTML = `${label}<small>${n.toLocaleString('en-US')} คำ</small>`; b.dataset.lv = k;
    b.onclick = () => { $('q').value = ''; setLevel(k); };   // เปลี่ยนระดับแล้วล้างช่องค้นหา
    $('levels').append(b);
}

/* ---------- 3) ค้นหา + แสดงผลเป็นหน้าๆ ---------- */

/* ค้นหาแล้วเรียงตามความตรง:
   0 = ตรงตัวจีนเป๊ะ, 1 = ตรงพินอิน/คำแปลทั้งคำ, 2 = ขึ้นต้นด้วยคำค้น, 3 = มีคำค้นอยู่ข้างใน */
function filterWords(q, pool) {
    let qn = norm(q).replace(/[0-5]/g, ''); if (!qn) qn = norm(q); // ตัดเลขวรรณยุกต์ (ni3 -> ni)
    const scored = [];
    for (const w of pool) {
        const [, py, th, en] = w.k; let r = -1;
        if (w.zh === q) r = 0;
        else if (py === qn || th === qn || en === qn) r = 1;
        else if (w.zh.includes(q) || py.includes(qn) || th.includes(qn) || en.includes(qn)) r = (w.zh.startsWith(q) || py.startsWith(qn)) ? 2 : 3;
        if (r >= 0) scored.push([r, w]);
    }
    scored.sort((a, b) => a[0] - b[0]);   // คะแนนน้อย = ตรงกว่า อยู่ก่อน
    return scored.map(x => x[1]);
}

// สร้างการ์ดคำ 1 ใบในตาราง
function makeItem(w, idx) {
    // การ์ดแสดงแค่ตัวจีน (พินอิน/คำแปลดูได้ในป๊อปอัปเมื่อกดการ์ด)
    const card = document.createElement('button');
    card.type = 'button'; card.className = 'v-item';
    card.append(el('div', w.zh, 'v-item-zh zh'));
    card.onclick = () => openWordModal(idx);   // กดการ์ด = เปิดป๊อปอัปรายละเอียดคำ
    return card;
}

// วาดการ์ดตั้งแต่ลำดับ from ถึง to (ใช้ fragment เพื่อให้เร็ว) แล้วจัดการปุ่ม "แสดงเพิ่ม"
function drawItems(from, to) {
    const frag = document.createDocumentFragment();
    for (let i = from; i < to; i++) frag.append(makeItem(FILTERED[i], i));
    $('grid').append(frag);
    $('vMore').hidden = to >= FILTERED.length;   // แสดงครบแล้วซ่อนปุ่ม
    if (!$('vMore').hidden) $('vMore').textContent = `แสดงเพิ่ม (เหลืออีก ${FILTERED.length - to} คำ)`;
}

// ฟังก์ชันหลักที่วาดผลลัพธ์ใหม่ทุกครั้งที่ค้นหาหรือเปลี่ยนตัวเลือก
function renderGrid() {
    const q = $('q').value.trim();
    // หน้าหลัก: ป๊อปอัปผลค้นหาจะเปิดเมื่อมีข้อความค้นหา และปิดเมื่อช่องว่าง
    if ($('resPop')) $('resPop').hidden = !q;
    if ($('resBack')) $('resBack').hidden = !q;   // ฉากหลังฝ้าเปิด/ปิดพร้อมป๊อปอัป
    if (SCOPE === 'all') {
        if (!q) {                                           // ช่องว่าง: เคลียร์ทุกอย่าง
            FILTERED = []; GLOBAL = true; $('grid').replaceChildren();
            $('vMore').hidden = true; $('vEmpty').hidden = true; $('vCount').textContent = '';
            return;
        }
        if (!ALL.length) {                                  // ยังไม่ได้โหลดทุกระดับ: โหลดก่อนแล้วค่อยค้น
            const t = ++tok; $('vCount').textContent = 'กำลังโหลดคำศัพท์ทุกระดับ…';
            loadAll(() => { if (t === tok) renderGrid(); }); // t === tok กันผลของการพิมพ์รอบเก่ามาทับ
            return;
        }
        GLOBAL = true; FILTERED = filterWords(q, ALL);
        $('vCount').textContent = `พบ ${FILTERED.length} คำ · ค้นจากทุกระดับ`;
    } else {                                                // หน้า vocab: ค้นเฉพาะระดับที่เลือก
        GLOBAL = false; FILTERED = q ? filterWords(q, WORDS) : WORDS;
        $('vCount').textContent = q ? `พบ ${FILTERED.length} คำใน ${lvLabel(LV)}` : `${FILTERED.length} คำ`;
    }
    $('vEmpty').hidden = FILTERED.length > 0;               // ไม่เจอเลยให้ขึ้นข้อความ "ไม่พบ"
    $('vEmpty').textContent = 'ไม่พบคำศัพท์ที่ตรงกับการค้นหา';
    shown = Math.min(PAGE, FILTERED.length);                // เริ่มแสดงหน้าแรก PAGE คำ
    $('grid').replaceChildren();
    drawItems(0, shown);
}
// ปุ่ม "แสดงเพิ่ม": วาดหน้าถัดไปต่อท้าย
$('vMore').onclick = () => { const to = Math.min(shown + PAGE, FILTERED.length); drawItems(shown, to); shown = to; };

/* ---------- 4) ความหมายของตัวอักษรจีนเดี่ยว ---------- */

// หาข้อมูลตัวอักษร: ดูจากพจนานุกรม CHAR_DATA ก่อน ถ้าไม่มีลองหาจากคำศัพท์ที่เป็นตัวเดียวกัน
function getCharInfo(ch) {
    if (typeof CHAR_DATA !== 'undefined' && CHAR_DATA[ch]) { const [py, mean, lv] = CHAR_DATA[ch]; return { py, mean, lv }; }
    const match = (ALL.length ? ALL : WORDS).find(w => w.zh === ch);
    if (match) return { py: match.py, mean: match.th, lv: match.lv };
    return null;
}

// แสดงรายละเอียดตัวอักษรเดี่ยวในป๊อปอัป (พินอิน ความหมาย และคำศัพท์อื่นที่มีตัวนี้)
function renderCharDetail(ch) {
    selectedChar = ch;
    // ไฮไลต์แท็บของตัวที่เลือก
    $('vmCharTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.textContent === ch));
    const body = $('vmCharBody'); body.replaceChildren();
    const info = getCharInfo(ch);
    const card = el('div', '', 'cm-detail');
    card.append(el('div', ch, 'cm-big zh'));
    const right = el('div', '', 'cm-info');
    if (info) {
        right.append(el('div', info.py.split('|').join('  /  '), 'py'));
        right.append(el('div', info.mean, 'en'));
        if (info.lv) right.append(el('span', `คำเดี่ยวใน HSK ${info.lv}`, 'cm-badge'));
    } else right.append(el('div', 'ไม่พบข้อมูลตัวอักษรนี้', 'hint'));
    // (ปุ่มดูลำดับการเขียนของตัวเดี่ยวถูกเอาออกแล้ว เหลือปุ่มเดียวด้านบนของป๊อปอัป #vmStroke)
    card.append(right);
    if (!singleMode) body.append(card);   // คำตัวเดียว: ไม่แสดงการ์ดตัวอักษร (ซ้ำกับข้อมูลด้านบน)

    // คำศัพท์อื่นๆ ที่มีตัวอักษรนี้อยู่ข้างใน (แสดงสูงสุด 8 คำ)
    const pool = ALL.length ? ALL : WORDS;
    const related = pool.filter(w => w.zh.includes(ch) && w.zh !== ch).slice(0, 8);
    if (related.length) {
        body.append(el('div', `คำศัพท์ที่มี “${ch}” ในคลัง`, 'cm-rel-title'));
        const list = el('div', '', 'cm-rel');
        for (const rw of related) {
            const item = document.createElement('button'); item.type = 'button'; item.className = 'cm-rel-item';
            const desc = el('div', '', 'cm-rel-desc');
            desc.append(el('span', rw.py.split('|')[0], 'cm-rel-py'), document.createTextNode(rw.th + ' · ' + lvLabel(rw.lv)));
            item.append(el('span', rw.zh, 'cm-rel-zh zh'), desc);
            item.onclick = () => {                           // กดคำที่เกี่ยวข้อง = เปิดป๊อปอัปของคำนั้น
                const i = FILTERED.indexOf(rw);
                if (i >= 0) openWordModal(i, ch);            // คำอยู่ในผลลัพธ์ปัจจุบัน เปิดได้เลย
                else { $('q').value = ''; setLevel(rw.lv, () => openWordModal(FILTERED.indexOf(rw), ch)); } // ไม่อยู่ ให้สลับไประดับนั้นก่อน
            };
            list.append(item);
        }
        body.append(list);
    }
    // คำตัวเดียวที่ไม่มีคำศัพท์เกี่ยวข้องเลย: ซ่อนกล่องทั้งหมด
    if (singleMode) $('vmCharBox').hidden = !related.length;
}

/* ---------- 5) ป๊อปอัปรายละเอียดคำศัพท์ ---------- */

// เปิดป๊อปอัปของคำลำดับที่ idx ใน FILTERED (focusChar = ตัวอักษรที่อยากให้เลือกไว้ก่อน)
function openWordModal(idx, focusChar = null) {
    const w = FILTERED[idx];
    if (!w) return;
    modalIdx = idx;
    $('vmMeta').textContent = `${lvLabel(w.lv)} · คำที่ ${w.id}`;
    // ใส่ตัวจีนทีละตัว: ตัวอักษรจีนกดได้ (ดูความหมายเดี่ยว) ส่วนเครื่องหมายอื่นแสดงเฉยๆ
    const wordEl = $('vmWord'); wordEl.replaceChildren();
    for (const ch of w.zh) {
        if (isHanzi(ch)) {
            const s = el('span', ch, 'zh-char'); s.title = `คลิกเพื่อดูความหมายของ "${ch}"`;
            s.onclick = () => renderCharDetail(ch); wordEl.append(s);
        } else wordEl.append(document.createTextNode(ch));
    }
    $('vmPy').textContent = w.py.split('|').join('  /  ');   // พินอิน (หลายแบบคั่นด้วย |)
    $('vmTh').textContent = w.th;                              // คำแปลไทย
    $('vmEn').textContent = w.en !== w.th ? w.en : '';         // คำแปลอังกฤษ (ซ่อนถ้าซ้ำกับไทย)
    $('vmPos').textContent = w.pos || '';                      // ชนิดของคำ
    const chars = [...new Set([...w.zh].filter(isHanzi))];     // ตัวอักษรจีนที่ไม่ซ้ำกันในคำนี้
    $('vmStroke').hidden = !chars.length;                      // ปุ่มแอนิเมชันเขียน (อันเดียวด้านบน)
    $('vmStroke').onclick = () => openStroke(w.zh);
    const charBox = $('vmCharBox');
    // กล่องตัวอักษรเดี่ยว: คำหลายตัว = มีแท็บ + การ์ด + รายการคำเกี่ยวข้อง
    // คำตัวเดียว = ซ่อนแท็บ/หัวข้อ/การ์ด เหลือเฉพาะรายการคำศัพท์ที่เกี่ยวข้อง
    singleMode = chars.length === 1;
    if (chars.length) {
        charBox.hidden = false;
        $('vmCharTabs').hidden = singleMode;
        document.querySelector('.v-char-title').hidden = singleMode;
        const tabs = $('vmCharTabs'); tabs.replaceChildren();  // แท็บตัวอักษรให้เลือกดูทีละตัว
        for (const ch of chars) {
            const b = el('button', ch, 'zh'); b.type = 'button'; b.onclick = () => renderCharDetail(ch); tabs.append(b);
        }
        renderCharDetail(focusChar && chars.includes(focusChar) ? focusChar : chars[0]);
    } else charBox.hidden = true;
    $('vmPrev').disabled = idx <= 0;                           // ปุ่มก่อนหน้า/ถัดไป ปิดเมื่อถึงขอบรายการ
    $('vmNext').disabled = idx >= FILTERED.length - 1;
    $('wordModal').hidden = false;
}
function closeWordModal() { $('wordModal').hidden = true; }
$('vmClose').onclick = closeWordModal;
$('wordModal').onclick = e => { if (e.target === $('wordModal')) closeWordModal(); };   // กดพื้นหลังมืดเพื่อปิด
$('vmPrev').onclick = () => { if (modalIdx > 0) openWordModal(modalIdx - 1); };
$('vmNext').onclick = () => { if (modalIdx < FILTERED.length - 1) openWordModal(modalIdx + 1); };

/* ---------- 6) แอนิเมชันลำดับการเขียน (Hanzi Writer) ---------- */

// hwLoading = สัญญาโหลดไลบรารี / WRITERS = ตัวเขียนของแต่ละตัวอักษร / strokeText = คำที่กำลังแสดง
// playTok, buildTok = "เลขรอบ" ใช้ยกเลิกการเล่น/การสร้างรอบเก่าเมื่อมีรอบใหม่
let hwLoading = null, WRITERS = [], strokeText = '', playTok = 0, buildTok = 0;

// โหลดไลบรารี Hanzi Writer จาก CDN ครั้งเดียว
function loadHW() {
    if (window.HanziWriter) return Promise.resolve();
    if (hwLoading) return hwLoading;
    hwLoading = new Promise((res, rej) => {
        const s = document.createElement('script'); s.src = HW_URL; s.onload = res;
        s.onerror = () => { hwLoading = null; rej(); };
        document.head.append(s);
    });
    return hwLoading;
}
// อ่านค่าสีจาก CSS variable (ให้สีเส้นเข้ากับธีมสว่าง/มืด)
function cssVar(n, d) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d; }
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
// เล่นแอนิเมชันตัวเดียว (มี timeout 20 วิ กันค้าง)
function playOne(o) {
    if (o.err) return Promise.resolve();
    return Promise.race([new Promise(r => o.w.animateCharacter({ onComplete: r })), wait(20000)]);
}
// เล่นทุกตัวอักษรต่อกันทีละตัว (หยุดทันทีถ้ามีรอบใหม่เริ่ม)
async function playAll() {
    const t = ++playTok;
    for (const o of WRITERS) { if (t !== playTok) return; o.w.hideCharacter(); await playOne(o); await wait(250); }
}
// สร้างช่องวาดให้ตัวอักษรแต่ละตัวใน strokeText แล้วเริ่มเล่น
function buildWriters() {
    const t = ++buildTok; playTok++;
    const box = $('swBox'); box.replaceChildren(); WRITERS = [];
    $('swMsg').textContent = 'กำลังโหลดข้อมูลการเขียน…';
    loadHW().then(() => {
        if (t !== buildTok) return;                           // มีรอบใหม่แล้ว ทิ้งรอบนี้
        $('swMsg').textContent = '';
        const dark = document.documentElement.dataset.theme === 'dark';
        const speed = +$('swSpeed').value;                    // ความเร็วจากตัวเลือก ช้า/ปกติ/เร็ว
        for (const ch of [...strokeText].filter(isHanzi)) {
            const cell = el('div', '', 'sw-cell'), canvas = el('div', '', 'sw-canvas');
            cell.append(canvas, el('div', 'กดเพื่อเล่นซ้ำ', 'sw-tip')); box.append(cell);
            const o = { err: false };
            o.w = HanziWriter.create(canvas, ch, {
                width: 150, height: 150, padding: 8, showOutline: true, showCharacter: false,
                strokeColor: cssVar('--ink', '#222'), radicalColor: cssVar('--red', '#9b1c1c'),
                outlineColor: dark ? '#4a4238' : '#ddd', strokeAnimationSpeed: speed, delayBetweenStrokes: 250,
                // ตัวที่ไลบรารีไม่มีข้อมูลเส้น: แสดงตัวอักษรธรรมดาแทน
                onLoadCharDataError: () => { o.err = true; canvas.textContent = ch; canvas.classList.add('sw-fail'); $('swMsg').textContent = 'บางตัวอักษรไม่มีข้อมูลการเขียน'; }
            });
            cell.onclick = () => { playTok++; o.w.hideCharacter(); playOne(o); };  // กดช่องเพื่อเล่นซ้ำเฉพาะตัวนั้น
            WRITERS.push(o);
        }
        playAll();
    }).catch(() => { if (t === buildTok) $('swMsg').textContent = 'โหลดตัวแสดงลำดับการเขียนไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'; });
}
function openStroke(text) {
    if (![...text].some(isHanzi)) return;                     // ไม่มีตัวจีนก็ไม่ต้องเปิด
    strokeText = text; $('swTitle').textContent = text; $('strokeModal').hidden = false; buildWriters();
}
function closeStroke() { buildTok++; playTok++; $('strokeModal').hidden = true; $('swBox').replaceChildren(); WRITERS = []; }
$('swClose').onclick = closeStroke;
$('strokeModal').onclick = e => { if (e.target === $('strokeModal')) closeStroke(); };
$('swReplay').onclick = () => { if (WRITERS.length) playAll(); };
$('swSpeed').onchange = buildWriters;                          // เปลี่ยนความเร็วแล้วสร้างใหม่

/* ---------- 7) เหตุการณ์ทั่วไป ---------- */

// ปุ่ม ✕ ในป๊อปอัปผลค้นหา (หน้าหลัก): ล้างคำค้น ป๊อปอัปจะปิดเอง
if ($('resClose')) $('resClose').onclick = () => { $('q').value = ''; renderGrid(); };
// กดที่ฉากหลังฝ้า = ปิดผลค้นหา (และกันไม่ให้กดโดนของข้างหลัง)
if ($('resBack')) $('resBack').onclick = () => { $('q').value = ''; renderGrid(); };

// Esc ปิดป๊อปอัปผลค้นหา (เฉพาะตอนไม่มีหน้าต่างอื่นเปิดทับอยู่)
// ต้องวางก่อนตัวจัดการ keydown ด้านล่าง เพื่อไม่ให้ Esc เดียวปิดสองอย่างพร้อมกัน
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('resPop') && !$('resPop').hidden && $('wordModal').hidden && $('strokeModal').hidden) {
        $('q').value = ''; renderGrid();
    }
});

// คีย์ลัดเมื่อเปิดป๊อปอัป: Esc ปิด, ลูกศรซ้าย/ขวาเปลี่ยนคำ (หน้าต่างแอนิเมชันมีสิทธิ์ก่อน)
document.addEventListener('keydown', e => {
    if (!$('strokeModal').hidden) { if (e.key === 'Escape') closeStroke(); return; }
    if ($('wordModal').hidden) return;
    if (e.key === 'Escape') closeWordModal();
    else if (e.key === 'ArrowLeft' && modalIdx > 0) openWordModal(modalIdx - 1);
    else if (e.key === 'ArrowRight' && modalIdx < FILTERED.length - 1) openWordModal(modalIdx + 1);
});
$('q').addEventListener('input', renderGrid);                  // พิมพ์เมื่อไรก็ค้นใหม่ทันที
// หน้าหลัก: พอคลิกช่องค้นหาครั้งแรกก็เริ่มโหลดทุกระดับรอไว้ จะได้ค้นเร็ว
if (SCOPE === 'all') $('q').addEventListener('focus', () => { if (!ALL.length) loadAll(() => { }); }, { once: true });

/* ---------- 8) เริ่มต้นหน้า (boot) ---------- */

let last = '4';                                                // ระดับเริ่มต้น: ล่าสุดที่เปิด หรือ ?lv= ใน URL
try { last = localStorage.getItem(LASTKEY) || '4'; } catch (e) { }
const qp = new URLSearchParams(location.search);
if (LEVELS.some(l => l[0] === qp.get('lv'))) last = qp.get('lv');
if (SCOPE === 'all') { renderGrid(); }                         // หน้าหลัก: ช่องว่าง = ไม่แสดงอะไร
else setLevel(LEVELS.some(l => l[0] === last) ? last : '4', () => {
    if (qp.get('focus')) $('q').focus();
    // โหลดคำทุกระดับรอไว้เบื้องหลัง เพื่อให้ "คำศัพท์ที่เกี่ยวข้อง" ในป๊อปอัปแสดงคำจากทุกระดับ (เหมือนหน้าหลัก)
    if (!ALL.length) loadAll(() => { });
});

/* ---------- 9) ธีมสว่าง/มืด ---------- */
const T = document.documentElement;
try { if (localStorage.getItem('theme') === 'dark') T.dataset.theme = 'dark'; } catch (e) { }   // อ่านธีมที่เคยเลือก
if ($('theme')) $('theme').onclick = () => {                  // ปุ่ม 🌙 สลับธีมและจำไว้
    const d = T.dataset.theme === 'dark';
    d ? delete T.dataset.theme : T.dataset.theme = 'dark';
    try { localStorage.setItem('theme', d ? 'light' : 'dark'); } catch (e) { }
};