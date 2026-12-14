"""
Reharmonizer module: style-based reharmonization of chord progressions.

Supported styles:
- DannyLux: Corridos tumbados, extended chords (maj7, 9, 13, m6), chromatic bass
- Laufey: Jazz-pop, ii-V-I, tritone subs, backdoor jazz, bossa nova
- Jazz: Full ii-V-I, dominant chains, altered dominants, chromatic mediants
- Indie: Modal interchange (bVI, bVII, iv), sus/add9, unexpected resolutions
"""

from .notes import note_to_pc, CHROMATIC_SHARPS, CHROMATIC_FLATS
from .scales import generate_scale
from .chords import build_chord
from .advanced_harmony import get_tritone_substitution, get_modal_interchange


STYLE_DESCRIPTIONS = {
    "dannylux": (
        "DannyLux / Corridos Tumbados: acordes extendidos (maj7, 9, 13, m6), "
        "bajo cromatico, dim7 de paso, turnarounds ii-V. "
        "Transforma triadas simples en voicings ricos y emotivos."
    ),
    "laufey": (
        "Laufey / Jazz-Pop Intimo: ii-V-I con extensiones, sustituciones de tritono, "
        "cadencia backdoor (bVII7→Imaj7), intercambio modal (iv, bVI), "
        "dim7 de paso, cadencias deceptivas."
    ),
    "jazz": (
        "Jazz: ii-V-I completo, cadenas de dominantes, sustituciones de tritono "
        "en dominantes secundarios, mediantes cromaticas, dominantes alterados. "
        "Maxima sofisticacion armonica."
    ),
    "indie": (
        "Indie: intercambio modal pesado (bVI, bVII, iv), acordes add9/sus2, "
        "bVII→I en vez de V→I, resoluciones deceptivas (V→bVI). "
        "Sonido abierto y atmosferico."
    ),
}


def _use_flats(key: str) -> bool:
    return key in {"F", "Bb", "Eb", "Ab", "Db", "Gb"} or "b" in key


def _spell(pc: int, key: str) -> str:
    return CHROMATIC_FLATS[pc % 12] if _use_flats(key) else CHROMATIC_SHARPS[pc % 12]


def _parse_chord_input(chord: dict, key: str) -> dict:
    """Normalize and validate a chord input dict {root, quality, beats}."""
    root = chord.get("root", "C")
    quality = chord.get("quality", "major")
    beats = chord.get("beats", 4)

    built = build_chord(root, quality)
    root_pc = note_to_pc(root)

    return {
        "root": root,
        "quality": quality,
        "beats": beats,
        "symbol": built["symbol"],
        "notes": built["notes"],
        "root_pc": root_pc,
    }


def _determine_function(root_pc: int, key: str) -> dict:
    """Determine the diatonic degree of a note relative to a key."""
    key_pc = note_to_pc(key)
    interval = (root_pc - key_pc) % 12

    # Map semitone interval to scale degree
    degree_map = {
        0: ("I", "tonic"),
        1: ("bII", "neapolitan"),
        2: ("ii", "supertonic"),
        3: ("bIII", "mediant_minor"),
        4: ("iii", "mediant"),
        5: ("IV", "subdominant"),
        6: ("#IV/bV", "tritone"),
        7: ("V", "dominant"),
        8: ("bVI", "submediant_minor"),
        9: ("vi", "submediant"),
        10: ("bVII", "subtonic"),
        11: ("vii", "leading_tone"),
    }

    numeral, function = degree_map.get(interval, ("?", "chromatic"))
    return {"numeral": numeral, "function": function, "interval": interval}


def _make_chord(root_pc: int, quality: str, key: str, beats: int = 0) -> dict:
    """Build a chord dict from pitch class, quality, and key context."""
    root_name = _spell(root_pc, key)
    built = build_chord(root_name, quality)
    result = {
        "root": root_name,
        "quality": quality,
        "symbol": built["symbol"],
        "notes": built["notes"],
        "root_pc": root_pc,
    }
    if beats:
        result["beats"] = beats
    return result


# ──────────────────────────────────────────────
# DannyLux Reharmonization
# ──────────────────────────────────────────────

