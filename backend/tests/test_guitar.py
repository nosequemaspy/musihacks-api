"""
Tests for the guitar voicings module.
Validates voicing data, transposition, identification, proximity, and progressions.
"""

import pytest
from backend.theory.guitar import (
    GUITAR_VOICINGS, STANDARD_TUNING, QUALITY_TO_CHORD_TYPE,
    _EXTRA_QUALITY_PCS,
    transpose, identify, get_voicings, suggest_progression_voicings,
    get_dannylux_progressions, validate_voicing, parse_chord_symbols,
    get_guitar_lessons, get_song_examples,
)
from backend.theory.chords import CHORD_TYPES
from backend.theory.notes import note_to_pc, CHROMATIC_SHARPS


# ===========================================================================
# TestVoicingData - validate every voicing in the database
# ===========================================================================

class TestVoicingData:
    """Verify that every voicing's pitch classes match its stated quality."""

    def _get_expected_pcs(self, quality):
        """Get the set of expected pitch-class intervals for a quality."""
        chord_type_key = QUALITY_TO_CHORD_TYPE.get(quality)
        if chord_type_key and chord_type_key in CHORD_TYPES:
            return set(i % 12 for i in CHORD_TYPES[chord_type_key])
        elif quality in _EXTRA_QUALITY_PCS:
            return _EXTRA_QUALITY_PCS[quality]
        return None

    def test_all_voicings_have_valid_notes(self):
        """Every voicing must produce pitch classes that belong to its quality.
        The 5th (interval 7) may be omitted. No alien notes allowed."""
        errors = []

        for family, qualities in GUITAR_VOICINGS.items():
            for quality, voicings in qualities.items():
                expected = self._get_expected_pcs(quality)
                if expected is None:
                    errors.append(f"{family}/{quality}: no reference pitch classes")
                    continue

                for v in voicings:
                    result = validate_voicing(v, family, quality)
                    if not result["valid"]:
                        errors.append(
                            f"{family}/{quality} '{v['label']}': {result['errors']}"
                        )

        assert errors == [], f"Voicing validation failures:\n" + "\n".join(errors)

    def test_each_quality_has_exactly_one_base_per_family(self):
        """For each family+quality combo, there should be exactly 1 base voicing."""
        errors = []

        for family, qualities in GUITAR_VOICINGS.items():
            for quality, voicings in qualities.items():
                bases = [v for v in voicings if v["role"] == "base"]
                if len(bases) != 1:
                    errors.append(
                        f"{family}/{quality}: expected 1 base, got {len(bases)}"
                    )

        assert errors == [], f"Base count issues:\n" + "\n".join(errors)

    def test_all_voicings_have_six_elements(self):
        """Every voicing offset array must have exactly 6 elements."""
        for family, qualities in GUITAR_VOICINGS.items():
            for quality, voicings in qualities.items():
                for v in voicings:
                    assert len(v["offsets"]) == 6, (
                        f"{family}/{quality} '{v['label']}': "
                        f"offsets has {len(v['offsets'])} elements, expected 6"
                    )

    def test_root_string_is_sounding(self):
        """The root string for each family must not be muted."""
        root_idx = {"R6": 0, "R5": 1, "R4": 2}
        errors = []

        for family, qualities in GUITAR_VOICINGS.items():
            idx = root_idx[family]
            for quality, voicings in qualities.items():
                for v in voicings:
                    if v["offsets"][idx] is None:
                        errors.append(
                            f"{family}/{quality} '{v['label']}': root string is muted"
                        )

        assert errors == [], f"Muted root strings:\n" + "\n".join(errors)


# ===========================================================================
# TestTranspose
# ===========================================================================

