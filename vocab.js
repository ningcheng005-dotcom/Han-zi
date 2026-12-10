const LEVELS = [['2', 'HSK 2', 772], ['3', 'HSK 3', 973], ['4', 'HSK 4', 1000], ['5', 'HSK 5', 1071], ['6', 'HSK 6', 1140], ['7-9', 'HSK 7–9', 5636]];
const LASTKEY = 'hsk3-last-level', PAGE = 120;
const HW_URL = 'https://cdn.jsdelivr.net/npm/hanzi-writer@3/dist/hanzi-writer.min.js';
const $ = id => document.getElementById(id);
const isHanzi = ch => ch >= '\u4e00' && ch <= '\u9fff';
/* ตัดวรรณยุกต์/ช่องว่าง/เครื่องหมาย ให้ค้นหา "airen" เจอ "ài rén", "lv" เจอ "lǜ" */
const norm = s => String(s).normalize('NFD').replace(/u\u0308|u:/gi, 'v').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s'’·\-\/.…()（）,，;；|]/g, '');

let LV = '4', WORDS = [], ALL = [], FILTERED = [], shown = 0, GLOBAL = false, modalIdx = -1, selectedChar = null, tok = 0;
const BYLV = {};

function el(tag, text, cls) { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }
const lvLabel = lv => LEVELS.find(l => l[0] === lv)[1];

/* ---------- โหลดข้อมูล ---------- */
function loadLevel(lv, done, fail) {
    if (HSK_DATA[lv]) return done();
    const s = document.createElement('script'); s.src = 'data/words-' + lv + '.js';
    s.onload = done;
    s.onerror = () => { (fail || (() => { }))(); $('grid').replaceChildren(); $('vEmpty').hidden = false; $('vEmpty').textContent = 'โหลดไฟล์ data/words-' + lv + '.js ไม่ได้'; };
    document.head.append(s);
}
function build(lv) {
    if (BYLV[lv]) return BYLV[lv];
    return BYLV[lv] = HSK_DATA[lv].map(r => {
        const w = { id: r[0], zh: r[1], py: r[2], pos: r[3], en: r[4], th: r[5] || r[4], lv };
        w.k = [w.zh, norm(w.py), norm(w.th), norm(w.en)];
        return w;
    });
}
function loadAll(done) {
    let i = 0;
    const next = () => {
        if (i >= LEVELS.length) { ALL = LEVELS.flatMap(l => build(l[0])); return done(); }
        loadLevel(LEVELS[i++][0], next, () => { $('vCount').textContent = ''; });
    };
    next();
}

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
for (const [k, label, n] of LEVELS) {
    const b = document.createElement('button');
    b.textContent = `${label} (${n})`; b.dataset.lv = k;
    b.onclick = () => { $('q').value = ''; setLevel(k); };
    $('levels').append(b);
}

/* ---------- ค้นหา (ทุกระดับ) + แสดงผลเป็นหน้าๆ ---------- */
function filterWords(q) {
    let qn = norm(q).replace(/[0-5]/g, ''); if (!qn) qn = norm(q);
    const scored = [];
    for (const w of ALL) {
        const [, py, th, en] = w.k; let r = -1;
        if (w.zh === q) r = 0;
        else if (py === qn || th === qn || en === qn) r = 1;
        else if (w.zh.includes(q) || py.includes(qn) || th.includes(qn) || en.includes(qn)) r = (w.zh.startsWith(q) || py.startsWith(qn)) ? 2 : 3;
        if (r >= 0) scored.push([r, w]);
    }
    scored.sort((a, b) => a[0] - b[0]);
    return scored.map(x => x[1]);
}
function makeItem(w, idx) {
    const showPy = $('showPy').checked, showTh = $('showTh').checked;
    const card = document.createElement('button');
    card.type = 'button'; card.className = 'v-item';
    card.append(el('div', w.zh, 'v-item-zh zh'));
    if (showPy) card.append(el('div', w.py.split('|')[0], 'v-item-py'));
    if (showTh) card.append(el('div', w.th, 'v-item-th'));
    if (GLOBAL) card.append(el('div', lvLabel(w.lv), 'v-item-lv'));
    card.onclick = () => openWordModal(idx);
    return card;
}
function drawItems(from, to) {
    const frag = document.createDocumentFragment();
    for (let i = from; i < to; i++) frag.append(makeItem(FILTERED[i], i));
    $('grid').append(frag);
    $('vMore').hidden = to >= FILTERED.length;
    if (!$('vMore').hidden) $('vMore').textContent = `แสดงเพิ่ม (เหลืออีก ${FILTERED.length - to} คำ)`;
}
function renderGrid() {
    const q = $('q').value.trim();
    if (q && !ALL.length) {
        const t = ++tok; $('vCount').textContent = 'กำลังโหลดคำศัพท์ทุกระดับ…';
        loadAll(() => { if (t === tok) renderGrid(); });
        return;
    }
    GLOBAL = !!q;
    FILTERED = q ? filterWords(q) : WORDS;
    $('vCount').textContent = `${FILTERED.length} คำ` + (GLOBAL ? ' · ค้นจากทุกระดับ' : '');
    $('vEmpty').hidden = FILTERED.length > 0;
    $('vEmpty').textContent = 'ไม่พบคำศัพท์ที่ตรงกับการค้นหา';
    shown = Math.min(PAGE, FILTERED.length);
    $('grid').replaceChildren();
    drawItems(0, shown);
}
$('vMore').onclick = () => { const to = Math.min(shown + PAGE, FILTERED.length); drawItems(shown, to); shown = to; };

