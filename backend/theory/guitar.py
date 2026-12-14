"""
Guitar voicings module: movable voicing shapes for corridos tumbados / regional mexicano style.
Focused on DannyLux / Eslabón Armado chord shapes — no open strings, no capo, mid-neck zone (frets 3-10).
Three families: R6 (root on 6th string), R5 (root on 5th string), R4 (root on 4th string).
"""

from .notes import note_to_pc, pc_to_note, CHROMATIC_SHARPS, CHROMATIC_FLATS, NOTE_TO_PC
from .chords import CHORD_TYPES, build_chord

# Standard tuning MIDI values: E2, A2, D3, G3, B3, E4
STANDARD_TUNING = [40, 45, 50, 55, 59, 64]

# String names for display (6th to 1st)
STRING_NAMES = ["6E", "5A", "4D", "3G", "2B", "1E"]

# ---------------------------------------------------------------------------
# GUITAR_VOICINGS
# Each voicing: {offsets, degrees, role, zone, label}
#   offsets: list of 6 ints or None (None = muted string)
#   degrees: interval degrees present (e.g. ["R","3","5","7"])
#   role: "base" or "alternativa"
#   zone: "grave", "media", or "aguda"
#   label: short descriptor
# ---------------------------------------------------------------------------

GUITAR_VOICINGS = {
    # ===================================================================
    # R6: Root on 6th string (E)
    # Base intervals at root_fret: str6=R(0), str4=b7(10), str3=b3(3), str2=5(7), str1=R(0)
    # Offset table from root_fret:
    #   str4: -1=6(9) 0=b7(10) 1=7(11) 2=R(0)
    #   str3: -1=9(2) 0=b3(3) 1=3(4) 2=4(5) 3=b5(6) 4=5(7)
    #   str2: -1=b5(6) 0=5(7) 1=#5(8) 2=6(9) 3=b7(10) 4=7(11)
    # ===================================================================
    "R6": {
        "maj7": [
            # R(str6:0), 7(str4:1), 3(str3:1), 5(str2:0)
            {"offsets": [0, None, 1, 1, 0, None], "degrees": ["R", "7", "3", "5"],
             "role": "base", "zone": "media", "label": "DannyLux maj7 R6"},
            # R(str6:0), 7(str4:1), 3(str3:1), 5(str2:0), R(str1:0)
            {"offsets": [0, None, 1, 1, 0, 0], "degrees": ["R", "7", "3", "5", "R"],
             "role": "alternativa", "zone": "media", "label": "maj7 R6 completa"},
        ],
        "6": [
            # R(str6:0), b7-1=6(str4:-1), 3(str3:1), 5(str2:0)
            {"offsets": [0, None, -1, 1, 0, None], "degrees": ["R", "6", "3", "5"],
             "role": "base", "zone": "media", "label": "6 R6 base"},
            # R(str6:0), 6(str4:-1), 3(str3:1), 6(str2:2)
            {"offsets": [0, None, -1, 1, 2, None], "degrees": ["R", "6", "3", "6"],
             "role": "alternativa", "zone": "media", "label": "6 R6 + 6ta aguda"},
        ],
        "7": [
            # R(str6:0), b7(str4:0), 3(str3:1), 5(str2:0)
            {"offsets": [0, None, 0, 1, 0, None], "degrees": ["R", "b7", "3", "5"],
             "role": "base", "zone": "media", "label": "dom7 R6"},
            # R(str6:0), b7(str4:0), 3(str3:1), 5(str2:0), R(str1:0)
            {"offsets": [0, None, 0, 1, 0, 0], "degrees": ["R", "b7", "3", "5", "R"],
             "role": "alternativa", "zone": "media", "label": "dom7 R6 completa"},
        ],
        "9": [
            # R(str6:0), b7(str4:0), 3(str3:1), 5(str2:0), 9(str1 would need off=2 but that's 9)
            # Actually str1 base=0, off2 = 2 = 9.
            {"offsets": [0, None, 0, 1, 0, 2], "degrees": ["R", "b7", "3", "5", "9"],
             "role": "base", "zone": "media", "label": "9 R6"},
        ],
        "13": [
            # R(str6:0), b7(str4:0), 3(str3:1), 6/13(str2:2)
            {"offsets": [0, None, 0, 1, 2, None], "degrees": ["R", "b7", "3", "13"],
             "role": "base", "zone": "media", "label": "13 R6"},
        ],
        "7#5": [
            # R(str6:0), b7(str4:0), 3(str3:1), #5(str2:1)
            {"offsets": [0, None, 0, 1, 1, None], "degrees": ["R", "b7", "3", "#5"],
             "role": "base", "zone": "media", "label": "7#5 R6"},
        ],
        "m7": [
            # R(str6:0), b7(str4:0), b3(str3:0), 5(str2:0)
            {"offsets": [0, None, 0, 0, 0, None], "degrees": ["R", "b7", "b3", "5"],
             "role": "base", "zone": "media", "label": "DannyLux m7 R6"},
            # + R on str1
            {"offsets": [0, None, 0, 0, 0, 0], "degrees": ["R", "b7", "b3", "5", "R"],
             "role": "alternativa", "zone": "media", "label": "m7 R6 completa"},
        ],
        "m6": [
            # R(str6:0), 6(str4:-1), b3(str3:0), 5(str2:0)
            {"offsets": [0, None, -1, 0, 0, None], "degrees": ["R", "6", "b3", "5"],
             "role": "base", "zone": "media", "label": "m6 R6"},
            # R(str6:0), 6(str4:-1), b3(str3:0), 6(str2:2)
            {"offsets": [0, None, -1, 0, 2, None], "degrees": ["R", "6", "b3", "6"],
             "role": "alternativa", "zone": "media", "label": "m6 R6 var"},
        ],
        "m7b5": [
            # R(str6:0), b7(str4:0), b3(str3:0), b5(str2:-1)
            {"offsets": [0, None, 0, 0, -1, None], "degrees": ["R", "b7", "b3", "b5"],
             "role": "base", "zone": "media", "label": "m7b5 R6"},
        ],
        "dim7": [
            # R(str6:0), bb7/6(str4:-1), b3(str3:0), b5(str2:-1)
            {"offsets": [0, None, -1, 0, -1, None], "degrees": ["R", "bb7", "b3", "b5"],
             "role": "base", "zone": "media", "label": "dim7 R6"},
        ],
    },
    # ===================================================================
    # R5: Root on 5th string (A)
    # Base intervals at root_fret: str5=R(0), str4=4(5), str3=b7(10), str2=9(2), str1=5(7)
    # Offset table from root_fret:
    #   str4: -1=3(4) 0=4(5) 1=b5(6) 2=5(7) 3=#5(8) 4=6(9)
    #   str3: -1=6(9) 0=b7(10) 1=7(11) 2=R(0) 3=b9(1) 4=9(2)
    #   str2: -1=b9(1) 0=9(2) 1=b3(3) 2=3(4) 3=4(5) 4=b5(6)
    #   str1: -1=b5(6) 0=5(7) 1=#5(8) 2=6(9) 3=b7(10) 4=7(11)
    # ===================================================================
    "R5": {
        "maj7": [
            # R(str5:0), 5(str4:2), 7(str3:1), 3(str2:2), R(str1 would need off=5=R... too far)
            # Better: R(str5:0), 5(str4:2), 7(str3:1), 3(str2:2), 5(str1:0)
            {"offsets": [None, 0, 2, 1, 2, 0], "degrees": ["R", "5", "7", "3", "5"],
             "role": "base", "zone": "media", "label": "DannyLux maj7 R5"},
            # Short version without str1
            {"offsets": [None, 0, 2, 1, 2, None], "degrees": ["R", "5", "7", "3"],
             "role": "alternativa", "zone": "media", "label": "maj7 R5 corta"},
        ],
        "maj9": [
            # R(str5:0), 5(str4:2), 7(str3:1), 9(str2:0), 5(str1:0)
            {"offsets": [None, 0, 2, 1, 0, 0], "degrees": ["R", "5", "7", "9", "5"],
             "role": "base", "zone": "media", "label": "maj9 R5"},
        ],
        "6/9": [
            # R(str5:0), 5(str4:2), 6(str3:-1), 9(str2:0), 5(str1:0)
            {"offsets": [None, 0, 2, -1, 0, 0], "degrees": ["R", "5", "6", "9", "5"],
             "role": "base", "zone": "media", "label": "6/9 R5"},
        ],
        "6": [
            # R(str5:0), 5(str4:2), 6(str3:-1), 3(str2:2), 5(str1:0)
            {"offsets": [None, 0, 2, -1, 2, 0], "degrees": ["R", "5", "6", "3", "5"],
             "role": "base", "zone": "media", "label": "6 R5"},
            # Short version
            {"offsets": [None, 0, 2, -1, 2, None], "degrees": ["R", "5", "6", "3"],
             "role": "alternativa", "zone": "media", "label": "6 R5 corta"},
        ],
        "7": [
            # R(str5:0), 5(str4:2), b7(str3:0), 3(str2:2), 5(str1:0)
            {"offsets": [None, 0, 2, 0, 2, 0], "degrees": ["R", "5", "b7", "3", "5"],
             "role": "base", "zone": "media", "label": "dom7 R5"},
            # Short version
            {"offsets": [None, 0, 2, 0, 2, None], "degrees": ["R", "5", "b7", "3"],
             "role": "alternativa", "zone": "media", "label": "dom7 R5 corta"},
        ],
        "9": [
            # R(str5:0), 3(str4:-1), b7(str3:0), 9(str2:0) — compact DannyLux shape
            {"offsets": [None, 0, -1, 0, 0, None], "degrees": ["R", "3", "b7", "9"],
             "role": "base", "zone": "media", "label": "DannyLux 9 R5"},
            # R(str5:0), 5(str4:2), b7(str3:0), 9(str2:0), 5(str1:0)
            {"offsets": [None, 0, 2, 0, 0, 0], "degrees": ["R", "5", "b7", "9", "5"],
             "role": "alternativa", "zone": "media", "label": "9 R5 completa"},
        ],
        "13": [
            # R(str5:0), 5(str4:2), b7(str3:0), 3(str2:2), 6/13(str1:2)
            {"offsets": [None, 0, 2, 0, 2, 2], "degrees": ["R", "5", "b7", "3", "13"],
             "role": "base", "zone": "media", "label": "13 R5"},
        ],
        "7#5": [
            # R(str5:0), #5(str4:3), b7(str3:0), 3(str2:2)
            {"offsets": [None, 0, 3, 0, 2, None], "degrees": ["R", "#5", "b7", "3"],
             "role": "base", "zone": "media", "label": "7#5 R5"},
        ],
        "7b9": [
            # R(str5:0), 3(str4:-1), b7(str3:0), b9(str2:-1)
            {"offsets": [None, 0, -1, 0, -1, None], "degrees": ["R", "3", "b7", "b9"],
             "role": "base", "zone": "media", "label": "7b9 R5"},
        ],
        "m7": [
            # R(str5:0), 5(str4:2), b7(str3:0), b3(str2:1), 5(str1:0)
            {"offsets": [None, 0, 2, 0, 1, 0], "degrees": ["R", "5", "b7", "b3", "5"],
             "role": "base", "zone": "media", "label": "DannyLux m7 R5"},
            # Short version
            {"offsets": [None, 0, 2, 0, 1, None], "degrees": ["R", "5", "b7", "b3"],
             "role": "alternativa", "zone": "media", "label": "m7 R5 corta"},
        ],
        "m9": [
            # R(str5:0), 5(str4:2), b7(str3:0), 9(str2:0), 5(str1:0)
            {"offsets": [None, 0, 2, 0, 0, 0], "degrees": ["R", "5", "b7", "9", "5"],
             "role": "base", "zone": "media", "label": "m9 R5"},
        ],
        "m6": [
            # R(str5:0), 5(str4:2), 6(str3:-1), b3(str2:1), 5(str1:0)
            {"offsets": [None, 0, 2, -1, 1, 0], "degrees": ["R", "5", "6", "b3", "5"],
             "role": "base", "zone": "media", "label": "m6 R5"},
        ],
        "m7b5": [
            # R(str5:0), b5(str4:1), b7(str3:0), b3(str2:1)
            {"offsets": [None, 0, 1, 0, 1, None], "degrees": ["R", "b5", "b7", "b3"],
             "role": "base", "zone": "media", "label": "m7b5 R5"},
        ],
        "dim7": [
            # R(str5:0), b5(str4:1), bb7/6(str3:-1), b3(str2:1)
            {"offsets": [None, 0, 1, -1, 1, None], "degrees": ["R", "b5", "bb7", "b3"],
             "role": "base", "zone": "media", "label": "dim7 R5"},
        ],
    },
    # ===================================================================
    # R4: Root on 4th string (D)
    # Base intervals at root_fret: str4=R(0), str3=4(5), str2=6(9), str1=9(2)
    # Offset table from root_fret:
    #   str3: -1=3(4) 0=4(5) 1=b5(6) 2=5(7) 3=#5(8) 4=6(9)
    #   str2: -1=#5(8) 0=6(9) 1=b7(10) 2=7(11) 3=R(0) 4=b9(1)
    #   str1: -1=b9(1) 0=9(2) 1=b3(3) 2=3(4) 3=4(5) 4=b5(6)
    # ===================================================================
    "R4": {
        "maj7": [
            # R(str4:0), 5(str3:2), 7(str2:2), 3(str1:2)
            {"offsets": [None, None, 0, 2, 2, 2], "degrees": ["R", "5", "7", "3"],
             "role": "base", "zone": "aguda", "label": "maj7 R4"},
        ],
        "7": [
            # R(str4:0), 5(str3:2), b7(str2:1), 3(str1:2)
            {"offsets": [None, None, 0, 2, 1, 2], "degrees": ["R", "5", "b7", "3"],
             "role": "base", "zone": "aguda", "label": "dom7 R4"},
        ],
        "9": [
            # R(str4:0), 5(str3:2), b7(str2:1), 9(str1:0)
            {"offsets": [None, None, 0, 2, 1, 0], "degrees": ["R", "5", "b7", "9"],
             "role": "base", "zone": "aguda", "label": "9 R4"},
        ],
        "m7": [
            # R(str4:0), 5(str3:2), b7(str2:1), b3(str1:1)
            {"offsets": [None, None, 0, 2, 1, 1], "degrees": ["R", "5", "b7", "b3"],
             "role": "base", "zone": "aguda", "label": "m7 R4"},
        ],
        "m7b5": [
            # R(str4:0), b5(str3:1), b7(str2:1), b3(str1:1)
            {"offsets": [None, None, 0, 1, 1, 1], "degrees": ["R", "b5", "b7", "b3"],
             "role": "base", "zone": "aguda", "label": "m7b5 R4"},
        ],
        "dim7": [
            # R(str4:0), b5(str3:1), bb7/6(str2:0), b3(str1:1)
            {"offsets": [None, None, 0, 1, 0, 1], "degrees": ["R", "b5", "bb7", "b3"],
             "role": "base", "zone": "aguda", "label": "dim7 R4"},
        ],
    },
}

