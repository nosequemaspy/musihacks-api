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
                btn.addEventListener('click', () => renderSongMap(song));
                list.appendChild(btn);
            });
        } catch (e) {
            list.innerHTML = '<p class="text-muted">Error al cargar canciones.</p>';
        }
    }

    function renderSongMap(song) {
        currentView = 'songs';
        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Canciones</button>
            <div class="song-map-header">
                <h2>${song.title}</h2>
                <p class="tool-desc">${song.artist} &middot; Tonalidad: ${song.key}</p>
            </div>
            <div id="song-sections"></div>
        `;
        container.querySelector('.guitar-back').addEventListener('click', renderSongsList);

        const sectionsDiv = document.getElementById('song-sections');

        (song.sections || []).forEach(section => {
            const sec = document.createElement('div');
            sec.className = 'song-map-section';
            sec.innerHTML = `<h3 class="song-section-title">${section.name}</h3>
                <div class="song-chords-strip"></div>`;
            const strip = sec.querySelector('.song-chords-strip');

            (section.chords || []).forEach(chord => {
                const card = document.createElement('div');
                card.className = 'song-map-chord';

                // Build degree array
                const degreesArr = [];
                if (chord.frets) {
                    // No explicit degrees in song data, leave empty
                    for (let i = 0; i < 6; i++) {
                        degreesArr[i] = chord.frets[i] !== null ? '' : null;
                    }
                }

                card.innerHTML = `
                    <span class="song-chord-symbol">${chord.symbol}</span>
                    <span class="song-chord-family">${chord.family || ''}</span>
                `;

                if (chord.frets) {
                    const diag = document.createElement('div');
                    diag.className = 'song-chord-diagram';
                    renderFretboard(diag, chord.frets, {
                        degrees: degreesArr,
                        family: chord.family,
                    });
                    card.appendChild(diag);

                    const info = document.createElement('div');
                    info.className = 'song-chord-info';
                    info.textContent = formatFrets(chord.frets);
                    card.appendChild(info);
                }

                // Click to show alternatives
                card.addEventListener('click', () => {
                    showChordAlternatives(chord, card);
                });

                strip.appendChild(card);
            });

            sectionsDiv.appendChild(sec);
        });
    }

    async function showChordAlternatives(chord, cardEl) {
        // Toggle: if already expanded, collapse
        const existing = cardEl.parentElement.querySelector('.chord-alternatives-panel');
        if (existing) {
            existing.remove();
            return;
        }
        // Remove any other open panels
        cardEl.parentElement.querySelectorAll('.chord-alternatives-panel').forEach(p => p.remove());

        const panel = document.createElement('div');
        panel.className = 'chord-alternatives-panel';
        panel.innerHTML = '<p class="text-muted">Cargando alternativas...</p>';
        cardEl.after(panel);

        try {
            const resp = await fetch(`/api/guitarra/voicings/${encodeURIComponent(chord.root)}/${encodeURIComponent(chord.quality)}`);
            const data = await resp.json();
            panel.innerHTML = `<strong>Alternativas para ${chord.symbol}:</strong>`;
            const grid = document.createElement('div');
            grid.className = 'chord-alternatives-grid';

            (data.voicings || []).forEach(v => {
                const mini = document.createElement('div');
                mini.className = 'chord-alt-mini';
                mini.innerHTML = `<span class="voicing-family-tag voicing-family-tag--${v.family}">${v.family}</span>
                    <small>${v.role === 'base' ? 'BASE' : ''} ${formatFrets(v.frets)}</small>`;
                const diag = document.createElement('div');
                renderFretboard(diag, v.frets, { mini: true });
                mini.prepend(diag);
                grid.appendChild(mini);
            });

            panel.appendChild(grid);
        } catch (e) {
            panel.innerHTML = '<p class="text-muted">Error al cargar alternativas.</p>';
        }
    }


    // ============================================================
    // FORMAS PREDETERMINADAS
    // ============================================================

    let formasStyles = [];
    let formasCurrentFilter = 'todos'; // 'todos' | styleId
    let formasCurrentRoot = 'D';
    const CHROMATIC_FROM_D = ['D','Eb','E','F','F#','G','Ab','A','Bb','B','C','Db'];

    async function renderFormasView() {
        currentView = 'formas';
        container.innerHTML = `
            <button class="btn-back guitar-back">&larr; Dashboard</button>
            <h2>Formas Predeterminadas</h2>
            <div class="formas-root-bar" id="formas-root-bar"></div>
            <div class="formas-filter-bar" id="formas-filter-bar"></div>
            <div id="formas-content"><p class="text-muted">Cargando estilos...</p></div>
        `;
        container.querySelector('.guitar-back').addEventListener('click', renderDashboard);

        // Render root bar
        const rootBar = document.getElementById('formas-root-bar');
        CHROMATIC_FROM_D.forEach(note => {
            const btn = document.createElement('button');
            btn.className = 'formas-root-btn' + (formasCurrentRoot === note ? ' formas-root-btn--active' : '');
            btn.textContent = note;
            btn.addEventListener('click', () => {
                formasCurrentRoot = note;
                rootBar.querySelectorAll('.formas-root-btn').forEach(b =>
                    b.classList.toggle('formas-root-btn--active', b.textContent === note));
                loadFormasContent();
            });
            rootBar.appendChild(btn);
        });

        try {
            const resp = await fetch('/api/guitarra/formas/estilos');
            formasStyles = await resp.json();
            renderFormasFilterBar();
            loadFormasContent();
        } catch (e) {
            document.getElementById('formas-content').innerHTML = '<p class="text-muted">Error al cargar estilos.</p>';
        }
    }

    function renderFormasFilterBar() {
        const bar = document.getElementById('formas-filter-bar');
        if (!bar) return;
        bar.innerHTML = '';

        // "Todos" pill
        const allBtn = document.createElement('button');
        allBtn.className = 'formas-filter-btn' + (formasCurrentFilter === 'todos' ? ' formas-filter-btn--active' : '');
        allBtn.textContent = 'Todos';
        allBtn.addEventListener('click', () => selectFormasFilter('todos'));
        bar.appendChild(allBtn);

        formasStyles.forEach(style => {
            const btn = document.createElement('button');
            btn.className = 'formas-filter-btn' + (formasCurrentFilter === style.id ? ' formas-filter-btn--active' : '');
            btn.textContent = style.name;
            btn.title = style.description;
            btn.addEventListener('click', () => selectFormasFilter(style.id));
            bar.appendChild(btn);
        });
    }

    function selectFormasFilter(filter) {
        formasCurrentFilter = filter;
        document.querySelectorAll('.formas-filter-btn').forEach((btn, i) => {
            const isActive = (filter === 'todos' && i === 0) ||
                (filter !== 'todos' && btn.textContent === (formasStyles.find(s => s.id === filter) || {}).name);
            btn.classList.toggle('formas-filter-btn--active', isActive);
        });
        loadFormasContent();
    }

    function flattenQualities(qualitiesObj) {
        const flat = [];
        for (const [quality, shapes] of Object.entries(qualitiesObj)) {
            shapes.forEach(shape => flat.push({ ...shape, quality }));
        }
        return flat;
    }

    async function loadFormasContent() {
        const content = document.getElementById('formas-content');
        if (!content) return;
        content.innerHTML = '<p class="text-muted">Cargando formas...</p>';

        try {
            if (formasCurrentFilter === 'todos') {
                // Fetch all styles in parallel
                const promises = formasStyles.map(style =>
                    fetch(`/api/guitarra/formas/${encodeURIComponent(style.id)}?root=${encodeURIComponent(formasCurrentRoot)}`)
                        .then(r => r.json())
                );
                const allData = await Promise.all(promises);
                renderFormasTodosView(content, allData);
            } else {
                const resp = await fetch(`/api/guitarra/formas/${encodeURIComponent(formasCurrentFilter)}?root=${encodeURIComponent(formasCurrentRoot)}`);
                const data = await resp.json();
                const styleInfo = formasStyles.find(s => s.id === formasCurrentFilter);
                renderFormasSingleView(content, data, styleInfo);
            }
        } catch (e) {
            content.innerHTML = '<p class="text-muted">Error al cargar formas.</p>';
        }
    }

    function renderFormasTodosView(container, allData) {
        container.innerHTML = '';
        let totalCount = 0;

        allData.forEach((data, idx) => {
            const style = formasStyles[idx];
            const shapes = flattenQualities(data.qualities || {});
            totalCount += shapes.length;

            const section = document.createElement('div');
            section.className = 'formas-section';

            const header = document.createElement('div');
            header.className = 'formas-section-header';
            header.innerHTML = `
                <span class="formas-section-title">${style.name}</span>
                <span class="formas-section-count">${shapes.length} formas</span>
                <span class="formas-section-toggle">&#9662;</span>
            `;
            header.addEventListener('click', () => {
                section.classList.toggle('formas-section--collapsed');
            });

            const body = document.createElement('div');
            body.className = 'formas-section-body';

            if (style.artists && style.artists.length > 0) {
                const artists = document.createElement('p');
                artists.className = 'formas-artists';
                artists.textContent = style.artists.join(', ');
                body.appendChild(artists);
            }

            const grid = document.createElement('div');
            grid.className = 'formas-shapes-grid';
            shapes.forEach(shape => {
                grid.appendChild(createFormasShapeCard(shape, shape.quality, style.name, true));
            });
            body.appendChild(grid);

            section.appendChild(header);
            section.appendChild(body);
            container.appendChild(section);
        });

        // Prepend total count
        const summary = document.createElement('p');
        summary.className = 'formas-total-count';
        summary.textContent = `${totalCount} formas en ${formasStyles.length} estilos`;
        container.prepend(summary);
    }

    function renderFormasSingleView(container, data, styleInfo) {
        container.innerHTML = '';

        const info = document.createElement('div');
        info.className = 'formas-style-info';
        info.innerHTML = `<p class="formas-style-desc">${data.description || styleInfo.description}</p>`;
        if (data.artists && data.artists.length > 0) {
            info.innerHTML += `<p class="formas-artists">${data.artists.join(', ')}</p>`;
        }
        container.appendChild(info);

        const shapes = flattenQualities(data.qualities || {});
        if (shapes.length === 0) {
            container.innerHTML += '<p class="text-muted">No hay formas para este estilo.</p>';
            return;
        }

        const count = document.createElement('p');
        count.className = 'formas-total-count';
        count.textContent = `${shapes.length} formas`;
        container.appendChild(count);

        const grid = document.createElement('div');
        grid.className = 'formas-shapes-grid';
        shapes.forEach(shape => {
            grid.appendChild(createFormasShapeCard(shape, shape.quality, styleInfo.name, false));
        });
        container.appendChild(grid);
    }

    function createFormasShapeCard(shape, quality, styleName, showStyleTag) {
        const card = document.createElement('div');
        card.className = 'formas-shape-card';

        const rootLabel = shape.root ? ` (${shape.root})` : '';
        const qualityTag = `<span class="formas-quality-tag">${quality}</span>`;
        const styleTag = showStyleTag ? `<span class="formas-style-origin-tag">${styleName}</span>` : '';
        const movableTag = shape.movable ? '<span class="formas-movable-tag">movible</span>' : '';

        card.innerHTML = `
            <div class="formas-shape-header">
                <span class="formas-shape-name">${shape.name}${rootLabel}</span>
                ${qualityTag}
                ${styleTag}
                ${movableTag}
            </div>
            <div class="formas-shape-diagram"></div>
            <div class="formas-shape-info">
                <span class="formas-shape-frets">${formatFrets(shape.frets)}</span>
                <span class="formas-shape-position">${shape.position}</span>
            </div>
        `;

        const diagContainer = card.querySelector('.formas-shape-diagram');
        renderFretboard(diagContainer, shape.frets, {});

        return card;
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