def _reharmonize_dannylux(key: str, parsed: list[dict]) -> tuple[list[dict], list[dict]]:
    """DannyLux style: extensions, m6, chromatic passing dim7, ii-V turnarounds."""
    key_pc = note_to_pc(key)
    reharmonized = []
    insertions = []

    # Extension map by function
    extension_map = {
        0: [("major7", "Imaj7: septima mayor para riqueza"), ("major9", "Imaj9: 9na agrega dulzura"), ("6", "I6: sexta agrega calidez DannyLux")],
        5: [("major7", "IVmaj7: subdominante con color"), ("major9", "IVmaj9: subdominante lujosa")],
        7: [("dominant9", "V9: novena sobre dominante"), ("dominant13", "V13: 13na agrega amplitud"), ("augmented7", "V7#5: aumentado para tension DannyLux")],
        2: [("minor7", "iim7: preparacion suave"), ("minor9", "iim9: preparacion con 9na")],
        9: [("minor7", "vim7: relativa menor con septima"), ("minor6", "vim6: sexta menor, color DannyLux")],
    }

    for i, chord in enumerate(parsed):
        interval = (chord["root_pc"] - key_pc) % 12
        func = _determine_function(chord["root_pc"], key)

        # Apply extensions
        if interval in extension_map:
            options = extension_map[interval]
            # Pick first extension that makes sense
            new_quality, explanation = options[0]
            new_chord = _make_chord(chord["root_pc"], new_quality, key, chord["beats"])
            new_chord["original_symbol"] = chord["symbol"]
            new_chord["substitution_type"] = "extension"
            new_chord["explanation"] = explanation
            reharmonized.append(new_chord)
        elif chord["quality"] == "minor" and interval in (5, 8):
            # Replace minor on iv or bvi with m6
            new_chord = _make_chord(chord["root_pc"], "minor6", key, chord["beats"])
            new_chord["original_symbol"] = chord["symbol"]
            new_chord["substitution_type"] = "extension"
            new_chord["explanation"] = f"m6 reemplaza menor: color agridulce DannyLux"
            reharmonized.append(new_chord)
        else:
            # Keep as is but try extending to 7th
            if chord["quality"] == "major":
                new_chord = _make_chord(chord["root_pc"], "major7", key, chord["beats"])
                new_chord["original_symbol"] = chord["symbol"]
                new_chord["substitution_type"] = "extension"
                new_chord["explanation"] = "Triada mayor → maj7 para riqueza"
                reharmonized.append(new_chord)
            elif chord["quality"] == "minor":
                new_chord = _make_chord(chord["root_pc"], "minor7", key, chord["beats"])
                new_chord["original_symbol"] = chord["symbol"]
                new_chord["substitution_type"] = "extension"
                new_chord["explanation"] = "Triada menor → m7 para suavidad"
                reharmonized.append(new_chord)
            else:
                entry = dict(chord)
                entry["original_symbol"] = chord["symbol"]
                entry["substitution_type"] = "original"
                entry["explanation"] = "Se mantiene original"
                reharmonized.append(entry)

        # Insert passing dim7 between chords a whole tone apart
        if i < len(parsed) - 1:
            next_chord = parsed[i + 1]
            gap = (next_chord["root_pc"] - chord["root_pc"]) % 12
            if gap == 2:  # whole tone up
                dim_pc = (chord["root_pc"] + 1) % 12
                dim = _make_chord(dim_pc, "diminished7", key, 2)
                dim["substitution_type"] = "passing"
                dim["explanation"] = "dim7 de paso cromatico entre acordes a distancia de tono"
                insertions.append({"position": i + 1, **dim})

        # Insert ii-V turnaround before tonic
        if i < len(parsed) - 1:
            next_interval = (parsed[i + 1]["root_pc"] - key_pc) % 12
            current_interval = interval
            if next_interval == 0 and current_interval != 2 and current_interval != 7:
                # Insert ii-V before tonic
                ii_pc = (key_pc + 2) % 12
                v_pc = (key_pc + 7) % 12
                ii_chord = _make_chord(ii_pc, "minor7", key, 2)
                ii_chord["substitution_type"] = "approach"
                ii_chord["explanation"] = "ii7 de turnaround DannyLux antes de tonica"
                v_chord = _make_chord(v_pc, "dominant9", key, 2)
                v_chord["substitution_type"] = "approach"
                v_chord["explanation"] = "V9 de turnaround DannyLux antes de tonica"
                insertions.append({"position": i + 1, **ii_chord})
                insertions.append({"position": i + 1, **v_chord})

    return reharmonized, insertions