# ---------------------------------------------------------------------------
# Quality to CHORD_TYPES key mapping for validation
# ---------------------------------------------------------------------------
QUALITY_TO_CHORD_TYPE = {
    "maj7": "major7",
    "6": "6",
    "7": "dominant7",
    "9": "dominant9",
    "13": "dominant13",
    "7#5": "augmented7",
    "7b9": None,  # Not in CHORD_TYPES — validated manually
    "6/9": None,  # Not in CHORD_TYPES — validated manually
    "m7": "minor7",
    "m6": "minor6",
    "m9": "minor9",
    "m7b5": "half_diminished7",
    "dim7": "diminished7",
    "maj9": "major9",
}

# Pitch-class sets for qualities not in CHORD_TYPES
_EXTRA_QUALITY_PCS = {
    "7b9": {0, 4, 7, 10, 1},     # R 3 5 b7 b9
    "6/9": {0, 4, 7, 9, 2},      # R 3 5 6 9
}

# Guitar-specific pitch class sets for identification.
# Extended chords on guitar omit many notes (11th, some 5ths).
# These sets list the notes that MUST be present plus optional ones.
# Format: (required_pcs, full_pcs) — a voicing matches if its notes are
# all within full_pcs AND contain all required_pcs.
_GUITAR_IDENTIFY_PCS = {
    # (required_pcs, full_allowed_pcs) — on guitar, 3rd and 5th are often omitted
    "9":    (frozenset({0, 10, 2}),    frozenset({0, 4, 7, 10, 2})),      # R b7 9 (+3,5 opt)
    "13":   (frozenset({0, 10, 9}),    frozenset({0, 4, 7, 10, 9, 2})),   # R b7 13 (+3,5,9 opt)
    "maj9": (frozenset({0, 11, 2}),    frozenset({0, 4, 7, 11, 2})),      # R 7 9 (+3,5 opt)
    "m9":   (frozenset({0, 10, 2}),    frozenset({0, 3, 7, 10, 2})),      # R b7 9 (+b3,5 opt)
    "6/9":  (frozenset({0, 9, 2}),     frozenset({0, 4, 7, 9, 2})),       # R 6 9 (+3,5 opt)
    "7b9":  (frozenset({0, 4, 10, 1}), frozenset({0, 4, 7, 10, 1})),      # R 3 b7 b9 (+5 opt)
    "7#5":  (frozenset({0, 4, 8, 10}), frozenset({0, 4, 8, 10})),         # R 3 #5 b7
}

