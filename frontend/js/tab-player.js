/**
 * tab-player.js — Tone.js playback engine for MusiHacks tablature.
 *
 * Schedules beats along Tone.Transport, handles guitar techniques
 * (hammer/pull, slide, bend, vibrato), metronome, cursor sync.
 */
const TabPlayer = (() => {
    'use strict';

    let _synth     = null;
    let _metro     = null;
    let _scheduled = [];
    let _onBeat    = null;
    let _onStop    = null;
    let _playing   = false;
    let _loopTab   = null;
    let _loopStart = 0;
    let _loopOpts  = {};

    // ── Synth setup ────────────────────────────────────────────

    function getSynth() {
        if (_synth) return _synth;
        if (!window.Tone) return null;

        _synth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: 'triangle8' },
            envelope: {
                attack: 0.005,
                decay: 0.3,
                sustain: 0.2,
                release: 0.8,
            },
            volume: -8,
        }).toDestination();

        return _synth;
    }

    function getMetronome() {
        if (_metro) return _metro;
        if (!window.Tone) return null;

        _metro = new Tone.MembraneSynth({
            pitchDecay: 0.01,
            octaves: 6,
            envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 },
            volume: -12,
        }).toDestination();

        return _metro;
    }

    // ── Schedule tab for playback ──────────────────────────────

    function play(tab, startMeasure = 0, opts = {}) {
        if (!window.Tone) return;
        if (_playing) stop();

        const synth = getSynth();
        if (!synth) return;

        _onBeat = opts.onBeat || null;
        _onStop = opts.onStop || null;
        _playing = true;

        Tone.Transport.cancel();
        _scheduled = [];

        const bpm = tab.bpm || 120;
        Tone.Transport.bpm.value = bpm;

        const metronome = opts.metronome && getMetronome();
        const tuning = tab.tuning || TabModel.STANDARD_TUNING;
        const capo = tab.capo || 0;

        let time = 0; // seconds from start

        for (let mi = startMeasure; mi < tab.measures.length; mi++) {
            const measure = tab.measures[mi];
            const meter = measure.meter || tab.meter || '4/4';
            const [num] = meter.split('/').map(Number);

            // Metronome for this measure
            if (metronome) {
                const meterTicks = TabModel.meterTicks(meter);
                const beatDur = 60 / bpm; // quarter note duration
                // For compound meters (6/8, 12/8), accent every 3 eighth notes
                const isCompound = meter === '6/8' || meter === '12/8';
                const metroBeats = isCompound ? num / 3 : num;
                const metroDur = isCompound ? beatDur * 1.5 : beatDur;

                for (let mb = 0; mb < metroBeats; mb++) {
                    const t = time + mb * metroDur;
                    const accent = mb === 0;
                    const id = Tone.Transport.schedule((tm) => {
                        metronome.triggerAttackRelease(accent ? 'C5' : 'C4', '32n', tm);
                    }, time + mb * metroDur);
                    _scheduled.push(id);
                }
            }

            // Schedule beats
            for (let bi = 0; bi < measure.beats.length; bi++) {
                const beat = measure.beats[bi];
                const ticks = TabModel.beatTicks(beat);
                const durSec = (ticks / TabModel.TICKS_PER_QUARTER) * (60 / bpm);

                // Cursor callback
                const capturedMi = mi;
                const capturedBi = bi;
                const beatTime = time;

                const cursorId = Tone.Transport.schedule(() => {
                    if (_onBeat) _onBeat(capturedMi, capturedBi);
                }, beatTime);
                _scheduled.push(cursorId);

                if (!beat.rest && beat.notes.length > 0) {
                    for (const note of beat.notes) {
                        if (note.dead) {
                            // Dead note: very short noise-like hit
                            const noteId = Tone.Transport.schedule((tm) => {
                                synth.triggerAttackRelease('C2', '64n', tm, 0.3);
                            }, beatTime);
                            _scheduled.push(noteId);
                            continue;
                        }

                        const pitch = TabModel.fretToPitch(note.string, note.fret, tuning, capo);
                        if (!pitch) continue;

                        const freq = TabModel.fretToFreq(note.string, note.fret, tuning, capo);

                        // Legato (hammer/pull): skip attack
                        const hasLegato = note.legato === 'hammer' || note.legato === 'pull';
                        const attackVel = hasLegato ? 0.4 : 0.8;

                        // Duration (slightly shorter for articulation)
                        const noteDur = Math.max(0.05, durSec * 0.9);

                        if (note.slide) {
                            // Slide: play start pitch then target pitch
                            const dir = (note.slide === 'up' || note.slide === 'inFromBelow' || note.slide === 'outUp') ? 1 : -1;
                            const slideMidi = TabModel.parseNote(pitch) + dir * 2;
                            const slideFrom = TabModel.midiToNote(slideMidi);
                            const slideId = Tone.Transport.schedule((tm) => {
                                synth.triggerAttackRelease(slideFrom, noteDur * 0.3, tm, attackVel * 0.6);
                                synth.triggerAttackRelease(pitch, noteDur * 0.7, tm + noteDur * 0.3, attackVel);
                            }, beatTime);
                            _scheduled.push(slideId);
                        } else if (note.bend) {
                            // Bend: play base then bent pitch; if release, return
                            const semitones = note.bend.semitones || 1;
                            const bentMidi = TabModel.parseNote(pitch) + Math.round(semitones);
                            const bentPitch = TabModel.midiToNote(bentMidi);
                            const noteId = Tone.Transport.schedule((tm) => {
                                synth.triggerAttackRelease(pitch, noteDur * 0.3, tm, attackVel);
                                synth.triggerAttackRelease(bentPitch, noteDur * (note.bend.release ? 0.4 : 0.7), tm + noteDur * 0.3, attackVel * 0.9);
                                if (note.bend.release) {
                                    synth.triggerAttackRelease(pitch, noteDur * 0.3, tm + noteDur * 0.7, attackVel * 0.7);
                                }
                            }, beatTime);
                            _scheduled.push(noteId);
                        } else if (note.vibrato) {
                            const noteId = Tone.Transport.schedule((tm) => {
                                synth.triggerAttack(pitch, tm, attackVel);
                                synth.triggerRelease(pitch, tm + noteDur);
                            }, beatTime);
                            _scheduled.push(noteId);
                        } else {
                            // Normal note
                            const noteId = Tone.Transport.schedule((tm) => {
                                synth.triggerAttackRelease(pitch, noteDur, tm, attackVel);
                            }, beatTime);
                            _scheduled.push(noteId);
                        }
                    }
                }

                time += durSec;
            }
        }

        // Schedule stop or loop at end
        if (opts.loop) {
            _loopTab = tab;
            _loopStart = startMeasure;
            _loopOpts = opts;
            const loopId = Tone.Transport.schedule(() => {
                Tone.Transport.stop();
                Tone.Transport.cancel();
                _scheduled = [];
                if (_synth) _synth.releaseAll();
                // Re-schedule from start
                if (_playing) {
                    setTimeout(() => {
                        if (_playing) play(tab, startMeasure, opts);
                    }, 50);
                }
            }, time + 0.05);
            _scheduled.push(loopId);
        } else {
            const stopId = Tone.Transport.schedule(() => {
                stop();
            }, time + 0.1);
            _scheduled.push(stopId);
        }

        // Start
        Tone.start().then(() => {
            Tone.Transport.start();
        });
    }

    function stop() {
        if (!window.Tone) return;
        _playing = false;
        Tone.Transport.stop();
        Tone.Transport.cancel();
        _scheduled = [];
        if (_synth) {
            _synth.releaseAll();
        }
        if (_onStop) {
            _onStop();
            _onStop = null;
        }
    }

    function isPlaying() {
        return _playing;
    }

    function dispose() {
        stop();
        if (_synth) { _synth.dispose(); _synth = null; }
        if (_metro) { _metro.dispose(); _metro = null; }
    }

    return { play, stop, isPlaying, dispose };
})();

if (typeof window !== 'undefined') window.TabPlayer = TabPlayer;