# ──────────────────────────────────────────────
# Laufey Reharmonization
# ──────────────────────────────────────────────

def _reharmonize_laufey(key: str, parsed: list[dict]) -> tuple[list[dict], list[dict]]:
    """Laufey style: jazz extensions, ii-V-I, tritone subs, backdoor, modal interchange."""
    key_pc = note_to_pc(key)
    reharmonized = []
    insertions = []

    for i, chord in enumerate(parsed):
        interval = (chord["root_pc"] - key_pc) % 12
        func = _determine_function(chord["root_pc"], key)

        # Tonic extensions
        if interval == 0:
            if chord["quality"] in ("major", "major7"):
                new_chord = _make_chord(chord["root_pc"], "major9", key, chord["beats"])
                new_chord["original_symbol"] = chord["symbol"]
                new_chord["substitution_type"] = "extension"
                new_chord["explanation"] = "Imaj9: tonica con 9na, sonido Laufey"
                reharmonized.append(new_chord)
            else:
                entry = dict(chord)
                entry["original_symbol"] = chord["symbol"]
                entry["substitution_type"] = "original"
                entry["explanation"] = "Se mantiene (tonica menor)"
                reharmonized.append(entry)
        # ii → iim9
        elif interval == 2 and chord["quality"] in ("minor", "minor7"):
            new_chord = _make_chord(chord["root_pc"], "minor9", key, chord["beats"])
            new_chord["original_symbol"] = chord["symbol"]
            new_chord["substitution_type"] = "extension"
            new_chord["explanation"] = "iim9: preparacion jazz con 9na"
            reharmonized.append(new_chord)
        # V → V13 or tritone sub
        elif interval == 7 and chord["quality"] in ("major", "dominant7"):
            # Use tritone sub 50% of the time (apply on even positions)
            if i % 2 == 0:
                tri_pc = (chord["root_pc"] + 6) % 12
                new_chord = _make_chord(tri_pc, "dominant7", key, chord["beats"])
                new_chord["original_symbol"] = chord["symbol"]
                new_chord["substitution_type"] = "tritone"
                tri_root = _spell(tri_pc, key)
                new_chord["explanation"] = f"Sustitucion de tritono: {tri_root}7 reemplaza V7 (comparten tritono interno)"
                reharmonized.append(new_chord)
            else:
                new_chord = _make_chord(chord["root_pc"], "dominant13", key, chord["beats"])
                new_chord["original_symbol"] = chord["symbol"]
                new_chord["substitution_type"] = "extension"
                new_chord["explanation"] = "V13: dominante con 13na, sonido jazz-pop"
                reharmonized.append(new_chord)
        # IV → IVmaj7 or iv (modal interchange)
        elif interval == 5:
            if chord["quality"] in ("major", "major7"):
                new_chord = _make_chord(chord["root_pc"], "major7", key, chord["beats"])
                new_chord["original_symbol"] = chord["symbol"]
                new_chord["substitution_type"] = "extension"
                new_chord["explanation"] = "IVmaj7: subdominante con color jazz"
                reharmonized.append(new_chord)
            elif chord["quality"] == "minor":
                entry = dict(chord)
                entry["original_symbol"] = chord["symbol"]
                entry["substitution_type"] = "modal"
                entry["explanation"] = "iv menor: intercambio modal del menor paralelo"
                reharmonized.append(entry)
            else:
                entry = dict(chord)
                entry["original_symbol"] = chord["symbol"]
                entry["substitution_type"] = "original"
                entry["explanation"] = "Se mantiene"
                reharmonized.append(entry)
        # vi → vim7
        elif interval == 9 and chord["quality"] in ("minor", "minor7"):
            new_chord = _make_chord(chord["root_pc"], "minor7", key, chord["beats"])
            new_chord["original_symbol"] = chord["symbol"]
            new_chord["substitution_type"] = "extension"
            new_chord["explanation"] = "vim7: relativa menor con septima jazz"
            reharmonized.append(new_chord)
        else:
            # Try to extend any remaining chord
            if chord["quality"] == "major":
                new_chord = _make_chord(chord["root_pc"], "major7", key, chord["beats"])
                new_chord["original_symbol"] = chord["symbol"]
                new_chord["substitution_type"] = "extension"
                new_chord["explanation"] = "Triada mayor → maj7"
                reharmonized.append(new_chord)
            elif chord["quality"] == "minor":
                new_chord = _make_chord(chord["root_pc"], "minor7", key, chord["beats"])
                new_chord["original_symbol"] = chord["symbol"]
                new_chord["substitution_type"] = "extension"
                new_chord["explanation"] = "Triada menor → m7"
                reharmonized.append(new_chord)
            else:
                entry = dict(chord)
                entry["original_symbol"] = chord["symbol"]
                entry["substitution_type"] = "original"
                entry["explanation"] = "Se mantiene"
                reharmonized.append(entry)

        # Insert ii-V before tonic resolutions
        if i < len(parsed) - 1:
            next_interval = (parsed[i + 1]["root_pc"] - key_pc) % 12
            if next_interval == 0 and interval != 2 and interval != 7:
                ii_pc = (key_pc + 2) % 12
                v_pc = (key_pc + 7) % 12
                ii_ins = _make_chord(ii_pc, "minor9", key, 2)
                ii_ins["substitution_type"] = "approach"
                ii_ins["explanation"] = "iim9: preparacion ii-V Laufey"
                v_ins = _make_chord(v_pc, "dominant13", key, 2)
                v_ins["substitution_type"] = "approach"
                v_ins["explanation"] = "V13: resolucion jazz suave"
                insertions.append({"position": i + 1, **ii_ins})
                insertions.append({"position": i + 1, **v_ins})

        # Backdoor substitution: if V→I, suggest bVII7→I as alternative insertion
        if interval == 7 and i < len(parsed) - 1:
            next_interval = (parsed[i + 1]["root_pc"] - key_pc) % 12
            if next_interval == 0:
                bvii_pc = (key_pc + 10) % 12
                backdoor = _make_chord(bvii_pc, "dominant7", key, 2)
                backdoor["substitution_type"] = "modal"
                bvii_root = _spell(bvii_pc, key)
                backdoor["explanation"] = f"Cadencia backdoor: {bvii_root}7 → Imaj7 (alternativa suave al V-I)"
                insertions.append({"position": i + 1, **backdoor})

        # Chromatic passing dim7
        if i < len(parsed) - 1:
            gap = (parsed[i + 1]["root_pc"] - chord["root_pc"]) % 12
            if gap == 2:
                dim_pc = (chord["root_pc"] + 1) % 12
                dim = _make_chord(dim_pc, "diminished7", key, 2)
                dim["substitution_type"] = "passing"
                dim["explanation"] = "dim7 de paso cromatico (Laufey)"
                insertions.append({"position": i + 1, **dim})

    return reharmonized, insertions