# Degree label to semitone offset (for validation)
DEGREE_TO_SEMITONE = {
    "R": 0, "b2": 1, "2": 2, "b3": 3, "3": 4, "4": 5,
    "b5": 6, "5": 7, "#5": 8, "6": 9, "bb7": 9, "b7": 10, "7": 11,
    "b9": 1, "9": 2, "b13": 8, "13": 9,
}

# ---------------------------------------------------------------------------
# Function-to-voicing-quality map (what chord qualities work for each
# harmonic function in the DannyLux style)
# ---------------------------------------------------------------------------
FUNCTION_VOICING_MAP = {
    "I":   ["maj7", "maj9", "6/9", "6"],
    "IV":  ["maj7", "maj9"],
    "IVm": ["m6", "m7"],
    "V":   ["9", "13", "7#5", "7b9", "7"],
    "ii":  ["m7", "m9"],
    "iii": ["m7"],
    "vi":  ["m7", "m9"],
    "vii": ["m7b5", "dim7"],
    "V/X": ["9", "13", "7"],
}

# ---------------------------------------------------------------------------
# DannyLux-style progression templates (using Nashville numerals)
# Each has: name, numerals, description, artist reference
# ---------------------------------------------------------------------------
DANNYLUX_PROGRESSIONS = [
    {
        "name": "Corrido Sad",
        "numerals": ["Imaj7", "vim7", "IVmaj7", "IVm6", "V9"],
        "description": "La progresión clásica del corrido tumbado triste. El IVm6 da el color melancólico.",
        "artist": "DannyLux, Eslabón Armado",
    },
    {
        "name": "ii-V-I Regional",
        "numerals": ["iim7", "V9", "Imaj7"],
        "description": "El ii-V-I jazzy adaptado al regional mexicano. Movimiento mínimo de dedos.",
        "artist": "DannyLux",
    },
    {
        "name": "Descenso cromático de 6tas",
        "numerals": ["I6", "bVII6", "VII6", "V7#5", "Imaj7"],
        "description": "Bajada cromática de acordes con sexta, muy emotiva. Resuelve por dominante alterado.",
        "artist": "DannyLux",
    },
    {
        "name": "Plagal sad",
        "numerals": ["Imaj7", "IVmaj7", "IVm6", "Imaj7"],
        "description": "Movimiento plagal con color menor. El IVm6 → I es la cadencia más triste del estilo.",
        "artist": "Eslabón Armado",
    },
    {
        "name": "Deceptiva sad",
        "numerals": ["Imaj7", "vim7", "IVmaj7", "V9", "vim7"],
        "description": "Termina en vi en lugar de I — cadencia deceptiva que nunca resuelve del todo.",
        "artist": "DannyLux",
    },
    {
        "name": "Waltz tumbado",
        "numerals": ["Imaj7", "iiim7", "vim7", "IVmaj7", "V9"],
        "description": "En 3/4, pasa por todos los grados menores antes de resolver. Muy emotivo.",
        "artist": "DannyLux, Peso Pluma",
    },
]

# ---------------------------------------------------------------------------
# Song examples with per-section voicing maps
# ---------------------------------------------------------------------------
SONG_EXAMPLES = [
    {
        "title": "Un millón de primaveras",
        "artist": "DannyLux",
        "key": "D",
        "sections": [
            {
                "name": "Intro",
                "chords": [
                    {"symbol": "Dmaj7", "root": "D", "quality": "maj7", "family": "R5",
                     "frets": [None, 5, 7, 6, 7, 5]},
                    {"symbol": "Bm7", "root": "B", "quality": "m7", "family": "R6",
                     "frets": [7, None, 7, 7, 7, None]},
                    {"symbol": "Gmaj7", "root": "G", "quality": "maj7", "family": "R6",
                     "frets": [3, None, 4, 4, 3, None]},
                    {"symbol": "Gm6", "root": "G", "quality": "m6", "family": "R6",
                     "frets": [3, None, 2, 3, 3, None]},
                    {"symbol": "A9", "root": "A", "quality": "9", "family": "R5",
                     "frets": [None, 12, 11, 12, 12, None]},
                ],
            },
            {
                "name": "Verso",
                "chords": [
                    {"symbol": "Dmaj7", "root": "D", "quality": "maj7", "family": "R5",
                     "frets": [None, 5, 7, 6, 7, 5]},
                    {"symbol": "Bm7", "root": "B", "quality": "m7", "family": "R6",
                     "frets": [7, None, 7, 7, 7, None]},
                    {"symbol": "Gmaj7", "root": "G", "quality": "maj7", "family": "R6",
                     "frets": [3, None, 4, 4, 3, None]},
                    {"symbol": "A9", "root": "A", "quality": "9", "family": "R5",
                     "frets": [None, 12, 11, 12, 12, None]},
                ],
            },
            {
                "name": "Coro",
                "chords": [
                    {"symbol": "Dmaj7", "root": "D", "quality": "maj7", "family": "R5",
                     "frets": [None, 5, 7, 6, 7, 5]},
                    {"symbol": "Bm7", "root": "B", "quality": "m7", "family": "R5",
                     "frets": [None, 2, 4, 2, 3, 2]},
                    {"symbol": "Gmaj7", "root": "G", "quality": "maj7", "family": "R5",
                     "frets": [None, 10, 12, 11, 12, 10]},
                    {"symbol": "Gm6", "root": "G", "quality": "m6", "family": "R5",
                     "frets": [None, 10, 12, 9, 11, 10]},
                    {"symbol": "A9", "root": "A", "quality": "9", "family": "R5",
                     "frets": [None, 12, 11, 12, 12, None]},
                ],
            },
        ],
    },
    {
        "title": "Tu falta de querer",
        "artist": "Mon Laferte / DannyLux cover",
        "key": "Bb",
        "sections": [
            {
                "name": "Intro / Verso",
                "chords": [
                    {"symbol": "Bbmaj7", "root": "Bb", "quality": "maj7", "family": "R6",
                     "frets": [6, None, 7, 7, 6, None]},
                    {"symbol": "Gm7", "root": "G", "quality": "m7", "family": "R6",
                     "frets": [3, None, 3, 3, 3, None]},
                    {"symbol": "Ebmaj7", "root": "Eb", "quality": "maj7", "family": "R5",
                     "frets": [None, 6, 8, 7, 8, 6]},
                    {"symbol": "F9", "root": "F", "quality": "9", "family": "R5",
                     "frets": [None, 8, 7, 8, 8, None]},
                ],
            },
            {
                "name": "Coro",
                "chords": [
                    {"symbol": "Bbmaj7", "root": "Bb", "quality": "maj7", "family": "R6",
                     "frets": [6, None, 7, 7, 6, None]},
                    {"symbol": "Gm7", "root": "G", "quality": "m7", "family": "R6",
                     "frets": [3, None, 3, 3, 3, None]},
                    {"symbol": "Ebmaj7", "root": "Eb", "quality": "maj7", "family": "R6",
                     "frets": [11, None, 12, 12, 11, None]},
                    {"symbol": "Ebm6", "root": "Eb", "quality": "m6", "family": "R6",
                     "frets": [11, None, 10, 11, 11, None]},
                    {"symbol": "F9", "root": "F", "quality": "9", "family": "R5",
                     "frets": [None, 8, 7, 8, 8, None]},
                ],
            },
        ],
    },
]

