/**
 * Guitar module: voicing explorer, DannyLux progressions, song maps, lessons.
 * SVG fretboard renderer, dashboard, and progress tracking.
 */
const Guitar = (() => {
    'use strict';

    const STORAGE_KEY = 'musihacks_guitar_progress';
    let currentKey = 'D';
    let container = null;
    let currentView = 'dashboard'; // dashboard, explorer, dannylux, songs, lessons, lesson, formas

    // ============================================================
    // SVG FRETBOARD RENDERER
    // ============================================================

    function renderFretboard(parent, frets, options = {}) {
        const {
            mini = false,
            degrees = [],
            label = '',
            family = '',
        } = options;

        const w = mini ? 100 : 160;
        const h = mini ? 90 : 140;
        const padL = mini ? 22 : 32;
        const padR = mini ? 8 : 12;
        const padT = mini ? 12 : 20;
        const padB = mini ? 8 : 14;
        const strSpacing = (h - padT - padB) / 5;
        const numFrets = 4;
        const fretSpacing = (w - padL - padR) / numFrets;
        const dotR = mini ? 6 : 9;
        const fontSize = mini ? '8px' : '11px';
        const labelFontSize = mini ? '7px' : '9px';

        // Find min fret for display window
        const sounding = frets.filter(f => f !== null && f !== undefined);
        if (sounding.length === 0) return;
        const minFret = Math.max(1, Math.min(...sounding));
        const maxFret = Math.max(...sounding);
        const startFret = Math.max(1, minFret - 1);

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        svg.setAttribute('width', w);
        svg.setAttribute('height', h);
        svg.classList.add('guitar-fretboard');
        if (mini) svg.classList.add('guitar-fretboard--mini');

        // Fret number label
        const fretLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        fretLabel.setAttribute('x', padL + fretSpacing / 2);
        fretLabel.setAttribute('y', padT - 4);
        fretLabel.setAttribute('text-anchor', 'middle');
        fretLabel.setAttribute('font-size', labelFontSize);
        fretLabel.setAttribute('fill', '#8b949e');
        fretLabel.textContent = startFret + 'fr';
        svg.appendChild(fretLabel);

        // Draw fret lines (vertical)
        for (let i = 0; i <= numFrets; i++) {
            const x = padL + i * fretSpacing;
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', x);
            line.setAttribute('y1', padT);
            line.setAttribute('x2', x);
            line.setAttribute('y2', h - padB);
            line.setAttribute('class', i === 0 ? 'fret-nut' : 'fret-line');
            svg.appendChild(line);
        }

        // Draw strings (horizontal)
        for (let s = 0; s < 6; s++) {
            const y = padT + s * strSpacing;
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', padL);
            line.setAttribute('y1', y);
            line.setAttribute('x2', w - padR);
            line.setAttribute('y2', y);
            line.setAttribute('class', 'string-line');
            svg.appendChild(line);
        }

        // Draw dots and mute markers
        for (let s = 0; s < 6; s++) {
            const y = padT + s * strSpacing;
            const fret = frets[s];

            if (fret === null || fret === undefined) {
                // Muted string — draw X
                const x = padL - (mini ? 10 : 16);
                const xMark = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                xMark.setAttribute('x', x);
                xMark.setAttribute('y', y + 4);
                xMark.setAttribute('text-anchor', 'middle');
                xMark.setAttribute('font-size', fontSize);
                xMark.setAttribute('class', 'muted-x');
                xMark.textContent = 'x';
                svg.appendChild(xMark);
            } else {
                const fretPos = fret - startFret;
                if (fretPos >= 0 && fretPos <= numFrets) {
                    const x = padL + (fretPos + 0.5) * fretSpacing;
                    // Dot
                    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                    circle.setAttribute('cx', x);
                    circle.setAttribute('cy', y);
                    circle.setAttribute('r', dotR);
                    const isRoot = degrees[s] === 'R' ||
                        (degrees.length > 0 && s === frets.indexOf(fret) && degrees[frets.indexOf(fret)] === 'R');
                    circle.setAttribute('class', isRoot ? 'dot-root' : 'dot-note');
                    svg.appendChild(circle);

                    // Degree label
                    if (degrees && degrees[s]) {
                        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                        text.setAttribute('x', x);
                        text.setAttribute('y', y + (mini ? 3 : 4));
                        text.setAttribute('text-anchor', 'middle');
                        text.setAttribute('font-size', labelFontSize);
                        text.setAttribute('class', 'dot-label');
                        text.textContent = degrees[s];
                        svg.appendChild(text);
                    }
                }
            }
        }

        parent.appendChild(svg);
        return svg;
    }


    // ============================================================
    // DASHBOARD
    // ============================================================

    function renderDashboard() {
        currentView = 'dashboard';
        if (!container) container = document.getElementById('guitar-content');
        if (!container) return;

        const progress = getProgress();
        const completedCount = progress.length;

        container.innerHTML = `
            <h2>Guitarra - Voicings Movibles</h2>
            <p class="tool-desc">Formas trasladables estilo corridos tumbados / regional mexicano. Sin cuerdas al aire, sin capo.</p>

            <div class="guitar-nav-grid">
                <button class="guitar-nav-card guitar-nav-card--explorer" data-view="explorer">
                    <span class="guitar-nav-icon">&#128270;</span>
                    <div>
                        <strong>Explorador de Voicings</strong>
                        <small>Busca formas por ra&iacute;z, calidad y familia</small>
                    </div>
                </button>
                <button class="guitar-nav-card guitar-nav-card--dannylux" data-view="dannylux">
                    <span class="guitar-nav-icon">&#127928;</span>
                    <div>
                        <strong>Estilo DannyLux</strong>
                        <small>Progresiones de corridos tumbados sad</small>
                    </div>
                </button>
                <button class="guitar-nav-card guitar-nav-card--songs" data-view="songs">
                    <span class="guitar-nav-icon">&#127925;</span>
                    <div>
                        <strong>Mapas de Canciones</strong>
                        <small>Voicings exactos por secci&oacute;n</small>
                    </div>
                </button>
                <button class="guitar-nav-card guitar-nav-card--formas" data-view="formas">
                    <span class="guitar-nav-icon">&#127929;</span>
                    <div>
                        <strong>Formas Predeterminadas</strong>
                        <small>Acordes por estilo musical</small>
                    </div>
                </button>
                <button class="guitar-nav-card guitar-nav-card--lessons" data-view="lessons">
                    <span class="guitar-nav-icon">&#128218;</span>
                    <div>
                        <strong>Lecciones (${completedCount}/8)</strong>
                        <small>Ruta de aprendizaje para guitarra</small>
                    </div>
                </button>
                <button class="guitar-nav-card guitar-nav-card--requinto" data-view="requinto">
                    <span class="guitar-nav-icon">&#127925;</span>
                    <div>
                        <strong>Requinto</strong>
                        <small>Melod&iacute;a &rarr; 3ras/6tas paralelas</small>
                    </div>
                </button>
                <button class="guitar-nav-card guitar-nav-card--tablatura" data-view="tablatura">
                    <span class="guitar-nav-icon">&#119070;</span>
                    <div>
                        <strong>Tablatura</strong>
                        <small>Editor de tabs con teclado y sonido</small>
                    </div>
                </button>
            </div>

            <div class="dannylux-section" id="dashboard-dannylux">
                <h3>Progresiones DannyLux en <select id="guitar-key-select" class="guitar-key-select"></select></h3>
                <div id="dashboard-dannylux-content"></div>
            </div>
        `;

        // Nav card clicks
        container.querySelectorAll('.guitar-nav-card').forEach(card => {
            card.addEventListener('click', () => {
                const view = card.dataset.view;
                if (view === 'explorer') renderVoicingExplorer();
                else if (view === 'dannylux') renderDannyLuxSection();
                else if (view === 'songs') renderSongsList();
                else if (view === 'formas') renderFormasView();
                else if (view === 'lessons') renderLessonsList();
                else if (view === 'requinto') renderRequintoView();
                else if (view === 'tablatura') renderTablaturaView();
            });
        });

        // Key selector
        const keySelect = container.querySelector('#guitar-key-select');
        populateKeySelect(keySelect);
        keySelect.value = currentKey;
        keySelect.addEventListener('change', () => {
            currentKey = keySelect.value;
            loadDashboardProgressions();
        });

        loadDashboardProgressions();
    }

    function populateKeySelect(select) {
        const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
        keys.forEach(k => {
            const opt = document.createElement('option');
            opt.value = k;
            opt.textContent = k;
            select.appendChild(opt);
        });
    }

    async function loadDashboardProgressions() {
        const content = document.getElementById('dashboard-dannylux-content');
        if (!content) return;
        content.innerHTML = '<p class="text-muted">Cargando...</p>';

        try {
            const resp = await fetch(`/api/guitarra/dannylux-progressions/${encodeURIComponent(currentKey)}`);
            const data = await resp.json();
            content.innerHTML = '';

            (data.progressions || []).slice(0, 3).forEach(prog => {
                const strip = document.createElement('div');
                strip.className = 'dannylux-progression';
                strip.innerHTML = `
                    <div class="dannylux-prog-header">
                        <strong>${prog.name}</strong>
                        <span class="text-muted">${prog.artist}</span>
                    </div>
                    <div class="dannylux-chord-strip"></div>
                    <p class="dannylux-desc">${prog.description}</p>
                `;
                const chordStrip = strip.querySelector('.dannylux-chord-strip');

                (prog.chords || []).forEach((chord, i) => {
                    const card = document.createElement('div');
                    card.className = 'dannylux-chord-card';
                    const numeral = prog.numerals[i] || '';
                    card.innerHTML = `<span class="dannylux-numeral">${numeral}</span>
                        <span class="dannylux-symbol">${chord.symbol}</span>`;

                    if (chord.voicing) {
                        const diag = document.createElement('div');
                        diag.className = 'dannylux-diagram';
                        renderFretboard(diag, chord.voicing.frets, {
                            mini: true,
                            degrees: chord.voicing.degrees || [],
                        });
                        card.appendChild(diag);
                    }

                    if (i < prog.chords.length - 1) {
                        const arrow = document.createElement('span');
                        arrow.className = 'dannylux-arrow';
                        arrow.textContent = '\u2192';
                        chordStrip.appendChild(card);
                        chordStrip.appendChild(arrow);
                    } else {
                        chordStrip.appendChild(card);
                    }
                });

                content.appendChild(strip);
            });
        } catch (e) {
            content.innerHTML = '<p class="text-muted">Error al cargar progresiones</p>';
        }
    }


    // ============================================================
    // VOICING EXPLORER
    // ============================================================

    function renderVoicingExplorer() {
        currentView = 'explorer';
        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Dashboard</button>
            <h2>Explorador de Voicings</h2>
            <div class="voicing-explorer-controls">
                <label>Ra&iacute;z: <select id="ve-root" class="guitar-select"></select></label>
                <label>Calidad: <select id="ve-quality" class="guitar-select">
                    <option value="maj7">maj7</option>
                    <option value="m7">m7</option>
                    <option value="7">dom7</option>
                    <option value="9">9</option>
                    <option value="m9">m9</option>
                    <option value="maj9">maj9</option>
                    <option value="6">6</option>
                    <option value="6/9">6/9</option>
                    <option value="m6">m6</option>
                    <option value="13">13</option>
                    <option value="7#5">7#5</option>
                    <option value="7b9">7b9</option>
                    <option value="m7b5">m7b5</option>
                    <option value="dim7">dim7</option>
                </select></label>
                <label>Familia: <select id="ve-family" class="guitar-select">
                    <option value="">Todas</option>
                    <option value="R6">R6 (ra&iacute;z en 6ta)</option>
                    <option value="R5">R5 (ra&iacute;z en 5ta)</option>
                    <option value="R4">R4 (ra&iacute;z en 4ta)</option>
                </select></label>
                <button id="ve-search" class="btn btn-accent btn-sm">Buscar</button>
            </div>
            <div id="ve-results" class="voicing-results"></div>
            <div id="ve-substitutions" class="voicing-substitutions"></div>
        `;

        const rootSelect = container.querySelector('#ve-root');
        populateKeySelect(rootSelect);
        rootSelect.value = currentKey;

        container.querySelector('.guitar-back').addEventListener('click', renderDashboard);
        container.querySelector('#ve-search').addEventListener('click', searchVoicings);

        // Auto-search on change
        ['#ve-root', '#ve-quality', '#ve-family'].forEach(sel => {
            container.querySelector(sel).addEventListener('change', searchVoicings);
        });

        searchVoicings();
    }

    async function searchVoicings() {
        const root = container.querySelector('#ve-root').value;
        const quality = container.querySelector('#ve-quality').value;
        const family = container.querySelector('#ve-family').value;
        const results = document.getElementById('ve-results');
        results.innerHTML = '<p class="text-muted">Buscando...</p>';

        try {
            let url = `/api/guitarra/voicings/${encodeURIComponent(root)}/${encodeURIComponent(quality)}`;
            if (family) url += `?family=${family}`;
            const resp = await fetch(url);
            const data = await resp.json();
            results.innerHTML = '';

            if (!data.voicings || data.voicings.length === 0) {
                results.innerHTML = '<p class="text-muted">No se encontraron voicings para esta combinaci&oacute;n.</p>';
                return;
            }

            // Separate base from alternatives
            const bases = data.voicings.filter(v => v.role === 'base');
            const alts = data.voicings.filter(v => v.role === 'alternativa');

            bases.forEach(v => {
                results.appendChild(createVoicingCard(v, root, quality, true));
            });

            if (alts.length > 0) {
                const altHeader = document.createElement('div');
                altHeader.className = 'voicing-alt-header';
                altHeader.innerHTML = `<button class="btn btn-sm voicing-toggle-alts">Ver ${alts.length} forma(s) alternativa(s)</button>`;
                const altContainer = document.createElement('div');
                altContainer.className = 'voicing-alt-container hidden';
                alts.forEach(v => {
                    altContainer.appendChild(createVoicingCard(v, root, quality, false));
                });
                altHeader.querySelector('button').addEventListener('click', function() {
                    altContainer.classList.toggle('hidden');
                    this.textContent = altContainer.classList.contains('hidden')
                        ? `Ver ${alts.length} forma(s) alternativa(s)`
                        : 'Ocultar alternativas';
                });
                results.appendChild(altHeader);
                results.appendChild(altContainer);
            }
        } catch (e) {
            results.innerHTML = '<p class="text-muted">Error al buscar voicings.</p>';
        }
    }

    function createVoicingCard(voicing, root, quality, isBase) {
        const card = document.createElement('div');
        card.className = 'voicing-card' + (isBase ? ' voicing-card--base' : '');
        const symbol = root + quality;

        // Build degree map for the 6 strings
        const degreesArr = [];
        const fretsArr = voicing.frets;
        const degLabels = voicing.degrees || [];
        // Map degrees to string positions (only sounding strings)
        let degIdx = 0;
        for (let i = 0; i < 6; i++) {
            if (fretsArr[i] !== null && fretsArr[i] !== undefined) {
                degreesArr[i] = degLabels[degIdx] || '';
                degIdx++;
            } else {
                degreesArr[i] = null;
            }
        }

        card.innerHTML = `
            <div class="voicing-card-header">
                <span class="voicing-symbol">${symbol}</span>
                <span class="voicing-family-tag voicing-family-tag--${voicing.family}">${voicing.family}</span>
                ${isBase ? '<span class="voicing-base-badge">BASE</span>' : ''}
            </div>
            <div class="voicing-card-diagram"></div>
            <div class="voicing-card-info">
                <span class="voicing-label">${voicing.label}</span>
                <span class="voicing-frets-text">${formatFrets(fretsArr)}</span>
                <span class="voicing-notes">${(voicing.note_names || []).filter(n => n).join(' ')}</span>
            </div>
        `;

        const diagContainer = card.querySelector('.voicing-card-diagram');
        renderFretboard(diagContainer, fretsArr, {
            degrees: degreesArr,
            family: voicing.family,
        });

        return card;
    }

    function formatFrets(frets) {
        return frets.map(f => f === null || f === undefined ? 'x' : f).join(' ');
    }


    // ============================================================
    // DANNYLUX SECTION (full page)
    // ============================================================

    function renderDannyLuxSection(key) {
        currentView = 'dannylux';
        if (key) currentKey = key;

        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Dashboard</button>
            <h2>Progresiones DannyLux / Regional</h2>
            <p class="tool-desc">Templates de progresiones estilo corridos tumbados sad, con voicings seleccionados por cercan&iacute;a.</p>
            <div class="dannylux-controls">
                <label>Tonalidad: <select id="dl-key" class="guitar-key-select"></select></label>
            </div>
            <div id="dl-progressions"></div>
        `;

        container.querySelector('.guitar-back').addEventListener('click', renderDashboard);
        const keySelect = container.querySelector('#dl-key');
        populateKeySelect(keySelect);
        keySelect.value = currentKey;
        keySelect.addEventListener('change', () => {
            currentKey = keySelect.value;
            loadFullProgressions();
        });

        loadFullProgressions();
    }

    async function loadFullProgressions() {
        const content = document.getElementById('dl-progressions');
        if (!content) return;
        content.innerHTML = '<p class="text-muted">Cargando...</p>';

        try {
            const resp = await fetch(`/api/guitarra/dannylux-progressions/${encodeURIComponent(currentKey)}`);
            const data = await resp.json();
            content.innerHTML = '';

            (data.progressions || []).forEach(prog => {
                const section = document.createElement('div');
                section.className = 'dannylux-progression dannylux-progression--full';
                section.innerHTML = `
                    <div class="dannylux-prog-header">
                        <strong>${prog.name}</strong>
                        <span class="text-muted">${prog.artist}</span>
                    </div>
                    <div class="dannylux-chord-strip"></div>
                    <p class="dannylux-desc">${prog.description}</p>
                `;
                const strip = section.querySelector('.dannylux-chord-strip');

                (prog.chords || []).forEach((chord, i) => {
                    const card = document.createElement('div');
                    card.className = 'dannylux-chord-card dannylux-chord-card--full';
                    const numeral = prog.numerals[i] || '';

                    // Build degree map
                    const degreesArr = [];
                    if (chord.voicing) {
                        let degIdx = 0;
                        const degLabels = chord.voicing.degrees || [];
                        for (let j = 0; j < 6; j++) {
                            if (chord.voicing.frets[j] !== null && chord.voicing.frets[j] !== undefined) {
                                degreesArr[j] = degLabels[degIdx] || '';
                                degIdx++;
                            } else {
                                degreesArr[j] = null;
                            }
                        }
                    }

                    card.innerHTML = `
                        <span class="dannylux-numeral">${numeral}</span>
                        <span class="dannylux-symbol">${chord.symbol}</span>
                    `;

                    if (chord.voicing) {
                        const diag = document.createElement('div');
                        diag.className = 'dannylux-diagram';
                        renderFretboard(diag, chord.voicing.frets, {
                            degrees: degreesArr,
                            family: chord.voicing.family,
                        });
                        card.appendChild(diag);

                        const info = document.createElement('div');
                        info.className = 'dannylux-chord-info';
                        info.innerHTML = `<small>${chord.voicing.family || ''} &middot; ${formatFrets(chord.voicing.frets)}</small>`;
                        card.appendChild(info);
                    }

                    strip.appendChild(card);
                    if (i < prog.chords.length - 1) {
                        const arrow = document.createElement('span');
                        arrow.className = 'dannylux-arrow';
                        arrow.textContent = '\u2192';
                        strip.appendChild(arrow);
                    }
                });

                content.appendChild(section);
            });
        } catch (e) {
            content.innerHTML = '<p class="text-muted">Error al cargar progresiones.</p>';
        }
    }


    // ============================================================
    // SONG MAPS
    // ============================================================

    function renderSongsList() {
        currentView = 'songs';
        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Dashboard</button>
            <h2>Mapas de Canciones</h2>
            <p class="tool-desc">Voicings exactos secci&oacute;n por secci&oacute;n.</p>
            <div id="songs-list"></div>
        `;
        container.querySelector('.guitar-back').addEventListener('click', renderDashboard);
        loadSongs();
    }

    async function loadSongs() {
        const list = document.getElementById('songs-list');
        if (!list) return;

        try {
            const resp = await fetch('/api/guitarra/canciones');
            const songs = await resp.json();
            list.innerHTML = '';

            songs.forEach(song => {
                const btn = document.createElement('button');
                btn.className = 'guitar-nav-card guitar-nav-card--songs';
                btn.innerHTML = `
                    <span class="guitar-nav-icon">&#127925;</span>
                    <div>
                        <strong>${song.title}</strong>
                        <small>${song.artist} &middot; Tonalidad: ${song.key}</small>
                    </div>
                `;
                btn.addEventListener('click', () => { loadSongShapes(song); renderSongMap(song); });
                list.appendChild(btn);
            });
        } catch (e) {
            list.innerHTML = '<p class="text-muted">Error al cargar canciones.</p>';
        }
    }

    function renderSongMap(song) {
        currentView = 'songs';

        // Flatten all chords for prev/next navigation
        const allChords = [];
        (song.sections || []).forEach(section => {
            (section.chords || []).forEach(chord => {
                if (!chord._shape) chord._shape = { shapeId: chord.shape_id || null, octave: chord.octave || 0 };
                allChords.push(chord);
            });
        });

        // Build progression string: one chord per bar
        const songProgression = (song.sections || [])
            .flatMap(sec => (sec.chords || []).filter(c => !c.passing).map(c => c.symbol))
            .join(' | ');

        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Canciones</button>
            <div class="song-map-header">
                <h2>${song.title}</h2>
                <p class="tool-desc">${song.artist} &middot; Tonalidad: ${song.key}</p>
            </div>
            <div id="song-sections"></div>
            <h3 class="song-chosen-title">Formas elegidas</h3>
            <div class="song-chosen-row" id="song-chosen"></div>
            <button class="song-requinto-btn" id="song-requinto-btn">Requinto (melod\u00eda \u2192 3ras/6tas)</button>
            <div id="song-requinto-panel" class="formas-panel formas-panel--hidden"></div>
        `;
        container.querySelector('.guitar-back').addEventListener('click', renderSongsList);

        // Requinto button: toggle panel + mount if first time
        let requintoMounted = false;
        container.querySelector('#song-requinto-btn').addEventListener('click', () => {
            const panel = document.getElementById('song-requinto-panel');
            const isHidden = panel.classList.toggle('formas-panel--hidden');
            if (!isHidden && !requintoMounted) {
                requintoMounted = true;
                panel.style.setProperty('--accent', '#e0565b');
                ChordShapes.mountRequinto(panel, {
                    progression: songProgression,
                    melody: '',
                    onChange: (state) => {
                        song._requinto = state;
                        saveSongShapes(song);
                    }
                });
            }
        });

        const sectionsDiv = document.getElementById('song-sections');

        function refreshChosen() {
            const chosenDiv = document.getElementById('song-chosen');
            if (!chosenDiv) return;
            const chosen = allChords
                .filter(c => c._shape.shapeId)
                .map(c => ChordShapes.findVoicing(c._shape.shapeId, c.symbol, { octave: c._shape.octave }))
                .filter(Boolean);
            if (!chosen.length) {
                chosenDiv.innerHTML = '<span class="text-muted">A\u00fan no eliges formas. Haz click en un acorde para elegir.</span>';
                return;
            }
            chosenDiv.innerHTML = chosen.map(v =>
                `<div class="song-chosen-box">${ChordShapes.renderDiagram(v, { width: 120 })}<span class="song-chosen-label">${v.name}</span></div>`
            ).join('');
        }

        function renderCard(chord, cardEl) {
            const v = chord._shape.shapeId
                ? ChordShapes.findVoicing(chord._shape.shapeId, chord.symbol, { octave: chord._shape.octave })
                : null;
            const passingTag = chord.passing ? '<span class="song-passing-tag">transici\u00f3n</span>' : '';
            let html = `<span class="song-chord-symbol">${chord.symbol}</span>${passingTag}`;
            if (v) {
                html += ChordShapes.renderDiagram(v, { width: 130 });
                html += `<span class="song-chord-info">${v.name}</span>`;
            } else if (chord.frets) {
                // Fallback: original fretboard
                html += `<span class="song-chord-family">${chord.family || ''}</span>`;
                const tmpDiv = document.createElement('div');
                renderFretboard(tmpDiv, chord.frets, { family: chord.family });
                html += tmpDiv.innerHTML;
                html += `<span class="song-chord-info">${formatFrets(chord.frets)}</span>`;
            }
            cardEl.innerHTML = html;
            cardEl.className = 'song-map-chord' + (chord.passing ? ' song-map-chord--passing' : '');
        }

        // Build a voicing-like object for prev/next context
        function voicingFor(c) {
            if (!c) return null;
            if (c._shape && c._shape.shapeId) {
                return ChordShapes.findVoicing(c._shape.shapeId, c.symbol, { octave: c._shape.octave });
            }
            // Fallback: use the frets from the song data
            if (c.frets) return { chord: c.symbol, frets: c.frets };
            return null;
        }

        (song.sections || []).forEach(section => {
            const sec = document.createElement('div');
            sec.className = 'song-map-section';
            sec.innerHTML = `<h3 class="song-section-title">${section.name}</h3>
                <div class="song-chords-strip"></div>`;
            const strip = sec.querySelector('.song-chords-strip');

            (section.chords || []).forEach((chord, ci) => {
                const card = document.createElement('div');
                renderCard(chord, card);

                // Click to open shape picker
                card.addEventListener('click', () => {
                    const idx = allChords.indexOf(chord);
                    const prevC = idx > 0 ? allChords[idx - 1] : null;
                    const nextC = idx < allChords.length - 1 ? allChords[idx + 1] : null;
                    ChordShapes.openPicker(chord.symbol, {
                        selected: chord._shape.shapeId,
                        octave: chord._shape.octave,
                        prev: voicingFor(prevC),
                        next: voicingFor(nextC)
                    }).then(v => {
                        if (v) {
                            chord._shape.shapeId = v.shapeId;
                            chord._shape.octave = v.octave;
                            chord.shape_id = v.shapeId;
                            chord.octave = v.octave;
                            renderCard(chord, card);
                            refreshChosen();
                            saveSongShapes(song);
                        }
                    });
                });

                strip.appendChild(card);

                // "+ transición" button between chords (not after the last one in a section)
                if (ci < section.chords.length - 1) {
                    const nextChord = section.chords[ci + 1];
                    // Skip if next chord is already a transition
                    if (!nextChord.passing) {
                        const addBtn = document.createElement('button');
                        addBtn.className = 'song-add-transition';
                        addBtn.innerHTML = '+ transici\u00f3n';
                        addBtn.addEventListener('click', () => {
                            ChordShapes.openTransitionPicker(nextChord.symbol, {
                                prev: voicingFor(chord),
                                next: voicingFor(nextChord)
                            }).then(it => {
                                if (!it) return;
                                const newChord = {
                                    symbol: it.chord,
                                    root: ChordShapes.parseChord(it.chord).root,
                                    quality: ChordShapes.parseChord(it.chord).quality,
                                    passing: true,
                                    _shape: { shapeId: it.voicing.shapeId, octave: it.voicing.octave },
                                    shape_id: it.voicing.shapeId,
                                    octave: it.voicing.octave,
                                };
                                // Insert after current chord in the section
                                const insertIdx = section.chords.indexOf(chord) + 1;
                                section.chords.splice(insertIdx, 0, newChord);
                                allChords.splice(allChords.indexOf(chord) + 1, 0, newChord);
                                // Re-render the whole song map
                                renderSongMap(song);
                            });
                        });
                        strip.appendChild(addBtn);
                    }
                }
            });

            sectionsDiv.appendChild(sec);
        });

        refreshChosen();
    }

    // Persist chosen shapes + requinto to localStorage
    const SONG_SHAPES_KEY = 'musihacks_song_shapes';
    function saveSongShapes(song) {
        const store = JSON.parse(localStorage.getItem(SONG_SHAPES_KEY) || '{}');
        const key = song.title + '|' + song.artist;
        const shapes = {};
        (song.sections || []).forEach((sec, si) => {
            (sec.chords || []).forEach((ch, ci) => {
                if (ch._shape && ch._shape.shapeId) {
                    shapes[`${si}-${ci}`] = { shapeId: ch._shape.shapeId, octave: ch._shape.octave, passing: !!ch.passing };
                }
            });
        });
        const entry = { shapes };
        if (song._requinto) entry.requinto = song._requinto;
        store[key] = entry;
        localStorage.setItem(SONG_SHAPES_KEY, JSON.stringify(store));
    }

    function loadSongShapes(song) {
        const store = JSON.parse(localStorage.getItem(SONG_SHAPES_KEY) || '{}');
        const key = song.title + '|' + song.artist;
        let entry = store[key];
        if (!entry) return;
        // Migrate old format (flat shapes dict) to new format ({ shapes, requinto })
        if (!entry.shapes && !entry.requinto) entry = { shapes: entry };
        const shapes = entry.shapes || {};
        (song.sections || []).forEach((sec, si) => {
            (sec.chords || []).forEach((ch, ci) => {
                const saved = shapes[`${si}-${ci}`];
                if (saved) {
                    ch._shape = { shapeId: saved.shapeId, octave: saved.octave || 0 };
                    ch.shape_id = saved.shapeId;
                    ch.octave = saved.octave || 0;
                    if (saved.passing) ch.passing = true;
                }
            });
        });
        if (entry.requinto) song._requinto = entry.requinto;
    }


    // ============================================================
    // FORMAS PREDETERMINADAS (ChordShapes)
    // ============================================================

    let formasSubTab = 'library'; // 'library' | 'connector' | 'requinto'

    function renderFormasView() {
        currentView = 'formas';
        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Dashboard</button>
            <h2>Acordes &middot; Formas predeterminadas</h2>
            <p class="tool-desc">Formas movibles desde el traste 3, sin cuerdas al aire. Punto rojo = ra&iacute;z, anillo verde = dedo que no se mueve. Click para escuchar.</p>
            <div class="formas-main-tabs" id="formas-main-tabs">
                <button class="formas-main-tab${formasSubTab === 'library' ? ' formas-main-tab--active' : ''}" data-ftab="library">Formas predeterminadas</button>
                <button class="formas-main-tab${formasSubTab === 'connector' ? ' formas-main-tab--active' : ''}" data-ftab="connector">Conectar acordes</button>
                <button class="formas-main-tab${formasSubTab === 'requinto' ? ' formas-main-tab--active' : ''}" data-ftab="requinto">Requinto (melod&iacute;a &rarr; 3ras/6tas)</button>
            </div>
            <div id="formas-panel-library" class="formas-panel${formasSubTab === 'library' ? '' : ' formas-panel--hidden'}"></div>
            <div id="formas-panel-connector" class="formas-panel${formasSubTab === 'connector' ? '' : ' formas-panel--hidden'}"></div>
            <div id="formas-panel-requinto" class="formas-panel${formasSubTab === 'requinto' ? '' : ' formas-panel--hidden'}"></div>
        `;
        container.querySelector('.guitar-back').addEventListener('click', renderDashboard);

        // Sub-tab switching
        container.querySelectorAll('[data-ftab]').forEach(btn => {
            btn.addEventListener('click', () => {
                formasSubTab = btn.dataset.ftab;
                container.querySelectorAll('.formas-main-tab').forEach(b =>
                    b.classList.toggle('formas-main-tab--active', b.dataset.ftab === formasSubTab));
                container.querySelectorAll('.formas-panel').forEach(p =>
                    p.classList.toggle('formas-panel--hidden', !p.id.endsWith(formasSubTab)));
            });
        });

        // Mount library
        const libEl = document.getElementById('formas-panel-library');
        libEl.style.setProperty('--accent', '#e0565b');
        ChordShapes.mountLibrary(libEl, { root: 'C', quality: 'all', style: 'todas' });

        // Mount connector with API storage (falls back to localStorage)
        const conEl = document.getElementById('formas-panel-connector');
        conEl.style.setProperty('--accent', '#e0565b');
        const local = ChordShapes.progressionStore;
        const apiStorage = {
            list: async () => {
                let apiItems = [];
                try {
                    const r = await fetch('/api/progresiones');
                    if (r.ok) apiItems = await r.json();
                } catch {}
                const localItems = await local.list();
                if (localItems && localItems.length) {
                    const apiIds = new Set((apiItems || []).map(p => p.id));
                    for (const lp of localItems) {
                        if (!apiIds.has(lp.id)) {
                            apiItems.push(lp);
                            fetch(`/api/progresiones/${encodeURIComponent(lp.id)}`, {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify(lp),
                            }).then(r => { if (r.ok) local.remove(lp.id); }).catch(() => {});
                        }
                    }
                }
                return apiItems || [];
            },
            save: (item) => fetch(`/api/progresiones/${encodeURIComponent(item.id)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(item),
            }).then(r => {
                if (!r.ok) throw new Error(r.status);
                return r.json();
            }).catch(() => {
                local.save(item);
                setTimeout(() => {
                    const msg = conEl.querySelector('.cs-savemsg');
                    if (msg) msg.textContent = 'Solo en este dispositivo (se subirá al volver la conexión)';
                }, 50);
                return item;
            }),
            remove: (id) => fetch(`/api/progresiones/${encodeURIComponent(id)}`, {
                method: 'DELETE',
            }).then(r => {
                if (!r.ok) throw new Error(r.status);
                local.remove(id);
                return true;
            }).catch(() => local.remove(id)),
        };
        ChordShapes.mountConnector(conEl, { progression: ChordShapes.PRESETS[0].text, storage: apiStorage });

        // Mount requinto
        const reqEl = document.getElementById('formas-panel-requinto');
        reqEl.style.setProperty('--accent', '#e0565b');
        ChordShapes.mountRequinto(reqEl);
    }


    // ============================================================
    // LESSONS
    // ============================================================

    const LESSON_CONTENT = {
        g1: {
            title: 'Lectura de notaci\u00f3n de voicings',
            html: `
                <h3>Notaci\u00f3n de voicings para guitarra</h3>
                <p>Cada voicing se escribe como 6 n\u00fameros (uno por cuerda, de 6ta a 1ra). <strong>x</strong> significa cuerda muteada.</p>
                <div class="lesson-example">
                    <code>[5 x 6 6 5 x]</code> = Amaj7 (familia R6, ra\u00edz en 6ta cuerda, traste 5)
                </div>
                <h4>Familias</h4>
                <ul>
                    <li><strong>R6</strong>: Ra\u00edz en la 6ta cuerda (E grave). Se mutea la 5ta y suele mutearse la 1ra.</li>
                    <li><strong>R5</strong>: Ra\u00edz en la 5ta cuerda (A). Se mutea la 6ta.</li>
                    <li><strong>R4</strong>: Ra\u00edz en la 4ta cuerda (D). Se mutean 6ta y 5ta.</li>
                </ul>
                <h4>C\u00f3mo mutear</h4>
                <p>En R6, la 5ta cuerda se mutea con la punta del dedo \u00edndice (el que pisa la ra\u00edz). La 1ra se puede dejar sonar o mutear con la palma.</p>
                <p>En R5, la 6ta se mutea con el pulgar por encima del m\u00e1stil o con la punta del \u00edndice.</p>
            `,
            quiz: [
                { q: '\u00bfQu\u00e9 significa "x" en la notaci\u00f3n de voicings?', options: ['Cuerda al aire', 'Cuerda muteada', 'Traste 10'], answer: 1 },
                { q: '\u00bfEn qu\u00e9 familia la ra\u00edz est\u00e1 en la 5ta cuerda?', options: ['R6', 'R5', 'R4'], answer: 1 },
            ],
        },
        g2: {
            title: 'Formas R6 \u2014 ra\u00edz en 6ta cuerda',
            html: `
                <h3>Formas R6</h3>
                <p>Todas las formas R6 tienen la ra\u00edz en la 6ta cuerda. Para cambiar de tono, solo mueves la forma por el m\u00e1stil.</p>
                <div class="lesson-example">
                    <strong>maj7 R6:</strong> [0 x 1 1 0 x] \u2192 R, 7, 3, 5<br>
                    <strong>m7 R6:</strong> [0 x 0 0 0 x] \u2192 R, b7, b3, 5<br>
                    <strong>dom7 R6:</strong> [0 x 0 1 0 x] \u2192 R, b7, 3, 5
                </div>
                <p>Nota: los offsets son relativos al traste ra\u00edz. Si la ra\u00edz es A (traste 5 en 6ta), sum\u00e1s cada offset a 5.</p>
                <h4>Pr\u00e1ctica</h4>
                <p>Toca Cmaj7 (traste 8), Dmaj7 (traste 10), Emaj7 (traste 12) con la misma forma R6. Luego lo mismo con m7 y dom7.</p>
            `,
            quiz: [
                { q: '\u00bfCu\u00e1l es el offset de la forma m7 R6?', options: ['[0 x 1 1 0 x]', '[0 x 0 0 0 x]', '[0 x 0 1 0 x]'], answer: 1 },
                { q: '\u00bfEn qu\u00e9 traste de la 6ta est\u00e1 la ra\u00edz de Amaj7?', options: ['3', '5', '7'], answer: 1 },
            ],
        },
        g3: {
            title: 'Formas R5 \u2014 ra\u00edz en 5ta cuerda',
            html: `
                <h3>Formas R5</h3>
                <p>La ra\u00edz est\u00e1 en la 5ta cuerda. Estas formas son esenciales para el estilo DannyLux.</p>
                <div class="lesson-example">
                    <strong>maj7 R5:</strong> [x 0 2 1 2 0] \u2192 R, 5, 7, 3, 5<br>
                    <strong>m7 R5:</strong> [x 0 2 0 1 0] \u2192 R, 5, b7, b3, 5<br>
                    <strong>9 R5 (DannyLux):</strong> [x 0 -1 0 0 x] \u2192 R, 3, b7, 9
                </div>
                <p>La forma de 9 R5 es una de las m\u00e1s caracter\u00edsticas del estilo. Solo 4 cuerdas, muy compacta.</p>
                <h4>Comparaci\u00f3n R6 vs R5</h4>
                <p>El mismo acorde suena diferente en R6 vs R5 porque las notas est\u00e1n en distintas octavas. Prueba Am7 en R6 (traste 5) y en R5 (traste 12) para escuchar la diferencia.</p>
            `,
            quiz: [
                { q: '\u00bfCu\u00e1ntas cuerdas usa la forma 9 R5 de DannyLux?', options: ['6', '5', '4'], answer: 2 },
                { q: '\u00bfLa ra\u00edz de Dmaj7 R5 est\u00e1 en qu\u00e9 traste?', options: ['3', '5', '7'], answer: 1 },
            ],
        },
        g4: {
            title: 'ii-V-I movible',
            html: `
                <h3>ii-V-I movible</h3>
                <p>La progresi\u00f3n ii-V-I es el motor de la armon\u00eda. En guitarra con voicings movibles, el movimiento es m\u00ednimo.</p>
                <div class="lesson-example">
                    <strong>En G:</strong> Am7 \u2192 D9 \u2192 Gmaj7<br>
                    Am7 R5: [x 12 14 12 13 12]<br>
                    D9 R5: [x 5 4 5 5 x]<br>
                    Gmaj7 R6: [3 x 4 4 3 x]
                </div>
                <p>Nota c\u00f3mo entre Am7 y D9 el movimiento es peque\u00f1o. Esta cercan\u00eda es clave en el estilo DannyLux.</p>
                <h4>Pr\u00e1ctica</h4>
                <p>Toca ii-V-I en D (Em7 \u2192 A9 \u2192 Dmaj7), en Bb (Cm7 \u2192 F9 \u2192 Bbmaj7), y en F (Gm7 \u2192 C9 \u2192 Fmaj7).</p>
            `,
            quiz: [
                { q: '\u00bfCu\u00e1l es el ii de G mayor?', options: ['Bm7', 'Am7', 'Em7'], answer: 1 },
                { q: '\u00bfQu\u00e9 calidad se usa para el V en este estilo?', options: ['maj7', '9', 'm7'], answer: 1 },
            ],
        },
        g5: {
            title: 'Elegir voicing seg\u00fan funci\u00f3n',
            html: `
                <h3>Funci\u00f3n arm\u00f3nica y calidad de acorde</h3>
                <p>En el estilo DannyLux, cada grado tiene calidades preferidas:</p>
                <ul>
                    <li><strong>I (t\u00f3nica):</strong> maj7, maj9, 6/9, 6</li>
                    <li><strong>IV (subdominante):</strong> maj7, maj9</li>
                    <li><strong>IVm (subdominante menor):</strong> m6 \u2014 el color triste clave</li>
                    <li><strong>V (dominante):</strong> 9, 13, 7#5, 7b9</li>
                    <li><strong>ii, iii, vi:</strong> m7, m9</li>
                </ul>
                <h4>El truco del IVm6</h4>
                <p>El movimiento IV \u2192 IVm6 \u2192 I es la firma del corrido tumbado triste. El IVm6 tiene la sexta mayor sobre acorde menor, creando un color \u00fanico.</p>
            `,
            quiz: [
                { q: '\u00bfQu\u00e9 calidad se prefiere para el grado V?', options: ['maj7', '9/13', 'm7'], answer: 1 },
                { q: '\u00bfQu\u00e9 acorde da el color "sad" al estilo?', options: ['Imaj7', 'IVm6', 'V9'], answer: 1 },
            ],
        },
        g6: {
            title: 'Transiciones y adornos',
            html: `
                <h3>Transiciones y adornos</h3>
                <h4>Crom\u00e1tico</h4>
                <p>Puedes conectar acordes moviendo medio tono: Gmaj7 \u2192 G#dim7 \u2192 Am7. El acorde disminuido de paso crea tensi\u00f3n moment\u00e1nea.</p>
                <h4>Bajada de 6tas</h4>
                <p>I6 \u2192 bVII6 \u2192 VI6 \u2192 V7#5 \u2192 Imaj7. Mueve la forma de 6 crom\u00e1ticamente hacia abajo.</p>
                <h4>IV \u2192 IVm6 \u2192 I</h4>
                <p>El movimiento m\u00e1s emotivo: solo cambia una nota del IV al IVm (la tercera baja medio tono) y luego a\u00f1ade la 6ta para el color m6.</p>
            `,
            quiz: [
                { q: '\u00bfQu\u00e9 tipo de acorde se usa como "paso" crom\u00e1tico?', options: ['maj7', 'dim7', 'm6'], answer: 1 },
                { q: '\u00bfQu\u00e9 intervalo cambia de IV a IVm?', options: ['La quinta', 'La tercera', 'La s\u00e9ptima'], answer: 1 },
            ],
        },
        g7: {
            title: 'Bajo alternado',
            html: `
                <h3>Bajo alternado en R5</h3>
                <p>En formas R5, puedes alternar la ra\u00edz (5ta cuerda) con la nota del mismo traste en la 6ta cuerda para crear un patr\u00f3n r\u00edtmico de bajo.</p>
                <div class="lesson-example">
                    <strong>Dmaj7 R5 (traste 5):</strong><br>
                    Golpe 1: toca la 5ta cuerda (D, ra\u00edz)<br>
                    Golpe 2: toca cuerdas 4-2 (voicing)<br>
                    Golpe 3: toca la 6ta cuerda traste 5 (A, la 5ta del acorde)<br>
                    Golpe 4: toca cuerdas 4-2 (voicing)
                </div>
                <p>Este patr\u00f3n es muy com\u00fan en el estilo regional y da movimiento al acompa\u00f1amiento.</p>
            `,
            quiz: [
                { q: '\u00bfQu\u00e9 nota alternas con la ra\u00edz en el bajo alternado R5?', options: ['La octava', 'La quinta (mismo traste en 6ta)', 'La tercera'], answer: 1 },
            ],
        },
        g8: {
            title: 'Aplicaci\u00f3n a canciones',
            html: `
                <h3>Aplicaci\u00f3n: Canciones reales</h3>
                <p>Ahora aplica todo lo aprendido a dos canciones:</p>
                <h4>Un mill\u00f3n de primaveras (DannyLux) - Tonalidad: D</h4>
                <p>Progresi\u00f3n: Dmaj7 \u2192 Bm7 \u2192 Gmaj7 \u2192 Gm6 \u2192 A9</p>
                <p>Usa el mapa de canciones para ver los voicings exactos secci\u00f3n por secci\u00f3n.</p>
                <h4>Tu falta de querer (DannyLux cover) - Tonalidad: Bb</h4>
                <p>Progresi\u00f3n: Bbmaj7 \u2192 Gm7 \u2192 Ebmaj7 \u2192 F9</p>
                <p>En el coro aparece Ebm6, el IVm6 que da el color triste.</p>
                <p><strong>Ve a "Mapas de Canciones" para ver los diagramas completos.</strong></p>
            `,
            quiz: [
                { q: '\u00bfEn qu\u00e9 tonalidad est\u00e1 "Un mill\u00f3n de primaveras"?', options: ['G', 'D', 'Bb'], answer: 1 },
                { q: '\u00bfQu\u00e9 acorde da el color triste en "Tu falta de querer"?', options: ['Bbmaj7', 'Ebm6', 'F9'], answer: 1 },
            ],
        },
    };

    function renderLessonsList() {
        currentView = 'lessons';
        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Dashboard</button>
            <h2>Lecciones de Guitarra</h2>
            <p class="tool-desc">8 lecciones para dominar los voicings movibles del estilo regional.</p>
            <div id="lessons-list" class="guitar-lessons-grid"></div>
        `;
        container.querySelector('.guitar-back').addEventListener('click', renderDashboard);
        loadLessonsList();
    }

    async function loadLessonsList() {
        const list = document.getElementById('lessons-list');
        if (!list) return;

        try {
            const resp = await fetch('/api/guitarra/lecciones');
            const lessons = await resp.json();
            const progress = getProgress();
            list.innerHTML = '';

            lessons.forEach(lesson => {
                const completed = progress.includes(lesson.id);
                const card = document.createElement('button');
                card.className = 'guitar-lesson-card' + (completed ? ' guitar-lesson-card--completed' : '');
                card.innerHTML = `
                    <span class="guitar-lesson-num">${lesson.unit}</span>
                    <div>
                        <strong>${lesson.title}</strong>
                        <small>${lesson.description}</small>
                    </div>
                    ${completed ? '<span class="guitar-lesson-check">\u2713</span>' : ''}
                `;
                card.addEventListener('click', () => renderLesson(lesson.id));
                list.appendChild(card);
            });
        } catch (e) {
            list.innerHTML = '<p class="text-muted">Error al cargar lecciones.</p>';
        }
    }

    function renderLesson(lessonId) {
        currentView = 'lesson';
        const content = LESSON_CONTENT[lessonId];
        if (!content) {
            container.innerHTML = '<p>Lecci\u00f3n no encontrada.</p>';
            return;
        }

        const progress = getProgress();
        const completed = progress.includes(lessonId);

        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Lecciones</button>
            <h2>${content.title}</h2>
            <div class="guitar-lesson-body">${content.html}</div>
            <div class="guitar-quiz" id="guitar-quiz"></div>
            <div class="guitar-lesson-actions">
                <button id="btn-complete-lesson" class="btn btn-accent btn-sm"
                    ${completed ? 'disabled' : ''}>${completed ? 'Completada \u2713' : 'Marcar como completada'}</button>
            </div>
        `;

        container.querySelector('.guitar-back').addEventListener('click', renderLessonsList);

        // Render quiz
        if (content.quiz && content.quiz.length > 0) {
            const quizDiv = document.getElementById('guitar-quiz');
            quizDiv.innerHTML = '<h4>Quiz r\u00e1pido</h4>';
            content.quiz.forEach((q, i) => {
                const qDiv = document.createElement('div');
                qDiv.className = 'guitar-quiz-question';
                qDiv.innerHTML = `<p><strong>${i + 1}.</strong> ${q.q}</p>`;
                const optionsDiv = document.createElement('div');
                optionsDiv.className = 'guitar-quiz-options';
                q.options.forEach((opt, j) => {
                    const btn = document.createElement('button');
                    btn.className = 'btn btn-sm guitar-quiz-btn';
                    btn.textContent = opt;
                    btn.addEventListener('click', () => {
                        optionsDiv.querySelectorAll('.guitar-quiz-btn').forEach(b => {
                            b.disabled = true;
                            b.classList.remove('quiz-correct', 'quiz-wrong');
                        });
                        if (j === q.answer) {
                            btn.classList.add('quiz-correct');
                        } else {
                            btn.classList.add('quiz-wrong');
                            optionsDiv.children[q.answer].classList.add('quiz-correct');
                        }
                    });
                    optionsDiv.appendChild(btn);
                });
                qDiv.appendChild(optionsDiv);
                quizDiv.appendChild(qDiv);
            });
        }

        // Complete button
        document.getElementById('btn-complete-lesson').addEventListener('click', function() {
            markComplete(lessonId);
            this.disabled = true;
            this.textContent = 'Completada \u2713';
        });
    }


    // ============================================================
    // PROGRESS
    // ============================================================

    function getProgress() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        } catch (e) {
            return [];
        }
    }

    function markComplete(lessonId) {
        const progress = getProgress();
        if (!progress.includes(lessonId)) {
            progress.push(lessonId);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
        }
    }


    // ============================================================
    // HOME PREVIEW (for the DannyLux section on home page)
    // ============================================================

    async function populateHomePreview() {
        const preview = document.getElementById('home-dannylux-preview');
        if (!preview) return;

        try {
            const resp = await fetch(`/api/guitarra/dannylux-progressions/${encodeURIComponent(currentKey)}`);
            const data = await resp.json();
            preview.innerHTML = '';

            (data.progressions || []).slice(0, 2).forEach(prog => {
                const div = document.createElement('div');
                div.className = 'dannylux-home-prog';
                div.innerHTML = `<strong>${prog.name}</strong> <span class="text-muted">(${currentKey})</span>: `;
                const symbols = (prog.chords || []).map(c => c.symbol).join(' \u2192 ');
                div.innerHTML += `<span>${symbols}</span>`;
                preview.appendChild(div);
            });
        } catch (e) {
            // Silently fail
        }
    }


    // ============================================================
    // INIT & PUBLIC API
    // ============================================================

    let _requintoInstance = null;
    let _lastRequintoResult = null;

    function renderRequintoView() {
        currentView = 'requinto';
        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Dashboard</button>
            <h2>Requinto &middot; Melod&iacute;a &rarr; 3ras/6tas</h2>
            <p class="tool-desc">Escribe la melod&iacute;a y obt&eacute;n la segunda voz en terceras o sextas paralelas.</p>
            <div id="requinto-standalone"></div>
            <div class="requinto-to-tab-bar" id="requinto-to-tab-bar" style="display:none;">
                <hr style="border-color:var(--border);margin:16px 0 10px;">
                <p class="tool-desc">Abre el resultado en el editor de tablatura para agregar duraciones, compases (3/4, 6/8), t&eacute;cnicas (slide, hammer, bend) y acordes en cualquier posici&oacute;n.</p>
                <div class="requinto-tab-options">
                    <label class="tab-toolbar-item">
                        <span>Comp&aacute;s</span>
                        <select class="tab-select" id="req-tab-meter">
                            <option value="4/4">4/4</option>
                            <option value="3/4">3/4</option>
                            <option value="2/4">2/4</option>
                            <option value="6/8">6/8</option>
                            <option value="12/8">12/8</option>
                        </select>
                    </label>
                    <label class="tab-toolbar-item">
                        <span>BPM</span>
                        <input type="number" class="tab-input" id="req-tab-bpm" min="30" max="260" value="90" style="width:52px">
                    </label>
                    <label class="tab-toolbar-item">
                        <span>Dur. por nota</span>
                        <select class="tab-select" id="req-tab-dur">
                            <option value="4">Negra</option>
                            <option value="8" selected>Corchea</option>
                            <option value="16">Semicorchea</option>
                        </select>
                    </label>
                    <button class="btn btn-accent btn-sm" id="req-open-tab-btn">Abrir en editor de tab</button>
                </div>
            </div>
        `;
        container.querySelector('.guitar-back').addEventListener('click', renderDashboard);
        const el = document.getElementById('requinto-standalone');
        if (el && typeof ChordShapes !== 'undefined') {
            el.style.setProperty('--accent', '#e0565b');
            _requintoInstance = ChordShapes.mountRequinto(el, {
                onChange: (rState) => {
                    _lastRequintoResult = rState.result;
                    const bar = document.getElementById('requinto-to-tab-bar');
                    if (bar && rState.result) bar.style.display = '';
                },
            });
        }

        document.getElementById('req-open-tab-btn')?.addEventListener('click', () => {
            openRequintoInTabEditor();
        });
    }

    function openRequintoInTabEditor() {
        if (!_requintoInstance || typeof TabModel === 'undefined' || typeof TabEditor === 'undefined') return;

        const rState = _requintoInstance.getState();
        const asciiText = _lastRequintoResult || '';
        const meter = document.getElementById('req-tab-meter')?.value || '4/4';
        const bpm = parseInt(document.getElementById('req-tab-bpm')?.value) || 90;
        const dur = parseInt(document.getElementById('req-tab-dur')?.value) || 8;

        // Parse the requinto result using ChordShapes' own parser
        const tab = requintoToTab(rState, asciiText, meter, bpm, dur);

        // Switch to tablatura view and open the tab
        renderTablaturaView();
        openTabEditor(tab);
    }

    /**
     * Convert requinto output (ASCII tab text + state) to TabModel format.
     */
    function requintoToTab(rState, asciiText, meter, bpm, noteDur) {
        // Re-compute harmonization to get structured data
        const progBars = ChordShapes.parseProgression(rState.progression || '').map(b => b.map(c => c.chord));
        let melBars;
        if (rState.mode === 'tab') {
            melBars = ChordShapes.parseAsciiTab(rState.tab || '').bars;
        } else {
            melBars = ChordShapes.parseMelodyText(rState.melody || '', Number(rState.string) || 2);
        }
        const result = ChordShapes.harmonizeMelody(melBars, progBars, {
            key: rState.key,
            mode: rState.view,
            choices: rState.choices || {},
        });

        // Build tab model
        const tab = TabModel.createTab('Requinto', meter, bpm);
        tab.measures = [];

        // Group notes by bar
        const barGroups = {};
        for (const n of result.notes) {
            if (!barGroups[n.bar]) barGroups[n.bar] = [];
            barGroups[n.bar].push(n);
        }

        const barCount = Math.max(...result.notes.map(n => n.bar), 0) + 1;
        for (let bi = 0; bi < barCount; bi++) {
            const measure = TabModel.createMeasure();
            measure.beats = [];

            // Set chord for this measure
            const chords = progBars[bi % progBars.length] || [];
            if (chords.length > 0) {
                measure.chords = [{ at: 0, chord: chords[0] }];
            }

            const notes = barGroups[bi] || [];
            if (notes.length === 0) {
                measure.beats.push(TabModel.createBeat(noteDur, { rest: true }));
            } else {
                for (const n of notes) {
                    const beat = TabModel.createBeat(noteDur);
                    if (n.type === 'note') {
                        // Melody note (string is 0-indexed in ChordShapes, 1-indexed in TabModel)
                        beat.notes.push(TabModel.createNote(n.s, n.f));
                        // Harmony note
                        if (n.h) {
                            beat.notes.push(TabModel.createNote(n.h.s, n.h.f));
                        }
                        beat.notes.sort((a, b) => a.string - b.string);
                    } else {
                        beat.rest = true;
                    }
                    measure.beats.push(beat);
                }
            }

            tab.measures.push(measure);
        }

        if (tab.measures.length === 0) {
            tab.measures.push(TabModel.createMeasure());
        }

        return tab;
    }

    function renderTablaturaView() {
        currentView = 'tablatura';
        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Dashboard</button>
            <h2>Editor de Tablatura</h2>
            <p class="tool-desc">Escribe tabs con teclado, elige acordes con ChordShapes, escucha y exporta.</p>
            <div class="tab-list-section">
                <div class="tab-list-header">
                    <h3>Mis tabs</h3>
                    <button class="btn btn-accent btn-sm tab-new-btn">+ Nuevo tab</button>
                </div>
                <div id="tab-saved-list" class="tab-saved-list"></div>
            </div>
            <div id="tab-editor-mount" class="tab-editor-mount"></div>
        `;
        container.querySelector('.guitar-back').addEventListener('click', () => {
            if (typeof TabEditor !== 'undefined') TabEditor.unmount();
            renderDashboard();
        });
        container.querySelector('.tab-new-btn').addEventListener('click', () => {
            openTabEditor();
        });
        loadTabList();
    }

    async function loadTabList() {
        const listEl = document.getElementById('tab-saved-list');
        if (!listEl) return;
        listEl.innerHTML = '<p class="text-muted">Cargando...</p>';

        let tabs = [];
        try {
            const resp = await fetch('/api/tabs');
            if (resp.ok) tabs = await resp.json();
        } catch (e) { /* offline */ }

        // Merge localStorage tabs
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key.startsWith('musihacks_tab_')) {
                try {
                    const local = JSON.parse(localStorage.getItem(key));
                    if (local && local.id && !tabs.find(t => t.id === local.id)) {
                        tabs.push(local);
                    }
                } catch (e) { /* skip */ }
            }
        }

        if (tabs.length === 0) {
            listEl.innerHTML = '<p class="text-muted">No hay tabs guardados. Crea uno nuevo.</p>';
            return;
        }

        listEl.innerHTML = '';
        for (const tab of tabs) {
            const card = document.createElement('div');
            card.className = 'tab-list-card';
            card.innerHTML = `
                <div class="tab-list-card-info">
                    <strong>${tab.name || 'Sin nombre'}</strong>
                    <small>${tab.meter || '4/4'} &middot; ${tab.bpm || 120} BPM &middot; ${(tab.measures || []).length} compases</small>
                </div>
                <div class="tab-list-card-actions">
                    <button class="btn btn-sm tab-open-btn">Abrir</button>
                    <button class="btn btn-sm tab-delete-btn" title="Eliminar">&times;</button>
                </div>
            `;
            card.querySelector('.tab-open-btn').addEventListener('click', () => openTabEditor(tab));
            card.querySelector('.tab-delete-btn').addEventListener('click', async () => {
                if (!confirm('Eliminar "' + (tab.name || 'tab') + '"?')) return;
                try { await fetch('/api/tabs/' + encodeURIComponent(tab.id), { method: 'DELETE' }); } catch (e) {}
                localStorage.removeItem('musihacks_tab_' + tab.id);
                loadTabList();
            });
            listEl.appendChild(card);
        }
    }

    function openTabEditor(tab) {
        const mountEl = document.getElementById('tab-editor-mount');
        if (!mountEl || typeof TabEditor === 'undefined') return;

        // Hide list, show editor
        const listSection = container.querySelector('.tab-list-section');
        if (listSection) listSection.style.display = 'none';

        const tabStorage = {
            save: (item) => {
                return fetch('/api/tabs/' + encodeURIComponent(item.id), {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(item),
                }).then(r => {
                    if (!r.ok) throw new Error(r.status);
                    return r.json();
                }).catch(() => {
                    localStorage.setItem('musihacks_tab_' + item.id, JSON.stringify(item));
                    return item;
                });
            },
        };

        TabEditor.mount(mountEl, {
            tab: tab || undefined,
            storage: tabStorage,
            onBack: () => {
                TabEditor.unmount();
                renderTablaturaView();
            },
        });
    }

    function init() {
        container = document.getElementById('guitar-content');
        populateHomePreview();
    }

    return {
        init,
        renderDashboard,
        renderDannyLuxSection,
        populateHomePreview,
        getProgress,
        renderFretboard,
        formatFrets,
    };
})();
