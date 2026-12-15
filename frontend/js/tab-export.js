/**
 * tab-export.js — ASCII and PNG export for MusiHacks tablature.
 */
const TabExport = (() => {
    'use strict';

    const TECH_ASCII = {
        hammer: 'h', pull: 'p',
        up: '/', down: '\\',
        inFromBelow: '/', inFromAbove: '\\',
        outUp: '/', outDown: '\\',
    };

    // ── ASCII export ───────────────────────────────────────────

    /**
     * Convert tab to ASCII tablature string.
     */
    function toAscii(tab) {
        const tuning = tab.tuning || TabModel.STANDARD_TUNING;
        const lines = [];

        lines.push(`# ${tab.name || 'Tab'}`);
        lines.push(`# ${tab.meter} | BPM ${tab.bpm}`);
        if (tab.key) lines.push(`# Key: ${tab.key}`);
        lines.push('');

        // Process measures in groups of 4
        const measuresPerLine = 4;
        for (let start = 0; start < tab.measures.length; start += measuresPerLine) {
            const group = tab.measures.slice(start, start + measuresPerLine);

            // Chord line
            let chordLine = '  ';
            for (let gi = 0; gi < group.length; gi++) {
                const measure = group[gi];
                const mw = measureAsciiWidth(measure);
                let chordText = '';
                if (measure.chords && measure.chords.length) {
                    chordText = measure.chords.map(c => c.chord).join(' ');
                }
                chordLine += padRight(chordText, mw) + '|';
            }
            lines.push(chordLine);

            // 6 string lines (1=high E to 6=low E)
            for (let s = 1; s <= 6; s++) {
                const label = tuning[s - 1].replace(/\d/, '');
                let line = padRight(label, 2) + '|';

                for (let gi = 0; gi < group.length; gi++) {
                    const measure = group[gi];
                    let content = '';

                    for (const beat of measure.beats) {
                        const colW = beatAsciiWidth(beat);
                        const note = beat.notes.find(n => n.string === s);

                        if (beat.rest || !note) {
                            content += '-'.repeat(colW);
                        } else {
                            let fretStr = note.dead ? 'x' : String(note.fret);

                            // Add technique suffix
                            if (note.legato) {
                                fretStr += TECH_ASCII[note.legato] || '';
                            }
                            if (note.slide) {
                                fretStr += TECH_ASCII[note.slide] || '/';
                            }
                            if (note.bend) {
                                fretStr += 'b';
                            }
                            if (note.vibrato) {
                                fretStr += '~';
                            }

                            const dashes = colW - fretStr.length;
                            content += fretStr + '-'.repeat(Math.max(0, dashes));
                        }
                    }

                    line += content + '|';
                }

                lines.push(line);
            }

            lines.push('');
        }

        return lines.join('\n');
    }

    function beatAsciiWidth(beat) {
        // Width proportional to duration
        const widths = { 1: 16, 2: 8, 4: 4, 8: 2, 16: 2, 32: 1, 64: 1 };
        let w = widths[beat.dur] || 4;
        if (beat.dotted) w = Math.ceil(w * 1.5);
        return Math.max(w, 2);
    }

    function measureAsciiWidth(measure) {
        return measure.beats.reduce((sum, b) => sum + beatAsciiWidth(b), 0);
    }

    function padRight(str, len) {
        return str + ' '.repeat(Math.max(0, len - str.length));
    }

    /**
     * Download ASCII tab as a .txt file.
     */
    function downloadAscii(tab) {
        const text = toAscii(tab);
        const blob = new Blob([text], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = (tab.name || 'tab').replace(/[^a-zA-Z0-9_-]/g, '_') + '.txt';
        a.click();
        URL.revokeObjectURL(url);
    }

    // ── PNG export ─────────────────────────────────────────────

    /**
     * Download SVG as PNG image.
     */
    function downloadPng(svgElement) {
        if (!svgElement) return;

        const svgData = new XMLSerializer().serializeToString(svgElement);
        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);

        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const scale = 2; // retina
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            const ctx = canvas.getContext('2d');
            ctx.scale(scale, scale);
            // Dark background
            ctx.fillStyle = '#16162a';
            ctx.fillRect(0, 0, img.width, img.height);
            ctx.drawImage(img, 0, 0);
            URL.revokeObjectURL(url);

            canvas.toBlob((blob) => {
                const pngUrl = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = pngUrl;
                a.download = 'tab.png';
                a.click();
                URL.revokeObjectURL(pngUrl);
            }, 'image/png');
        };
        img.src = url;
    }

    // ── Parse ASCII (import) ───────────────────────────────────

    /**
     * Parse simple ASCII tab format back into a tab object.
     * Handles basic fret numbers and technique characters.
     */
    function parseAscii(text) {
        const lines = text.split('\n');
        const tab = TabModel.createTab('Imported tab');

        // Extract metadata from comments
        for (const line of lines) {
            if (line.startsWith('# ') && !tab._titleSet) {
                tab.name = line.slice(2).trim();
                tab._titleSet = true;
            }
            const meterMatch = line.match(/(\d+\/\d+)\s*\|\s*BPM\s*(\d+)/);
            if (meterMatch) {
                tab.meter = meterMatch[1];
                tab.bpm = parseInt(meterMatch[2]);
            }
        }
        delete tab._titleSet;

        // Find string lines (lines starting with note name + |)
        const stringLines = [];
        const stringPattern = /^([A-Ge]#?)\s*\|(.+)\|?\s*$/;

        for (const line of lines) {
            const match = line.match(stringPattern);
            if (match) {
                stringLines.push({ label: match[1], content: match[2] });
            }
        }

        // Group into systems of 6
        if (stringLines.length < 6) return tab;

        tab.measures = [];

        for (let sys = 0; sys < stringLines.length; sys += 6) {
            const system = stringLines.slice(sys, sys + 6);
            if (system.length < 6) break;

            // Split by | to get measures
            const measureContents = system[0].content.split('|');

            for (let mi = 0; mi < measureContents.length; mi++) {
                const measureStr = measureContents[mi];
                if (!measureStr || measureStr.trim() === '') continue;

                const measure = TabModel.createMeasure();
                measure.beats = [];

                // Parse each position
                const positions = [];
                let pos = 0;
                while (pos < measureStr.length) {
                    if (measureStr[pos] === '-') {
                        pos++;
                        continue;
                    }
                    // Found a fret number or technique
                    const fretMatch = measureStr.slice(pos).match(/^(\d+|x)/);
                    if (fretMatch) {
                        positions.push({ pos, fret: fretMatch[1] === 'x' ? 'x' : parseInt(fretMatch[1]) });
                        pos += fretMatch[0].length;
                    } else {
                        pos++;
                    }
                }

                // Create beats from positions
                if (positions.length === 0) {
                    measure.beats.push(TabModel.createBeat(4, { rest: true }));
                } else {
                    for (const p of positions) {
                        const beat = TabModel.createBeat(8);
                        if (p.fret === 'x') {
                            beat.notes.push(TabModel.createNote(1, 0, { dead: true }));
                        } else {
                            beat.notes.push(TabModel.createNote(1, p.fret));
                        }
                        measure.beats.push(beat);
                    }
                }

                tab.measures.push(measure);
            }
        }

        if (tab.measures.length === 0) {
            tab.measures.push(TabModel.createMeasure());
        }

        return tab;
    }

    return {
        toAscii,
        parseAscii,
        downloadAscii,
        downloadPng,
    };
})();

if (typeof window !== 'undefined') window.TabExport = TabExport;