# ---------------------------------------------------------------------------
# Guitar lessons metadata (8 lessons)
# ---------------------------------------------------------------------------
GUITAR_LESSONS = [
    {
        "id": "g1", "unit": 1, "title": "Lectura de notación de voicings",
        "description": "R6 vs R5, x = muteada, cómo mutear cuerdas con la palma y dedos.",
    },
    {
        "id": "g2", "unit": 2, "title": "Formas R6 — raíz en 6ta cuerda",
        "description": "Tabla completa de formas R6 y práctica de trasladar por el mástil.",
    },
    {
        "id": "g3", "unit": 3, "title": "Formas R5 — raíz en 5ta cuerda",
        "description": "Tabla completa de formas R5. Comparación con R6.",
    },
    {
        "id": "g4", "unit": 4, "title": "ii-V-I movible",
        "description": "Am7 → D9 → Gmaj7 con movimiento mínimo de dedos.",
    },
    {
        "id": "g5", "unit": 5, "title": "Elegir voicing según función",
        "description": "I → maj7, IV → maj7 → IVm6, V → 9/13. Sustituciones funcionales.",
    },
    {
        "id": "g6", "unit": 6, "title": "Transiciones y adornos",
        "description": "Cromático, dim de paso, bajada de 6tas, IV → IVm6 → I.",
    },
    {
        "id": "g7", "unit": 7, "title": "Bajo alternado",
        "description": "En R5, alternar raíz con 6ta cuerda mismo traste para ritmo.",
    },
    {
        "id": "g8", "unit": 8, "title": "Aplicación a canciones",
        "description": "Mapas de 'Un millón de primaveras' y 'Tu falta de querer' con voicings exactos.",
    },
]


# ===========================================================================
# FUNCTIONS
# ===========================================================================

def _root_fret_for_family(root_pc: int, family: str) -> int:
    """Calculate the fret position where the root note falls for a given family."""
    if family == "R6":
        # 6th string is E (MIDI 40, pc=4)
        return (root_pc - 4) % 12
    elif family == "R5":
        # 5th string is A (MIDI 45, pc=9)
        return (root_pc - 9) % 12
    elif family == "R4":
        # 4th string is D (MIDI 50, pc=2)
        return (root_pc - 2) % 12
    else:
        raise ValueError(f"Unknown family: {family}")


def transpose(voicing: dict, root: str, family: str) -> dict:
    """
    Transpose a voicing shape to an absolute fret position for the given root.
    Returns dict with: frets, midi_notes, note_names, min_fret, max_fret.
    """
    root_pc = note_to_pc(root)
    root_fret = _root_fret_for_family(root_pc, family)
    # Push to reasonable position (avoid fret 0 open strings)
    if root_fret == 0:
        root_fret = 12

    offsets = voicing["offsets"]
    frets = []
    midi_notes = []
    note_names = []

    use_flats = "b" in root or root in {"F", "Bb", "Eb", "Ab", "Db", "Gb"}

    for i, offset in enumerate(offsets):
        if offset is None:
            frets.append(None)
            midi_notes.append(None)
            note_names.append(None)
        else:
            fret = root_fret + offset
            if fret < 0:
                fret += 12
            frets.append(fret)
            midi = STANDARD_TUNING[i] + fret
            midi_notes.append(midi)
            pc = midi % 12
            name = CHROMATIC_FLATS[pc] if use_flats else CHROMATIC_SHARPS[pc]
            note_names.append(name)

    sounding_frets = [f for f in frets if f is not None]
    return {
        "frets": frets,
        "midi_notes": midi_notes,
        "note_names": note_names,
        "min_fret": min(sounding_frets) if sounding_frets else 0,
        "max_fret": max(sounding_frets) if sounding_frets else 0,
    }


def identify(frets: list) -> list[dict]:
    """
    Identify chord name(s) from an array of 6 fret numbers (None = muted).
    Returns list of possible chords, each with: symbol, root, quality, family.
    """
    if len(frets) != 6:
        raise ValueError("frets must have exactly 6 elements")

    # Calculate MIDI notes for sounding strings
    midi_notes = []
    sounding_indices = []
    for i, f in enumerate(frets):
        if f is not None:
            midi_notes.append(STANDARD_TUNING[i] + f)
            sounding_indices.append(i)

    if len(midi_notes) < 3:
        return []

    pcs = set(m % 12 for m in midi_notes)

    results = []

    quality_symbol_map = {
        "maj7": "maj7", "6": "6", "7": "7", "9": "9", "13": "13",
        "7#5": "7#5", "7b9": "7b9", "6/9": "6/9",
        "m7": "m7", "m6": "m6", "m9": "m9",
        "m7b5": "m7b5", "dim7": "dim7", "maj9": "maj9",
    }

    def _find_family(root_pc):
        for idx in sounding_indices:
            note_midi = STANDARD_TUNING[idx] + frets[idx]
            if note_midi % 12 == root_pc:
                if idx == 0:
                    return "R6"
                elif idx == 1:
                    return "R5"
                elif idx == 2:
                    return "R4"
                break
        return None

    def _add_result(root_pc, quality, score=0):
        use_flats = root_pc in {1, 3, 5, 6, 8, 10}
        root_name = CHROMATIC_FLATS[root_pc] if use_flats else CHROMATIC_SHARPS[root_pc]
        symbol = root_name + quality_symbol_map.get(quality, quality)
        results.append({
            "symbol": symbol,
            "root": root_name,
            "quality": quality,
            "family": _find_family(root_pc),
            "_score": score,
        })

    # Try each sounding note as potential root
    for root_pc in pcs:
        intervals_from_root = set((pc - root_pc) % 12 for pc in pcs)

        # 1. Check guitar-specific extended chord patterns first
        for quality, (required, full) in _GUITAR_IDENTIFY_PCS.items():
            if required.issubset(intervals_from_root) and intervals_from_root.issubset(full):
                _add_result(root_pc, quality, score=5)

        # 2. Check standard CHORD_TYPES-based qualities
        for quality, chord_type_key in QUALITY_TO_CHORD_TYPE.items():
            # Skip qualities already handled by guitar-specific sets
            if quality in _GUITAR_IDENTIFY_PCS:
                continue

            if chord_type_key is not None and chord_type_key in CHORD_TYPES:
                expected_pcs = set(i % 12 for i in CHORD_TYPES[chord_type_key])
            elif quality in _EXTRA_QUALITY_PCS:
                expected_pcs = _EXTRA_QUALITY_PCS[quality]
            else:
                continue

            # Allow omitted 5th (pc 7 from root)
            required = expected_pcs - {7}
            present = intervals_from_root

            if required.issubset(present) and present.issubset(expected_pcs):
                _add_result(root_pc, quality, score=0)

    # Sort by score (prefer simpler/more specific matches), deduplicate by symbol
    results.sort(key=lambda x: x.get("_score", 0))
    seen = set()
    unique = []
    for r in results:
        r.pop("_score", None)
        if r["symbol"] not in seen:
            seen.add(r["symbol"])
            unique.append(r)

    return unique