# ──────────────────────────────────────────────
# Jazz Reharmonization
# ──────────────────────────────────────────────

def _reharmonize_jazz(key: str, parsed: list[dict]) -> tuple[list[dict], list[dict]]:
    """Jazz: everything from Laufey + dominant chains, tritone subs on secondary doms, chromatic mediants."""
    key_pc = note_to_pc(key)

    # Start with Laufey reharmonization as base
    reharmonized, insertions = _reharmonize_laufey(key, parsed)

    # Additional jazz-specific insertions
    extra_insertions = []

    for i, chord in enumerate(parsed):
        interval = (chord["root_pc"] - key_pc) % 12

        # For non-tonic, non-dominant chords, insert their secondary V7
        if interval not in (0, 7) and chord["quality"] in ("minor", "minor7", "major", "major7"):
            sec_dom_pc = (chord["root_pc"] + 7) % 12
            sec_dom = _make_chord(sec_dom_pc, "dominant7", key, 2)
            sec_root = _spell(sec_dom_pc, key)
            target_name = _determine_function(chord["root_pc"], key)["numeral"]
            sec_dom["substitution_type"] = "approach"
            sec_dom["explanation"] = f"V7/{target_name}: dominante secundario jazz"
            extra_insertions.append({"position": i, **sec_dom})

            # Also add tritone sub of that secondary dominant
            tri_pc = (sec_dom_pc + 6) % 12
            tri_dom = _make_chord(tri_pc, "dominant7", key, 2)
            tri_root = _spell(tri_pc, key)
            tri_dom["substitution_type"] = "tritone"
            tri_dom["explanation"] = f"SubV7/{target_name}: tritono del dominante secundario ({tri_root}7 por {sec_root}7)"
            extra_insertions.append({"position": i, **tri_dom})

    insertions.extend(extra_insertions)

    # Upgrade reharmonized chords: use more altered dominants
    for entry in reharmonized:
        if entry.get("quality") == "dominant7" and entry.get("substitution_type") != "tritone":
            # Already a dom7, consider making it dom13 or altered
            root_pc = entry.get("root_pc", note_to_pc(entry["root"]))
            interval = (root_pc - key_pc) % 12
            if interval == 7:
                new = _make_chord(root_pc, "dominant13", key, entry.get("beats", 4))
                new["original_symbol"] = entry.get("original_symbol", entry["symbol"])
                new["substitution_type"] = "extension"
                new["explanation"] = "V13: dominante extendido jazz"
                entry.update(new)

    return reharmonized, insertions