class TestTranspose:
    """Test that transpose() works correctly across all frets."""

    def test_transpose_all_roots(self):
        """Transpose the maj7 R6 base through all 12 roots — no negative frets."""
        base = GUITAR_VOICINGS["R6"]["maj7"][0]
        for root in CHROMATIC_SHARPS:
            result = transpose(base, root, "R6")
            for fret in result["frets"]:
                if fret is not None:
                    assert fret >= 0, f"Negative fret {fret} for root {root}"

    def test_root_note_present(self):
        """The transposed result must contain the root note."""
        base = GUITAR_VOICINGS["R5"]["maj7"][0]
        for root in CHROMATIC_SHARPS:
            result = transpose(base, root, "R5")
            root_pc = note_to_pc(root)
            midi_pcs = set()
            for m in result["midi_notes"]:
                if m is not None:
                    midi_pcs.add(m % 12)
            assert root_pc in midi_pcs, (
                f"Root {root} (pc={root_pc}) not in MIDI notes {result['midi_notes']}"
            )

    def test_transpose_specific_amaj7(self):
        """A specific known case: Amaj7 R6 should land on fret 5."""
        base = GUITAR_VOICINGS["R6"]["maj7"][0]
        result = transpose(base, "A", "R6")
        # A on 6th string is fret 5
        assert result["frets"][0] == 5, f"Expected fret 5, got {result['frets'][0]}"

    def test_transpose_specific_d9_r5(self):
        """D9 R5 base: D on 5th string is fret 5."""
        base = GUITAR_VOICINGS["R5"]["9"][0]
        result = transpose(base, "D", "R5")
        # D on 5th string is fret 5 (A + 5 semitones = D)
        assert result["frets"][1] == 5, f"Expected fret 5, got {result['frets'][1]}"

    def test_no_negative_frets_all_families(self):
        """No negative frets in any transposition of any voicing."""
        errors = []
        for family, qualities in GUITAR_VOICINGS.items():
            for quality, voicings in qualities.items():
                for v in voicings:
                    for root in CHROMATIC_SHARPS:
                        result = transpose(v, root, family)
                        for fret in result["frets"]:
                            if fret is not None and fret < 0:
                                errors.append(
                                    f"{family}/{quality} '{v['label']}' "
                                    f"root={root}: negative fret {fret}"
                                )
        assert errors == [], f"Negative frets found:\n" + "\n".join(errors[:10])


# ===========================================================================
# TestIdentify
# ===========================================================================

class TestIdentify:
    """Test chord identification from fret arrays."""

    def test_identify_amaj7(self):
        """[5, None, 6, 6, 5, None] should be identified as Amaj7."""
        results = identify([5, None, 6, 6, 5, None])
        symbols = [r["symbol"] for r in results]
        assert "Amaj7" in symbols, f"Expected Amaj7 in {symbols}"

    def test_identify_d9(self):
        """[None, 5, 4, 5, 5, None] should be identified as D9."""
        results = identify([None, 5, 4, 5, 5, None])
        symbols = [r["symbol"] for r in results]
        assert "D9" in symbols, f"Expected D9 in {symbols}"

    def test_identify_am7(self):
        """Am7 R6 at fret 5: [5, None, 5, 5, 5, None]."""
        results = identify([5, None, 5, 5, 5, None])
        symbols = [r["symbol"] for r in results]
        assert "Am7" in symbols, f"Expected Am7 in {symbols}"

    def test_identify_gmaj7_r6(self):
        """Gmaj7 R6: [3, None, 4, 4, 3, None]."""
        results = identify([3, None, 4, 4, 3, None])
        symbols = [r["symbol"] for r in results]
        assert "Gmaj7" in symbols, f"Expected Gmaj7 in {symbols}"

    def test_identify_returns_family(self):
        """Check that identified chords include family info."""
        results = identify([5, None, 6, 6, 5, None])
        for r in results:
            if r["symbol"] == "Amaj7":
                assert r["family"] == "R6"

    def test_identify_too_few_strings(self):
        """With fewer than 3 sounding strings, return empty."""
        results = identify([5, None, None, None, None, None])
        assert results == []

    def test_identify_all_base_voicings(self):
        """Every base voicing should be identifiable when transposed to some root."""
        failures = []
        for family, qualities in GUITAR_VOICINGS.items():
            for quality, voicings in qualities.items():
                base = [v for v in voicings if v["role"] == "base"][0]
                # Transpose to A and try to identify
                transposed = transpose(base, "A", family)
                results = identify(transposed["frets"])
                expected_q = quality
                found = any(r["quality"] == expected_q for r in results)
                if not found:
                    symbols = [r["symbol"] for r in results]
                    failures.append(
                        f"{family}/{quality}: transposed to A, got {symbols}"
                    )
        assert failures == [], (
            f"Base voicings not identified:\n" + "\n".join(failures)
        )


# ===========================================================================
# TestProximity
# ===========================================================================