/* ---------- ความหมายตัวอักษรเดี่ยว ---------- */
function getCharInfo(ch) {
    if (typeof CHAR_DATA !== 'undefined' && CHAR_DATA[ch]) { const [py, mean, lv] = CHAR_DATA[ch]; return { py, mean, lv }; }
    const match = (ALL.length ? ALL : WORDS).find(w => w.zh === ch);
    if (match) return { py: match.py, mean: match.th, lv: match.lv };
    return null;
}
function renderCharDetail(ch) {
    selectedChar = ch;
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
    const sb = el('button', '✍ ดูลำดับการเขียน', 'v-stroke v-stroke-sm'); sb.type = 'button';
    sb.onclick = () => openStroke(ch);
    right.append(sb);
    card.append(right); body.append(card);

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
            item.onclick = () => {
                const i = FILTERED.indexOf(rw);
                if (i >= 0) openWordModal(i, ch);
                else { $('q').value = ''; setLevel(rw.lv, () => openWordModal(FILTERED.indexOf(rw), ch)); }
            };
            list.append(item);
        }
        body.append(list);
    }
}

/* ---------- หน้าต่างคำศัพท์ ---------- */
function openWordModal(idx, focusChar = null) {
    const w = FILTERED[idx];
    if (!w) return;
    modalIdx = idx;
    $('vmMeta').textContent = `${lvLabel(w.lv)} · คำที่ ${w.id}`;
    const wordEl = $('vmWord'); wordEl.replaceChildren();
    for (const ch of w.zh) {
        if (isHanzi(ch)) {
            const s = el('span', ch, 'zh-char'); s.title = `คลิกเพื่อดูความหมายของ "${ch}"`;
            s.onclick = () => renderCharDetail(ch); wordEl.append(s);
        } else wordEl.append(document.createTextNode(ch));
    }
    $('vmPy').textContent = w.py.split('|').join('  /  ');
    $('vmTh').textContent = w.th;
    $('vmEn').textContent = w.en !== w.th ? w.en : '';
    $('vmPos').textContent = w.pos || '';
    const chars = [...new Set([...w.zh].filter(isHanzi))];
    $('vmStroke').hidden = !chars.length;
    $('vmStroke').onclick = () => openStroke(w.zh);
    const charBox = $('vmCharBox');
    if (chars.length) {
        charBox.hidden = false;
        const tabs = $('vmCharTabs'); tabs.replaceChildren();
        for (const ch of chars) {
            const b = el('button', ch, 'zh'); b.type = 'button'; b.onclick = () => renderCharDetail(ch); tabs.append(b);
        }
        renderCharDetail(focusChar && chars.includes(focusChar) ? focusChar : chars[0]);
    } else charBox.hidden = true;
    $('vmPrev').disabled = idx <= 0;
    $('vmNext').disabled = idx >= FILTERED.length - 1;
    $('wordModal').hidden = false;
}
function closeWordModal() { $('wordModal').hidden = true; }
$('vmClose').onclick = closeWordModal;
$('wordModal').onclick = e => { if (e.target === $('wordModal')) closeWordModal(); };
$('vmPrev').onclick = () => { if (modalIdx > 0) openWordModal(modalIdx - 1); };
$('vmNext').onclick = () => { if (modalIdx < FILTERED.length - 1) openWordModal(modalIdx + 1); };