# ──────────────────────────────────────────────
# Indie Reharmonization
# ──────────────────────────────────────────────

def _reharmonize_indie(key: str, parsed: list[dict]) -> tuple[list[dict], list[dict]]:
    """Indie: heavy modal interchange, add9/sus2, bVII→I, deceptive V→bVI."""
    key_pc = note_to_pc(key)
    reharmonized = []
    insertions = []

    for i, chord in enumerate(parsed):
        interval = (chord["root_pc"] - key_pc) % 12
        func = _determine_function(chord["root_pc"], key)

        # IV → iv (modal interchange)
        if interval == 5 and chord["quality"] in ("major", "major7"):
            new_chord = _make_chord(chord["root_pc"], "minor", key, chord["beats"])
            new_chord["original_symbol"] = chord["symbol"]
            new_chord["substitution_type"] = "modal"
            new_chord["explanation"] = "IV → iv: intercambio modal, color melancolico indie"
            reharmonized.append(new_chord)
        # V → bVII (modal interchange, avoid dominant resolution)
        elif interval == 7 and chord["quality"] in ("major", "dominant7"):
            bvii_pc = (key_pc + 10) % 12
            new_chord = _make_chord(bvii_pc, "major", key, chord["beats"])
            new_chord["original_symbol"] = chord["symbol"]
            new_chord["substitution_type"] = "modal"
            bvii_root = _spell(bvii_pc, key)
            new_chord["explanation"] = f"bVII ({bvii_root}) reemplaza V: resolucion modal indie (evita tension dominante)"
            reharmonized.append(new_chord)
        # I → Iadd9 or Isus2
        elif interval == 0 and chord["quality"] in ("major", "major7"):
            new_chord = _make_chord(chord["root_pc"], "add9", key, chord["beats"])
            new_chord["original_symbol"] = chord["symbol"]
            new_chord["substitution_type"] = "extension"
            new_chord["explanation"] = "Iadd9: tonica con 9na agregada, sonido abierto indie"
            reharmonized.append(new_chord)
        # vi → vi add9 (keep as is but suggest add9)
        elif interval == 9 and chord["quality"] in ("minor", "minor7"):
            new_chord = _make_chord(chord["root_pc"], "sus2", key, chord["beats"])
            new_chord["original_symbol"] = chord["symbol"]
            new_chord["substitution_type"] = "extension"
            new_chord["explanation"] = "sus2 reemplaza menor: sonido abierto y ambiguo indie"
            reharmonized.append(new_chord)
        # ii → ii sus4 or add9
        elif interval == 2 and chord["quality"] in ("minor", "minor7"):
            new_chord = _make_chord(chord["root_pc"], "sus4", key, chord["beats"])
            new_chord["original_symbol"] = chord["symbol"]
            new_chord["substitution_type"] = "extension"
            new_chord["explanation"] = "sus4 reemplaza ii menor: suspension indie"
            reharmonized.append(new_chord)
        else:
            # Try add9 on major chords, sus2 on others
            if chord["quality"] in ("major",):
                new_chord = _make_chord(chord["root_pc"], "add9", key, chord["beats"])
                new_chord["original_symbol"] = chord["symbol"]
                new_chord["substitution_type"] = "extension"
                new_chord["explanation"] = "add9: apertura y textura indie"
                reharmonized.append(new_chord)
            else:
                entry = dict(chord)
                entry["original_symbol"] = chord["symbol"]
                entry["substitution_type"] = "original"
                entry["explanation"] = "Se mantiene"
                reharmonized.append(entry)

        # Insert bVI before final chord if it's tonic
        if i == len(parsed) - 2:
            next_interval = (parsed[i + 1]["root_pc"] - key_pc) % 12
            if next_interval == 0:
                bvi_pc = (key_pc + 8) % 12
                bvi = _make_chord(bvi_pc, "major", key, 2)
                bvi["substitution_type"] = "modal"
                bvi_root = _spell(bvi_pc, key)
                bvi["explanation"] = f"bVI ({bvi_root}): acorde prestado del menor, dramatismo indie antes de resolver"
                insertions.append({"position": i + 1, **bvi})

        # Insert bVII between non-tonic and tonic
        if i < len(parsed) - 1:
            next_interval = (parsed[i + 1]["root_pc"] - key_pc) % 12
            if next_interval == 0 and interval not in (0, 10):
                bvii_pc = (key_pc + 10) % 12
                bvii = _make_chord(bvii_pc, "major", key, 2)
                bvii["substitution_type"] = "modal"
                bvii_root = _spell(bvii_pc, key)
                bvii["explanation"] = f"bVII ({bvii_root}): aproximacion modal indie a la tonica"
                insertions.append({"position": i + 1, **bvii})

    return reharmonized, insertions