def get_voicings(root: str, quality: str, family: str = None) -> list[dict]:
    """
    Get all voicings for a root note and quality, optionally filtered by family.
    Each voicing is transposed to the correct fret position.
    Returns list of dicts with: family, role, label, zone, degrees, frets, midi_notes, note_names, min_fret, max_fret.
    """
    root_pc = note_to_pc(root)
    results = []

    families = [family] if family else ["R6", "R5", "R4"]

    for fam in families:
        if fam not in GUITAR_VOICINGS:
            continue
        if quality not in GUITAR_VOICINGS[fam]:
            continue

        for voicing in GUITAR_VOICINGS[fam][quality]:
            transposed = transpose(voicing, root, fam)
            results.append({
                "family": fam,
                "role": voicing["role"],
                "label": voicing["label"],
                "zone": voicing["zone"],
                "degrees": voicing["degrees"],
                **transposed,
            })

    # Sort: base first, then by min_fret for proximity
    results.sort(key=lambda v: (0 if v["role"] == "base" else 1, v["min_fret"]))
    return results


def suggest_voicings_by_function(root: str, key: str, function: str) -> dict:
    """
    Suggest voicing qualities based on harmonic function.
    Returns dict with: root, key, function, suggestions (list of quality + voicings).
    """
    fn = function.strip()
    qualities = FUNCTION_VOICING_MAP.get(fn, ["maj7"])

    suggestions = []
    for q in qualities:
        voicings = get_voicings(root, q)
        if voicings:
            suggestions.append({
                "quality": q,
                "voicings": voicings,
            })

    return {
        "root": root,
        "key": key,
        "function": fn,
        "suggested_qualities": qualities,
        "suggestions": suggestions,
    }


def _voicing_center(voicing: dict) -> float:
    """Average fret position of a voicing (for proximity sorting)."""
    frets = [f for f in voicing["frets"] if f is not None]
    return sum(frets) / len(frets) if frets else 0


def suggest_progression_voicings(chords: list[dict], key: str = None) -> list[dict]:
    """
    Given a list of chords [{root, quality}], suggest voicings that minimize
    hand movement (greedy nearest-neighbor proximity).
    Returns list of dicts: each chord with its best voicing.
    """
    result = []
    prev_center = 5.0  # Start around fret 5

    for chord in chords:
        root = chord["root"]
        quality = chord.get("quality", "maj7")

        candidates = get_voicings(root, quality)
        if not candidates:
            # Fallback: try maj7
            candidates = get_voicings(root, "maj7")

        if not candidates:
            result.append({"root": root, "quality": quality, "voicing": None})
            continue

        # Pick closest to previous chord position
        best = min(candidates, key=lambda v: abs(_voicing_center(v) - prev_center))
        prev_center = _voicing_center(best)

        result.append({
            "root": root,
            "quality": quality,
            "symbol": root + _quality_to_symbol(quality),
            "voicing": best,
        })

    return result


def _quality_to_symbol(quality: str) -> str:
    """Convert quality key to display symbol."""
    sym_map = {
        "maj7": "maj7", "6": "6", "7": "7", "9": "9", "13": "13",
        "7#5": "7#5", "7b9": "7b9", "6/9": "6/9",
        "m7": "m7", "m6": "m6", "m9": "m9",
        "m7b5": "m7b5", "dim7": "dim7", "maj9": "maj9",
    }
    return sym_map.get(quality, quality)


def _numeral_to_chord(numeral: str, key: str) -> dict:
    """
    Parse a Nashville numeral (e.g. 'Imaj7', 'vim7', 'IVm6') into
    {root, quality, symbol} in the given key.
    """
    from .scales import generate_scale
    scale = generate_scale(key, "major")

    # Map Roman numerals to scale degree index (0-based)
    numeral_map = {
        "I": 0, "II": 1, "III": 2, "IV": 3, "V": 4, "VI": 5, "VII": 6,
        "i": 0, "ii": 1, "iii": 2, "iv": 3, "v": 4, "vi": 5, "vii": 6,
    }

    # Handle chromatic alterations (bVII, etc.)
    working = numeral
    chromatic_offset = 0
    while working.startswith("b"):
        chromatic_offset -= 1
        working = working[1:]
    while working.startswith("#"):
        chromatic_offset += 1
        working = working[1:]

    # Extract the Roman numeral part
    roman = ""
    quality_part = ""
    for i, ch in enumerate(working):
        if ch.upper() in "IVX":
            roman += ch
        else:
            quality_part = working[i:]
            break

    if not roman:
        roman = working
        quality_part = ""

    roman_upper = roman.upper()
    if roman_upper not in numeral_map:
        raise ValueError(f"Unknown numeral: {numeral}")

    degree_idx = numeral_map[roman_upper]
    root_note = scale[degree_idx]

    # Apply chromatic offset
    if chromatic_offset != 0:
        root_pc = (note_to_pc(root_note) + chromatic_offset) % 12
        use_flats = "b" in key or key in {"F", "Bb", "Eb", "Ab", "Db", "Gb"}
        root_note = CHROMATIC_FLATS[root_pc] if use_flats else CHROMATIC_SHARPS[root_pc]

    # Default quality from case
    if not quality_part:
        quality_part = "maj7" if roman[0].isupper() else "m7"

    symbol = root_note + _quality_to_symbol(quality_part)

    return {
        "root": root_note,
        "quality": quality_part,
        "symbol": symbol,
    }


def get_dannylux_progressions(key: str) -> list[dict]:
    """
    Return all DannyLux progression templates realized in the given key,
    with voicings selected by proximity.
    """
    results = []

    for prog in DANNYLUX_PROGRESSIONS:
        chords = []
        for numeral in prog["numerals"]:
            try:
                chord = _numeral_to_chord(numeral, key)
                chords.append(chord)
            except (ValueError, IndexError):
                chords.append({"root": "?", "quality": "maj7", "symbol": numeral})

        # Get voicings by proximity
        voiced = suggest_progression_voicings(chords, key)

        results.append({
            "name": prog["name"],
            "description": prog["description"],
            "artist": prog["artist"],
            "numerals": prog["numerals"],
            "key": key,
            "chords": voiced,
        })

    return results


def get_guitar_lessons() -> list[dict]:
    """Return guitar lesson metadata."""
    return GUITAR_LESSONS


def get_song_examples() -> list[dict]:
    """Return song examples with voicing maps."""
    return SONG_EXAMPLES


def parse_chord_symbols(symbols: list[str]) -> list[dict]:
    """
    Parse chord symbol strings like 'Dmaj7', 'Bm7' into [{root, quality}].
    """
    results = []
    for sym in symbols:
        sym = sym.strip()
        if not sym:
            continue

        # Extract root (1-2 chars: letter + optional accidental)
        root = sym[0]
        rest = sym[1:]
        if rest and rest[0] in "#b":
            root += rest[0]
            rest = rest[1:]

        # Map suffix to quality
        suffix_map = {
            "maj7": "maj7", "maj9": "maj9", "m7": "m7", "m9": "m9",
            "m6": "m6", "m7b5": "m7b5", "dim7": "dim7",
            "7#5": "7#5", "7b9": "7b9", "6/9": "6/9",
            "9": "9", "13": "13", "7": "7", "6": "6",
        }

        quality = "maj7"  # default
        # Try longest suffix first
        for suffix in sorted(suffix_map.keys(), key=len, reverse=True):
            if rest == suffix:
                quality = suffix_map[suffix]
                break

        results.append({"root": root, "quality": quality})

    return results


