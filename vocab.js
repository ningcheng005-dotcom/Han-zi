const LEVELS = [['2', 'HSK 2', 772], ['3', 'HSK 3', 973], ['4', 'HSK 4', 1000], ['5', 'HSK 5', 1071], ['6', 'HSK 6', 1140], ['7-9', 'HSK 7–9', 5636]];
        const LASTKEY = 'hsk3-last-level';
        const $ = id => document.getElementById(id);
        const isHanzi = ch => ch >= '\u4e00' && ch <= '\u9fff';
        const strip = s => s.normalize('NFD').replace(/[̀́̄̌]/g, '').normalize('NFC').toLowerCase();

        let LV = '4', WORDS = [], FILTERED = [], modalIdx = -1, selectedChar = null;

        function el(tag, text, cls) { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }

        function loadLevel(lv, done) {
            if (HSK_DATA[lv]) return done();
            const s = document.createElement('script'); s.src = 'data/words-' + lv + '.js';
            s.onload = done;
            s.onerror = () => { $('grid').replaceChildren(); $('vEmpty').hidden = false; $('vEmpty').textContent = 'โหลดไฟล์ data/words-' + lv + '.js ไม่ได้'; };
            document.head.append(s);
        }

        function setLevel(lv) {
            loadLevel(lv, () => {
                LV = lv;
                try { localStorage.setItem(LASTKEY, lv); } catch (e) { }
                WORDS = HSK_DATA[lv].map(r => ({ id: r[0], zh: r[1], py: r[2], pos: r[3], en: r[4], th: r[5] || r[4] }));
                document.querySelectorAll('#levels button').forEach(b => b.classList.toggle('on', b.dataset.lv === lv));
                renderGrid();
            });
        }

        for (const [k, label, n] of LEVELS) {
            const b = document.createElement('button');
            b.textContent = `${label} (${n})`;
            b.dataset.lv = k;
            b.onclick = () => setLevel(k);
            $('levels').append(b);
        }

        function renderGrid() {
            const q = $('q').value.trim();
            const qPlain = strip(q);
            const showPy = $('showPy').checked;
            const showTh = $('showTh').checked;

            FILTERED = !q ? WORDS : WORDS.filter(w =>
                w.zh.includes(q) ||
                strip(w.py).includes(qPlain) ||
                w.py.toLowerCase().includes(q.toLowerCase()) ||
                w.th.toLowerCase().includes(q.toLowerCase()) ||
                w.en.toLowerCase().includes(q.toLowerCase())
            );

            $('vCount').textContent = `${FILTERED.length} คำ`;
            $('vEmpty').hidden = FILTERED.length > 0;

            const frag = document.createDocumentFragment();
            FILTERED.forEach((w, idx) => {
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'v-item';
                card.append(el('div', w.zh, 'v-item-zh zh'));
                if (showPy) card.append(el('div', w.py.split('|')[0], 'v-item-py'));
                if (showTh) card.append(el('div', w.th, 'v-item-th'));
                card.onclick = () => openWordModal(idx);
                frag.append(card);
            });
            $('grid').replaceChildren(frag);
        }

        function getCharInfo(ch) {
            if (typeof CHAR_DATA !== 'undefined' && CHAR_DATA[ch]) {
                const [py, mean, lv] = CHAR_DATA[ch];
                return { py, mean, lv };
            }
            const match = WORDS.find(w => w.zh === ch);
            if (match) return { py: match.py, mean: match.th, lv: LV };
            return null;
        }

        function renderCharDetail(ch) {
            selectedChar = ch;
            $('vmCharTabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.textContent === ch));
            const body = $('vmCharBody');
            body.replaceChildren();
            const info = getCharInfo(ch);

            const card = el('div', '', 'cm-detail');
            card.append(el('div', ch, 'cm-big zh'));
            const right = el('div', '', 'cm-info');
            if (info) {
                right.append(el('div', info.py.split('|').join('  /  '), 'py'));
                right.append(el('div', info.mean, 'en'));
                if (info.lv) right.append(el('span', `คำเดี่ยวใน HSK ${info.lv}`, 'cm-badge'));
            } else {
                right.append(el('div', 'ไม่พบข้อมูลตัวอักษรนี้', 'hint'));
            }
            card.append(right);
            body.append(card);

            const lvLabel = LEVELS.find(l => l[0] === LV)[1];
            const related = WORDS.filter(w => w.zh.includes(ch) && w.zh !== ch).slice(0, 8);
            if (related.length) {
                body.append(el('div', `คำศัพท์ที่มี “${ch}” ใน ${lvLabel}`, 'cm-rel-title'));
                const list = el('div', '', 'cm-rel');
                for (const rw of related) {
                    const item = document.createElement('button');
                    item.type = 'button';
                    item.className = 'cm-rel-item';
                    const desc = el('div', '', 'cm-rel-desc');
                    desc.append(el('span', rw.py.split('|')[0], 'cm-rel-py'), document.createTextNode(rw.th));
                    item.append(el('span', rw.zh, 'cm-rel-zh zh'), desc);
                    item.onclick = () => {
                        const i = FILTERED.findIndex(x => x.id === rw.id);
                        if (i >= 0) openWordModal(i, ch);
                        else {
                            const j = WORDS.findIndex(x => x.id === rw.id);
                            if (j >= 0) {
                                $('q').value = '';
                                renderGrid();
                                openWordModal(j, ch);
                            }
                        }
                    };
                    list.append(item);
                }
                body.append(list);
            }
        }

        function openWordModal(idx, focusChar = null) {
            modalIdx = idx;
            const w = FILTERED[idx];
            if (!w) return;

            const lvNum = LEVELS.find(l => l[0] === LV)[1].slice(4);
            $('vmMeta').textContent = `HSK ${lvNum} · คำที่ ${w.id}`;

            const wordEl = $('vmWord');
            wordEl.replaceChildren();
            for (const ch of w.zh) {
                if (isHanzi(ch)) {
                    const s = el('span', ch, 'zh-char');
                    s.title = `คลิกเพื่อดูความหมายของ "${ch}"`;
                    s.onclick = () => renderCharDetail(ch);
                    wordEl.append(s);
                } else {
                    wordEl.append(document.createTextNode(ch));
                }
            }

            $('vmPy').textContent = w.py.split('|').join('  /  ');
            $('vmTh').textContent = w.th;
            $('vmEn').textContent = w.en !== w.th ? w.en : '';

            const chars = [...new Set([...w.zh].filter(isHanzi))];
            const charBox = $('vmCharBox');
            if (chars.length) {
                charBox.hidden = false;
                const tabs = $('vmCharTabs');
                tabs.replaceChildren();
                for (const ch of chars) {
                    const b = el('button', ch, 'zh');
                    b.type = 'button';
                    b.onclick = () => renderCharDetail(ch);
                    tabs.append(b);
                }
                const target = focusChar && chars.includes(focusChar) ? focusChar : chars[0];
                renderCharDetail(target);
            } else {
                charBox.hidden = true;
            }

            $('vmPrev').disabled = idx <= 0;
            $('vmNext').disabled = idx >= FILTERED.length - 1;
            $('wordModal').hidden = false;
        }

        function closeWordModal() { $('wordModal').hidden = true; }
        $('vmClose').onclick = closeWordModal;
        $('wordModal').onclick = e => { if (e.target === $('wordModal')) closeWordModal(); };
        $('vmPrev').onclick = () => { if (modalIdx > 0) openWordModal(modalIdx - 1); };
        $('vmNext').onclick = () => { if (modalIdx < FILTERED.length - 1) openWordModal(modalIdx + 1); };

        document.addEventListener('keydown', e => {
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