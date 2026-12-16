/**
 * tab-editor.js — Main editor UI for MusiHacks tablature.
 *
 * Mounts toolbar, duration/technique bars, SVG tab view,
 * handles keyboard shortcuts and mouse clicks.
 *
 * Usage: TabEditor.mount(el, { tab, storage })
 */
const TabEditor = (() => {
    'use strict';

    // ── State ──────────────────────────────────────────────────
    let rootEl = null;
    let state  = null;
    let cursor = { measure: 0, beat: 0, string: 1 };
    let currentDur = 4;        // default duration for new beats
    let isPlaying = false;
    let storage = null;
    let _onBack = null;
    let _digitTimer = null;
    let _firstDigit = null;
    const DIGIT_TIMEOUT = 600; // ms for two-digit fret entry

    // ── Mount ──────────────────────────────────────────────────

    function mount(el, opts = {}) {
        rootEl = el;
        storage = opts.storage || null;
        _onBack = opts.onBack || null;

        const tab = opts.tab || TabModel.createTab();
        state = TabModel.createState(tab);

        state.onChange(() => renderAll());
        buildUI();
        renderAll();

        // Keyboard handler
        rootEl.setAttribute('tabindex', '0');
        rootEl.addEventListener('keydown', handleKey);
        rootEl.focus();

        // Hide help if loading a tab that already has notes
        const hasNotes = tab.measures.some(m => m.beats.some(b => b.notes && b.notes.length > 0));
        if (hasNotes) hideHelp();

        // Scroll into view
        rootEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function unmount() {
        if (rootEl) {
            rootEl.removeEventListener('keydown', handleKey);
            rootEl.innerHTML = '';
        }
        state = null;
        rootEl = null;
    }

    // ── Build UI skeleton ──────────────────────────────────────

    function buildUI() {
        rootEl.innerHTML = '';
        rootEl.className = 'tab-editor';

        // Toolbar
        const toolbar = document.createElement('div');
        toolbar.className = 'tab-toolbar';
        toolbar.innerHTML = `
            <div class="tab-toolbar-left">
                <button class="tab-btn tab-btn-back" title="Volver a la lista">← Lista</button>
                <button class="tab-btn tab-btn-play" title="Tocar (Espacio)">▶ Tocar</button>
                <button class="tab-btn tab-btn-stop" title="Detener" style="display:none">■ Stop</button>
                <label class="tab-toolbar-item tab-loop-label">
                    <input type="checkbox" class="tab-loop-cb">
                    <span>↻ Loop</span>
                </label>
                <label class="tab-toolbar-item">
                    <span>Compás</span>
                    <select class="tab-select tab-meter">
                        <option value="4/4">4/4</option>
                        <option value="3/4">3/4</option>
                        <option value="2/4">2/4</option>
                        <option value="6/8">6/8</option>
                        <option value="12/8">12/8</option>
                    </select>
                </label>
                <label class="tab-toolbar-item">
                    <span>BPM</span>
                    <input type="number" class="tab-input tab-bpm" min="30" max="260" value="120" style="width:52px">
                </label>
                <label class="tab-toolbar-item tab-metronome-label">
                    <input type="checkbox" class="tab-metronome-cb">
                    <span>Metrónomo</span>
                </label>
            </div>
            <div class="tab-toolbar-right">
                <button class="tab-btn tab-btn-export" title="Exportar">Exportar ▾</button>
                <button class="tab-btn tab-btn-save" title="Guardar (Ctrl+S)">Guardar</button>
            </div>
        `;
        rootEl.appendChild(toolbar);

        // Name input
        const nameRow = document.createElement('div');
        nameRow.className = 'tab-name-row';
        nameRow.innerHTML = `<input class="tab-name-input" type="text" value="" placeholder="Nombre del tab..." maxlength="120">`;
        rootEl.appendChild(nameRow);

        // Duration bar
        const durBar = document.createElement('div');
        durBar.className = 'tab-dur-bar';
        const durations = [
            { dur: 1, label: '𝅝', title: 'Redonda (Alt+1)' },
            { dur: 2, label: '𝅗𝅥', title: 'Blanca (Alt+2)' },
            { dur: 4, label: '♩', title: 'Negra (Alt+3)' },
            { dur: 8, label: '♪', title: 'Corchea (Alt+4)' },
            { dur: 16, label: '𝅘𝅥𝅯', title: 'Semicorchea (Alt+5)' },
            { dur: 32, label: '𝅘𝅥𝅰', title: 'Fusa (Alt+6)' },
            { dur: 64, label: '𝅘𝅥𝅱', title: 'Semifusa (Alt+7)' },
        ];
        for (const d of durations) {
            const btn = document.createElement('button');
            btn.className = 'tab-dur-btn' + (d.dur === currentDur ? ' active' : '');
            btn.dataset.dur = d.dur;
            btn.title = d.title;
            btn.innerHTML = `<span class="tab-dur-symbol">${d.label}</span>`;
            btn.addEventListener('click', () => selectDuration(d.dur));
            durBar.appendChild(btn);
        }
        // Dot, triplet, rest
        const modifiers = [
            { key: 'dot', label: '.', title: 'Puntillo (.)' },
            { key: 'triplet', label: 'T', title: 'Tresillo (T)' },
            { key: 'rest', label: 'R', title: 'Silencio (R)' },
        ];
        for (const m of modifiers) {
            const btn = document.createElement('button');
            btn.className = 'tab-dur-btn tab-mod-btn';
            btn.dataset.mod = m.key;
            btn.title = m.title;
            btn.textContent = m.label;
            btn.addEventListener('click', () => handleModifier(m.key));
            durBar.appendChild(btn);
        }
        rootEl.appendChild(durBar);

        // Technique bar
        const techBar = document.createElement('div');
        techBar.className = 'tab-tech-bar';
        const techniques = [
            { key: 'slide-up', label: '/', title: 'Slide arriba (/)' },
            { key: 'slide-down', label: '\\', title: 'Slide abajo (y / \\)' },
            { key: 'hammer', label: 'H', title: 'Hammer-on (H)' },
            { key: 'pull', label: 'P', title: 'Pull-off (P)' },
            { key: 'bend', label: 'B', title: 'Bend (B)' },
            { key: 'vibrato', label: 'V', title: 'Vibrato (V)' },
            { key: 'tie', label: 'L', title: 'Ligadura (L)' },
            { key: 'dead', label: 'X', title: 'Nota muerta (X)' },
        ];
        for (const t of techniques) {
            const btn = document.createElement('button');
            btn.className = 'tab-tech-btn';
            btn.dataset.tech = t.key;
            btn.title = t.title;
            btn.textContent = t.label;
            btn.addEventListener('click', () => applyTechnique(t.key));
            techBar.appendChild(btn);
        }
        // Chord button (visible for discoverability)
        const sep1 = document.createElement('span');
        sep1.className = 'tab-tech-sep';
        sep1.textContent = '|';
        techBar.appendChild(sep1);
        const chordBtn = document.createElement('button');
        chordBtn.className = 'tab-tech-btn tab-chord-btn';
        chordBtn.title = 'Agregar acorde al compás (C)';
        chordBtn.textContent = '🎵 Acorde';
        chordBtn.addEventListener('click', openChordPicker);
        techBar.appendChild(chordBtn);

        // Harmonize button (requinto integration)
        if (typeof ChordShapes !== 'undefined') {
            const harmBtn = document.createElement('button');
            harmBtn.className = 'tab-tech-btn tab-harmonize-btn';
            harmBtn.title = 'Harmonizar melodía en 3ras/6tas (requinto)';
            harmBtn.textContent = '♬ 3ras/6tas';
            harmBtn.addEventListener('click', harmonizeMelody);
            techBar.appendChild(harmBtn);
        }
        rootEl.appendChild(techBar);

        // SVG container
        const svgContainer = document.createElement('div');
        svgContainer.className = 'tab-svg-container';
        svgContainer.addEventListener('click', handleSvgClick);
        rootEl.appendChild(svgContainer);

        // Help panel (visible until user enters a note)
        const helpPanel = document.createElement('div');
        helpPanel.className = 'tab-help-panel';
        helpPanel.id = 'tab-help-panel';
        helpPanel.innerHTML = `
            <div class="tab-help-title">Como usar el editor</div>
            <div class="tab-help-grid">
                <div class="tab-help-item"><kbd>0-9</kbd> Escribir nota (traste)</div>
                <div class="tab-help-item"><kbd>Flechas</kbd> Mover cursor</div>
                <div class="tab-help-item"><kbd>Enter</kbd> Siguiente beat / nuevo</div>
                <div class="tab-help-item"><kbd>C</kbd> Agregar acorde al compas</div>
                <div class="tab-help-item"><kbd>H P B V</kbd> Tecnicas (hammer, pull, bend, vibrato)</div>
                <div class="tab-help-item"><kbd>/ \\</kbd> Slide arriba / abajo</div>
                <div class="tab-help-item"><kbd>Espacio</kbd> Tocar / Parar</div>
                <div class="tab-help-item"><kbd>Ctrl+S</kbd> Guardar</div>
            </div>
            <div class="tab-help-hint">Haz click en la tablatura y escribe numeros para agregar notas</div>
        `;
        rootEl.appendChild(helpPanel);

        // Status bar
        const statusBar = document.createElement('div');
        statusBar.className = 'tab-status-bar';
        rootEl.appendChild(statusBar);

        // Mobile number pad (hidden on desktop)
        const numPad = document.createElement('div');
        numPad.className = 'tab-numpad';
        for (let i = 0; i <= 9; i++) {
            const btn = document.createElement('button');
            btn.className = 'tab-numpad-btn';
            btn.textContent = String(i);
            btn.addEventListener('click', () => enterFretDigit(i));
            numPad.appendChild(btn);
        }
        // Extra buttons for mobile
        const delBtn = document.createElement('button');
        delBtn.className = 'tab-numpad-btn tab-numpad-del';
        delBtn.textContent = '⌫';
        delBtn.addEventListener('click', () => deleteAtCursor());
        numPad.appendChild(delBtn);
        rootEl.appendChild(numPad);

        // Wire toolbar events
        toolbar.querySelector('.tab-btn-back').addEventListener('click', () => {
            if (_onBack) _onBack();
        });
        toolbar.querySelector('.tab-btn-play').addEventListener('click', togglePlay);
        toolbar.querySelector('.tab-btn-stop').addEventListener('click', stopPlayback);
        toolbar.querySelector('.tab-meter').addEventListener('change', (e) => {
            state.setMeta('meter', e.target.value);
        });
        toolbar.querySelector('.tab-bpm').addEventListener('change', (e) => {
            state.setMeta('bpm', Math.max(30, Math.min(260, parseInt(e.target.value) || 120)));
        });
        toolbar.querySelector('.tab-btn-save').addEventListener('click', saveTab);
        toolbar.querySelector('.tab-btn-export').addEventListener('click', showExportMenu);
        nameRow.querySelector('.tab-name-input').addEventListener('change', (e) => {
            state.setMeta('name', e.target.value);
        });
    }

    // ── Render ─────────────────────────────────────────────────

    function renderAll() {
        if (!rootEl || !state) return;
        const tab = state.getTab();

        // Update toolbar values
        const meterSel = rootEl.querySelector('.tab-meter');
        if (meterSel) meterSel.value = tab.meter;
        const bpmInput = rootEl.querySelector('.tab-bpm');
        if (bpmInput && document.activeElement !== bpmInput) bpmInput.value = tab.bpm;
        const nameInput = rootEl.querySelector('.tab-name-input');
        if (nameInput && document.activeElement !== nameInput) nameInput.value = tab.name;

        // Clamp cursor
        clampCursor();

        // Update duration bar active state
        const beat = tab.measures[cursor.measure]?.beats[cursor.beat];
        if (beat) {
            currentDur = beat.dur;
            rootEl.querySelectorAll('.tab-dur-btn').forEach(btn => {
                btn.classList.toggle('active', parseInt(btn.dataset.dur) === currentDur);
            });
        }

        // Render SVG
        const container = rootEl.querySelector('.tab-svg-container');
        if (container) {
            const maxWidth = container.clientWidth || 800;
            const svg = TabRender.render(tab, cursor, { maxWidth, playing: isPlaying });
            container.innerHTML = '';
            container.appendChild(svg);
        }

        // Status bar
        const statusBar = rootEl.querySelector('.tab-status-bar');
        if (statusBar) {
            const measure = tab.measures[cursor.measure];
            const status = TabModel.measureStatus(tab, measure);
            const used = TabModel.measureUsedTicks(measure);
            const cap = TabModel.measureCapacity(tab, measure);
            const pct = Math.round(used / cap * 100);
            statusBar.innerHTML = `
                <span>Compás ${cursor.measure + 1}/${tab.measures.length}</span>
                <span>Beat ${cursor.beat + 1}/${measure.beats.length}</span>
                <span>Cuerda ${cursor.string}</span>
                <span class="tab-status-fill ${status}">${pct}%${status === 'over' ? ' ⚠ desborda' : status === 'short' ? ' incompleto' : ' ✓'}</span>
            `;
        }
    }

    // ── Cursor ─────────────────────────────────────────────────

    function clampCursor() {
        const tab = state.getTab();
        cursor.measure = Math.max(0, Math.min(cursor.measure, tab.measures.length - 1));
        const measure = tab.measures[cursor.measure];
        cursor.beat = Math.max(0, Math.min(cursor.beat, measure.beats.length - 1));
        cursor.string = Math.max(1, Math.min(cursor.string, 6));
    }

    function moveCursor(dm, db, ds) {
        const tab = state.getTab();
        cursor.string += ds;
        if (cursor.string < 1) cursor.string = 1;
        if (cursor.string > 6) cursor.string = 6;

        cursor.beat += db;
        const measure = tab.measures[cursor.measure];

        if (cursor.beat >= measure.beats.length) {
            // Move to next measure
            if (cursor.measure < tab.measures.length - 1) {
                cursor.measure++;
                cursor.beat = 0;
            } else {
                cursor.beat = measure.beats.length - 1;
            }
        }
        if (cursor.beat < 0) {
            if (cursor.measure > 0) {
                cursor.measure--;
                cursor.beat = tab.measures[cursor.measure].beats.length - 1;
            } else {
                cursor.beat = 0;
            }
        }

        cursor.measure += dm;
        clampCursor();
        renderAll();
    }

    // ── Fret entry (two-digit support) ─────────────────────────

    function enterFretDigit(digit) {
        if (_firstDigit !== null) {
            clearTimeout(_digitTimer);
            const fret = _firstDigit * 10 + digit;
            _firstDigit = null;
            if (fret >= 0 && fret <= 24) {
                placeFret(fret);
            }
        } else if (digit >= 1 && digit <= 2) {
            // Could be start of two-digit (10-24)
            _firstDigit = digit;
            _digitTimer = setTimeout(() => {
                // Single digit
                placeFret(_firstDigit);
                _firstDigit = null;
            }, DIGIT_TIMEOUT);
        } else {
            placeFret(digit);
        }
    }

    function placeFret(fret) {
        const tab = state.getTab();
        const measure = tab.measures[cursor.measure];
        const beat = measure.beats[cursor.beat];

        // If beat is a rest, make it a note beat
        state.setNote(cursor.measure, cursor.beat, cursor.string, fret);

        // Hide help panel after first note
        hideHelp();
    }

    function hideHelp() {
        const help = rootEl?.querySelector('#tab-help-panel');
        if (help) help.style.display = 'none';
    }

    // ── Duration ───────────────────────────────────────────────

    function selectDuration(dur) {
        currentDur = dur;
        state.setDuration(cursor.measure, cursor.beat, dur);
        rootEl?.focus();
    }

    function handleModifier(key) {
        switch (key) {
            case 'dot':
                state.toggleDotted(cursor.measure, cursor.beat);
                break;
            case 'triplet':
                state.toggleTuplet(cursor.measure, cursor.beat);
                break;
            case 'rest':
                state.toggleRest(cursor.measure, cursor.beat);
                break;
        }
        rootEl?.focus();
    }

    // ── Techniques ─────────────────────────────────────────────

    function applyTechnique(key) {
        const beat = state.getTab().measures[cursor.measure]?.beats[cursor.beat];
        if (!beat) return;
        const note = beat.notes.find(n => n.string === cursor.string);
        if (!note && key !== 'dead') return;

        switch (key) {
            case 'slide-up':
                state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                    'slide', note?.slide === 'up' ? null : 'up');
                break;
            case 'slide-down':
                state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                    'slide', note?.slide === 'down' ? null : 'down');
                break;
            case 'hammer':
                state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                    'legato', note?.legato === 'hammer' ? null : 'hammer');
                break;
            case 'pull':
                state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                    'legato', note?.legato === 'pull' ? null : 'pull');
                break;
            case 'bend': {
                const semitones = [null, 0.5, 1, 1.5, 2];
                const current = note?.bend?.semitones || 0;
                const idx = semitones.indexOf(current);
                const next = semitones[(idx + 1) % semitones.length];
                state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                    'bend', next ? { semitones: next } : null);
                break;
            }
            case 'bend-release': {
                // Shift+B: toggle release on existing bend
                if (note?.bend) {
                    state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                        'bend', { semitones: note.bend.semitones, release: !note.bend.release });
                } else {
                    // No bend yet, add bend with release
                    state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                        'bend', { semitones: 1, release: true });
                }
                break;
            }
            case 'vibrato':
                state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                    'vibrato', note?.vibrato === 'slight' ? 'wide' : note?.vibrato === 'wide' ? null : 'slight');
                break;
            case 'vibrato-wide':
                // Shift+V: go directly to wide
                state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                    'vibrato', note?.vibrato === 'wide' ? null : 'wide');
                break;
            case 'tie':
                state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                    'tie', !note?.tie);
                break;
            case 'dead':
                if (note) {
                    state.setTechnique(cursor.measure, cursor.beat, cursor.string,
                        'dead', !note.dead);
                } else {
                    state.setNote(cursor.measure, cursor.beat, cursor.string, 0, { dead: true });
                }
                break;
        }
        rootEl?.focus();
    }

    // ── Delete ─────────────────────────────────────────────────

    function deleteAtCursor() {
        const beat = state.getTab().measures[cursor.measure]?.beats[cursor.beat];
        if (!beat) return;
        const note = beat.notes.find(n => n.string === cursor.string);
        if (note) {
            state.removeNote(cursor.measure, cursor.beat, cursor.string);
        } else {
            state.deleteBeat(cursor.measure, cursor.beat);
        }
    }

    // ── Keyboard handler ───────────────────────────────────────

    function handleKey(e) {
        if (!state) return;

        // Don't intercept if typing in an input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

        const key = e.key;

        // Ctrl shortcuts
        if (e.ctrlKey || e.metaKey) {
            switch (key.toLowerCase()) {
                case 'z': e.preventDefault(); state.undo(); return;
                case 'y': e.preventDefault(); state.redo(); return;
                case 's': e.preventDefault(); saveTab(); return;
            }
            return;
        }

        // Alt + number → duration
        if (e.altKey && key >= '1' && key <= '7') {
            e.preventDefault();
            const durs = [1, 2, 4, 8, 16, 32, 64];
            selectDuration(durs[parseInt(key) - 1]);
            return;
        }

        // Number keys → fret
        if (!e.altKey && !e.ctrlKey && key >= '0' && key <= '9') {
            e.preventDefault();
            enterFretDigit(parseInt(key));
            return;
        }

        switch (key) {
            case 'ArrowUp':
                e.preventDefault();
                moveCursor(0, 0, -1);
                break;
            case 'ArrowDown':
                e.preventDefault();
                moveCursor(0, 0, 1);
                break;
            case 'ArrowLeft':
                e.preventDefault();
                moveCursor(0, -1, 0);
                break;
            case 'ArrowRight':
            case 'Enter':
                e.preventDefault();
                // If at end of measure beats, insert new beat
                {
                    const tab = state.getTab();
                    const measure = tab.measures[cursor.measure];
                    if (cursor.beat >= measure.beats.length - 1) {
                        const status = TabModel.measureStatus(tab, measure);
                        if (status === 'short' || status === 'complete') {
                            if (status === 'short') {
                                // Insert a new beat in this measure
                                const newIdx = state.insertBeat(cursor.measure, cursor.beat, currentDur);
                                cursor.beat = newIdx;
                                renderAll();
                            } else {
                                // Measure full → move to next or create
                                if (cursor.measure >= tab.measures.length - 1) {
                                    state.addMeasure(cursor.measure);
                                }
                                cursor.measure++;
                                cursor.beat = 0;
                                renderAll();
                            }
                        } else {
                            moveCursor(0, 1, 0);
                        }
                    } else {
                        moveCursor(0, 1, 0);
                    }
                }
                break;

            case '+':
            case '=':
                e.preventDefault();
                state.adjustDuration(cursor.measure, cursor.beat, -1); // shorter dur = higher number
                break;
            case '-':
                e.preventDefault();
                state.adjustDuration(cursor.measure, cursor.beat, 1);
                break;

            case '.':
                e.preventDefault();
                state.toggleDotted(cursor.measure, cursor.beat);
                break;

            case 't':
            case 'T':
                e.preventDefault();
                state.toggleTuplet(cursor.measure, cursor.beat);
                break;

            case 'r':
            case 'R':
                e.preventDefault();
                state.toggleRest(cursor.measure, cursor.beat);
                break;

            case '/':
                e.preventDefault();
                applyTechnique('slide-up');
                break;

            case 'y':
            case 'Y':
            case '\\':
                e.preventDefault();
                applyTechnique('slide-down');
                break;

            case 'h':
            case 'H':
                e.preventDefault();
                applyTechnique('hammer');
                break;

            case 'p':
            case 'P':
                e.preventDefault();
                applyTechnique('pull');
                break;

            case 'b':
            case 'B':
                e.preventDefault();
                if (e.shiftKey) {
                    applyTechnique('bend-release');
                } else {
                    applyTechnique('bend');
                }
                break;

            case 'v':
            case 'V':
                e.preventDefault();
                if (e.shiftKey) {
                    applyTechnique('vibrato-wide');
                } else {
                    applyTechnique('vibrato');
                }
                break;

            case 'l':
            case 'L':
                e.preventDefault();
                applyTechnique('tie');
                break;

            case 'x':
            case 'X':
                e.preventDefault();
                applyTechnique('dead');
                break;

            case 'c':
            case 'C':
                e.preventDefault();
                openChordPicker();
                break;

            case ' ':
                e.preventDefault();
                togglePlay();
                break;

            case 'Delete':
            case 'Backspace':
                e.preventDefault();
                deleteAtCursor();
                break;
        }
    }

    // ── SVG click handler ──────────────────────────────────────

    function handleSvgClick(e) {
        // Always restore focus when clicking on the SVG area
        rootEl?.focus();

        const hit = TabRender.hitTest(e);
        if (hit) {
            cursor.measure = hit.measure;
            cursor.beat = hit.beat;
            cursor.string = hit.string;
            renderAll();
        }
    }

    // ── Chord picker ───────────────────────────────────────────

    function openChordPicker() {
        if (typeof ChordShapes === 'undefined' || !ChordShapes.openPicker) return;
        const tab = state.getTab();
        const measure = tab.measures[cursor.measure];
        const existingChord = measure.chords?.[0]?.chord || '';

        ChordShapes.openPicker(existingChord || 'Am', {
            onSelect: (voicing) => {
                const chordName = voicing.chord || voicing.name || existingChord;
                state.setChord(cursor.measure, chordName, voicing.id, voicing.octave || 0);
                rootEl?.focus();
            },
        });
    }

    // ── Harmonize melody (requinto in tab editor) ────────────

    function harmonizeMelody() {
        if (typeof ChordShapes === 'undefined') return;
        const tab = state.getTab();

        // Collect melody notes and chords from all measures
        const melBars = [];
        const progBars = [];

        for (const measure of tab.measures) {
            const bar = [];
            for (const beat of measure.beats) {
                if (beat.rest || beat.notes.length === 0) continue;
                // Take the highest pitched note as melody
                const sorted = [...beat.notes].sort((a, b) => a.string - b.string);
                const melNote = sorted[0]; // string 1 = highest
                bar.push({ type: 'note', s: melNote.string, f: melNote.fret });
            }
            melBars.push(bar);

            // Chords for this measure
            const chords = (measure.chords || []).map(c => c.chord);
            progBars.push(chords.length ? chords : []);
        }

        if (melBars.every(b => b.length === 0)) {
            showMessage('Escribe la melodía primero');
            return;
        }

        // Check we have chords
        const hasChords = progBars.some(b => b.length > 0);
        if (!hasChords) {
            showMessage('Agrega acordes (tecla C) para harmonizar');
            return;
        }

        // Harmonize using ChordShapes
        const result = ChordShapes.harmonizeMelody(melBars, progBars, { mode: 'auto' });

        // Apply harmony notes to the tab
        let noteIdx = 0;
        for (let mi = 0; mi < tab.measures.length; mi++) {
            const measure = tab.measures[mi];
            for (let bi = 0; bi < measure.beats.length; bi++) {
                const beat = measure.beats[bi];
                if (beat.rest || beat.notes.length === 0) continue;

                // Find the matching harmonized note
                const n = result.notes[noteIdx];
                if (n && n.h) {
                    // Add harmony note if not already there
                    const existing = beat.notes.find(note => note.string === n.h.s);
                    if (!existing) {
                        state.setNote(mi, bi, n.h.s, n.h.f);
                    }
                }
                noteIdx++;
            }
        }

        showMessage('Harmonizado ✓ (3ras/6tas)');
        rootEl?.focus();
    }

    // ── Playback ───────────────────────────────────────────────

    function togglePlay() {
        if (isPlaying) {
            stopPlayback();
        } else {
            startPlayback();
        }
    }

    function startPlayback() {
        if (!state || isPlaying) return;
        isPlaying = true;
        updatePlayButtons();

        if (typeof TabPlayer !== 'undefined') {
            const tab = state.getTab();
            const metroCb = rootEl?.querySelector('.tab-metronome-cb')?.checked || false;
            const loopCb = rootEl?.querySelector('.tab-loop-cb')?.checked || false;
            TabPlayer.play(tab, cursor.measure, {
                metronome: metroCb,
                loop: loopCb,
                onBeat: (m, b) => {
                    cursor.measure = m;
                    cursor.beat = b;
                    renderAll();
                },
                onStop: () => {
                    isPlaying = false;
                    updatePlayButtons();
                    renderAll();
                },
            });
        }
        renderAll();
    }

    function stopPlayback() {
        isPlaying = false;
        updatePlayButtons();
        if (typeof TabPlayer !== 'undefined') TabPlayer.stop();
        renderAll();
    }

    function updatePlayButtons() {
        const playBtn = rootEl?.querySelector('.tab-btn-play');
        const stopBtn = rootEl?.querySelector('.tab-btn-stop');
        if (playBtn) playBtn.style.display = isPlaying ? 'none' : '';
        if (stopBtn) stopBtn.style.display = isPlaying ? '' : 'none';
    }

    // ── Save ───────────────────────────────────────────────────

    async function saveTab() {
        if (!state) return;
        const tab = state.getTab();
        tab.updatedAt = new Date().toISOString();

        // Try API storage first
        if (storage && storage.save) {
            try {
                await storage.save(tab);
                showMessage('Guardada ✓');
            } catch (err) {
                // Fallback to localStorage
                localStorage.setItem('musihacks_tab_' + tab.id, JSON.stringify(tab));
                showMessage('Guardada localmente');
            }
        } else {
            localStorage.setItem('musihacks_tab_' + tab.id, JSON.stringify(tab));
            showMessage('Guardada ✓');
        }
    }

    function showMessage(msg) {
        const statusBar = rootEl?.querySelector('.tab-status-bar');
        if (!statusBar) return;
        const msgEl = document.createElement('span');
        msgEl.className = 'tab-save-msg';
        msgEl.textContent = msg;
        statusBar.appendChild(msgEl);
        setTimeout(() => msgEl.remove(), 2000);
    }

    // ── Export menu ────────────────────────────────────────────

    function showExportMenu() {
        const btn = rootEl?.querySelector('.tab-btn-export');
        if (!btn) return;

        // Remove existing menu
        const existing = rootEl.querySelector('.tab-export-menu');
        if (existing) { existing.remove(); return; }

        const menu = document.createElement('div');
        menu.className = 'tab-export-menu';
        menu.innerHTML = `
            <button class="tab-export-option" data-format="ascii">ASCII Tab</button>
            <button class="tab-export-option" data-format="png">Imagen PNG</button>
        `;
        menu.addEventListener('click', (e) => {
            const format = e.target.dataset.format;
            if (!format) return;
            menu.remove();
            if (typeof TabExport !== 'undefined') {
                if (format === 'ascii') TabExport.downloadAscii(state.getTab());
                if (format === 'png') TabExport.downloadPng(rootEl.querySelector('.tab-svg'));
            }
        });

        btn.parentElement.style.position = 'relative';
        btn.parentElement.appendChild(menu);

        // Close on outside click
        setTimeout(() => {
            document.addEventListener('click', function closer(ev) {
                if (!menu.contains(ev.target) && ev.target !== btn) {
                    menu.remove();
                    document.removeEventListener('click', closer);
                }
            });
        }, 10);
    }

    // ── Public API ─────────────────────────────────────────────

    return {
        mount,
        unmount,
        getState: () => state,
        getCursor: () => ({ ...cursor }),
    };
})();

if (typeof window !== 'undefined') window.TabEditor = TabEditor;
