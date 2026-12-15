/**
 * tab-model.js — Pure data model for MusiHacks tablature editor.
 *
 * Data hierarchy:  Tab > Measure[] > Beat[] > Note[]
 * Time unit: ticks (960 per quarter note).
 *
 * All mutations go through dispatch(action) which pushes undo history.
 */
const TabModel = (() => {
    'use strict';

    // ── Constants ──────────────────────────────────────────────
    const TICKS_PER_QUARTER = 960;
    const TICKS_WHOLE = TICKS_PER_QUARTER * 4;          // 3840

    const METER_TICKS = {
        '4/4':  TICKS_WHOLE,                            // 3840
        '3/4':  TICKS_PER_QUARTER * 3,                  // 2880
        '2/4':  TICKS_PER_QUARTER * 2,                  // 1920
        '6/8':  TICKS_PER_QUARTER * 3,                  // 2880  (6 eighth-notes)
        '12/8': TICKS_PER_QUARTER * 6,                  // 5760
    };

    const STANDARD_TUNING = ['E4', 'B3', 'G3', 'D3', 'A2', 'E2'];

    // dur denominator → base ticks (before dot / triplet)
    function durToTicks(dur, dotted = false, tuplet = null) {
        let t = TICKS_WHOLE / dur;                      // 4→960, 8→480, etc.
        if (dotted) t = Math.round(t * 1.5);
        if (tuplet === 3) t = Math.round(t * 2 / 3);   // triplet
        return t;
    }

    function meterTicks(meter) {
        return METER_TICKS[meter] || TICKS_WHOLE;
    }

    // ── Factory helpers ────────────────────────────────────────

    function uid() {
        return 't_' + Math.random().toString(36).slice(2, 8);
    }

    function createNote(string, fret, opts = {}) {
        const n = { string, fret };
        if (opts.slide)   n.slide   = opts.slide;
        if (opts.legato)  n.legato  = opts.legato;
        if (opts.bend)    n.bend    = opts.bend;
        if (opts.vibrato) n.vibrato = opts.vibrato;
        if (opts.tie)     n.tie     = true;
        if (opts.dead)    n.dead    = true;
        return n;
    }

    function createBeat(dur = 4, opts = {}) {
        const b = { dur, notes: [] };
        if (opts.dotted) b.dotted = true;
        if (opts.tuplet) b.tuplet = opts.tuplet;
        if (opts.rest)   b.rest   = true;
        return b;
    }

    function createMeasure(meter) {
        return {
            beats: [createBeat(4, { rest: true })],
            ...(meter ? { meter } : {}),
        };
    }

    function createTab(name = 'Nuevo tab', meter = '4/4', bpm = 120) {
        return {
            id: uid(),
            name,
            version: 1,
            meter,
            bpm,
            tuning: [...STANDARD_TUNING],
            capo: 0,
            key: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            measures: [createMeasure()],
        };
    }

    // ── Measure validation ─────────────────────────────────────

    function beatTicks(beat) {
        return durToTicks(beat.dur, beat.dotted, beat.tuplet);
    }

    function measureUsedTicks(measure) {
        return measure.beats.reduce((sum, b) => sum + beatTicks(b), 0);
    }

    function measureCapacity(tab, measure) {
        const m = measure.meter || tab.meter;
        return meterTicks(m);
    }

    /** Returns 'complete' | 'short' | 'over' */
    function measureStatus(tab, measure) {
        const used = measureUsedTicks(measure);
        const cap  = measureCapacity(tab, measure);
        if (used === cap) return 'complete';
        return used < cap ? 'short' : 'over';
    }

    // ── Deep clone (for undo) ──────────────────────────────────

    function clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    // ── State manager with undo/redo ───────────────────────────

    function createState(initialTab) {
        const tab = initialTab ? clone(initialTab) : createTab();
        const undoStack = [];
        const redoStack = [];
        const MAX_UNDO = 100;
        let listeners = [];

        function getTab() { return tab; }

        function snapshot() {
            undoStack.push(clone(tab));
            if (undoStack.length > MAX_UNDO) undoStack.shift();
            redoStack.length = 0;
        }

        function notify() {
            tab.updatedAt = new Date().toISOString();
            listeners.forEach(fn => fn(tab));
        }

        function undo() {
            if (!undoStack.length) return false;
            redoStack.push(clone(tab));
            const prev = undoStack.pop();
            Object.assign(tab, prev);
            // Replace measures array entirely
            tab.measures = prev.measures;
            notify();
            return true;
        }

        function redo() {
            if (!redoStack.length) return false;
            undoStack.push(clone(tab));
            const next = redoStack.pop();
            Object.assign(tab, next);
            tab.measures = next.measures;
            notify();
            return true;
        }

        function onChange(fn) {
            listeners.push(fn);
            return () => { listeners = listeners.filter(f => f !== fn); };
        }

        // ── Actions ────────────────────────────────────────────

        /** Set a note (fret number) at cursor position. */
        function setNote(mIdx, bIdx, string, fret, opts = {}) {
            snapshot();
            const measure = tab.measures[mIdx];
            if (!measure) return;
            let beat = measure.beats[bIdx];
            if (!beat) return;
            // Remove rest flag when adding a note
            if (beat.rest) delete beat.rest;
            // Remove existing note on same string
            beat.notes = beat.notes.filter(n => n.string !== string);
            beat.notes.push(createNote(string, fret, opts));
            // Sort by string (1=high to 6=low)
            beat.notes.sort((a, b) => a.string - b.string);
            notify();
        }

        /** Remove a note from a beat on given string. */
        function removeNote(mIdx, bIdx, string) {
            snapshot();
            const beat = tab.measures[mIdx]?.beats[bIdx];
            if (!beat) return;
            beat.notes = beat.notes.filter(n => n.string !== string);
            if (beat.notes.length === 0) beat.rest = true;
            notify();
        }

        /** Set technique on a note. */
        function setTechnique(mIdx, bIdx, string, technique, value) {
            snapshot();
            const beat = tab.measures[mIdx]?.beats[bIdx];
            if (!beat) return;
            const note = beat.notes.find(n => n.string === string);
            if (!note) return;
            if (value === null || value === undefined) {
                delete note[technique];
            } else {
                note[technique] = value;
            }
            notify();
        }

        /** Change duration of a beat. */
        function setDuration(mIdx, bIdx, dur) {
            snapshot();
            const beat = tab.measures[mIdx]?.beats[bIdx];
            if (!beat) return;
            beat.dur = dur;
            notify();
        }

        /** Toggle dotted on a beat. */
        function toggleDotted(mIdx, bIdx) {
            snapshot();
            const beat = tab.measures[mIdx]?.beats[bIdx];
            if (!beat) return;
            beat.dotted = !beat.dotted;
            if (!beat.dotted) delete beat.dotted;
            notify();
        }

        /** Toggle triplet on a beat. */
        function toggleTuplet(mIdx, bIdx) {
            snapshot();
            const beat = tab.measures[mIdx]?.beats[bIdx];
            if (!beat) return;
            beat.tuplet = beat.tuplet ? null : 3;
            if (!beat.tuplet) delete beat.tuplet;
            notify();
        }

        /** Toggle rest on a beat. */
        function toggleRest(mIdx, bIdx) {
            snapshot();
            const beat = tab.measures[mIdx]?.beats[bIdx];
            if (!beat) return;
            if (beat.rest) {
                delete beat.rest;
            } else {
                beat.rest = true;
                beat.notes = [];
            }
            notify();
        }

        /** Insert a new beat after bIdx in a measure. Returns new beat index. */
        function insertBeat(mIdx, bIdx, dur = 4) {
            snapshot();
            const measure = tab.measures[mIdx];
            if (!measure) return bIdx;
            const newBeat = createBeat(dur, { rest: true });
            const insertAt = bIdx + 1;
            measure.beats.splice(insertAt, 0, newBeat);

            // Check if measure overflows → spill to next measure
            const status = measureStatus(tab, measure);
            if (status === 'over') {
                _spillMeasure(mIdx);
            }
            notify();
            return insertAt;
        }

        /** Delete a beat. */
        function deleteBeat(mIdx, bIdx) {
            snapshot();
            const measure = tab.measures[mIdx];
            if (!measure) return;
            if (measure.beats.length <= 1) {
                // Replace with rest instead of deleting last beat
                measure.beats[0] = createBeat(4, { rest: true });
            } else {
                measure.beats.splice(bIdx, 1);
            }
            notify();
        }

        /** Add an empty measure after mIdx. */
        function addMeasure(afterIdx) {
            snapshot();
            const meter = tab.measures[afterIdx]?.meter || undefined;
            tab.measures.splice(afterIdx + 1, 0, createMeasure(meter));
            notify();
        }

        /** Delete a measure. */
        function deleteMeasure(mIdx) {
            snapshot();
            if (tab.measures.length <= 1) {
                tab.measures[0] = createMeasure();
            } else {
                tab.measures.splice(mIdx, 1);
            }
            notify();
        }

        /** Set chord for a measure at a tick position. */
        function setChord(mIdx, chord, shapeId, octave = 0) {
            snapshot();
            const measure = tab.measures[mIdx];
            if (!measure) return;
            if (!measure.chords) measure.chords = [];
            // Find existing chord at tick 0 or replace first
            const existing = measure.chords.find(c => c.at === 0);
            if (existing) {
                existing.chord = chord;
                if (shapeId) existing.shapeId = shapeId;
                existing.octave = octave;
            } else {
                measure.chords.push({ at: 0, chord, ...(shapeId ? { shapeId } : {}), octave });
            }
            notify();
        }

        /** Set chord at a specific tick position within a measure. */
        function setChordAt(mIdx, atTick, chord, shapeId, octave = 0) {
            snapshot();
            const measure = tab.measures[mIdx];
            if (!measure) return;
            if (!measure.chords) measure.chords = [];
            const existing = measure.chords.find(c => c.at === atTick);
            if (existing) {
                existing.chord = chord;
                if (shapeId) existing.shapeId = shapeId;
                existing.octave = octave;
            } else {
                measure.chords.push({ at: atTick, chord, ...(shapeId ? { shapeId } : {}), octave });
                measure.chords.sort((a, b) => a.at - b.at);
            }
            notify();
        }

        /** Remove chord from measure. */
        function removeChord(mIdx, atTick = 0) {
            snapshot();
            const measure = tab.measures[mIdx];
            if (!measure || !measure.chords) return;
            measure.chords = measure.chords.filter(c => c.at !== atTick);
            if (measure.chords.length === 0) delete measure.chords;
            notify();
        }

        /** Update tab metadata. */
        function setMeta(key, value) {
            snapshot();
            tab[key] = value;
            notify();
        }

        /** Increase/decrease beat duration by one step. */
        function adjustDuration(mIdx, bIdx, direction) {
            const beat = tab.measures[mIdx]?.beats[bIdx];
            if (!beat) return;
            const steps = [1, 2, 4, 8, 16, 32, 64];
            const idx = steps.indexOf(beat.dur);
            if (idx < 0) return;
            const newIdx = idx + direction;
            if (newIdx < 0 || newIdx >= steps.length) return;
            setDuration(mIdx, bIdx, steps[newIdx]);
        }

        /** Move overflow beats to next measure. */
        function _spillMeasure(mIdx) {
            const measure = tab.measures[mIdx];
            const cap = measureCapacity(tab, measure);
            let used = 0;
            let splitAt = measure.beats.length;

            for (let i = 0; i < measure.beats.length; i++) {
                used += beatTicks(measure.beats[i]);
                if (used > cap) {
                    splitAt = i;
                    break;
                }
            }

            if (splitAt < measure.beats.length) {
                const spilled = measure.beats.splice(splitAt);
                // Ensure next measure exists
                if (mIdx + 1 >= tab.measures.length) {
                    tab.measures.push(createMeasure());
                }
                // Prepend spilled beats to next measure
                const next = tab.measures[mIdx + 1];
                // Replace the default rest beat if next measure is empty
                if (next.beats.length === 1 && next.beats[0].rest && next.beats[0].notes?.length === 0) {
                    next.beats = spilled;
                } else {
                    next.beats.unshift(...spilled);
                }
            }
        }

        /** Replace entire tab data (for loading). */
        function load(newTab) {
            snapshot();
            Object.keys(tab).forEach(k => delete tab[k]);
            Object.assign(tab, clone(newTab));
            notify();
        }

        return {
            getTab,
            undo, redo, onChange, load,
            // Beat/note mutations
            setNote, removeNote, setTechnique,
            setDuration, toggleDotted, toggleTuplet, toggleRest,
            adjustDuration,
            insertBeat, deleteBeat,
            // Measure mutations
            addMeasure, deleteMeasure,
            setChord, setChordAt, removeChord,
            // Meta
            setMeta,
        };
    }

    // ── Pitch calculation ──────────────────────────────────────

    const NOTE_NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];

    function parseNote(noteStr) {
        const match = noteStr.match(/^([A-G]#?)(\d)$/);
        if (!match) return null;
        const name = match[1];
        const octave = parseInt(match[2]);
        const idx = NOTE_NAMES.indexOf(name);
        if (idx < 0) return null;
        return idx + (octave + 1) * 12;  // MIDI number
    }

    function midiToNote(midi) {
        const name = NOTE_NAMES[midi % 12];
        const octave = Math.floor(midi / 12) - 1;
        return name + octave;
    }

    /** Get pitch for a fret on a string given tuning. String 1=high E, 6=low E. */
    function fretToPitch(string, fret, tuning = STANDARD_TUNING, capo = 0) {
        const tuningIdx = string - 1;  // string 1 → index 0
        const openNote = tuning[tuningIdx];
        if (!openNote) return null;
        const midi = parseNote(openNote);
        if (midi === null) return null;
        return midiToNote(midi + fret + capo);
    }

    /** Get frequency for a fret on a string. */
    function fretToFreq(string, fret, tuning = STANDARD_TUNING, capo = 0) {
        const tuningIdx = string - 1;
        const openNote = tuning[tuningIdx];
        if (!openNote) return null;
        const midi = parseNote(openNote);
        if (midi === null) return null;
        return 440 * Math.pow(2, (midi + fret + capo - 69) / 12);
    }

    // ── Public API ─────────────────────────────────────────────

    return {
        // Constants
        TICKS_PER_QUARTER,
        TICKS_WHOLE,
        METER_TICKS,
        STANDARD_TUNING,

        // Tick calculations
        durToTicks,
        meterTicks,
        beatTicks,
        measureUsedTicks,
        measureCapacity,
        measureStatus,

        // Factory
        createTab,
        createMeasure,
        createBeat,
        createNote,
        uid,

        // State
        createState,

        // Pitch
        fretToPitch,
        fretToFreq,
        parseNote,
        midiToNote,
        NOTE_NAMES,

        // Utils
        clone,
    };
})();

if (typeof window !== 'undefined') window.TabModel = TabModel;