# ──────────────────────────────────────────────
# Main Entry Point
# ──────────────────────────────────────────────

STYLE_HANDLERS = {
    "dannylux": _reharmonize_dannylux,
    "laufey": _reharmonize_laufey,
    "jazz": _reharmonize_jazz,
    "indie": _reharmonize_indie,
}


def reharmonize(key: str, chords: list[dict], style: str = "dannylux") -> dict:
    """
    Reharmonize a chord progression in a given style.

    Args:
        key: The key (e.g. "C", "G", "Bb")
        chords: List of {root, quality, beats} dicts
        style: "dannylux", "laufey", "jazz", or "indie"

    Returns:
        Dict with original, reharmonized, and insertions arrays.
    """
    if style not in STYLE_HANDLERS:
        raise ValueError(f"Estilo desconocido: {style}. Opciones: {list(STYLE_HANDLERS.keys())}")

    if not chords:
        raise ValueError("Se necesita al menos un acorde")

    # Parse all input chords
    parsed = [_parse_chord_input(c, key) for c in chords]

    # Apply style-specific reharmonization
    handler = STYLE_HANDLERS[style]
    reharmonized, insertions = handler(key, parsed)

    # Build original list (without internal root_pc)
    original = []
    for p in parsed:
        original.append({
            "root": p["root"],
            "quality": p["quality"],
            "beats": p["beats"],
            "symbol": p["symbol"],
            "notes": p["notes"],
        })

    # Clean reharmonized (remove internal root_pc)
    clean_reharm = []
    for r in reharmonized:
        entry = {k: v for k, v in r.items() if k != "root_pc"}
        clean_reharm.append(entry)

    # Clean insertions
    clean_insertions = []
    for ins in insertions:
        entry = {k: v for k, v in ins.items() if k != "root_pc"}
        clean_insertions.append(entry)

    return {
        "key": key,
        "style": style,
        "style_description": STYLE_DESCRIPTIONS.get(style, ""),
        "original": original,
        "reharmonized": clean_reharm,
        "insertions": clean_insertions,
    }