def validate_voicing(voicing: dict, family: str, quality: str) -> dict:
    """
    Validate that a voicing's notes match the expected chord quality.
    Returns {valid: bool, errors: [str], notes_pcs: set, expected_pcs: set}.
    Uses C as reference root (fret offsets applied to open string tuning).
    """
    # Determine root string
    if family == "R6":
        root_string = 0
        open_pc = 4  # E
    elif family == "R5":
        root_string = 1
        open_pc = 9  # A
    elif family == "R4":
        root_string = 2
        open_pc = 2  # D
    else:
        return {"valid": False, "errors": [f"Unknown family: {family}"]}

    offsets = voicing["offsets"]

    # Find root fret (the offset of the root string should be 0 for the shape)
    root_offset = offsets[root_string]
    if root_offset is None:
        return {"valid": False, "errors": ["Root string is muted"]}

    # For validation, use root = C (pc=0). Calculate root fret for C.
    root_pc = 0
    root_fret = (root_pc - (STANDARD_TUNING[root_string] % 12)) % 12
    if root_fret == 0:
        root_fret = 12

    # Get sounding pitch classes
    actual_pcs = set()
    for i, offset in enumerate(offsets):
        if offset is not None:
            fret = root_fret + offset
            midi = STANDARD_TUNING[i] + fret
            pc = (midi - root_pc) % 12  # interval from root
            actual_pcs.add(pc)

    # Get expected pitch classes
    chord_type_key = QUALITY_TO_CHORD_TYPE.get(quality)
    if chord_type_key and chord_type_key in CHORD_TYPES:
        expected_pcs = set(i % 12 for i in CHORD_TYPES[chord_type_key])
    elif quality in _EXTRA_QUALITY_PCS:
        expected_pcs = _EXTRA_QUALITY_PCS[quality]
    else:
        return {"valid": False, "errors": [f"No reference for quality: {quality}"]}

    errors = []

    # Check no alien notes (5th may be omitted, that's ok)
    for pc in actual_pcs:
        if pc not in expected_pcs:
            errors.append(f"Alien note: interval {pc} semitones not in {quality}")

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "actual_pcs": actual_pcs,
        "expected_pcs": expected_pcs,
    }


# ===========================================================================
# PRESET SHAPES — Chord forms organized by musical style
# ===========================================================================
# Each style has: name, description, artists, qualities dict
# Each quality maps to a list of shapes
# Shape: {frets: [6 ints/None], name: str, position: str, movable: bool}
# Movable shapes use offsets relative to root (like GUITAR_VOICINGS)
# Fixed shapes use absolute fret numbers
# ===========================================================================

