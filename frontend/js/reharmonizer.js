/**
 * Reharmonizer module: style-based reharmonization UI.
 * IIFE pattern matching the codebase convention.
 */
const Reharmonizer = (() => {
    'use strict';

    // State
    let inputChords = [];
    let currentKey = 'C';
    let currentStyle = 'dannylux';
    let lastResult = null;

    // DOM refs (populated on init)
    let els = {};

    function init() {
        els = {
            key: document.getElementById('reharmKey'),
            root: document.getElementById('reharmRoot'),
            quality: document.getElementById('reharmQuality'),
            beats: document.getElementById('reharmBeats'),
            btnAdd: document.getElementById('btnReharmAdd'),
            timeline: document.getElementById('reharmTimeline'),
            btnReharmonize: document.getElementById('btnReharmonize'),
            results: document.getElementById('reharmResults'),
            styleLabel: document.getElementById('reharmStyleLabel'),
            original: document.getElementById('reharmOriginal'),
            reharmonized: document.getElementById('reharmReharmonized'),
            insertions: document.getElementById('reharmInsertions'),
            insertionsList: document.getElementById('reharmInsertionsList'),
            btnPlayOriginal: document.getElementById('btnPlayOriginal'),
            btnPlayReharm: document.getElementById('btnPlayReharm'),
            guitarPanel: document.getElementById('reharmGuitarPanel'),
            btnGuitar: document.getElementById('btnReharmGuitar'),
            guitarResults: document.getElementById('reharmGuitarResults'),
            guitarStyle: document.getElementById('reharmGuitarStyle'),
            // Laufey guide
            btnLoadGuide: document.getElementById('btnLoadLaufeyGuide'),
            guideContent: document.getElementById('laufeyGuideContent'),
            progControls: document.getElementById('laufeyProgControls'),
            progKey: document.getElementById('laufeyProgKey'),
            btnLoadProgs: document.getElementById('btnLoadLaufeyProgs'),
            progsContent: document.getElementById('laufeyProgsContent'),
        };

        if (!els.btnAdd) return; // Not on page

        // Event listeners
        els.btnAdd.addEventListener('click', addChord);
        els.btnReharmonize.addEventListener('click', doReharmonize);
        els.key.addEventListener('change', () => { currentKey = els.key.value; });
        els.btnPlayOriginal.addEventListener('click', () => playProgression(lastResult?.original));
        els.btnPlayReharm.addEventListener('click', () => playProgression(lastResult?.reharmonized));
        els.btnGuitar.addEventListener('click', loadGuitarVoicings);

        // Style tabs
        document.querySelectorAll('.reharmonizer-style-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.reharmonizer-style-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentStyle = btn.dataset.style;
            });
        });

        // Laufey guide
        if (els.btnLoadGuide) {
            els.btnLoadGuide.addEventListener('click', loadLaufeyGuide);
        }
        if (els.btnLoadProgs) {
            els.btnLoadProgs.addEventListener('click', loadLaufeyProgressions);
        }

        // Allow Enter key on beats input to add chord
        els.beats.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') addChord();
        });

        // Mount ChordShapes connector for progression editor
        const connEl = document.getElementById('composicionConnector');
        if (connEl && typeof ChordShapes !== 'undefined') {
            connEl.style.setProperty('--accent', '#a78bfa');
            const local = ChordShapes.progressionStore;
            let _savedLocal = false;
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
                save: (item) => {
                    _savedLocal = false;
                    return fetch(`/api/progresiones/${encodeURIComponent(item.id)}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(item),
                    }).then(r => {
                        if (!r.ok) throw new Error(r.status);
                        return r.json();
                    }).catch(() => {
                        _savedLocal = true;
                        local.save(item);
                        // Overwrite ChordShapes' "Guardada ✓" message after it renders
                        setTimeout(() => {
                            const msg = connEl.querySelector('.cs-savemsg');
                            if (msg) msg.textContent = 'Solo en este dispositivo (se subirá al volver la conexión)';
                        }, 50);
                        return item;
                    });
                },
                remove: (id) => fetch(`/api/progresiones/${encodeURIComponent(id)}`, {
                    method: 'DELETE',
                }).then(r => {
                    if (!r.ok) throw new Error(r.status);
                    local.remove(id);
                    return true;
                }).catch(() => local.remove(id)),
            };
            ChordShapes.mountConnector(connEl, {
                progression: 'Dm7 | G7 | Cmaj7 | Am7',
                storage: apiStorage,
            });
        }
    }

    function addChord() {
        const root = els.root.value;
        const quality = els.quality.value;
        const beats = parseInt(els.beats.value) || 4;

        inputChords.push({ root, quality, beats });
        renderTimeline();
        els.btnReharmonize.disabled = false;
    }

    function removeChord(index) {
        inputChords.splice(index, 1);
        renderTimeline();
        if (inputChords.length === 0) {
            els.btnReharmonize.disabled = true;
            els.results.style.display = 'none';
        }
    }

    function renderTimeline() {
        els.timeline.innerHTML = '';
        inputChords.forEach((chord, i) => {
            const div = document.createElement('div');
            div.className = 'chord-timeline-item';
            const label = formatChordLabel(chord.root, chord.quality);
            div.innerHTML = `
                <span class="chord-timeline-symbol">${label}</span>
                <span class="chord-timeline-beats">${chord.beats}t</span>
                <button class="chord-timeline-remove" title="Eliminar">&times;</button>
            `;
            div.querySelector('.chord-timeline-remove').addEventListener('click', () => removeChord(i));
            // Click to play preview
            div.addEventListener('click', (e) => {
                if (e.target.classList.contains('chord-timeline-remove')) return;
                previewChord(chord.root, chord.quality);
            });
            els.timeline.appendChild(div);
        });
    }

    function formatChordLabel(root, quality) {
        const suffixes = {
            major: '', minor: 'm', major7: 'maj7', minor7: 'm7',
            dominant7: '7', diminished: 'dim', augmented: 'aug',
            sus2: 'sus2', sus4: 'sus4', add9: 'add9',
            minor9: 'm9', major9: 'maj9', dominant9: '9',
            '6': '6', minor6: 'm6', dominant13: '13',
            half_diminished7: 'm7b5', diminished7: 'dim7',
            augmented7: 'aug7',
        };
        return root + (suffixes[quality] ?? quality);
    }

    /** Map short quality names to API-expected names */
    const QUALITY_TO_API = {
        'major': 'major', 'minor': 'minor',
        'maj7': 'major7', 'M7': 'major7', 'major7': 'major7',
        'm7': 'minor7', 'min7': 'minor7', 'minor7': 'minor7',
        '7': 'dominant7', 'dom7': 'dominant7', 'dominant7': 'dominant7',
        'dim': 'diminished', 'diminished': 'diminished',
        'dim7': 'diminished7', 'diminished7': 'diminished7',
        'aug': 'augmented', 'augmented': 'augmented',
        'sus2': 'sus2', 'sus4': 'sus4',
        'm7b5': 'half_diminished7', 'half_diminished7': 'half_diminished7',
        '9': 'dominant9', 'dom9': 'dominant9', 'dominant9': 'dominant9',
        'm9': 'minor9', 'minor9': 'minor9',
        'maj9': 'major9', 'major9': 'major9',
        '6': '6', 'm6': 'minor6', 'minor6': 'minor6',
        '13': 'dominant13', 'dominant13': 'dominant13',
        'add9': 'add9',
    };

    async function previewChord(root, quality) {
        const apiQuality = QUALITY_TO_API[quality] || quality;
        try {
            const resp = await fetch(`/api/chords/${encodeURIComponent(root)}/${encodeURIComponent(apiQuality)}/midi?octave=4`);
            const data = await resp.json();
            if (data.midi_notes) {
                data.midi_notes.forEach(midi => Piano.playMidi(midi));
            }
        } catch (e) {
            // ignore
        }
    }

    /** Floating popup with guitar diagram for a chord — appended to body to avoid overflow clipping */
    let _previewPopup = null;
    let _previewCloseHandler = null;
    let _previewScrollHandler = null;

    function dismissPreview() {
        if (_previewPopup) { _previewPopup.remove(); _previewPopup = null; }
        if (_previewCloseHandler) { document.removeEventListener('click', _previewCloseHandler); _previewCloseHandler = null; }
        if (_previewScrollHandler) {
            window.removeEventListener('scroll', _previewScrollHandler, true);
            window.removeEventListener('resize', _previewScrollHandler);
            _previewScrollHandler = null;
        }
    }

    function showChordPreview(anchorEl, symbol) {
        if (typeof ChordShapes === 'undefined') return;
        dismissPreview();

        const voicings = ChordShapes.getVoicings(symbol);
        if (!voicings.length) return;

        const popup = document.createElement('div');
        popup.className = 'chord-preview-popup';
        popup.innerHTML = `
            <div class="chord-preview-header">
                <strong>${symbol}</strong>
                <button class="chord-preview-close">&times;</button>
            </div>
            <div class="chord-preview-diagram">${ChordShapes.renderDiagram(voicings[0])}</div>
            <button class="btn btn-sm chord-preview-play">&#9654; Tocar guitarra</button>
        `;

        popup.querySelector('.chord-preview-close').addEventListener('click', dismissPreview);
        popup.querySelector('.chord-preview-play').addEventListener('click', (e) => { e.stopPropagation(); ChordShapes.play(voicings[0]); });

        // Position with fixed positioning relative to viewport
        document.body.appendChild(popup);
        _previewPopup = popup;

        const rect = anchorEl.getBoundingClientRect();
        const popW = popup.offsetWidth;
        const popH = popup.offsetHeight;
        let top = rect.bottom + 6;
        let left = rect.left + rect.width / 2 - popW / 2;

        // Keep within viewport
        if (left < 8) left = 8;
        if (left + popW > window.innerWidth - 8) left = window.innerWidth - 8 - popW;
        if (top + popH > window.innerHeight - 8) top = rect.top - popH - 6; // flip above

        popup.style.position = 'fixed';
        popup.style.top = top + 'px';
        popup.style.left = left + 'px';

        // Close on outside click
        _previewCloseHandler = (e) => {
            if (!popup.contains(e.target) && !anchorEl.contains(e.target)) {
                dismissPreview();
            }
        };
        setTimeout(() => document.addEventListener('click', _previewCloseHandler), 0);

        // Close on scroll or resize
        _previewScrollHandler = () => dismissPreview();
        window.addEventListener('scroll', _previewScrollHandler, true);
        window.addEventListener('resize', _previewScrollHandler);
    }

    async function doReharmonize() {
        if (inputChords.length === 0) return;

        els.btnReharmonize.disabled = true;
        els.btnReharmonize.textContent = 'Rearmonizando...';

        try {
            const resp = await fetch('/api/rearmonizar', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    key: currentKey,
                    chords: inputChords,
                    style: currentStyle,
                }),
            });

            if (!resp.ok) {
                const err = await resp.json();
                alert('Error: ' + (err.detail || 'Error desconocido'));
                return;
            }

            lastResult = await resp.json();
            renderResults(lastResult);
        } catch (e) {
            alert('Error de conexion: ' + e.message);
        } finally {
            els.btnReharmonize.disabled = false;
            els.btnReharmonize.textContent = 'Rearmonizar';
        }
    }

    function renderResults(result) {
        els.results.style.display = '';
        els.styleLabel.textContent = result.style_description;

        // Original
        renderChordRow(els.original, result.original, 'original');

        // Reharmonized
        renderChordRow(els.reharmonized, result.reharmonized, 'reharmonized');

        // Insertions
        if (result.insertions && result.insertions.length > 0) {
            els.insertions.style.display = '';
            renderChordRow(els.insertionsList, result.insertions, 'insertion');
        } else {
            els.insertions.style.display = 'none';
        }

        // Guitar panel always visible
        els.guitarResults.innerHTML = '';
    }

    function renderChordRow(container, chords, mode) {
        container.innerHTML = '';
        chords.forEach(chord => {
            const div = document.createElement('div');
            const subType = chord.substitution_type || '';
            div.className = `chord-timeline-item reharmonizer-chord reharmonizer-chord--${subType || 'original'}`;

            let tooltip = chord.explanation || '';
            if (chord.original_symbol && chord.original_symbol !== chord.symbol) {
                tooltip = `${chord.original_symbol} → ${chord.symbol}: ${tooltip}`;
            }
            if (chord.position !== undefined) {
                tooltip = `[Pos ${chord.position + 1}] ${tooltip}`;
            }

            div.title = tooltip;
            div.innerHTML = `
                <span class="chord-timeline-symbol">${chord.symbol}</span>
                ${chord.beats ? `<span class="chord-timeline-beats">${chord.beats}t</span>` : ''}
                ${subType && subType !== 'original' ? `<span class="reharmonizer-badge">${badgeLabel(subType)}</span>` : ''}
            `;

            // Click to preview sound + guitar diagram
            div.addEventListener('click', () => {
                const parsed = parseChordSymbol(chord.symbol);
                if (parsed) previewChord(parsed.root, parsed.quality);
                showChordPreview(div, chord.symbol);
            });

            container.appendChild(div);
        });
    }

    function badgeLabel(type) {
        const labels = {
            extension: 'ext',
            tritone: 'tri',
            modal: 'mod',
            passing: 'paso',
            approach: 'ii-V',
            original: '',
        };
        return labels[type] || type;
    }

    async function playProgression(chords) {
        if (!chords || chords.length === 0) return;

        const tempo = 120;
        const beatDuration = 60 / tempo;

        let time = 0;
        for (const chord of chords) {
            const beats = chord.beats || 4;
            if (chord.notes) {
                chord.notes.forEach(noteName => {
                    const dur = beats * beatDuration;
                    setTimeout(() => {
                        Piano.playNote(noteName + '4', beats > 2 ? '2n' : '4n');
                    }, time * 1000);
                });
            }
            time += beats * beatDuration;
        }
    }

    /**
     * Extract root and quality from a chord symbol like "Dmaj7", "Bm7", "Gaug".
     * Returns {root, quality} where quality matches PRESET_SHAPES keys.
     */
    function parseChordSymbol(symbol) {
        const match = symbol.match(/^([A-G][b#]?)(.*)/);
        if (!match) return null;
        const root = match[1];
        let suffix = match[2] || '';

        // Map common suffixes to preset quality keys
        const suffixMap = {
            '': 'major', 'M': 'major', 'maj': 'major',
            'm': 'minor', 'min': 'minor',
            'maj7': 'maj7', 'M7': 'maj7',
            'm7': 'm7', 'min7': 'm7',
            '7': '7', 'dom7': '7',
            'dim': 'dim', 'dim7': 'dim7',
            'aug': 'aug',
            'sus2': 'sus2', 'sus4': 'sus4',
            'm7b5': 'm7b5',
            '9': '9', 'dom9': '9',
            'm9': 'm9', 'maj9': 'maj9',
            '6': '6', 'm6': 'm6',
            '13': '13',
            '7#5': '7#5', '7b9': '7b9', '7#9': '7#9',
            '6/9': '6/9',
        };

        // Try longest suffix first
        const sortedKeys = Object.keys(suffixMap).sort((a, b) => b.length - a.length);
        let quality = 'major';
        for (const key of sortedKeys) {
            if (suffix === key) {
                quality = suffixMap[key];
                break;
            }
        }

        return { root, quality };
    }

    function loadGuitarVoicings() {
        if (!lastResult) return;
        if (typeof ChordShapes === 'undefined') {
            els.guitarResults.innerHTML = '<p class="tool-desc">ChordShapes no disponible.</p>';
            return;
        }

        els.btnGuitar.disabled = true;
        els.btnGuitar.textContent = 'Cargando...';
        els.guitarResults.innerHTML = '';

        const chords = lastResult.reharmonized;
        const container = document.createElement('div');
        container.className = 'reharm-guitar-grid';

        for (const chord of chords) {
            const voicings = ChordShapes.getVoicings(chord.symbol);
            const card = document.createElement('div');
            card.className = 'reharm-guitar-chord-card';
            card.innerHTML = `<div class="reharm-guitar-chord-header"><strong>${chord.symbol}</strong></div>`;

            if (voicings.length === 0) {
                card.innerHTML += '<p class="tool-desc" style="font-size:0.75rem;">Sin formas</p>';
            } else {
                let activeIdx = 0;
                const diagramContainer = document.createElement('div');
                diagramContainer.className = 'reharm-guitar-diagram';
                const shapesContainer = document.createElement('div');
                shapesContainer.className = 'reharm-guitar-shapes';

                function renderActive(idx) {
                    activeIdx = idx;
                    diagramContainer.innerHTML = ChordShapes.renderDiagram(voicings[idx], { title: false });
                    diagramContainer.style.cursor = 'pointer';
                    diagramContainer.onclick = () => ChordShapes.play(voicings[idx]);
                    shapesContainer.querySelectorAll('.reharm-shape-option').forEach((btn, bi) => {
                        btn.classList.toggle('reharm-shape-option--active', bi === idx);
                    });
                }

                if (voicings.length > 1) {
                    voicings.slice(0, 5).forEach((v, si) => {
                        const optBtn = document.createElement('button');
                        optBtn.className = 'reharm-shape-option' + (si === 0 ? ' reharm-shape-option--active' : '');
                        optBtn.textContent = v.label || `Pos ${v.baseFret}`;
                        optBtn.addEventListener('click', () => renderActive(si));
                        shapesContainer.appendChild(optBtn);
                    });
                }

                card.appendChild(diagramContainer);
                card.appendChild(shapesContainer);
                renderActive(0);
            }

            container.appendChild(card);
        }

        els.guitarResults.appendChild(container);
        els.btnGuitar.disabled = false;
        els.btnGuitar.textContent = 'Ver voicings de guitarra';
    }

    // --- Laufey Guide ---

    async function loadLaufeyGuide() {
        els.btnLoadGuide.disabled = true;
        els.btnLoadGuide.textContent = 'Cargando...';

        try {
            const resp = await fetch('/api/composicion/laufey');
            const data = await resp.json();
            const guide = data.guide;

            let html = `<h4>${guide.title}</h4>`;
            html += `<p>${guide.overview}</p>`;

            html += `<h5>Paleta armonica</h5><ul>${guide.harmonic_palette.map(h => `<li>${h}</li>`).join('')}</ul>`;
            html += `<h5>Tips de melodia</h5><ul>${guide.melody_tips.map(t => `<li>${t}</li>`).join('')}</ul>`;
            html += `<h5>Tips de ritmo</h5><ul>${guide.rhythm_tips.map(t => `<li>${t}</li>`).join('')}</ul>`;
            html += `<h5>Tips de voicing</h5><ul>${guide.voicing_tips.map(t => `<li>${t}</li>`).join('')}</ul>`;
            html += `<h5>Estructura de forma</h5><ol>${guide.form_structure.map(s => `<li>${s}</li>`).join('')}</ol>`;
            html += `<h5>Piezas de referencia</h5><ul>${guide.reference_pieces.map(p =>
                `<li><strong>${p.title}</strong> (${p.source}) &mdash; ${p.lesson}</li>`
            ).join('')}</ul>`;

            els.guideContent.innerHTML = html;
            els.guideContent.style.display = '';
            els.progControls.style.display = '';
        } catch (e) {
            els.guideContent.innerHTML = '<p class="tool-desc">Error cargando la guia.</p>';
            els.guideContent.style.display = '';
        } finally {
            els.btnLoadGuide.disabled = false;
            els.btnLoadGuide.textContent = 'Cargar guia';
        }
    }

    async function loadLaufeyProgressions() {
        const key = els.progKey.value;
        els.btnLoadProgs.disabled = true;
        els.btnLoadProgs.textContent = 'Cargando...';

        try {
            const resp = await fetch(`/api/composicion/laufey/progresiones/${encodeURIComponent(key)}`);
            const data = await resp.json();

            const laufeyData = data.styles?.laufey;
            if (!laufeyData) {
                els.progsContent.innerHTML = '<p class="tool-desc">No hay datos de Laufey.</p>';
                return;
            }

            let html = '';
            laufeyData.progressions.forEach(prog => {
                html += `<div class="compose-tool" style="margin-top:0.75rem;">`;
                html += `<h5>${prog.name}</h5>`;
                html += `<p class="tool-desc">${prog.description}</p>`;
                html += `<p class="tool-desc"><em>Uso: ${prog.usage}</em></p>`;
                html += `<div class="chord-timeline">`;
                prog.chords.forEach((chord, ci) => {
                    html += `<div class="chord-timeline-item" title="${prog.numerals[ci] || ''}">`;
                    html += `<span class="chord-timeline-symbol">${chord.symbol}</span>`;
                    html += `</div>`;
                });
                html += `</div>`;
                if (prog.examples && prog.examples.length) {
                    html += `<p class="tool-desc" style="margin-top:0.3rem;">Ej: ${prog.examples.map(e => `<em>${e.title}</em> (${e.source})`).join(', ')}</p>`;
                }
                html += `</div>`;
            });

            els.progsContent.innerHTML = html;

            // Add click-to-play on progression chords
            els.progsContent.querySelectorAll('.chord-timeline-item').forEach(item => {
                item.style.cursor = 'pointer';
                item.addEventListener('click', () => {
                    const symbol = item.querySelector('.chord-timeline-symbol')?.textContent;
                    if (symbol) {
                        // Extract root and try to play
                        const match = symbol.match(/^([A-G][b#]?)/);
                        if (match) {
                            Piano.playNote(match[1] + '4', '4n');
                        }
                    }
                });
            });
        } catch (e) {
            els.progsContent.innerHTML = '<p class="tool-desc">Error cargando progresiones.</p>';
        } finally {
            els.btnLoadProgs.disabled = false;
            els.btnLoadProgs.textContent = 'Cargar progresiones';
        }
    }

    return { init };
})();
