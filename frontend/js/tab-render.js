/**
 * tab-render.js — SVG renderer for MusiHacks tablature editor.
 *
 * Draws: chord row, rhythm row (flags/beams), 6-string tab grid,
 * technique symbols, cursor highlight, measure bar lines.
 */
const TabRender = (() => {
    'use strict';

    const NS = 'http://www.w3.org/2000/svg';

    // Layout constants
    const STRING_GAP    = 20;    // px between strings
    const HEADER_H      = 40;   // chord + rhythm row height
    const CHORD_Y       = 14;   // y for chord names
    const RHYTHM_Y      = 30;   // y for rhythm flags
    const TAB_TOP       = HEADER_H + 4;
    const TAB_H         = STRING_GAP * 5;   // 100px for 6 strings
    const TOTAL_H       = TAB_TOP + TAB_H + 20;
    const MEASURE_PAD   = 12;   // padding inside measure
    const MIN_BEAT_W    = 28;   // min width per beat column
    const BASE_BEAT_W   = 36;   // width for a quarter note
    const BARLINE_W     = 2;
    const MEASURES_PER_LINE = 4;

    // Duration → width multiplier (quarter = 1)
    const DUR_WIDTH = { 1: 4, 2: 2, 4: 1, 8: 0.6, 16: 0.4, 32: 0.3, 64: 0.25 };

    // Technique symbols
    const TECH_SYMBOLS = {
        'hammer': 'h', 'pull': 'p',
        'up': '/', 'down': '\\', 'legato': '—',
        'inFromBelow': '/', 'inFromAbove': '\\',
        'outUp': '/', 'outDown': '\\',
    };

    // Duration → flag/beam count (8th=1, 16th=2, 32nd=3, 64th=4)
    const FLAG_COUNT = { 8: 1, 16: 2, 32: 3, 64: 4 };

    function el(tag, attrs = {}, parent = null) {
        const e = document.createElementNS(NS, tag);
        for (const [k, v] of Object.entries(attrs)) {
            e.setAttribute(k, v);
        }
        if (parent) parent.appendChild(e);
        return e;
    }

    function textEl(parent, x, y, text, attrs = {}) {
        const t = el('text', {
            x, y,
            'font-family': 'monospace, sans-serif',
            'font-size': '12',
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            fill: 'currentColor',
            ...attrs,
        }, parent);
        t.textContent = text;
        return t;
    }

    // ── Beat width calculation ─────────────────────────────────

    function beatWidth(beat) {
        let w = BASE_BEAT_W * (DUR_WIDTH[beat.dur] || 1);
        if (beat.dotted) w *= 1.3;
        return Math.max(w, MIN_BEAT_W);
    }

    function measureWidth(measure) {
        const beatsW = measure.beats.reduce((s, b) => s + beatWidth(b), 0);
        return beatsW + MEASURE_PAD * 2;
    }

    // ── Rhythm flag rendering ──────────────────────────────────

    function renderRhythmFlag(parent, cx, y, beat) {
        if (beat.rest) {
            textEl(parent, cx, y, '𝄾', { 'font-size': '14', 'font-family': 'serif' });
            return;
        }
        const dur = beat.dur;

        // Whole & half: just the note head
        if (dur <= 2) {
            const headChar = dur === 1 ? '𝅝' : '𝅗𝅥';
            textEl(parent, cx, y, headChar, { 'font-size': '14', 'font-family': 'serif' });
            if (beat.dotted) textEl(parent, cx + 8, y, '.', { 'font-size': '14' });
            return;
        }

        // Quarter note: filled head + stem
        const stemX = cx + 4;
        el('circle', { cx, cy: y, r: 3.5, fill: 'currentColor' }, parent);
        el('line', { x1: stemX, y1: y, x2: stemX, y2: y - 14, stroke: 'currentColor', 'stroke-width': 1.2 }, parent);

        // Flags for 8th, 16th, etc.
        const flags = FLAG_COUNT[dur] || 0;
        for (let i = 0; i < flags; i++) {
            const fy = y - 14 + i * 4;
            el('line', {
                x1: stemX, y1: fy,
                x2: stemX + 6, y2: fy + 3,
                stroke: 'currentColor', 'stroke-width': 1.2,
            }, parent);
        }

        // Dotted
        if (beat.dotted) {
            el('circle', { cx: cx + 8, cy: y + 2, r: 1.5, fill: 'currentColor' }, parent);
        }

        // Tuplet bracket
        if (beat.tuplet === 3) {
            textEl(parent, cx, y - 18, '3', { 'font-size': '9', fill: 'var(--accent-blue, #58a6ff)', 'font-weight': '700' });
        }
    }

    // ── Main render function ───────────────────────────────────

    /**
     * Render the full tab into an SVG element.
     * @param {object} tab - The tab data from TabModel
     * @param {object} cursor - { measure, beat, string } or null
     * @param {object} opts - { maxWidth, playing }
     * @returns {SVGElement}
     */
    function render(tab, cursor = null, opts = {}) {
        const maxWidth = opts.maxWidth || 800;
        const playing  = opts.playing || false;
        // Read CSS custom properties for consistent theming
        const cs = typeof getComputedStyle !== 'undefined' && document.documentElement
            ? getComputedStyle(document.documentElement) : null;
        const colorText = cs?.getPropertyValue('--text')?.trim() || '#e6e6e6';
        const colorMuted = cs?.getPropertyValue('--text-muted')?.trim() || '#8b949e';
        const colorBorder = cs?.getPropertyValue('--border')?.trim() || '#30363d';
        const colorBg = cs?.getPropertyValue('--bg-card')?.trim() || '#1c2333';
        const colorAccent = cs?.getPropertyValue('--accent-blue')?.trim() || '#58a6ff';
        const colorAccentRed = cs?.getPropertyValue('--accent')?.trim() || '#e94560';

        // Group measures into lines
        const lines = [];
        let currentLine = [];
        let lineWidth = 0;

        for (let mi = 0; mi < tab.measures.length; mi++) {
            const mw = measureWidth(tab.measures[mi]);
            if (currentLine.length >= MEASURES_PER_LINE ||
                (currentLine.length > 0 && lineWidth + mw > maxWidth - 40)) {
                lines.push(currentLine);
                currentLine = [];
                lineWidth = 0;
            }
            currentLine.push({ idx: mi, measure: tab.measures[mi], width: mw });
            lineWidth += mw;
        }
        if (currentLine.length) lines.push(currentLine);

        // Calculate total height
        const totalH = lines.length * (TOTAL_H + 10) + 10;
        const svgWidth = maxWidth;

        const svg = el('svg', {
            width: '100%',
            viewBox: `0 0 ${svgWidth} ${totalH}`,
            class: 'tab-svg',
            style: `display:block; color: ${colorText};`,
        });

        // Tuning labels width
        const tuningW = 24;

        for (let li = 0; li < lines.length; li++) {
            const line = lines[li];
            const lineY = li * (TOTAL_H + 10) + 5;
            const lineG = el('g', { transform: `translate(0, ${lineY})` }, svg);

            // Tuning labels
            for (let s = 0; s < 6; s++) {
                const label = (tab.tuning || TabModel.STANDARD_TUNING)[s];
                const shortLabel = label.replace(/\d/, '');
                const sy = TAB_TOP + s * STRING_GAP;
                textEl(lineG, 10, sy, shortLabel, {
                    'font-size': '10',
                    'text-anchor': 'middle',
                    fill: colorMuted,
                    'font-weight': '700',
                    'letter-spacing': '0.5',
                });
            }

            let x = tuningW;

            for (const { idx: mi, measure, width: mw } of line) {
                const mg = el('g', {
                    transform: `translate(${x}, 0)`,
                    'data-measure': mi,
                }, lineG);

                // Measure background for status
                const status = TabModel.measureStatus(tab, measure);
                if (status === 'over') {
                    el('rect', {
                        x: 0, y: TAB_TOP - 4,
                        width: mw, height: TAB_H + 8,
                        fill: 'rgba(248, 81, 73, 0.08)',
                        rx: 4,
                    }, mg);
                } else if (status === 'short') {
                    // Subtle indicator for incomplete
                    el('rect', {
                        x: mw - 10, y: TAB_TOP - 4,
                        width: 8, height: TAB_H + 8,
                        fill: 'rgba(255, 193, 7, 0.15)',
                        rx: 2,
                    }, mg);
                }

                // Draw 6 string lines
                for (let s = 0; s < 6; s++) {
                    const sy = TAB_TOP + s * STRING_GAP;
                    el('line', {
                        x1: 0, y1: sy,
                        x2: mw, y2: sy,
                        stroke: colorBorder,
                        'stroke-width': s === 0 || s === 5 ? 1 : 0.6,
                        'stroke-opacity': s === 0 || s === 5 ? 0.8 : 0.5,
                    }, mg);
                }

                // Chords above
                if (measure.chords) {
                    for (const chord of measure.chords) {
                        const cx = MEASURE_PAD + 10;
                        textEl(mg, cx, CHORD_Y, chord.chord, {
                            'font-size': '12',
                            'font-weight': '700',
                            fill: colorAccent,
                            'text-anchor': 'start',
                            cursor: 'pointer',
                            'data-chord-measure': mi,
                        });
                    }
                }

                // Render beats
                let bx = MEASURE_PAD;
                for (let bi = 0; bi < measure.beats.length; bi++) {
                    const beat = measure.beats[bi];
                    const bw = beatWidth(beat);
                    const cx = bx + bw / 2;

                    // Cursor highlight
                    if (cursor && cursor.measure === mi && cursor.beat === bi) {
                        // Highlight the whole beat column
                        el('rect', {
                            x: bx, y: TAB_TOP - 6,
                            width: bw, height: TAB_H + 12,
                            fill: playing
                                ? 'rgba(233, 69, 96, 0.12)'
                                : 'rgba(88, 166, 255, 0.1)',
                            rx: 4,
                            class: 'tab-cursor-col',
                        }, mg);

                        // Highlight specific string
                        if (cursor.string >= 1 && cursor.string <= 6) {
                            const sy = TAB_TOP + (cursor.string - 1) * STRING_GAP;
                            el('rect', {
                                x: bx + 2, y: sy - 9,
                                width: bw - 4, height: 18,
                                fill: playing
                                    ? 'rgba(233, 69, 96, 0.25)'
                                    : 'rgba(88, 166, 255, 0.2)',
                                rx: 3,
                                class: 'tab-cursor-cell',
                            }, mg);
                        }
                    }

                    // Rhythm flag
                    renderRhythmFlag(mg, cx, RHYTHM_Y, beat);

                    // Notes or rest
                    if (beat.rest) {
                        // Rest symbol on middle strings
                        textEl(mg, cx, TAB_TOP + STRING_GAP * 2.5, '—', {
                            'font-size': '10',
                            fill: 'var(--text-muted, #666)',
                        });
                    } else {
                        for (const note of beat.notes) {
                            const sy = TAB_TOP + (note.string - 1) * STRING_GAP;
                            const fretText = note.dead ? 'x' : String(note.fret);

                            // Background rect for readability
                            const tw = fretText.length > 1 ? 16 : 12;
                            el('rect', {
                                x: cx - tw / 2, y: sy - 8,
                                width: tw, height: 16,
                                fill: colorBg,
                                rx: 3,
                            }, mg);

                            // Fret number
                            textEl(mg, cx, sy, fretText, {
                                'font-size': '12',
                                'font-weight': '600',
                                class: 'tab-note',
                                'data-m': mi, 'data-b': bi, 'data-s': note.string,
                                cursor: 'pointer',
                            });

                            // Technique symbol below note
                            let techSymbol = '';
                            if (note.legato) techSymbol = TECH_SYMBOLS[note.legato] || '';
                            if (note.slide) techSymbol = TECH_SYMBOLS[note.slide] || '/';
                            if (note.vibrato) techSymbol = '~';
                            if (note.bend) techSymbol = 'b';
                            if (note.tie) techSymbol = '⌒';

                            if (techSymbol) {
                                textEl(mg, cx, sy + 12, techSymbol, {
                                    'font-size': '9',
                                    fill: colorAccentRed,
                                    'font-weight': '700',
                                });
                            }
                        }
                    }

                    // Click target (invisible rect for each beat column)
                    for (let s = 0; s < 6; s++) {
                        const sy = TAB_TOP + s * STRING_GAP;
                        el('rect', {
                            x: bx, y: sy - STRING_GAP / 2,
                            width: bw, height: STRING_GAP,
                            fill: 'transparent',
                            class: 'tab-click-target',
                            'data-m': mi, 'data-b': bi, 'data-s': s + 1,
                            cursor: 'pointer',
                        }, mg);
                    }

                    bx += bw;
                }

                // Right bar line
                el('line', {
                    x1: mw - 1, y1: TAB_TOP,
                    x2: mw - 1, y2: TAB_TOP + TAB_H,
                    stroke: colorMuted,
                    'stroke-width': BARLINE_W,
                    'stroke-opacity': '0.6',
                }, mg);

                // Measure number
                textEl(mg, 4, TAB_TOP + TAB_H + 14, String(mi + 1), {
                    'font-size': '9',
                    fill: colorMuted,
                    'text-anchor': 'start',
                    'opacity': '0.7',
                });

                // Status warning
                if (status === 'over') {
                    textEl(mg, mw - 14, TAB_TOP + TAB_H + 14, '⚠', { 'font-size': '10' });
                }

                x += mw;
            }

            // Left bar line for line
            el('line', {
                x1: tuningW, y1: TAB_TOP,
                x2: tuningW, y2: TAB_TOP + TAB_H,
                stroke: colorMuted,
                'stroke-width': BARLINE_W,
                'stroke-opacity': '0.6',
            }, lineG);
        }

        return svg;
    }

    // ── Hit testing ────────────────────────────────────────────

    /**
     * Find which beat/string was clicked from an SVG click event.
     * @returns {{ measure, beat, string } | null}
     */
    function hitTest(event) {
        let target = event.target;
        while (target && target.tagName !== 'svg') {
            const m = target.getAttribute('data-m');
            const b = target.getAttribute('data-b');
            const s = target.getAttribute('data-s');
            if (m !== null && b !== null && s !== null) {
                return {
                    measure: parseInt(m),
                    beat: parseInt(b),
                    string: parseInt(s),
                };
            }
            target = target.parentElement;
        }
        return null;
    }

    return {
        render,
        hitTest,
        beatWidth,
        measureWidth,
        TOTAL_H,
        MEASURES_PER_LINE,
    };
})();

if (typeof window !== 'undefined') window.TabRender = TabRender;