/* ---------- แอนิเมชันลำดับการเขียน (Hanzi Writer, ต้องต่ออินเทอร์เน็ต) ---------- */
let hwLoading = null, WRITERS = [], strokeText = '', playTok = 0, buildTok = 0;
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
function cssVar(n, d) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d; }
function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
function playOne(o) {
    if (o.err) return Promise.resolve();
    return Promise.race([new Promise(r => o.w.animateCharacter({ onComplete: r })), wait(20000)]);
}
async function playAll() {
    const t = ++playTok;
    for (const o of WRITERS) { if (t !== playTok) return; o.w.hideCharacter(); await playOne(o); await wait(250); }
}
function buildWriters() {
    const t = ++buildTok; playTok++;
    const box = $('swBox'); box.replaceChildren(); WRITERS = [];
    $('swMsg').textContent = 'กำลังโหลดข้อมูลการเขียน…';
    loadHW().then(() => {
        if (t !== buildTok) return;
        $('swMsg').textContent = '';
        const dark = document.documentElement.dataset.theme === 'dark';
        const speed = +$('swSpeed').value;
        for (const ch of [...strokeText].filter(isHanzi)) {
            const cell = el('div', '', 'sw-cell'), canvas = el('div', '', 'sw-canvas');
            cell.append(canvas, el('div', 'กดเพื่อเล่นซ้ำ', 'sw-tip')); box.append(cell);
            const o = { err: false };
            o.w = HanziWriter.create(canvas, ch, {
                width: 150, height: 150, padding: 8, showOutline: true, showCharacter: false,
                strokeColor: cssVar('--ink', '#222'), radicalColor: cssVar('--red', '#9b1c1c'),
                outlineColor: dark ? '#4a4238' : '#ddd', strokeAnimationSpeed: speed, delayBetweenStrokes: 250,
                onLoadCharDataError: () => { o.err = true; canvas.textContent = ch; canvas.classList.add('sw-fail'); $('swMsg').textContent = 'บางตัวอักษรไม่มีข้อมูลการเขียน'; }
            });
            cell.onclick = () => { playTok++; o.w.hideCharacter(); playOne(o); };
            WRITERS.push(o);
        }
        playAll();
    }).catch(() => { if (t === buildTok) $('swMsg').textContent = 'โหลดตัวแสดงลำดับการเขียนไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'; });
}
function openStroke(text) {
    if (![...text].some(isHanzi)) return;
    strokeText = text; $('swTitle').textContent = text; $('strokeModal').hidden = false; buildWriters();
}
function closeStroke() { buildTok++; playTok++; $('strokeModal').hidden = true; $('swBox').replaceChildren(); WRITERS = []; }
$('swClose').onclick = closeStroke;
$('strokeModal').onclick = e => { if (e.target === $('strokeModal')) closeStroke(); };
$('swReplay').onclick = () => { if (WRITERS.length) playAll(); };
$('swSpeed').onchange = buildWriters;

/* ---------- เหตุการณ์ทั่วไป ---------- */
document.addEventListener('keydown', e => {
    if (!$('strokeModal').hidden) { if (e.key === 'Escape') closeStroke(); return; }
    if ($('wordModal').hidden) return;
    if (e.key === 'Escape') closeWordModal();
    else if (e.key === 'ArrowLeft' && modalIdx > 0) openWordModal(modalIdx - 1);
    else if (e.key === 'ArrowRight' && modalIdx < FILTERED.length - 1) openWordModal(modalIdx + 1);
});
$('q').addEventListener('input', renderGrid);
$('showPy').addEventListener('change', renderGrid);
$('showTh').addEventListener('change', renderGrid);

let last = '4';
try { last = localStorage.getItem(LASTKEY) || '4'; } catch (e) { }
setLevel(LEVELS.some(l => l[0] === last) ? last : '4');

const T = document.documentElement;
try { if (localStorage.getItem('theme') === 'dark') T.dataset.theme = 'dark'; } catch (e) { }
$('theme').onclick = () => {
    const d = T.dataset.theme === 'dark';
    d ? delete T.dataset.theme : T.dataset.theme = 'dark';
    try { localStorage.setItem('theme', d ? 'light' : 'dark'); } catch (e) { }
};