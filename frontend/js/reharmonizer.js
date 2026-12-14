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

    async function previewChord(root, quality) {
        try {
            const resp = await fetch(`/api/chords/${encodeURIComponent(root)}/${encodeURIComponent(quality)}/midi?octave=4`);
            const data = await resp.json();
            if (data.midi_notes) {
                data.midi_notes.forEach(midi => Piano.playMidi(midi));
            }
        } catch (e) {
            // ignore
        }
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

        // Guitar panel visibility
        els.guitarPanel.style.display = (currentStyle === 'dannylux') ? '' : 'none';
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

            // Click to preview
            div.addEventListener('click', () => {
                if (chord.notes && chord.notes.length) {
                    chord.notes.forEach(n => Piano.playNote(n + '4', '4n'));
                }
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

    async function loadGuitarVoicings() {
        if (!lastResult) return;

        const symbols = lastResult.reharmonized.map(c => c.symbol);
        const url = `/api/guitarra/progresion?chords=${encodeURIComponent(symbols.join(','))}&key=${encodeURIComponent(currentKey)}`;

        els.btnGuitar.disabled = true;
        els.btnGuitar.textContent = 'Cargando...';

        try {
            const resp = await fetch(url);
            const data = await resp.json();

            if (data.chords && data.chords.length > 0) {
                els.guitarResults.innerHTML = '';
                data.chords.forEach(item => {
                    const wrapper = document.createElement('div');
                    wrapper.className = 'reharmonizer-guitar-chord';

                    let voicingHtml = `<strong>${item.symbol || item.chord}</strong>`;
                    if (item.voicing && item.voicing.svg) {
                        voicingHtml += item.voicing.svg;
                    } else if (item.voicing && item.voicing.frets) {
                        voicingHtml += `<div class="guitar-frets">${item.voicing.frets.map(f => f === null ? 'X' : f).join(' ')}</div>`;
                    } else if (item.voicings && item.voicings.length > 0) {
                        const v = item.voicings[0];
                        if (v.svg) voicingHtml += v.svg;
                        else if (v.frets) voicingHtml += `<div class="guitar-frets">${v.frets.map(f => f === null ? 'X' : f).join(' ')}</div>`;
                    }

                    wrapper.innerHTML = voicingHtml;
                    els.guitarResults.appendChild(wrapper);
                });
            } else {
                els.guitarResults.innerHTML = '<p class="tool-desc">No se encontraron voicings para esta progresion.</p>';
            }
        } catch (e) {
            els.guitarResults.innerHTML = '<p class="tool-desc">Error cargando voicings.</p>';
        } finally {
            els.btnGuitar.disabled = false;
            els.btnGuitar.textContent = 'Ver voicings de guitarra';
        }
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