PRESET_SHAPES = {
    # ----- ESTANDAR: Open CAGED + basic barre -----
    "estandar": {
        "name": "Estándar",
        "description": "Formas básicas abiertas y con cejilla (CAGED). Las formas fundamentales que todo guitarrista debe conocer.",
        "artists": [],
        "qualities": {
            "major": [
                {"frets": [None, 3, 2, 0, 1, 0], "name": "C", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 3, 2], "name": "D", "position": "abierto", "movable": False},
                {"frets": [0, 2, 2, 1, 0, 0], "name": "E", "position": "abierto", "movable": False},
                {"frets": [3, 2, 0, 0, 0, 3], "name": "G", "position": "abierto", "movable": False},
                {"frets": [None, 0, 2, 2, 2, 0], "name": "A", "position": "abierto", "movable": False},
                {"frets": [0, None, 0, 2, 1, 0], "name": "E-shape barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, 1, 0], "root_string": 6},
                {"frets": [None, 0, 2, 2, 2, 0], "name": "A-shape barre", "position": "cejilla R5", "movable": True,
                 "offsets": [None, 0, 2, 2, 2, 0], "root_string": 5},
            ],
            "minor": [
                {"frets": [None, 0, 2, 2, 1, 0], "name": "Am", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 3, 1], "name": "Dm", "position": "abierto", "movable": False},
                {"frets": [0, 2, 2, 0, 0, 0], "name": "Em", "position": "abierto", "movable": False},
                {"frets": [0, None, 0, 2, 1, 0], "name": "Em-shape barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, 0, 0], "root_string": 6},
                {"frets": [None, 0, 2, 2, 1, 0], "name": "Am-shape barre", "position": "cejilla R5", "movable": True,
                 "offsets": [None, 0, 2, 2, 1, 0], "root_string": 5},
            ],
            "7": [
                {"frets": [None, 0, 2, 0, 2, 0], "name": "A7", "position": "abierto", "movable": False},
                {"frets": [None, 2, 1, 2, 0, 2], "name": "B7", "position": "abierto", "movable": False},
                {"frets": [None, 3, 2, 3, 1, 0], "name": "C7", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 1, 2], "name": "D7", "position": "abierto", "movable": False},
                {"frets": [0, 2, 0, 1, 0, 0], "name": "E7", "position": "abierto", "movable": False},
                {"frets": [3, 2, 0, 0, 0, 1], "name": "G7", "position": "abierto", "movable": False},
            ],
            "m7": [
                {"frets": [None, 0, 2, 0, 1, 0], "name": "Am7", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 1, 1], "name": "Dm7", "position": "abierto", "movable": False},
                {"frets": [0, 2, 2, 0, 3, 0], "name": "Em7", "position": "abierto", "movable": False},
                {"frets": [None, 2, 0, 2, 0, 2], "name": "Bm7", "position": "abierto", "movable": False},
            ],
            "maj7": [
                {"frets": [None, 3, 2, 0, 0, 0], "name": "Cmaj7", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 2, 2], "name": "Dmaj7", "position": "abierto", "movable": False},
                {"frets": [1, None, 2, 2, 1, 0], "name": "Fmaj7", "position": "abierto", "movable": False},
                {"frets": [3, 2, 0, 0, 0, 2], "name": "Gmaj7", "position": "abierto", "movable": False},
                {"frets": [None, 0, 2, 1, 2, 0], "name": "Amaj7", "position": "abierto", "movable": False},
            ],
            "dim": [
                {"frets": [None, 2, 3, 4, 3, None], "name": "Bdim", "position": "pos 2", "movable": False},
                {"frets": [None, 3, 4, 5, 4, None], "name": "Cdim", "position": "pos 3", "movable": False},
            ],
            "aug": [
                {"frets": [None, 3, 2, 1, 1, 0], "name": "Caug", "position": "abierto", "movable": False},
                {"frets": [0, 3, 2, 1, 1, 0], "name": "Eaug", "position": "abierto", "movable": False},
            ],
            "sus2": [
                {"frets": [None, 0, 2, 2, 0, 0], "name": "Asus2", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 3, 0], "name": "Dsus2", "position": "abierto", "movable": False},
                {"frets": [0, 2, 4, 4, 0, 0], "name": "Esus2", "position": "abierto", "movable": False},
            ],
            "sus4": [
                {"frets": [None, 0, 2, 2, 3, 0], "name": "Asus4", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 3, 3], "name": "Dsus4", "position": "abierto", "movable": False},
                {"frets": [0, 2, 2, 2, 0, 0], "name": "Esus4", "position": "abierto", "movable": False},
            ],
        },
    },

    # ----- TUMBADOS: Barre E/A shapes + open (Natanael Cano, Junior H) -----
    "tumbados": {
        "name": "Corridos Tumbados",
        "description": "Formas con cejilla clásicas E/A + acordes abiertos. El sonido de Natanael Cano, Junior H, Jasiel Nuñez.",
        "artists": ["Natanael Cano", "Junior H", "Jasiel Nuñez", "Peso Pluma"],
        "qualities": {
            "major": [
                {"frets": [0, None, 0, 2, 2, 1], "name": "E-shape barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, 1, 0], "root_string": 6},
                {"frets": [None, 0, 2, 2, 2, 0], "name": "A-shape barre", "position": "cejilla R5", "movable": True,
                 "offsets": [None, 0, 2, 2, 2, 0], "root_string": 5},
                {"frets": [None, 3, 2, 0, 1, 0], "name": "C abierto", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 3, 2], "name": "D abierto", "position": "abierto", "movable": False},
                {"frets": [3, 2, 0, 0, 0, 3], "name": "G abierto", "position": "abierto", "movable": False},
            ],
            "minor": [
                {"frets": [0, None, 0, 2, 2, 0], "name": "Em-shape barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, 0, 0], "root_string": 6},
                {"frets": [None, 0, 2, 2, 1, 0], "name": "Am-shape barre", "position": "cejilla R5", "movable": True,
                 "offsets": [None, 0, 2, 2, 1, 0], "root_string": 5},
            ],
            "7": [
                {"frets": [0, None, 0, 2, 0, 1], "name": "E7-shape barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, -1, 0], "root_string": 6},
                {"frets": [None, 0, 2, 0, 2, 0], "name": "A7-shape barre", "position": "cejilla R5", "movable": True,
                 "offsets": [None, 0, 2, 0, 2, 0], "root_string": 5},
            ],
            "m7": [
                {"frets": [0, None, 0, 2, 0, 0], "name": "Em7-shape barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, -1, -1], "root_string": 6},
                {"frets": [None, 0, 2, 0, 1, 0], "name": "Am7-shape barre", "position": "cejilla R5", "movable": True,
                 "offsets": [None, 0, 2, 0, 1, 0], "root_string": 5},
            ],
            "maj7": [
                {"frets": [None, 3, 2, 0, 0, 0], "name": "Cmaj7", "position": "abierto", "movable": False},
                {"frets": [0, None, 0, 2, 0, 0], "name": "E-shape maj7 barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, -1, -1], "root_string": 6},
            ],
        },
    },

    # ----- BELICOS: Power chords + minor agresivo -----
    "belicos": {
        "name": "Corridos Bélicos",
        "description": "Power chords, menores con cejilla, sonido agresivo con palm mute. Fuerza y peso.",
        "artists": [],
        "qualities": {
            "power5": [
                {"frets": [0, None, 2, 2, None, None], "name": "E5 power", "position": "R6", "movable": True,
                 "offsets": [0, None, 2, 2, None, None], "root_string": 6},
                {"frets": [None, 0, 2, 2, None, None], "name": "A5 power", "position": "R5", "movable": True,
                 "offsets": [None, 0, 2, 2, None, None], "root_string": 5},
                {"frets": [0, None, 2, 2, 2, None], "name": "E5 power + octava", "position": "R6", "movable": True,
                 "offsets": [0, None, 2, 2, 2, None], "root_string": 6},
            ],
            "minor": [
                {"frets": [0, None, 0, 2, 2, 0], "name": "Em-shape barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, 0, 0], "root_string": 6},
                {"frets": [None, 0, 2, 2, 1, 0], "name": "Am-shape barre", "position": "cejilla R5", "movable": True,
                 "offsets": [None, 0, 2, 2, 1, 0], "root_string": 5},
            ],
            "7": [
                {"frets": [0, None, 0, 2, 0, 1], "name": "E7 barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, -1, 0], "root_string": 6},
            ],
            "m7": [
                {"frets": [0, None, 0, 2, 0, 0], "name": "Em7 barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, -1, -1], "root_string": 6},
            ],
        },
    },

    # ----- REGIONAL: Formas tradicionales -----
    "regional": {
        "name": "Regional Mexicano",
        "description": "Formas tradicionales abiertas y con cejilla básica. El sonido clásico del regional.",
        "artists": [],
        "qualities": {
            "major": [
                {"frets": [None, 3, 2, 0, 1, 0], "name": "C", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 3, 2], "name": "D", "position": "abierto", "movable": False},
                {"frets": [0, 2, 2, 1, 0, 0], "name": "E", "position": "abierto", "movable": False},
                {"frets": [3, 2, 0, 0, 0, 3], "name": "G", "position": "abierto", "movable": False},
                {"frets": [None, 0, 2, 2, 2, 0], "name": "A", "position": "abierto", "movable": False},
                {"frets": [0, None, 0, 2, 2, 1], "name": "E-shape barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, 1, 0], "root_string": 6},
            ],
            "minor": [
                {"frets": [None, 0, 2, 2, 1, 0], "name": "Am", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 3, 1], "name": "Dm", "position": "abierto", "movable": False},
                {"frets": [0, 2, 2, 0, 0, 0], "name": "Em", "position": "abierto", "movable": False},
                {"frets": [0, None, 0, 2, 2, 0], "name": "Em-shape barre", "position": "cejilla R6", "movable": True,
                 "offsets": [0, None, 2, 2, 0, 0], "root_string": 6},
            ],
            "7": [
                {"frets": [None, 0, 2, 0, 2, 0], "name": "A7", "position": "abierto", "movable": False},
                {"frets": [None, 2, 1, 2, 0, 2], "name": "B7", "position": "abierto", "movable": False},
                {"frets": [0, 2, 0, 1, 0, 0], "name": "E7", "position": "abierto", "movable": False},
                {"frets": [None, None, 0, 2, 1, 2], "name": "D7", "position": "abierto", "movable": False},
                {"frets": [3, 2, 0, 0, 0, 1], "name": "G7", "position": "abierto", "movable": False},
            ],
            "dim": [
                {"frets": [None, 2, 3, 4, 3, None], "name": "Bdim", "position": "pos 2", "movable": False},
                {"frets": [None, 3, 4, 5, 4, None], "name": "Cdim", "position": "pos 3", "movable": False},
            ],
            "aug": [
                {"frets": [None, 3, 2, 1, 1, 0], "name": "Caug", "position": "abierto", "movable": False},
                {"frets": [0, 3, 2, 1, 1, 0], "name": "Eaug", "position": "abierto", "movable": False},
            ],
        },
    },

    # ----- DANNYLUX: mapped from GUITAR_VOICINGS (populated at module load) -----
    "dannylux": {
        "name": "Corridos Indie / DannyLux",
        "description": "Acordes extendidos y voicings movibles. El sonido de DannyLux, Eslabón Armado, Dariell Cano.",
        "artists": ["DannyLux", "Eslabón Armado", "Dariell Cano", "Yng Naz"],
        "qualities": {},  # Populated below from GUITAR_VOICINGS
    },

    # ----- JAZZ / LAUFEY: Shell voicings, drop 2, rootless -----
    "jazz": {
        "name": "Jazz / Laufey",
        "description": "Shell voicings, drop 2, voicings compactos de jazz. Inspirado en Laufey, bossa nova, jazz standards.",
        "artists": ["Laufey", "Jazz Standards"],
        "qualities": {
            "maj7": [
                # Shell voicing R6: R-7-3
                {"name": "Shell R6 (R-7-3)", "position": "R6 shell", "movable": True,
                 "offsets": [0, None, None, None, 0, 1], "root_string": 6,
                 "frets": [0, None, None, None, 0, 1]},
                # Shell voicing R5: R-3-7
                {"name": "Shell R5 (R-3-7)", "position": "R5 shell", "movable": True,
                 "offsets": [None, 0, None, None, 2, 0], "root_string": 5,
                 "frets": [None, 0, None, None, 2, 0]},
                # Drop 2 R5
                {"name": "Drop 2 R5", "position": "drop 2", "movable": True,
                 "offsets": [None, 0, 2, 1, 2, None], "root_string": 5,
                 "frets": [None, 0, 2, 1, 2, None]},
                # Drop 2 R4
                {"name": "Drop 2 R4", "position": "drop 2", "movable": True,
                 "offsets": [None, None, 0, 2, 2, 2], "root_string": 4,
                 "frets": [None, None, 0, 2, 2, 2]},
            ],
            "m7": [
                # Shell R6: R-b7-b3
                {"name": "Shell R6 (R-b7-b3)", "position": "R6 shell", "movable": True,
                 "offsets": [0, None, None, None, -1, 0], "root_string": 6,
                 "frets": [0, None, None, None, -1, 0]},
                # Shell R5: R-b3-b7
                {"name": "Shell R5 (R-b3-b7)", "position": "R5 shell", "movable": True,
                 "offsets": [None, 0, None, None, 1, -1], "root_string": 5,
                 "frets": [None, 0, None, None, 1, -1]},
                # Drop 2 R5
                {"name": "Drop 2 R5", "position": "drop 2", "movable": True,
                 "offsets": [None, 0, 2, 0, 1, None], "root_string": 5,
                 "frets": [None, 0, 2, 0, 1, None]},
            ],
            "7": [
                # Shell R6: R-b7-3
                {"name": "Shell R6 (R-b7-3)", "position": "R6 shell", "movable": True,
                 "offsets": [0, None, None, None, -1, 1], "root_string": 6,
                 "frets": [0, None, None, None, -1, 1]},
                # Shell R5: R-3-b7
                {"name": "Shell R5 (R-3-b7)", "position": "R5 shell", "movable": True,
                 "offsets": [None, 0, None, None, 2, -1], "root_string": 5,
                 "frets": [None, 0, None, None, 2, -1]},
                # Drop 2 R5
                {"name": "Drop 2 R5", "position": "drop 2", "movable": True,
                 "offsets": [None, 0, 2, 0, 2, None], "root_string": 5,
                 "frets": [None, 0, 2, 0, 2, None]},
            ],
            "m7b5": [
                # Drop 2 R5
                {"name": "Drop 2 R5", "position": "drop 2", "movable": True,
                 "offsets": [None, 0, 1, 0, 1, None], "root_string": 5,
                 "frets": [None, 0, 1, 0, 1, None]},
                # Drop 2 R4
                {"name": "Drop 2 R4", "position": "drop 2", "movable": True,
                 "offsets": [None, None, 0, 1, 1, 1], "root_string": 4,
                 "frets": [None, None, 0, 1, 1, 1]},
            ],
            "dim7": [
                {"name": "dim7 R5", "position": "R5", "movable": True,
                 "offsets": [None, 0, 1, -1, 1, None], "root_string": 5,
                 "frets": [None, 0, 1, -1, 1, None]},
                {"name": "dim7 R4", "position": "R4", "movable": True,
                 "offsets": [None, None, 0, 1, 0, 1], "root_string": 4,
                 "frets": [None, None, 0, 1, 0, 1]},
            ],
            "9": [
                {"name": "9 R5 (jazz)", "position": "R5", "movable": True,
                 "offsets": [None, 0, -1, 0, 0, None], "root_string": 5,
                 "frets": [None, 0, -1, 0, 0, None]},
                {"name": "9 R6", "position": "R6", "movable": True,
                 "offsets": [0, None, 0, 1, 0, 2], "root_string": 6,
                 "frets": [0, None, 0, 1, 0, 2]},
            ],
            "13": [
                {"name": "13 R5", "position": "R5", "movable": True,
                 "offsets": [None, 0, 2, 0, 2, 2], "root_string": 5,
                 "frets": [None, 0, 2, 0, 2, 2]},
                {"name": "13 R6", "position": "R6", "movable": True,
                 "offsets": [0, None, 0, 1, 2, None], "root_string": 6,
                 "frets": [0, None, 0, 1, 2, None]},
            ],
            "maj9": [
                {"name": "maj9 R5", "position": "R5", "movable": True,
                 "offsets": [None, 0, 2, 1, 0, 0], "root_string": 5,
                 "frets": [None, 0, 2, 1, 0, 0]},
            ],
            "m9": [
                {"name": "m9 R5", "position": "R5", "movable": True,
                 "offsets": [None, 0, 2, 0, 0, 0], "root_string": 5,
                 "frets": [None, 0, 2, 0, 0, 0]},
            ],
            "7#5": [
                {"name": "7#5 R5", "position": "R5", "movable": True,
                 "offsets": [None, 0, 3, 0, 2, None], "root_string": 5,
                 "frets": [None, 0, 3, 0, 2, None]},
            ],
            "7b9": [
                {"name": "7b9 R5", "position": "R5", "movable": True,
                 "offsets": [None, 0, -1, 0, -1, None], "root_string": 5,
                 "frets": [None, 0, -1, 0, -1, None]},
            ],
            "7#9": [
                {"name": "7#9 R6 (Hendrix)", "position": "R6", "movable": True,
                 "offsets": [0, None, 0, 0, 0, 1], "root_string": 6,
                 "frets": [0, None, 0, 0, 0, 1]},
            ],
        },
    },
}


# Populate DannyLux style from existing GUITAR_VOICINGS
def _populate_dannylux_presets():
    """Map GUITAR_VOICINGS into PRESET_SHAPES['dannylux'] format."""
    dannylux_qualities = {}
    for family, qualities in GUITAR_VOICINGS.items():
        for quality, voicings in qualities.items():
            if quality not in dannylux_qualities:
                dannylux_qualities[quality] = []
            for v in voicings:
                root_string_map = {"R6": 6, "R5": 5, "R4": 4}
                dannylux_qualities[quality].append({
                    "name": v["label"],
                    "position": f"{family} {v['zone']}",
                    "movable": True,
                    "offsets": v["offsets"],
                    "root_string": root_string_map[family],
                    "frets": v["offsets"],  # offsets are the template frets
                })
    PRESET_SHAPES["dannylux"]["qualities"] = dannylux_qualities

_populate_dannylux_presets()


# ===========================================================================
# PRESET SHAPES FUNCTIONS
# ===========================================================================

def _transpose_preset_shape(shape: dict, root: str) -> dict:
    """Transpose a movable preset shape to a specific root note."""
    root_pc = note_to_pc(root)
    root_string = shape.get("root_string", 6)
    offsets = shape.get("offsets", shape["frets"])

    if root_string == 6:
        family = "R6"
    elif root_string == 5:
        family = "R5"
    else:
        family = "R4"

    root_fret = _root_fret_for_family(root_pc, family)
    if root_fret == 0:
        root_fret = 12

    frets = []
    use_flats = "b" in root or root in {"F", "Bb", "Eb", "Ab", "Db", "Gb"}

    for i, offset in enumerate(offsets):
        if offset is None:
            frets.append(None)
        else:
            fret = root_fret + offset
            if fret < 0:
                fret += 12
            frets.append(fret)

    sounding = [f for f in frets if f is not None]
    return {
        "frets": frets,
        "min_fret": min(sounding) if sounding else 0,
        "max_fret": max(sounding) if sounding else 0,
    }


def get_preset_styles() -> list[dict]:
    """Return list of available preset styles with metadata."""
    styles = []
    for key, style in PRESET_SHAPES.items():
        styles.append({
            "id": key,
            "name": style["name"],
            "description": style["description"],
            "artists": style.get("artists", []),
            "qualities": list(style["qualities"].keys()),
        })
    return styles


def get_preset_shapes(style: str, quality: str = None, root: str = None) -> dict:
    """
    Get preset shapes for a style, optionally filtered by quality and transposed to root.
    Returns dict with style metadata and shapes.
    """
    if style not in PRESET_SHAPES:
        raise ValueError(f"Unknown style: {style}")

    style_data = PRESET_SHAPES[style]
    result = {
        "style": style,
        "name": style_data["name"],
        "description": style_data["description"],
        "artists": style_data.get("artists", []),
        "qualities": {},
    }

    qualities_to_show = [quality] if quality else list(style_data["qualities"].keys())

    for q in qualities_to_show:
        if q not in style_data["qualities"]:
            continue

        shapes = []
        for shape in style_data["qualities"][q]:
            shape_out = {
                "name": shape["name"],
                "position": shape["position"],
                "movable": shape.get("movable", False),
            }

            if root and shape.get("movable", False):
                transposed = _transpose_preset_shape(shape, root)
                shape_out["frets"] = transposed["frets"]
                shape_out["min_fret"] = transposed["min_fret"]
                shape_out["max_fret"] = transposed["max_fret"]
                shape_out["root"] = root
            else:
                shape_out["frets"] = shape["frets"]
                sounding = [f for f in shape["frets"] if f is not None]
                shape_out["min_fret"] = min(sounding) if sounding else 0
                shape_out["max_fret"] = max(sounding) if sounding else 0

            shapes.append(shape_out)

        result["qualities"][q] = shapes

    return result