class TestProximity:
    """Test that progression voicings are selected by proximity."""

    def test_am7_d9_gmaj7_proximity(self):
        """Am7 → D9 → Gmaj7 should have <= 5 fret movement between chords."""
        chords = [
            {"root": "A", "quality": "m7"},
            {"root": "D", "quality": "9"},
            {"root": "G", "quality": "maj7"},
        ]
        result = suggest_progression_voicings(chords, "G")

        for i in range(len(result) - 1):
            v1 = result[i]["voicing"]
            v2 = result[i + 1]["voicing"]
            assert v1 is not None and v2 is not None, "Missing voicing"

            frets1 = [f for f in v1["frets"] if f is not None]
            frets2 = [f for f in v2["frets"] if f is not None]
            avg1 = sum(frets1) / len(frets1)
            avg2 = sum(frets2) / len(frets2)
            movement = abs(avg2 - avg1)
            assert movement <= 5, (
                f"Movement {movement:.1f} frets between chord {i} and {i+1} "
                f"(avg frets: {avg1:.1f} → {avg2:.1f})"
            )

    def test_progression_returns_all_chords(self):
        """Every chord in the input gets a voicing in the output."""
        chords = [
            {"root": "C", "quality": "maj7"},
            {"root": "A", "quality": "m7"},
            {"root": "F", "quality": "maj7"},
            {"root": "G", "quality": "9"},
        ]
        result = suggest_progression_voicings(chords, "C")
        assert len(result) == 4


# ===========================================================================
# TestDannyLuxProgressions
# ===========================================================================

class TestDannyLuxProgressions:
    """Test DannyLux progressions in all 12 keys."""

    def test_all_12_keys(self):
        """get_dannylux_progressions works for all 12 keys."""
        for root in CHROMATIC_SHARPS:
            result = get_dannylux_progressions(root)
            assert len(result) == len(get_dannylux_progressions("C")), (
                f"Key {root}: unexpected number of progressions"
            )

    def test_progressions_have_valid_chords(self):
        """Each progression chord should have a symbol and voicing with notes."""
        result = get_dannylux_progressions("D")
        for prog in result:
            assert "name" in prog
            assert "chords" in prog
            for chord in prog["chords"]:
                assert "symbol" in chord, f"Missing symbol in {prog['name']}"
                if chord.get("voicing"):
                    v = chord["voicing"]
                    assert "frets" in v
                    assert "midi_notes" in v
                    # At least 3 sounding notes
                    sounding = [m for m in v["midi_notes"] if m is not None]
                    assert len(sounding) >= 3, (
                        f"Voicing for {chord['symbol']} has only {len(sounding)} notes"
                    )

    def test_flat_key_progressions(self):
        """Progressions should work with flat keys too."""
        for key in ["Bb", "Eb", "Ab"]:
            result = get_dannylux_progressions(key)
            assert len(result) > 0, f"No progressions for key {key}"
            for prog in result:
                for chord in prog["chords"]:
                    assert chord.get("symbol"), f"Missing symbol in {key}/{prog['name']}"


# ===========================================================================
# TestParseChordSymbols
# ===========================================================================

class TestParseChordSymbols:
    def test_basic_parsing(self):
        result = parse_chord_symbols(["Dmaj7", "Bm7", "Gmaj7", "A9"])
        assert result[0] == {"root": "D", "quality": "maj7"}
        assert result[1] == {"root": "B", "quality": "m7"}
        assert result[3] == {"root": "A", "quality": "9"}

    def test_flat_root(self):
        result = parse_chord_symbols(["Bbmaj7", "Ebm7"])
        assert result[0]["root"] == "Bb"
        assert result[1]["root"] == "Eb"


# ===========================================================================
# TestLessonsAndSongs
# ===========================================================================

class TestLessonsAndSongs:
    def test_lessons_count(self):
        lessons = get_guitar_lessons()
        assert len(lessons) == 8

    def test_lessons_have_required_fields(self):
        for lesson in get_guitar_lessons():
            assert "id" in lesson
            assert "title" in lesson
            assert "description" in lesson

    def test_songs_have_sections(self):
        songs = get_song_examples()
        assert len(songs) >= 2
        for song in songs:
            assert "title" in song
            assert "key" in song
            assert "sections" in song
            for section in song["sections"]:
                assert "name" in section
                assert "chords" in section
                assert len(section["chords"]) > 0
