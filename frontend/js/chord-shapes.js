/*!
 * MusiHacks · Formas de acordes (chord-shapes.js)
 * Librería de formas movibles de guitarra, etiquetadas por estilo y artista.
 * Sin dependencias. Si existe window.Tone (Tone.js) las formas suenan al hacer click.
 *
 * API pública (window.ChordShapes):
 *   ChordShapes.STYLES / ARTISTS / QUALITIES / SHAPES
 *   ChordShapes.parseChord("Dmaj7")                -> { root, quality, bass, name } | null
 *   ChordShapes.getVoicings("Dmaj7", opts)         -> [voicing...]
 *   ChordShapes.renderDiagram(voicing, opts)       -> string SVG
 *   ChordShapes.mountLibrary(el, opts)             -> pestaña "Formas predeterminadas"
 *   ChordShapes.mountPicker(el, chordName, opts)   -> selector de forma para un acorde de canción
 *   ChordShapes.openPicker(chordName, opts)        -> lo mismo, en un modal
 *   ChordShapes.play(voicing)                      -> rasgueo con Tone.js (si está cargado)
 *
 * Un "voicing" es: { id, shapeId, chord, root, quality, frets:[6 números|null],
 *   name, styles, artists, tip, notes:[...], intervals:[...], baseFret }
 * frets va de la 6ª cuerda (Mi grave) a la 1ª (Mi agudo); null = cuerda muteada.
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------- teoría
  var SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  var LATIN = { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' };
  var OPEN_PC = [4, 9, 2, 7, 11, 4];        // E A D G B E
  var OPEN_MIDI = [40, 45, 50, 55, 59, 64];
  var IV = ['R', 'b9', '9', 'b3', '3', '11', 'b5', '5', '#5', '6', 'b7', '7'];
  var IV_OVERRIDE = { 'maj7#11': { 6: '#11' }, '7#9': { 3: '#9' }, 'sus4': { 5: '4' }, '7sus4': { 5: '4' }, 'dim7': { 9: 'bb7' }, 'm6': {}, '13': { 9: '13' }, '7b13': { 8: 'b13' } };

  function pc(name) {
    var i = SHARPS.indexOf(name);
    return i >= 0 ? i : FLATS.indexOf(name);
  }
  function useFlats(root) {
    return /b/.test(root) || root === 'F';
  }
  function noteName(p, root) {
    return (useFlats(root) ? FLATS : SHARPS)[((p % 12) + 12) % 12];
  }

  // Calidades: intervalos requeridos (semitonos) y opcionales (se pueden omitir, ej. la 5ª)
  var QUALITIES = {
    '5':       { label: '5 (power)',      sym: '5',       req: [0, 7],           opt: [] },
    'maj':     { label: 'Mayor',          sym: '',        req: [0, 4, 7],        opt: [] },
    'm':       { label: 'Menor',          sym: 'm',       req: [0, 3, 7],        opt: [] },
    '7':       { label: '7 (dominante)',  sym: '7',       req: [0, 4, 10],       opt: [7] },
    'maj7':    { label: 'maj7 (7M)',      sym: 'maj7',    req: [0, 4, 11],       opt: [7] },
    'm7':      { label: 'm7',             sym: 'm7',      req: [0, 3, 10],       opt: [7] },
    'm7b5':    { label: 'm7b5 (ø)',       sym: 'm7b5',    req: [0, 3, 6, 10],    opt: [] },
    'dim':     { label: 'Disminuido',     sym: 'dim',     req: [0, 3, 6],        opt: [] },
    'dim7':    { label: 'dim7 (°7)',      sym: 'dim7',    req: [0, 3, 6, 9],     opt: [] },
    'aug':     { label: 'Aumentado (+)',  sym: 'aug',     req: [0, 4, 8],        opt: [] },
    'sus2':    { label: 'sus2',           sym: 'sus2',    req: [0, 2, 7],        opt: [] },
    'sus4':    { label: 'sus4',           sym: 'sus4',    req: [0, 5, 7],        opt: [] },
    '7sus4':   { label: '7sus4',          sym: '7sus4',   req: [0, 5, 10],       opt: [7] },
    '9sus4':   { label: '9sus4 (11)',     sym: '9sus4',   req: [0, 5, 10, 2],    opt: [7] },
    '6':       { label: '6',              sym: '6',       req: [0, 4, 9],        opt: [7] },
    'm6':      { label: 'm6',             sym: 'm6',      req: [0, 3, 9],        opt: [7] },
    '69':      { label: '6/9',            sym: '6/9',     req: [0, 4, 9, 2],     opt: [7] },
    'add9':    { label: 'add9',           sym: 'add9',    req: [0, 4, 2],        opt: [7] },
    'madd9':   { label: 'm(add9)',        sym: 'm(add9)', req: [0, 3, 2],        opt: [7] },
    'maj9':    { label: 'maj9',           sym: 'maj9',    req: [0, 4, 11, 2],    opt: [7] },
    'm9':      { label: 'm9',             sym: 'm9',      req: [0, 3, 10, 2],    opt: [7] },
    '9':       { label: '9',              sym: '9',       req: [0, 4, 10, 2],    opt: [7] },
    'm11':     { label: 'm11',            sym: 'm11',     req: [0, 3, 10, 5],    opt: [7, 2] },
    '13':      { label: '13',             sym: '13',      req: [0, 4, 10, 9],    opt: [7, 2] },
    '7b9':     { label: '7b9',            sym: '7b9',     req: [0, 4, 10, 1],    opt: [7] },
    '7#9':     { label: '7#9',            sym: '7#9',     req: [0, 4, 10, 3],    opt: [7] },
    '7#5':     { label: '7#5 (aug7)',     sym: '7#5',     req: [0, 4, 8, 10],    opt: [] },
    'mmaj7':   { label: 'm(maj7)',        sym: 'm(maj7)', req: [0, 3, 11],       opt: [7] },
    'maj7#11': { label: 'maj7#11',        sym: 'maj7#11', req: [0, 11, 6],       opt: [4, 7] },
    '7b13':    { label: '7b13',           sym: '7b13',    req: [0, 4, 10, 8],    opt: [7, 2] },
    'maj7sus2':{ label: 'maj7sus2',       sym: 'maj7sus2',req: [0, 2, 11],       opt: [7] },
    'add11':   { label: 'add11',          sym: 'add11',   req: [0, 4, 5],        opt: [7] },
    '7sus2':   { label: '7sus2',          sym: '7sus2',   req: [0, 2, 10],       opt: [7] }
  };

  // Alias de cifrado (incluye cifrado de lacuerda/cifraclub: 7M, M7, C7M, A#M7...)
  var ALIASES = {
    '': 'maj', 'M': 'maj', 'maj': 'maj', 'major': 'maj',
    'm': 'm', 'min': 'm', '-': 'm', 'mi': 'm',
    '5': '5',
    '7': '7', 'dom7': '7',
    'maj7': 'maj7', 'M7': 'maj7', '7M': 'maj7', 'Maj7': 'maj7', 'ma7': 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', '7+': 'maj7',
    'm7': 'm7', 'min7': 'm7', '-7': 'm7', 'mi7': 'm7',
    'm7b5': 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', 'm7(b5)': 'm7b5', '-7b5': 'm7b5',
    'dim': 'dim', '°': 'dim', 'o': 'dim',
    'dim7': 'dim7', '°7': 'dim7', 'o7': 'dim7',
    'aug': 'aug', '+': 'aug', '#5': 'aug', '(#5)': 'aug',
    'sus2': 'sus2', '2': 'sus2',
    'sus4': 'sus4', 'sus': 'sus4', '4': 'sus4',
    '7sus4': '7sus4', '7sus': '7sus4', '7(4)': '7sus4',
    '9sus4': '9sus4', '9sus': '9sus4', '11': '9sus4',
    '6': '6', 'M6': '6', 'm6': 'm6', '-6': 'm6',
    '6/9': '69', '69': '69', '6(9)': '69',
    'add9': 'add9', '(add9)': 'add9', 'add2': 'add9', '(9)': 'add9',
    'madd9': 'madd9', 'm(add9)': 'madd9', 'm(9)': 'madd9', 'madd2': 'madd9',
    'maj9': 'maj9', 'M9': 'maj9', '7M(9)': 'maj9', 'Maj9': 'maj9', 'Δ9': 'maj9',
    'm9': 'm9', 'min9': 'm9', '-9': 'm9', 'm7(9)': 'm9',
    '9': '9', '7(9)': '9',
    'm11': 'm11', 'm7(11)': 'm11', '-11': 'm11',
    '13': '13', '7(13)': '13',
    '7b9': '7b9', '7(b9)': '7b9',
    '7#9': '7#9', '7(#9)': '7#9',
    '7#5': '7#5', '7+5': '7#5', 'aug7': '7#5', '+7': '7#5', '7(#5)': '7#5',
    'mmaj7': 'mmaj7', 'm(maj7)': 'mmaj7', 'mM7': 'mmaj7', 'm7M': 'mmaj7', 'mMaj7': 'mmaj7', '-Δ7': 'mmaj7',
    'maj7#11': 'maj7#11', 'M7#11': 'maj7#11', '7M(#11)': 'maj7#11', 'maj7(#11)': 'maj7#11', 'maj7(#11,no3)': 'maj7#11',
    '7b13': '7b13', '7(b13)': '7b13', '7-13': '7b13',
    'maj7sus2': 'maj7sus2', 'M7sus2': 'maj7sus2', '7Msus2': 'maj7sus2', 'maj7(sus2)': 'maj7sus2',
    'add11': 'add11', '(add11)': 'add11', 'add4': 'add11',
    '7sus2': '7sus2', '7(sus2)': '7sus2'
  };

  // ---------------------------------------------------------------- estilos y artistas
  var STYLES = [
    { id: 'todas',    label: 'Todas',                        desc: 'Todas las formas de cada acorde, ordenadas por tipo y posición.' },
    { id: 'indie',    label: 'Corrido tumbado indie / sad',  desc: 'Voicings con color jazz (maj7, m9, add9, 13) en cejillas medias, estilo DannyLux, Eslabón Armado, Dariell Cano, YNG Naz.' },
    { id: 'tumbado',  label: 'Corrido tumbado',              desc: 'Cejillas y tríadas en cuerdas agudas que se usan en armonía y adornos: Natanael Cano, Junior H, Jasiel Nuñez, Peso Pluma.' },
    { id: 'belico',   label: 'Corrido bélico',               desc: 'Menores con cejilla, dominantes (V7) duros, power y tríadas para rasgueo marcado y "chicharra".' },
    { id: 'regional', label: 'Regional mexicano',            desc: 'Sierreño / norteño / ranchero: tríadas, 7 dominantes, 6tas y disminuidos de paso.' },
    { id: 'normal',   label: 'Normales (CAGED)',             desc: 'Las cejillas y formas clásicas, movibles, para cualquier género.' },
    { id: 'jazz',     label: 'Jazz / Laufey',                desc: 'Drop 2, drop 3, shells, 6/9, m6, dim7, m(maj7), aug y alterados: el lenguaje de Laufey y el jazz-pop.' },
    { id: 'rnb',      label: 'Indie R&B / Keshi',            desc: 'Bedroom pop / R&B: maj7 y m9 de 4 cuerdas, 7sus2 → 7b9, iv menor (Bbmaj7 → Bbm7), dim de paso. El sonido de Keshi.' }
  ];
  var STYLE_IDS = STYLES.map(function (s) { return s.id; });

  var A_IND = ['DannyLux', 'Eslabón Armado', 'Dariell Cano', 'YNG Naz'];
  var A_TUM = ['Natanael Cano', 'Junior H', 'Jasiel Nuñez', 'Peso Pluma'];
  var A_LAU = ['Laufey'];
  var A_KES = ['Keshi'];
  var ARTISTS = A_IND.concat(A_TUM, A_LAU, A_KES);

  // ---------------------------------------------------------------- formas
  // ex = raíz del ejemplo; f = trastes de 6ª a 1ª (null = muteada). Se transportan a cualquier raíz.
  var x = null;
  function S(id, q, ex, f, name, styles, artists, tip, omit) {
    return { id: id, q: q, ex: ex, f: f, name: name, styles: styles, artists: artists || [], tip: tip || '', omit: omit || [] };
  }
  var SHAPES = [
    // ---- 5 / power
    S('5-r6', '5', 'G', [3, 5, 5, x, x, x], 'Power raíz 6ª', ['belico', 'tumbado', 'normal'], ['Peso Pluma', 'Natanael Cano'], 'Rasgueo bélico con palm mute; suena gordo con la 12 cuerdas.'),
    S('5-r5', '5', 'C', [x, 3, 5, 5, x, x], 'Power raíz 5ª', ['belico', 'tumbado', 'normal'], ['Peso Pluma', 'Natanael Cano']),

    // ---- mayor
    S('maj-E', 'maj', 'G', [3, 5, 5, 4, 3, 3], 'Cejilla forma E (raíz 6ª)', ['normal', 'tumbado', 'belico', 'regional'], A_TUM, 'La base del rasgueo tumbado.'),
    S('maj-A', 'maj', 'C', [x, 3, 5, 5, 5, 3], 'Cejilla forma A (raíz 5ª)', ['normal', 'tumbado', 'belico', 'regional'], A_TUM),
    S('maj-C', 'maj', 'E', [x, 7, 6, 4, 5, 4], 'Forma C movible (raíz 5ª)', ['normal', 'indie'], ['Eslabón Armado'], 'Eslabón la usa movida por el mástil (ej. "Ella baila sola").'),
    S('maj-G', 'maj', 'A', [5, 4, 2, 2, 2, 5], 'Forma G movible (raíz 6ª)', ['normal'], []),
    S('maj-D', 'maj', 'E', [x, x, 2, 4, 5, 4], 'Forma D (raíz 4ª)', ['normal', 'regional'], []),
    S('maj-t321-0', 'maj', 'D', [x, x, x, 7, 7, 5], 'Tríada cuerdas 3-2-1 · fundamental', ['tumbado', 'belico', 'regional', 'indie'], A_TUM.concat(['Eslabón Armado']), 'Tríadas agudas = el lenguaje del requinto y los adornos.'),
    S('maj-t321-1', 'maj', 'D', [x, x, x, 11, 10, 10], 'Tríada cuerdas 3-2-1 · 1ª inversión', ['tumbado', 'belico', 'regional', 'indie'], A_TUM.concat(['Eslabón Armado'])),
    S('maj-t321-2', 'maj', 'E', [x, x, x, 4, 5, 4], 'Tríada cuerdas 3-2-1 · 2ª inversión', ['tumbado', 'belico', 'regional', 'indie'], A_TUM.concat(['Eslabón Armado'])),
    S('maj-t432-1', 'maj', 'E', [x, x, 6, 4, 5, x], 'Tríada cuerdas 4-3-2 · 1ª inversión', ['tumbado', 'regional', 'indie'], A_TUM),
    S('maj-t432-2', 'maj', 'D', [x, x, 7, 7, 7, x], 'Tríada cuerdas 4-3-2 · 2ª inversión', ['tumbado', 'regional', 'indie'], A_TUM),
    S('maj-t432-0', 'maj', 'D', [x, x, 12, 11, 10, x], 'Tríada cuerdas 4-3-2 · fundamental', ['tumbado', 'regional', 'indie'], A_TUM),

    // ---- menor
    S('m-E', 'm', 'G', [3, 5, 5, 3, 3, 3], 'Cejilla forma Em (raíz 6ª)', ['normal', 'tumbado', 'belico', 'regional'], A_TUM, 'El acorde rey de los bélicos (Fm, Bbm...).'),
    S('m-A', 'm', 'C', [x, 3, 5, 5, 4, 3], 'Cejilla forma Am (raíz 5ª)', ['normal', 'tumbado', 'belico', 'regional'], A_TUM),
    S('m-D', 'm', 'E', [x, x, 2, 4, 5, 3], 'Forma Dm (raíz 4ª)', ['normal'], []),
    S('m-C', 'm', 'E', [x, 7, 5, 4, 5, x], 'Forma Cm movible (raíz 5ª)', ['indie', 'belico'], ['DannyLux', 'Eslabón Armado']),
    S('m-t321-0', 'm', 'D', [x, x, x, 7, 6, 5], 'Tríada cuerdas 3-2-1 · fundamental', ['tumbado', 'belico', 'indie', 'regional'], A_TUM),
    S('m-t321-1', 'm', 'D', [x, x, x, 10, 10, 10], 'Tríada cuerdas 3-2-1 · 1ª inversión', ['tumbado', 'belico', 'indie', 'regional'], A_TUM),
    S('m-t321-2', 'm', 'E', [x, x, x, 4, 5, 3], 'Tríada cuerdas 3-2-1 · 2ª inversión', ['tumbado', 'belico', 'indie', 'regional'], A_TUM),
    S('m-t432-1', 'm', 'E', [x, x, 5, 4, 5, x], 'Tríada cuerdas 4-3-2 · 1ª inversión', ['tumbado', 'belico', 'regional'], A_TUM),
    S('m-t432-2', 'm', 'D', [x, x, 7, 7, 6, x], 'Tríada cuerdas 4-3-2 · 2ª inversión', ['tumbado', 'belico', 'regional'], A_TUM),
    S('m-t432-0', 'm', 'D', [x, x, 12, 10, 10, x], 'Tríada cuerdas 4-3-2 · fundamental', ['tumbado', 'belico', 'regional'], A_TUM),

    // ---- 7 dominante
    S('7-E', '7', 'G', [3, 5, 3, 4, 3, 3], 'Cejilla forma E7 (raíz 6ª)', ['normal', 'tumbado', 'belico', 'regional'], A_TUM, 'El V7 que resuelve al menor en los bélicos (C7 → Fm).'),
    S('7-A', '7', 'C', [x, 3, 5, 3, 5, 3], 'Cejilla forma A7 (raíz 5ª)', ['normal', 'tumbado', 'belico', 'regional'], A_TUM),
    S('7-C', '7', 'D', [x, 5, 4, 5, 3, x], 'Forma C7 movible (raíz 5ª)', ['regional', 'belico', 'jazz'], ['Natanael Cano']),
    S('7-D', '7', 'F#', [x, x, 4, 6, 5, 6], 'Forma D7 (raíz 4ª)', ['regional', 'normal'], []),
    S('7-sh6', '7', 'G', [3, x, 3, 4, x, x], 'Shell R-b7-3 (raíz 6ª)', ['jazz', 'regional'], A_LAU),
    S('7-sh5', '7', 'C', [x, 3, x, 3, 5, x], 'Shell R-b7-3 (raíz 5ª)', ['jazz'], A_LAU),
    S('7-d2', '7', 'G', [x, x, 3, 4, 3, 3], 'Drop 2 cuerdas 4-1', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),

    // ---- maj7
    S('maj7-E', 'maj7', 'G', [3, 5, 4, 4, 3, 3], 'Cejilla forma Emaj7 (raíz 6ª)', ['normal', 'tumbado'], A_TUM, 'Amor Tumbado alterna F#m7 y F#maj7.'),
    S('maj7-A', 'maj7', 'C', [x, 3, 5, 4, 5, 3], 'Forma Amaj7 (raíz 5ª)', ['normal', 'tumbado', 'indie', 'rnb'], A_TUM.concat(A_IND)),
    S('maj7-d3', 'maj7', 'G', [3, x, 4, 4, 3, x], 'Drop 3 (raíz 6ª)', ['jazz', 'indie', 'rnb'], A_LAU.concat(['DannyLux', 'Eslabón Armado', 'Junior H'])),
    S('maj7-r5s', 'maj7', 'C', [x, 3, x, 4, 5, 3], 'Raíz 5ª salteando la 4ª', ['indie', 'jazz', 'rnb'], A_IND.concat(A_LAU)),
    S('maj7-d2', 'maj7', 'F', [x, x, 3, 5, 5, 5], 'Drop 2 (raíz 4ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),
    S('maj7-C', 'maj7', 'E', [x, 7, 6, 4, 4, 4], 'Forma Cmaj7 movible (raíz 5ª)', ['indie'], A_IND, 'Muy "sad": el sonido de cuerdas al aire, pero transportable.'),
    S('maj7-sh6', 'maj7', 'G', [3, x, 4, 4, x, x], 'Shell R-7-3 (raíz 6ª)', ['jazz'], A_LAU),
    S('maj7-sh5', 'maj7', 'C', [x, 3, 2, 4, x, x], 'Shell R-3-7 (raíz 5ª)', ['jazz', 'indie'], A_LAU),
    S('maj7#11-r5', 'maj7#11', 'C', [x, 3, 4, 4, 5, x], 'maj7#11 (raíz 5ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),

    // ---- m7
    S('m7-E', 'm7', 'G', [3, 5, 3, 3, 3, 3], 'Cejilla forma Em7 (raíz 6ª)', ['normal', 'tumbado', 'belico'], A_TUM),
    S('m7-A', 'm7', 'C', [x, 3, 5, 3, 4, 3], 'Cejilla forma Am7 (raíz 5ª)', ['normal', 'tumbado', 'indie', 'rnb'], A_TUM.concat(A_IND)),
    S('m7-d3', 'm7', 'G', [3, x, 3, 3, 3, x], 'Drop 3 (raíz 6ª)', ['jazz', 'indie', 'rnb'], A_LAU.concat(A_IND)),
    S('m7-r5s', 'm7', 'C', [x, 3, x, 3, 4, 3], 'Raíz 5ª salteando la 4ª', ['indie', 'jazz', 'rnb'], A_IND.concat(A_LAU)),
    S('m7-d2', 'm7', 'F', [x, x, 3, 5, 4, 4], 'Drop 2 (raíz 4ª)', ['jazz'], A_LAU),
    S('m7-sh6', 'm7', 'G', [3, x, 3, 3, x, x], 'Shell R-b7-b3 (raíz 6ª)', ['jazz'], A_LAU),

    // ---- m9 / maj9 / 9 / 13 / m11
    S('m9-r5', 'm9', 'D', [x, 5, 3, 5, 5, x], 'm9 clásico indie (raíz 5ª)', ['indie', 'jazz', 'rnb'], A_IND.concat(['Junior H', 'Laufey']), 'DannyLux "Gracias a ti" usa Gm9 en esta familia.'),
    S('m9-r6', 'm9', 'A', [5, 3, 5, 4, x, x], 'm9 raíz 6ª (grave)', ['indie', 'jazz'], A_IND),
    S('m9-full', 'm9', 'G', [3, x, 3, 3, 3, 5], 'm9 con 9 arriba (raíz 6ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),
    S('maj9-r5', 'maj9', 'D', [x, 5, 4, 6, 5, x], 'maj9 (raíz 5ª)', ['indie', 'jazz', 'rnb'], A_IND.concat(A_LAU)),
    S('maj9-r6', 'maj9', 'A', [5, 4, 6, 4, 5, x], 'maj9 (raíz 6ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),
    S('9-r5', '9', 'D', [x, 5, 4, 5, 5, 5], '9 dominante (raíz 5ª)', ['indie', 'jazz', 'regional', 'rnb'], ['DannyLux', 'Laufey'], 'El F9 de "Gracias a ti".'),
    S('9-r6', '9', 'A', [5, 4, 5, 4, 5, x], '9 dominante (raíz 6ª)', ['jazz'], A_LAU),
    S('13-r6', '13', 'G', [3, x, 3, 4, 5, x], '13 (raíz 6ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),
    S('13-r5', '13', 'D', [x, 5, 4, 5, 7, 7], '13 (raíz 5ª)', ['jazz'], A_LAU),
    S('m11-r6', 'm11', 'A', [5, x, 5, 5, 3, x], 'm11 (raíz 6ª)', ['indie', 'jazz', 'rnb'], A_IND.concat(A_LAU)),
    S('m11-r5', 'm11', 'D', [x, 5, 3, 5, 5, 3], 'm11 (raíz 5ª)', ['indie', 'jazz'], A_IND),

    // ---- add9 / madd9 / sus
    S('add9-r5', 'add9', 'C', [x, 3, 5, 7, 5, 3], 'add9 estirado (raíz 5ª)', ['indie', 'tumbado'], A_IND.concat(['Junior H'])),
    S('add9-r6', 'add9', 'A', [5, 4, x, 4, 5, x], 'add9 (raíz 6ª)', ['indie'], A_IND),
    S('add9-r4', 'add9', 'G', [x, x, 5, 4, 3, 5], 'add9 forma C arriba (raíz 4ª)', ['indie', 'tumbado', 'rnb'], A_IND.concat(['Junior H'])),
    S('madd9-r5', 'madd9', 'C', [x, 3, 5, 7, 4, x], 'm(add9) estirado (raíz 5ª)', ['indie'], A_IND),
    S('madd9-r6', 'madd9', 'A', [5, 3, x, 4, 5, x], 'm(add9) (raíz 6ª)', ['indie', 'belico'], A_IND),
    S('sus2-r5', 'sus2', 'C', [x, 3, 5, 5, 3, 3], 'sus2 (raíz 5ª)', ['normal', 'indie', 'tumbado'], A_IND),
    S('sus4-r5', 'sus4', 'C', [x, 3, 5, 5, 6, 3], 'sus4 (raíz 5ª)', ['normal', 'regional'], []),
    S('sus4-r6', 'sus4', 'G', [3, 5, 5, 5, 3, 3], 'sus4 (raíz 6ª)', ['normal', 'regional'], []),
    S('7sus4-r6', '7sus4', 'G', [3, 5, 3, 5, 3, 3], '7sus4 (raíz 6ª)', ['normal', 'regional'], []),
    S('7sus4-r5', '7sus4', 'C', [x, 3, 5, 3, 6, 3], '7sus4 (raíz 5ª)', ['normal', 'regional'], []),
    S('9sus4-r5', '9sus4', 'C', [x, 3, 3, 3, 3, 3], '9sus4 / 11 (raíz 5ª)', ['indie', 'jazz'], A_IND.concat(A_LAU)),

    // ---- 6, m6, 6/9
    S('6-r6', '6', 'A', [5, x, 4, 6, 5, x], '6 (raíz 6ª)', ['jazz', 'regional'], A_LAU, 'Laufey "How I Get" usa C6.'),
    S('6-r5', '6', 'C', [x, 3, 5, 5, 5, 5], '6 cejilla (raíz 5ª)', ['regional', 'normal', 'jazz'], A_LAU),
    S('6-r5b', '6', 'D', [x, 5, 4, 4, 3, x], '6 compacto (raíz 5ª)', ['regional', 'jazz'], A_LAU),
    S('m6-r6', 'm6', 'A', [5, x, 4, 5, 5, x], 'm6 (raíz 6ª)', ['jazz'], A_LAU),
    S('m6-r5', 'm6', 'D', [x, 5, 3, 4, 3, x], 'm6 (raíz 5ª)', ['jazz', 'regional', 'rnb'], A_LAU),
    S('69-r5', '69', 'D', [x, 5, 4, 4, 5, 5], '6/9 (raíz 5ª)', ['jazz', 'indie', 'rnb'], A_LAU.concat(['DannyLux'])),
    S('69-r6', '69', 'A', [5, 4, 4, 4, 5, 5], '6/9 (raíz 6ª)', ['jazz', 'indie'], A_LAU),

    // ---- m7b5, dim, dim7, aug
    S('m7b5-r5', 'm7b5', 'C', [x, 3, 4, 3, 4, x], 'm7b5 (raíz 5ª)', ['jazz', 'regional', 'rnb'], A_LAU),
    S('m7b5-r6', 'm7b5', 'A', [5, x, 5, 5, 4, x], 'm7b5 (raíz 6ª)', ['jazz'], A_LAU),
    S('m7b5-r4', 'm7b5', 'F', [x, x, 3, 4, 4, 4], 'm7b5 drop 2 (raíz 4ª)', ['jazz'], A_LAU),
    S('dim-r5', 'dim', 'C', [x, 3, 4, 5, 4, x], 'Disminuido (raíz 5ª)', ['regional', 'normal', 'rnb'], []),
    S('dim-t321', 'dim', 'A', [x, x, x, 5, 4, 5], 'Tríada disminuida 3-2-1', ['regional', 'tumbado', 'jazz'], []),
    S('dim7-r5', 'dim7', 'D', [x, 5, 6, 4, 6, x], 'dim7 (raíz 5ª)', ['regional', 'jazz', 'rnb'], A_LAU.concat(A_KES), 'Acorde de paso: se repite cada 3 trastes.'),
    S('dim7-r6', 'dim7', 'A', [5, x, 4, 5, 4, x], 'dim7 (raíz 6ª)', ['regional', 'jazz'], A_LAU),
    S('dim7-r4', 'dim7', 'F', [x, x, 3, 4, 3, 4], 'dim7 (raíz 4ª)', ['jazz', 'regional'], A_LAU),
    S('aug-r5', 'aug', 'E', [x, 7, 6, 5, 5, x], 'Aumentado (raíz 5ª)', ['jazz', 'normal'], A_LAU, 'Laufey "How I Get" usa Caug. Se repite cada 4 trastes.'),
    S('aug-r6', 'aug', 'G', [3, x, 5, 4, 4, x], 'Aumentado (raíz 6ª)', ['jazz'], A_LAU),
    S('aug-t321', 'aug', 'C', [x, x, x, 5, 5, 4], 'Tríada aumentada 3-2-1', ['jazz'], A_LAU),

    // ---- m(maj7), alterados
    S('mmaj7-r5', 'mmaj7', 'C', [x, 3, 5, 4, 4, 3], 'm(maj7) (raíz 5ª)', ['jazz'], A_LAU),
    S('mmaj7-r6', 'mmaj7', 'G', [3, x, 4, 3, 3, x], 'm(maj7) (raíz 6ª)', ['jazz'], A_LAU),
    S('7b9-r5', '7b9', 'D', [x, 5, 4, 5, 4, x], '7b9 (raíz 5ª)', ['jazz', 'belico', 'rnb'], A_LAU.concat(A_KES), 'V7b9 → menor: tensión bélica/flamenca.'),
    S('7b9-r6', '7b9', 'G', [3, x, 3, 4, 3, 4], '7b9 (raíz 6ª)', ['jazz'], A_LAU),
    S('7#9-r5', '7#9', 'D', [x, 5, 4, 5, 6, x], '7#9 (raíz 5ª)', ['jazz'], A_LAU),
    S('7#5-r5', '7#5', 'C', [x, 3, x, 3, 5, 4], '7#5 (raíz 5ª)', ['jazz'], A_LAU),

    // ---- Formas agregadas desde las capturas (corridos tumbados normales e indie) y estilo Keshi
    S('maj-R3R-5', 'maj', 'E', [x, 7, 6, 9, x, x], 'R-3-R graves (raíz 5ª)', ['indie', 'tumbado'], A_IND.concat(['Natanael Cano', 'Junior H']), 'Dedos 2-1-4. Clásica de los corridos para marcar el acorde con bajos (sin 5ª).', [7]),
    S('maj-R3R-6', 'maj', 'A#', [6, 5, 8, x, x, x], 'R-3-R graves (raíz 6ª)', ['indie', 'tumbado'], A_IND.concat(['Natanael Cano', 'Junior H']), 'Sin 5ª, igual que la de raíz 5ª.', [7]),
    S('maj-E4', 'maj', 'B', [x, x, 9, 8, 7, 7], 'Forma E en 4 cuerdas agudas (raíz 4ª)', ['tumbado', 'regional', 'normal', 'indie'], A_TUM.concat(A_KES)),
    S('m-E4', 'm', 'C#', [x, x, 11, 9, 9, 9], 'Forma Em en 4 cuerdas agudas (raíz 4ª)', ['tumbado', 'belico', 'regional', 'normal', 'indie', 'rnb'], A_TUM.concat(A_KES), 'Keshi "Always": Am xx7555.'),
    S('m-b3top', 'm', 'G#', [x, x, 6, 4, 4, 7], 'Menor con b3 arriba (raíz 4ª)', ['indie', 'jazz'], A_IND),
    S('m7-sh5', 'm7', 'C#', [x, 4, 2, 4, x, x], 'Shell R-b3-b7 (raíz 5ª)', ['indie', 'tumbado', 'jazz', 'rnb'], A_IND.concat(A_TUM, A_LAU, A_KES)),
    S('m7-b3top', 'm7', 'C#', [x, 4, 2, 4, 5, x], 'm7 con b3 arriba (raíz 5ª)', ['indie', 'tumbado'], A_IND.concat(['Junior H']), 'Más dulce que la cejilla; muy de corrido sad.'),
    S('m7-A-b7', 'm7', 'G', [x, 10, 12, 10, 11, 13], 'Forma Am7 con b7 arriba (raíz 5ª)', ['tumbado', 'indie'], A_TUM),
    S('7-sh5b', '7', 'F#', [x, 9, 8, 9, x, x], 'Shell R-3-b7 (raíz 5ª)', ['tumbado', 'belico', 'regional', 'indie', 'jazz'], A_TUM.concat(A_IND)),
    S('7-sh6b', '7', 'C', [8, 7, 8, x, x, x], 'Shell R-3-b7 graves (raíz 6ª)', ['tumbado', 'belico', 'regional'], A_TUM),
    S('7-d3', '7', 'G#', [4, x, 4, 5, 4, x], '7 drop 3 (raíz 6ª)', ['jazz', 'indie', 'rnb'], A_LAU.concat(A_KES)),
    S('7-r6c', '7', 'B', [7, 6, 7, 8, x, x], '7 compacto R-3-b7-3 (raíz 6ª)', ['regional', 'belico', 'tumbado'], A_TUM),
    S('7b13-r6', '7b13', 'A', [5, x, 5, 6, 6, x], '7b13 (raíz 6ª)', ['jazz', 'indie', 'rnb'], A_LAU.concat(A_KES, ['DannyLux']), 'El G7b13 → Cmaj9 de la secuencia Fmaj7 - Em7 Ebm7 - Dm7 G7b13 - Cmaj9.'),
    S('7#5-r6', '7#5', 'A#', [6, x, 6, 7, 7, x], '7#5 (raíz 6ª)', ['jazz'], A_LAU),
    S('maj7-R37R', 'maj7', 'F#', [x, 9, 8, 10, 7, x], 'maj7 R-3-7-R (raíz 5ª)', ['indie', 'jazz'], A_IND),
    S('maj7-r4-373', 'maj7', 'F#', [x, x, 4, 3, 6, 6], 'maj7 R-3-7-3 (raíz 4ª)', ['indie', 'jazz'], A_IND),
    S('maj7-r5-373', 'maj7', 'D#', [x, 6, 5, 7, 8, x], 'maj7 R-3-7-3 (raíz 5ª)', ['indie', 'jazz', 'rnb'], A_IND.concat(A_KES)),
    S('maj7-sh4', 'maj7', 'G', [x, x, 5, 4, 7, x], 'Shell R-3-7 (raíz 4ª)', ['indie', 'jazz'], A_IND.concat(A_LAU)),
    S('maj7-sh6b', 'maj7', 'A#', [6, 5, 7, x, x, x], 'Shell R-3-7 graves (raíz 6ª)', ['indie', 'tumbado'], A_IND),
    S('maj7-A4', 'maj7', 'E', [x, 7, 9, 8, 9, x], 'maj7 4 cuerdas R-5-7-3 (raíz 5ª)', ['rnb', 'indie', 'jazz'], A_KES.concat(['DannyLux']), 'Keshi "Always": Emaj7 x7989x.'),
    S('maj7-R357', 'maj7', 'A', [5, x, x, 6, 5, 4], 'maj7 abierto R-3-5-7 (raíz 6ª)', ['rnb', 'jazz'], A_KES, 'Keshi "Always": AMaj7 5xx654.'),
    S('maj7sus2-r5', 'maj7sus2', 'C', [x, 3, 5, 4, 3, 3], 'maj7sus2 (raíz 5ª)', ['indie', 'jazz', 'rnb'], A_IND.concat(A_KES), 'Sin 3ª: suena abierto y flotante.'),
    S('6-r4', '6', 'F#', [x, x, 4, 3, 4, 6], '6 R-3-6-3 (raíz 4ª)', ['indie', 'jazz'], A_IND),
    S('6-r6b', '6', 'A#', [6, 5, 5, 7, x, x], '6 graves R-3-6-3 (raíz 6ª)', ['indie', 'tumbado', 'regional'], A_TUM),
    S('6-top', '6', 'D', [x, x, 7, 7, 7, 7], '6 cejilla aguda (5-R-3-6)', ['regional', 'tumbado'], A_TUM),
    S('m6-sh5', 'm6', 'D', [x, 5, 3, 4, x, x], 'Shell R-b3-6 (raíz 5ª)', ['jazz', 'indie', 'rnb'], A_LAU.concat(A_KES), 'Keshi "Understand" usa Cm6.'),
    S('aug-r5-3', 'aug', 'D#', [x, 6, 5, 4, x, x], 'Aumentado 3 cuerdas (raíz 5ª)', ['jazz', 'rnb', 'indie'], A_LAU.concat(A_KES)),
    S('add11-E', 'add11', 'A', [5, 5, 7, 6, 5, 5], 'add11 cejilla (raíz 6ª)', ['tumbado', 'regional'], A_TUM, 'Cejilla de E dejando la 5ª cuerda en la cejilla.'),
    S('m9-barre', 'm9', 'G', [3, 5, 3, 3, 3, 5], 'm9 cejilla (Em7 + 9)', ['indie', 'jazz', 'rnb'], A_IND.concat(A_LAU, A_KES)),
    S('maj7#11-no3', 'maj7#11', 'G', [x, x, 5, 6, 3, 2], 'maj7#11 sin 3ª (raíz 4ª)', ['indie', 'jazz'], ['DannyLux', 'Laufey']),
    S('dim-r6', 'dim', 'A', [5, 6, 7, 5, x, x], 'Disminuido (raíz 6ª)', ['regional', 'tumbado'], A_TUM),
    S('7sus4-r5k', '7sus4', 'E', [x, 7, 9, 7, 10, x], '7sus4 R-5-b7-4 (raíz 5ª)', ['rnb', 'jazz'], A_KES),
    S('7sus2-r5', '7sus2', 'C', [x, 3, 5, 3, 3, x], '7sus2 (raíz 5ª)', ['rnb', 'jazz', 'indie'], A_KES, 'Keshi "Understand": C7sus2 → C7(b9) → Fmaj7.'),
    S('7sus2-r6', '7sus2', 'G', [3, x, 3, 2, 3, x], '7sus2 (raíz 6ª)', ['rnb', 'jazz'], A_KES),
  ];

  // Formas existentes que también son parte del sonido Keshi / indie R&B
  ['maj9-r5', 'm9-r5', 'm7-d3', 'maj7-d3', '9-r5', 'm11-r6', 'add9-r4', 'dim7-r5', '7b9-r5', 'm7-A', 'm6-r5', '69-r5',
   'maj7-A', 'm7-r5s', 'maj7-r5s', 'dim-r5', 'm7b5-r5', '7b9-r6'].forEach(function (id) {
    SHAPES.forEach(function (sh) {
      if (sh.id !== id) return;
      if (sh.artists.indexOf('Keshi') < 0) sh.artists = sh.artists.concat(['Keshi']);
      if (sh.styles.indexOf('rnb') < 0) sh.styles = sh.styles.concat(['rnb']);
    });
  });

  // orden de presentación de calidades
  var Q_ORDER = ['maj', 'm', '5', '7', 'maj7', 'm7', '6', 'm6', '69', 'add9', 'madd9', 'add11', 'sus2', 'sus4', '7sus2', '7sus4', '9sus4',
    'maj9', 'maj7sus2', 'm9', '9', 'm11', '13', 'maj7#11', 'mmaj7', 'm7b5', 'dim', 'dim7', 'aug', '7b9', '7#9', '7#5', '7b13'];
  // familias para la vista "todas las formas"
  var FAMILIES = [
    { id: 'all',   label: 'Todos los tipos', qs: null },
    { id: 'fam-mayor', label: 'Mayores', qs: ['maj', '5', '6', '69', 'add9', 'add11', 'sus2', 'sus4', 'maj7', 'maj9', 'maj7sus2', 'maj7#11'] },
    { id: 'fam-menor', label: 'Menores', qs: ['m', 'm6', 'madd9', 'm7', 'm9', 'm11', 'mmaj7'] },
    { id: 'fam-dom',   label: 'Dominantes', qs: ['7', '9', '13', '7sus2', '7sus4', '9sus4', '7b9', '7#9', '7#5', '7b13'] },
    { id: 'fam-dim',   label: 'Dism. / aum.', qs: ['dim', 'dim7', 'm7b5', 'aug'] }
  ];

  // ---------------------------------------------------------------- transporte
  function shapeRootPc(shape) { return pc(shape.ex); }

  function lowestRootFret(frets, rootPc) {
    for (var s = 0; s < 6; s++) {
      if (frets[s] != null && (OPEN_PC[s] + frets[s]) % 12 === rootPc) return frets[s];
    }
    return null;
  }

  /** Transporta una forma a una raíz. minFret: traste mínimo permitido (por defecto 3). */
  function transpose(shape, root, opts) {
    opts = opts || {};
    var minFret = opts.minFret == null ? 3 : opts.minFret;
    var maxFret = opts.maxFret == null ? 19 : opts.maxFret;
    var target = pc(root);
    var delta = ((target - shapeRootPc(shape)) % 12 + 12) % 12;
    var played = shape.f.filter(function (v) { return v != null; });
    var lo = Math.min.apply(null, played);
    // probamos desplazamientos -12, 0, +12, +24 y elegimos la posición más baja válida
    var best = null;
    [-12, 0, 12, 24].forEach(function (k) {
      var lo2 = lo + delta + k;
      var hi2 = Math.max.apply(null, played) + delta + k;
      if (lo2 >= minFret && hi2 <= maxFret && (best === null || lo2 < best.lo)) best = { k: k, lo: lo2 };
    });
    if (!best) { // si nada cabe con las restricciones, al menos sin cuerdas al aire
      [-12, 0, 12, 24].forEach(function (k) {
        var lo2 = lo + delta + k;
        if (lo2 >= 1 && (best === null || Math.abs(lo2 - minFret) < Math.abs(best.lo - minFret))) best = { k: k, lo: lo2 };
      });
    }
    var shift = delta + best.k + (opts.octave ? 12 * opts.octave : 0);
    return shape.f.map(function (v) { return v == null ? null : v + shift; });
  }

  function describe(frets, root, quality) {
    var r = pc(root);
    var ov = IV_OVERRIDE[quality] || {};
    var notes = [], intervals = [];
    frets.forEach(function (v, s) {
      if (v == null) { notes.push(null); intervals.push(null); return; }
      var p = (OPEN_PC[s] + v) % 12;
      notes.push(noteName(p, root));
      var iv = (p - r + 12) % 12;
      intervals.push(ov[iv] || IV[iv]);
    });
    return { notes: notes, intervals: intervals };
  }

  // ---------------------------------------------------------------- parser de cifrado
  function normRoot(raw) {
    var m = /^(do|re|mi|fa|sol|la|si)/i.exec(raw);
    if (m) {
      var letter = LATIN[m[1].toLowerCase()];
      return { letter: letter, rest: raw.slice(m[1].length) };
    }
    m = /^([A-Ga-g])/.exec(raw);
    if (!m) return null;
    return { letter: m[1].toUpperCase(), rest: raw.slice(1) };
  }

  function parseChord(name) {
    if (!name) return null;
    var str = String(name).trim().replace(/\s+/g, '').replace(/♯/g, '#').replace(/♭/g, 'b');
    var bass = null;
    var slash = str.match(/^(.*?)\/([A-Ga-g][#b]?|do|re|mi|fa|sol|la|si)([#b]?)$/i);
    if (slash && !/6\/9$/.test(str)) {
      str = slash[1];
      var b = normRoot(slash[2]);
      bass = b ? b.letter + (slash[2].length === 1 || /^[A-G]$/i.test(slash[2]) ? '' : slash[2].slice(1)) + (slash[3] || '') : null;
      if (b && /^[A-G][#b]$/i.test(slash[2])) bass = b.letter + slash[2].charAt(1);
    }
    var r = normRoot(str);
    if (!r) return null;
    var acc = '';
    if (r.rest.charAt(0) === '#' || r.rest.charAt(0) === 'b') { acc = r.rest.charAt(0); r.rest = r.rest.slice(1); }
    var root = r.letter + acc;
    if (pc(root) < 0) return null;
    // normalizamos raíces raras a la grafía estándar
    var p = pc(root);
    root = acc === 'b' ? FLATS[p] : SHARPS[p];
    var qs = r.rest;
    var q = ALIASES[qs];
    if (q == null) q = ALIASES[qs.replace(/[()]/g, '')];
    if (q == null) q = ALIASES[qs.toLowerCase()];
    if (q == null) {
      // fallback: menor si empieza con m (y no maj), si no mayor
      q = /^m(?!aj)/.test(qs) ? (/7/.test(qs) ? 'm7' : 'm') : (/maj|M7|7M/.test(qs) ? 'maj7' : (/7/.test(qs) ? '7' : 'maj'));
    }
    return { root: root, quality: q, bass: bass, name: root + QUALITIES[q].sym + (bass ? '/' + bass : ''), approx: ALIASES[qs] == null && ALIASES[qs.replace(/[()]/g, '')] == null && ALIASES[qs.toLowerCase()] == null };
  }

  // ---------------------------------------------------------------- consulta
  function makeVoicing(shape, root, opts) {
    var frets = transpose(shape, root, opts);
    var d = describe(frets, root, shape.q);
    var played = frets.filter(function (v) { return v != null; });
    return {
      id: shape.id + '@' + root + (opts && opts.octave ? '+' + opts.octave : ''),
      shapeId: shape.id,
      octave: (opts && opts.octave) || 0,
      chord: root + QUALITIES[shape.q].sym,
      root: root,
      quality: shape.q,
      frets: frets,
      name: shape.name,
      styles: shape.styles.slice(),
      artists: shape.artists.slice(),
      tip: shape.tip,
      notes: d.notes,
      intervals: d.intervals,
      baseFret: Math.min.apply(null, played),
      rootFret: lowestRootFret(frets, pc(root))
    };
  }

  /**
   * getVoicings("Dmaj7", { style:'indie', artist:'DannyLux', minFret:3 })
   * Devuelve las formas ordenadas por posición en el mástil.
   */
  /** Normaliza filtros: acepta style/artist (uno) o styles/artists (varios). Vacío = todos. */
  function filtersOf(opts) {
    opts = opts || {};
    var styles = (opts.styles || (opts.style && opts.style !== 'todas' ? [opts.style] : [])).filter(function (x) { return x && x !== 'todas'; });
    var artists = (opts.artists || (opts.artist ? [opts.artist] : [])).filter(Boolean);
    return { styles: styles, artists: artists };
  }
  /** Una forma pasa si coincide con alguno de los estilos Y con alguno de los artistas elegidos. */
  function matchShape(sh, f) {
    var okS = !f.styles.length || f.styles.some(function (x) { return sh.styles.indexOf(x) >= 0; });
    var okA = !f.artists.length || f.artists.some(function (x) { return sh.artists.indexOf(x) >= 0; });
    return okS && okA;
  }

  function getVoicings(chord, opts) {
    opts = opts || {};
    var parsed = typeof chord === 'string' ? parseChord(chord) : chord;
    if (!parsed) return [];
    var fl = filtersOf(opts);
    var list = SHAPES.filter(function (s) { return s.q === parsed.quality && matchShape(s, fl); });
    var out = list.map(function (s) { return makeVoicing(s, parsed.root, opts); });
    out.sort(function (a, b) { return a.baseFret - b.baseFret || (b.frets.filter(Boolean).length - a.frets.filter(Boolean).length); });
    if (parsed.bass) out.forEach(function (v) { v.bass = parsed.bass; });
    return out;
  }

  /** Agrupa voicings de un acorde por estilo (para desplegables ordenados con etiqueta). */
  function groupByStyle(chord, opts) {
    var all = getVoicings(chord, opts);
    return STYLES.map(function (st) {
      return {
        style: st,
        voicings: st.id === 'todas' ? all : all.filter(function (v) { return v.styles.indexOf(st.id) >= 0; })
      };
    }).filter(function (g) { return g.voicings.length; });
  }

  function findVoicing(shapeId, chord, opts) {
    var parsed = typeof chord === 'string' ? parseChord(chord) : chord;
    var s = SHAPES.filter(function (sh) { return sh.id === shapeId; })[0];
    if (!s || !parsed) return null;
    return makeVoicing(s, parsed.root, opts);
  }

  // ---------------------------------------------------------------- diagrama SVG
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /**
   * renderDiagram(voicing, { labels:'intervals'|'notes'|'none', width:140, title:true })
   */
  function renderDiagram(v, opts) {
    opts = opts || {};
    var labels = opts.labels || 'intervals';
    var W = opts.width || 140;
    var played = v.frets.filter(function (f) { return f != null; });
    var lo = Math.min.apply(null, played), hi = Math.max.apply(null, played);
    var span = Math.max(4, hi - lo + 1);
    var start = lo; // primer traste mostrado
    var padL = 26, padR = 12, padT = opts.title === false ? 22 : 40, padB = 18;
    var sw = (W - padL - padR) / 5;
    var fh = sw * 1.15;
    var H = padT + fh * span + padB;
    var r = Math.min(sw, fh) * 0.38;
    var parts = [];
    parts.push('<svg xmlns="http://www.w3.org/2000/svg" class="cs-svg" viewBox="0 0 ' + W + ' ' + H.toFixed(1) + '" width="' + W + '" role="img" aria-label="' + esc(v.chord + ' ' + v.name) + '">');
    if (opts.title !== false) {
      parts.push('<text x="' + (W / 2) + '" y="16" text-anchor="middle" class="cs-title">' + esc(v.chord + (v.bass ? '/' + v.bass : '')) + '</text>');
    }
    // número de traste inicial
    parts.push('<text x="' + (padL - 8) + '" y="' + (padT + fh * 0.62).toFixed(1) + '" text-anchor="end" class="cs-fretno">' + start + 'fr</text>');
    // trastes
    for (var i = 0; i <= span; i++) {
      var y = padT + i * fh;
      parts.push('<line x1="' + padL + '" x2="' + (padL + sw * 5) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="cs-fret"/>');
    }
    // cuerdas
    for (var s = 0; s < 6; s++) {
      var xs = padL + s * sw;
      parts.push('<line x1="' + xs.toFixed(1) + '" x2="' + xs.toFixed(1) + '" y1="' + padT + '" y2="' + (padT + fh * span).toFixed(1) + '" class="cs-string"/>');
      if (v.frets[s] == null) {
        var yx = padT - 9, d = 4;
        parts.push('<path d="M' + (xs - d) + ' ' + (yx - d) + 'L' + (xs + d) + ' ' + (yx + d) + 'M' + (xs + d) + ' ' + (yx - d) + 'L' + (xs - d) + ' ' + (yx + d) + '" class="cs-mute"/>');
      }
    }
    // cejilla: traste mínimo repetido, sin cuerdas muteadas entremedio
    var minIdx = [];
    v.frets.forEach(function (f, s) { if (f === lo) minIdx.push(s); });
    if (minIdx.length >= 3) {
      var a = minIdx[0], b = minIdx[minIdx.length - 1], ok = true;
      for (var k = a; k <= b; k++) if (v.frets[k] == null) ok = false;
      if (ok) {
        var yb = padT + (lo - start + 0.5) * fh;
        parts.push('<line x1="' + (padL + a * sw).toFixed(1) + '" x2="' + (padL + b * sw).toFixed(1) + '" y1="' + yb.toFixed(1) + '" y2="' + yb.toFixed(1) + '" class="cs-barre" stroke-width="' + (r * 2).toFixed(1) + '"/>');
      }
    }
    // puntos
    v.frets.forEach(function (f, s) {
      if (f == null) return;
      var cx = padL + s * sw, cy = padT + (f - start + 0.5) * fh;
      var isRoot = v.intervals[s] === 'R';
      if (opts.keep && opts.keep.indexOf(s) >= 0) parts.push('<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (r + 3).toFixed(1) + '" class="cs-keep"/>');
      parts.push('<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r.toFixed(1) + '" class="' + (isRoot ? 'cs-dot cs-root' : 'cs-dot') + '"/>');
      var lab = labels === 'notes' ? v.notes[s] : labels === 'intervals' ? v.intervals[s] : '';
      if (lab) parts.push('<text x="' + cx.toFixed(1) + '" y="' + (cy + r * 0.38).toFixed(1) + '" text-anchor="middle" class="cs-dotlabel' + (isRoot ? ' cs-rootlabel' : '') + '" font-size="' + (r * (lab.length > 2 ? 0.8 : 1.0)).toFixed(1) + '">' + esc(lab) + '</text>');
    });
    // tablatura abajo
    var tab = v.frets.map(function (f) { return f == null ? 'x' : f; }).join(' ');
    parts.push('<text x="' + (W / 2) + '" y="' + (H - 4).toFixed(1) + '" text-anchor="middle" class="cs-tab">' + tab + '</text>');
    parts.push('</svg>');
    return parts.join('');
  }

  // ---------------------------------------------------------------- sonido (Tone.js opcional)
  var synth = null;
  function play(v) {
    var Tone = global.Tone;
    if (!Tone || !v) return;
    try {
      if (Tone.start) Tone.start();
      if (!synth) {
        synth = new Tone.PolySynth(Tone.Synth, {
          oscillator: { type: 'triangle' },
          envelope: { attack: 0.005, decay: 1.2, sustain: 0.15, release: 1.4 }
        }).toDestination();
        synth.volume.value = -10;
      }
      var now = Tone.now();
      var i = 0;
      v.frets.forEach(function (f, s) {
        if (f == null) return;
        var midi = OPEN_MIDI[s] + f;
        synth.triggerAttackRelease(Tone.Frequency(midi, 'midi').toNote(), 1.6, now + i * 0.035);
        i++;
      });
    } catch (e) { /* sin audio, no pasa nada */ }
  }

  // ---------------------------------------------------------------- estilos CSS (inyectados una vez)
  var CSS = [
    '.cs-wrap{--cs-accent:var(--accent,#e0565b);--cs-fg:currentColor;--cs-muted:rgba(127,127,127,.55);--cs-card:rgba(127,127,127,.08);--cs-border:rgba(127,127,127,.25);font-family:inherit;color:inherit}',
    '.cs-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0}',
    '.cs-label{font-size:12px;opacity:.7;margin-right:4px;min-width:64px}',
    '.cs-chip{border:1px solid var(--cs-border);background:transparent;color:inherit;border-radius:999px;padding:4px 10px;font-size:13px;cursor:pointer;line-height:1.3}',
    '.cs-chip:hover{border-color:var(--cs-accent)}',
    '.cs-chip.on{background:var(--cs-accent);border-color:var(--cs-accent);color:#fff}',
    '.cs-tabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:1px solid var(--cs-border);margin:6px 0 10px}',
    '.cs-tab-btn{background:none;border:none;color:inherit;padding:8px 12px;cursor:pointer;font-size:14px;border-bottom:2px solid transparent;opacity:.75}',
    '.cs-tab-btn.on{border-bottom-color:var(--cs-accent);opacity:1;font-weight:600}',
    '.cs-desc{font-size:13px;opacity:.75;margin:4px 0 10px}',
    '.cs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}',
    '.cs-card{background:var(--cs-card);border:1px solid var(--cs-border);border-radius:10px;padding:8px 6px 6px;text-align:center;cursor:pointer;transition:border-color .15s,transform .15s}',
    '.cs-card:hover{border-color:var(--cs-accent);transform:translateY(-1px)}',
    '.cs-card.sel{border-color:var(--cs-accent);box-shadow:0 0 0 2px var(--cs-accent) inset}',
    '.cs-card .cs-name{font-size:12px;line-height:1.25;margin-top:2px;min-height:30px}',
    '.cs-tags{display:flex;flex-wrap:wrap;gap:3px;justify-content:center;margin-top:4px}',
    '.cs-tag{font-size:10px;border-radius:4px;padding:1px 5px;background:rgba(127,127,127,.18)}',
    '.cs-tag.t-indie{background:rgba(155,89,182,.25)}.cs-tag.t-tumbado{background:rgba(52,152,219,.25)}.cs-tag.t-belico{background:rgba(231,76,60,.25)}',
    '.cs-tag.t-regional{background:rgba(46,204,113,.25)}.cs-tag.t-normal{background:rgba(149,165,166,.3)}.cs-tag.t-jazz{background:rgba(241,196,15,.3)}.cs-tag.t-rnb{background:rgba(230,126,180,.3)}',
    '.cs-svg{max-width:100%;height:auto;display:block;margin:0 auto}',
    '.cs-svg .cs-title{font-size:14px;font-weight:700;fill:currentColor}',
    '.cs-svg .cs-fretno{font-size:10px;fill:currentColor;opacity:.75}',
    '.cs-svg .cs-fret{stroke:currentColor;stroke-opacity:.45;stroke-width:1}',
    '.cs-svg .cs-string{stroke:currentColor;stroke-opacity:.7;stroke-width:1}',
    '.cs-svg .cs-mute{stroke:currentColor;stroke-opacity:.7;stroke-width:1.5;fill:none}',
    '.cs-svg .cs-barre{stroke:currentColor;stroke-opacity:.35;stroke-linecap:round}',
    '.cs-svg .cs-dot{fill:currentColor}',
    '.cs-svg .cs-root{fill:var(--cs-accent,#e0565b)}',
    '.cs-svg .cs-dotlabel{fill:var(--cs-dot-text,var(--bg,#111));font-weight:700;font-family:system-ui,sans-serif}',
    '.cs-svg .cs-dotlabel.cs-rootlabel{fill:#fff}',
    '.cs-svg .cs-tab{font-size:10px;fill:currentColor;opacity:.7;font-family:ui-monospace,monospace}',
    '.cs-group{margin-top:10px;scroll-margin-top:12px}',
    '.cs-group h4{margin:16px 0 8px;font-size:16px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;border-bottom:1px solid var(--cs-border);padding-bottom:6px}',
    '.cs-gsub{font-size:12px;font-weight:400;opacity:.65}',
    '.cs-only{font-size:11px;padding:2px 8px;margin-left:auto}',
    '.cs-index a{text-decoration:none}.cs-index small{opacity:.6;margin-left:2px}',
    '.cs-fam{font-weight:600}',
    '.cs-check{display:inline-block;width:14px;font-size:11px;opacity:.75;margin-right:3px}',
    '.cs-hint{font-size:11px;opacity:.5;margin-left:6px}',
    '.cs-ta{width:100%;box-sizing:border-box;background:transparent;color:inherit;border:1px solid var(--cs-border);border-radius:8px;padding:8px 10px;font-size:14px;font-family:inherit;resize:vertical}',
    '.cs-mono,.cs-tabpre{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}',
    '.cs-hint2{font-size:12px;opacity:.65;margin:4px 0 8px;line-height:1.45}.cs-hint2 code,.cs-rtable code{background:rgba(127,127,127,.18);padding:0 4px;border-radius:4px}',
    '.cs-tabpre{background:var(--cs-card);border:1px solid var(--cs-border);border-radius:10px;padding:12px 14px;overflow-x:auto;font-size:14px;line-height:1.5;margin:10px 0 6px;white-space:pre}',
    '.cs-tabpre b{font-weight:700}.cs-tm{color:inherit}.cs-th{color:var(--cs-accent);cursor:pointer}',
    '.cs-tchord{color:#f1c40f;font-weight:700}',
    '.cs-legend{font-size:12px;opacity:.75;margin-bottom:8px}',
    '.cs-details{margin:10px 0;border:1px solid var(--cs-border);border-radius:10px;padding:8px 12px}.cs-details summary{cursor:pointer;font-weight:600;font-size:14px}',
    '.cs-tablewrap{overflow-x:auto}',
    '.cs-rtable{border-collapse:collapse;width:100%;font-size:13px;margin-top:8px}.cs-rtable th,.cs-rtable td{border-bottom:1px solid var(--cs-border);padding:5px 6px;text-align:left;white-space:nowrap}',
    '.cs-rtable th{font-size:11.5px;opacity:.7;font-weight:600}.cs-dim{opacity:.6;font-size:12px}.cs-forced td{background:rgba(224,86,91,.07)}',
    '.cs-pick{border:1px solid var(--cs-border);border-radius:6px;margin-right:3px;padding:1px 6px;font-size:12px}.cs-pick.on{background:var(--cs-accent);border-color:var(--cs-accent);color:#fff}',
    '.cs-keyinfo{font-size:13px;opacity:.75}',
    '.cs-num{width:64px;background:transparent;color:inherit;border:1px solid var(--cs-border);border-radius:8px;padding:4px 6px;margin-right:4px}',
    '.cs-beats{display:grid;gap:3px;margin:4px 0 6px}',
    '.cs-beat{position:relative;border:1px solid var(--cs-border);background:rgba(127,127,127,.06);color:inherit;border-radius:6px;padding:2px 2px 3px;cursor:pointer;min-height:34px;text-align:center;font-size:11px;line-height:1.15}',
    '.cs-beat .n{display:block;font-size:9.5px;opacity:.5}.cs-beat .c{display:block;font-weight:700;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.cs-beat.acc{border-color:rgba(127,127,127,.55)}.cs-beat.acc .n{opacity:.9;font-weight:700}',
    '.cs-beat.c0{background:rgba(224,86,91,.10)}.cs-beat.c1{background:rgba(52,152,219,.14)}.cs-beat.c2{background:rgba(46,204,113,.14)}.cs-beat.c3{background:rgba(241,196,15,.14)}',
    '.cs-beat.st{box-shadow:inset 3px 0 0 var(--cs-accent)}.cs-beat.ed{outline:2px solid var(--cs-accent)}',
    '.cs-beat.cs-now{background:var(--cs-accent)!important;color:#fff}.cs-card.cs-now{border-color:var(--cs-accent);box-shadow:0 0 0 2px var(--cs-accent)}',
    '.cs-editor{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px;padding:8px;border:1px solid var(--cs-accent);border-radius:10px;font-size:13px}',
    '.cs-editor .cs-input{flex:0 1 160px;min-width:120px}.cs-err{color:var(--cs-accent);font-size:12px}',
    '.cs-cont{display:flex;flex-direction:column;justify-content:center;min-height:120px;font-size:12px;opacity:.75;border-style:dashed}.cs-contstep{width:90px}',
    '.cs-addbar{align-self:center;background:transparent;border:1px dashed var(--cs-border);color:inherit;border-radius:12px;padding:16px 14px;cursor:pointer;font-size:13px}',
    '.cs-try{border:1px solid var(--cs-border);border-radius:10px;padding:2px 10px;margin:6px 0}',
    '.cs-trymini{display:inline-block;vertical-align:middle;margin-left:6px}.cs-trymini svg{width:92px}',
    '.cs-save{margin-top:16px;border-top:1px solid var(--cs-border);padding-top:8px}',
    '.cs-savedlist{display:flex;flex-direction:column;gap:6px;margin-top:6px}',
    '.cs-saveditem{display:flex;justify-content:space-between;align-items:center;gap:10px;border:1px solid var(--cs-border);border-radius:10px;padding:6px 10px;flex-wrap:wrap}.cs-saveditem.on{border-color:var(--cs-accent)}',
    '.cs-empty{opacity:.6;font-size:13px;padding:12px 0}',
    '.cs-modal{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px}',
    '.cs-modal-box{background:var(--cs-modal-bg,var(--bg,#1b1b1f));color:var(--cs-modal-fg,var(--text,#eee));border-radius:14px;max-width:980px;width:100%;max-height:88vh;overflow:auto;padding:14px 16px}',
    '.cs-modal-head{display:flex;justify-content:space-between;align-items:center;gap:8px}',
    '.cs-x{background:none;border:none;color:inherit;font-size:22px;cursor:pointer}',
    '.cs-select{background:transparent;color:inherit;border:1px solid var(--cs-border);border-radius:8px;padding:4px 8px}',
    '.cs-select option{color:#000}',
    '.cs-svg .cs-keep{fill:none;stroke:#2ecc71;stroke-width:2.2}',
    '.cs-badge{font-size:11px;margin-top:5px;padding:3px 6px;border-radius:6px;line-height:1.3;background:rgba(127,127,127,.15)}',
    '.cs-badge.l-muy-suave{background:rgba(46,204,113,.22)}.cs-badge.l-suave{background:rgba(46,204,113,.12)}',
    '.cs-badge.l-cerca{background:rgba(241,196,15,.18)}.cs-badge.l-salto{background:rgba(231,76,60,.2)}.cs-badge.l-none{opacity:.5}',
    '.cs-best{font-size:11px;font-weight:700;color:var(--cs-accent);margin-bottom:2px}',
    '.cs-why{font-size:11.5px;opacity:.8;margin:3px 4px;line-height:1.35}',
    '.cs-use{margin-top:6px}',
    '.cs-grid-wide{grid-template-columns:repeat(auto-fill,minmax(190px,1fr))}',
    '.cs-input{flex:1;min-width:220px;background:transparent;color:inherit;border:1px solid var(--cs-border);border-radius:8px;padding:6px 10px;font-size:14px}',
    '.cs-chain{display:flex;flex-wrap:wrap;gap:12px;align-items:stretch;margin-top:8px}',
    '.cs-bar{border:1px dashed var(--cs-border);border-radius:12px;padding:6px 8px 8px;min-width:170px}',
    '.cs-bar-n{font-size:11px;opacity:.6;margin-bottom:2px}',
    '.cs-bar-inner{display:flex;gap:8px;align-items:flex-start}',
    '.cs-step{width:140px;text-align:center}',
    '.cs-step .cs-card{padding:6px 4px}',
    '.cs-passing .cs-card{border-style:dashed;border-color:var(--cs-accent)}',
    '.cs-pass-label{font-size:10.5px;color:var(--cs-accent);height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.cs-mini{background:none;border:none;color:inherit;cursor:pointer;font-size:13px;padding:0 2px;opacity:.8}',
    '.cs-addpass{align-self:center;background:transparent;border:1px dashed var(--cs-accent);color:inherit;border-radius:10px;padding:8px 10px;cursor:pointer;font-size:12px;line-height:1.3;margin-top:16px}',
    '.cs-addpass:hover{background:rgba(224,86,91,.12)}'
  ].join('\n');
  function injectCSS() {
    if (typeof document === 'undefined' || document.getElementById('cs-style')) return;
    var st = document.createElement('style');
    st.id = 'cs-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function styleLabel(id) {
    var s = STYLES.filter(function (x) { return x.id === id; })[0];
    return s ? s.label : id;
  }
  function shortStyle(id) {
    return { indie: 'Indie', tumbado: 'Tumbado', belico: 'Bélico', regional: 'Regional', normal: 'Normal', jazz: 'Jazz/Laufey', rnb: 'R&B/Keshi' }[id] || id;
  }

  function card(v, opts, selected, badge) {
    var tags = v.styles.map(function (s) { return '<span class="cs-tag t-' + s + '">' + shortStyle(s) + '</span>'; }).join('');
    return '<div class="cs-card' + (selected ? ' sel' : '') + '" data-shape="' + esc(v.shapeId) + '" data-o="' + (v.octave || 0) + '" title="' + esc((v.tip ? v.tip + ' · ' : '') + (v.artists.length ? 'Artistas: ' + v.artists.join(', ') : '')) + '">' +
      renderDiagram(v, opts) +
      '<div class="cs-name">' + esc(v.name) + '</div>' +
      '<div class="cs-tags">' + tags + '</div>' + (badge || '') + '</div>';
  }

  // ---------------------------------------------------------------- Controles de selección múltiple
  function toggleIn(arr, v) {
    var i = arr.indexOf(v);
    if (i >= 0) arr.splice(i, 1); else arr.push(v);
    return arr;
  }
  /** Pestañas de estilo con selección múltiple. "Todas" limpia la selección. */
  function styleTabsHtml(selected, counts) {
    return '<div class="cs-tabs cs-multi">' + STYLES.map(function (st) {
      var on = st.id === 'todas' ? !selected.length : selected.indexOf(st.id) >= 0;
      var c = counts && counts[st.id] != null ? ' (' + counts[st.id] + ')' : '';
      return '<button type="button" class="cs-tab-btn' + (on ? ' on' : '') + '" data-ms="styles" data-v="' + st.id + '">' +
        (st.id !== 'todas' ? '<span class="cs-check">' + (on ? '✓' : '+') + '</span>' : '') + esc(st.label) + c + '</button>';
    }).join('') + '</div>';
  }
  function artistChipsHtml(selected, available) {
    var list = available ? ARTISTS.filter(function (a) { return available[a] || selected.indexOf(a) >= 0; }) : ARTISTS;
    return '<div class="cs-row"><span class="cs-label">Artistas</span>' +
      '<button type="button" class="cs-chip' + (!selected.length ? ' on' : '') + '" data-ms="artists" data-v="">Todos</button>' +
      list.map(function (a) {
        var on = selected.indexOf(a) >= 0;
        return '<button type="button" class="cs-chip' + (on ? ' on' : '') + '" data-ms="artists" data-v="' + esc(a) + '">' + (on ? '✓ ' : '') + esc(a) + '</button>';
      }).join('') + '<span class="cs-hint">puedes marcar varios</span></div>';
  }
  /** Aplica un click de [data-ms] sobre el estado. Devuelve true si cambió algo. */
  function applyMulti(state, t) {
    var key = t.getAttribute('data-ms'), v = t.getAttribute('data-v');
    if (!key) return false;
    if (!v || v === 'todas') state[key] = [];
    else toggleIn(state[key], v);
    return true;
  }
  function filterLabel(f) {
    var parts = [];
    if (f.styles.length) parts.push(f.styles.map(styleLabel).join(' o '));
    if (f.artists.length) parts.push(f.artists.join(' o '));
    return parts.join(' · ');
  }

  // ---------------------------------------------------------------- Pestaña "Formas predeterminadas"
  /**
   * mountLibrary(el, { root:'D', quality:'maj7', style:'todas', labels:'intervals', minFret:3, onSelect(voicing) })
   */
  function mountLibrary(el, opts) {
    injectCSS();
    opts = opts || {};
    var state = {
      root: opts.root || 'D',
      quality: opts.quality || 'all',
      styles: filtersOf(opts).styles.slice(),
      artists: filtersOf(opts).artists.slice(),
      labels: opts.labels || 'intervals',
      minFret: opts.minFret == null ? 3 : opts.minFret,
      octave: 0,
      selected: null
    };
    el.classList.add('cs-wrap');

    function chips(list, key, labelFn) {
      return list.map(function (it) {
        var val = typeof it === 'string' ? it : it.id;
        return '<button type="button" class="cs-chip' + (state[key] === val ? ' on' : '') + '" data-k="' + key + '" data-v="' + esc(val) + '">' + esc(labelFn ? labelFn(it) : val) + '</button>';
      }).join('');
    }

    function render() {
      var qs = Q_ORDER.filter(function (q) { return SHAPES.some(function (s) { return s.q === q; }); });
      var fam = FAMILIES.filter(function (f) { return f.id === state.quality; })[0];
      var multi = !!fam;
      var showQs = multi ? qs.filter(function (q) { return !fam.qs || fam.qs.indexOf(q) >= 0; }) : [state.quality];
      var fopts = { styles: state.styles, artists: state.artists, minFret: state.minFret, octave: state.octave };
      var groups = showQs.map(function (q) {
        return { q: q, voicings: getVoicings({ root: state.root, quality: q }, fopts) };
      }).filter(function (g) { return g.voicings.length || !multi; });
      var voicings = [].concat.apply([], groups.map(function (g) { return g.voicings; }));
      var fl = { styles: state.styles, artists: state.artists };
      var html = '';
      html += styleTabsHtml(state.styles);
      html += '<div class="cs-desc">' + (state.styles.length
        ? state.styles.map(function (id) { return '<b>' + esc(styleLabel(id)) + ':</b> ' + esc(STYLES.filter(function (x) { return x.id === id; })[0].desc); }).join('<br>')
        : esc(STYLES[0].desc) + ' Marca uno o varios estilos para filtrar.') + '</div>';
      html += '<div class="cs-row"><span class="cs-label">Raíz</span>' + chips(SHARPS, 'root') + '</div>';
      html += '<div class="cs-row"><span class="cs-label">Mostrar</span>' + FAMILIES.map(function (f) {
        return '<button type="button" class="cs-chip cs-fam' + (state.quality === f.id ? ' on' : '') + '" data-k="quality" data-v="' + f.id + '">' + esc(f.id === 'all' ? 'Todas las formas de ' + state.root : f.label) + '</button>';
      }).join('') + '</div>';
      html += '<div class="cs-row"><span class="cs-label">Tipo</span>' + qs.map(function (q) {
        return '<button type="button" class="cs-chip' + (state.quality === q ? ' on' : '') + '" data-k="quality" data-v="' + q + '">' + esc(state.root + QUALITIES[q].sym) + '</button>';
      }).join('') + '</div>';
      html += artistChipsHtml(state.artists);
      html += '<div class="cs-row"><span class="cs-label">Ver</span>' +
        chips([{ id: 'intervals', l: 'Intervalos' }, { id: 'notes', l: 'Notas' }, { id: 'none', l: 'Solo puntos' }], 'labels', function (o) { return o.l; }) +
        '<span class="cs-label" style="margin-left:10px">Desde traste</span>' +
        '<select class="cs-select" data-k="minFret">' + [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '"' + (state.minFret === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' +
        '<button type="button" class="cs-chip" data-oct="-1">− 8va</button><button type="button" class="cs-chip" data-oct="1">+ 8va</button>' +
        '</div>';
      var what = multi ? (fam.id === 'all' ? 'todos los tipos de ' + state.root : fam.label.toLowerCase() + ' de ' + state.root) : state.root + QUALITIES[state.quality].sym;
      html += '<div class="cs-desc">' + voicings.length + ' forma' + (voicings.length === 1 ? '' : 's') + ' · ' + esc(what) + (filterLabel(fl) ? ' · ' + esc(filterLabel(fl)) : '') + '. Click para escuchar y seleccionar.</div>';
      if (multi && groups.length > 1) {
        html += '<div class="cs-row cs-index"><span class="cs-label">Ir a</span>' + groups.map(function (g) {
          return '<a class="cs-chip" href="#cs-g-' + g.q + '" data-jump="' + g.q + '">' + esc(state.root + QUALITIES[g.q].sym) + ' <small>' + g.voicings.length + '</small></a>';
        }).join('') + '</div>';
      }
      if (!voicings.length) {
        // sugerimos los tipos de acorde de esta raíz que sí tienen formas con el filtro actual
        var alt = qs.map(function (q) { return { q: q, n: getVoicings({ root: state.root, quality: q }, fopts).length }; })
          .filter(function (a) { return a.n; });
        html += '<div class="cs-empty">No hay formas de ' + esc(what) + ' con ' + esc(filterLabel(fl) || 'ese filtro') + '.' +
          (alt.length ? ' Este estilo/artista usa otros colores para ese acorde; prueba:' : ' Prueba "Todas" o quita algún filtro.') + '</div>';
        if (alt.length) html += '<div class="cs-row">' + alt.map(function (a) {
          return '<button type="button" class="cs-chip" data-k="quality" data-v="' + a.q + '">' + esc(state.root + QUALITIES[a.q].sym) + ' <small>' + a.n + '</small></button>';
        }).join('') + '<button type="button" class="cs-chip on" data-k="quality" data-v="all">Ver todas las de ' + esc(state.root) + '</button></div>';
      } else if (multi) {
        groups.forEach(function (g) {
          html += '<div class="cs-group" id="cs-g-' + g.q + '"><h4>' + esc(state.root + QUALITIES[g.q].sym) +
            ' <span class="cs-gsub">' + esc(QUALITIES[g.q].label) + ' · ' + g.voicings.length + ' forma' + (g.voicings.length === 1 ? '' : 's') + '</span>' +
            ' <button type="button" class="cs-chip cs-only" data-k="quality" data-v="' + g.q + '">Ver solo ' + esc(state.root + QUALITIES[g.q].sym) + '</button></h4>' +
            '<div class="cs-grid">' + g.voicings.map(function (v) { return card(v, { labels: state.labels }, state.selected === v.shapeId); }).join('') + '</div></div>';
        });
      } else {
        html += '<div class="cs-grid">' + voicings.map(function (v) { return card(v, { labels: state.labels }, state.selected === v.shapeId); }).join('') + '</div>';
      }
      el.innerHTML = html;
      el._voicings = voicings;
    }

    el.addEventListener('click', function (e) {
      var j = e.target.closest('[data-jump]');
      if (j) {
        e.preventDefault();
        var g = el.querySelector('#cs-g-' + CSS.escape(j.getAttribute('data-jump')));
        if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      var ms = e.target.closest('[data-ms]');
      if (ms && el.contains(ms)) { applyMulti(state, ms); state.octave = 0; render(); return; }
      var t = e.target.closest('[data-k],[data-shape],[data-oct]');
      if (!t || !el.contains(t)) return;
      if (t.hasAttribute('data-oct')) { state.octave += Number(t.getAttribute('data-oct')); render(); return; }
      if (t.hasAttribute('data-shape')) {
        var v = (el._voicings || []).filter(function (vv) { return vv.shapeId === t.getAttribute('data-shape'); })[0];
        state.selected = v && v.shapeId;
        play(v);
        render();
        if (opts.onSelect) opts.onSelect(v);
        return;
      }
      if (t.tagName === 'SELECT') return;
      var k = t.getAttribute('data-k');
      state[k] = t.getAttribute('data-v');
      if (k === 'root' || k === 'quality') state.octave = 0;
      render();
    });
    el.addEventListener('change', function (e) {
      if (e.target.getAttribute('data-k') === 'minFret') { state.minFret = Number(e.target.value); state.octave = 0; render(); }
    });
    render();
    return {
      setChord: function (chord) { var p = parseChord(chord); if (p) { state.root = p.root; state.quality = p.quality; state.octave = 0; render(); } },
      showAll: function (root) { if (root) state.root = parseChord(root) ? parseChord(root).root : state.root; state.quality = 'all'; state.octave = 0; render(); },
      getState: function () { return JSON.parse(JSON.stringify(state)); },
      refresh: render
    };
  }

  // ---------------------------------------------------------------- Conducción de voces (transiciones)
  function midiOf(v) {
    var out = [];
    v.frets.forEach(function (f, s) { if (f != null) out.push(OPEN_MIDI[s] + f); });
    return out;
  }
  function centerOf(v) {
    var p = v.frets.filter(function (f) { return f != null; });
    return p.reduce(function (a, b) { return a + b; }, 0) / p.length;
  }

  /**
   * Qué tan bonito/fácil es pasar de la forma a a la forma b.
   * Menor score = mejor. Devuelve también los detalles para mostrar.
   */
  function transitionInfo(a, b) {
    if (!a || !b) return null;
    var d = Math.abs(centerOf(a) - centerOf(b));
    var kept = [];
    a.frets.forEach(function (f, s) { if (f != null && b.frets[s] === f) kept.push(s); });
    var pa = {}, common = 0;
    midiOf(a).forEach(function (m) { pa[m % 12] = 1; });
    var seen = {};
    midiOf(b).forEach(function (m) { var k = m % 12; if (pa[k] && !seen[k]) { common++; seen[k] = 1; } });
    var ma = midiOf(a), mb = midiOf(b);
    var top = Math.abs(Math.max.apply(null, ma) - Math.max.apply(null, mb));
    var bass = Math.abs(Math.min.apply(null, ma) - Math.min.apply(null, mb));
    var score = 3 + 1.6 * d + 0.35 * top + 0.12 * bass - 1.2 * kept.length - 0.4 * common;
    var level = (d <= 2.5 && (kept.length >= 2 || (kept.length >= 1 && common >= 2) || common >= 3)) ? 'muy-suave'
      : (d <= 2.5 || (kept.length >= 1 && d <= 4)) ? 'suave' : d <= 5 ? 'cerca' : 'salto';
    var label = { 'muy-suave': 'Muy suave', suave: 'Suave', cerca: 'Cerca', salto: 'Salto' }[level];
    var dir = centerOf(b) - centerOf(a);
    return {
      score: score, distance: d, kept: kept, common: common, top: top, bass: bass, level: level, label: label,
      text: label + ' · ' + (kept.length ? kept.length + ' dedo' + (kept.length > 1 ? 's quedan' : ' queda') + ' · ' : '') +
        common + ' nota' + (common === 1 ? '' : 's') + ' en común · ' +
        (Math.round(Math.abs(dir)) === 0 ? 'misma zona' : (dir > 0 ? '↑ ' : '↓ ') + Math.round(Math.abs(dir)) + ' traste' + (Math.round(Math.abs(dir)) === 1 ? '' : 's'))
    };
  }

  /** Todas las formas posibles de un acorde, incluyendo la misma forma una octava más arriba si cabe. */
  function candidates(chord, opts) {
    opts = opts || {};
    var parsed = typeof chord === 'string' ? parseChord(chord) : chord;
    if (!parsed) return [];
    var maxFret = opts.maxFret == null ? 17 : opts.maxFret;
    var list = SHAPES.filter(function (s) { return s.q === parsed.quality; });
    var fl = filtersOf(opts);
    var both = list.filter(function (s) { return matchShape(s, fl); });
    if (both.length) list = both;
    else if (fl.styles.length) { // si no hay con ambos filtros, al menos por estilo
      var onlyS = list.filter(function (s) { return matchShape(s, { styles: fl.styles, artists: [] }); });
      if (onlyS.length) list = onlyS;
    }
    var out = [];
    list.forEach(function (s) {
      [0, 1].forEach(function (oct) {
        var v = makeVoicing(s, parsed.root, { minFret: opts.minFret, octave: oct });
        var hi = Math.max.apply(null, v.frets.filter(function (x) { return x != null; }));
        if (oct === 0 || hi <= maxFret) out.push(v);
      });
    });
    return out;
  }

  /** Ordena las formas de un acorde según lo bien que conectan con la forma anterior (y/o la siguiente). */
  function rankByTransition(chord, prev, next, opts) {
    var c = candidates(chord, opts);
    c.forEach(function (v) {
      var a = prev ? transitionInfo(prev, v) : null;
      var b = next ? transitionInfo(v, next) : null;
      v.transition = a;
      v.transitionNext = b;
      v.tscore = (a ? a.score : 0) + (b ? b.score : 0);
    });
    c.sort(function (x, y) { return x.tscore - y.tscore || x.baseFret - y.baseFret; });
    return c;
  }

  /**
   * Encadena una progresión eligiendo la combinación de formas con menos movimiento total (Viterbi).
   * items: [{ chord:'Dm7', shapeId?, octave?, locked? }, ...]  -> devuelve los voicings elegidos.
   */
  function optimizeProgression(items, opts) {
    opts = opts || {};
    var fl = filtersOf(opts);
    var soft = fl.styles.length || fl.artists.length;
    var layers = items.map(function (it) {
      if (it.locked && it.shapeId) {
        var v = findVoicing(it.shapeId, it.chord, { minFret: opts.minFret, octave: it.octave || 0 });
        if (v) return [v];
      }
      // filtro "suave": consideramos todas las formas, pero castigamos las que no son del estilo/artista elegido
      return candidates(it.chord, { minFret: opts.minFret, maxFret: opts.maxFret });
    });
    function styleCost(v) { return soft && !matchShape(v, fl) ? 4.5 : 0; }
    if (!layers.length || layers.some(function (l) { return !l.length; })) return items.map(function () { return null; });
    function pos(v) { // preferimos la zona media del mástil (trastes 3-10)
      var c = centerOf(v);
      return 0.35 * Math.max(0, c - 8) + 0.12 * Math.pow(Math.max(0, c - 11), 2);
    }
    var cost = [layers[0].map(function (v) { return pos(v) + styleCost(v) + (opts.startNear != null ? Math.abs(centerOf(v) - opts.startNear) * 0.5 : 0); })];
    var back = [layers[0].map(function () { return -1; })];
    for (var i = 1; i < layers.length; i++) {
      cost.push([]); back.push([]);
      for (var j = 0; j < layers[i].length; j++) {
        var best = Infinity, arg = 0;
        for (var k = 0; k < layers[i - 1].length; k++) {
          var c = cost[i - 1][k] + transitionInfo(layers[i - 1][k], layers[i][j]).score + pos(layers[i][j]) + styleCost(layers[i][j]);
          if (c < best) { best = c; arg = k; }
        }
        cost[i][j] = best; back[i][j] = arg;
      }
    }
    var last = layers.length - 1, idx = 0;
    cost[last].forEach(function (c, j) { if (c < cost[last][idx]) idx = j; });
    var chosen = [];
    for (var t = last; t >= 0; t--) { chosen[t] = layers[t][idx]; idx = back[t][idx]; }
    return chosen;
  }

  // ---------------------------------------------------------------- Acordes de transición
  function rootName(p, ref) { return (useFlats(ref) ? FLATS : SHARPS)[((p % 12) + 12) % 12]; }
  var MINORISH = { m: 1, m7: 1, m9: 1, m6: 1, madd9: 1, m11: 1, mmaj7: 1 };

  /**
   * Sugerencias de acorde de paso para tocar al final del compás antes de `toChord`.
   * Cada sugerencia trae la forma que mejor une la forma anterior con la siguiente.
   */
  function suggestTransitions(toChord, opts) {
    opts = opts || {};
    var to = typeof toChord === 'string' ? parseChord(toChord) : toChord;
    if (!to) return [];
    var r = pc(to.root), ref = to.root;
    var minor = !!MINORISH[to.quality];
    var T = to.root + QUALITIES[to.quality].sym;
    var ideas = [];
    function add(semi, q, title, why, styles) {
      ideas.push({ chord: rootName(r + semi, ref) + QUALITIES[q].sym, quality: q, title: title, why: why, styles: styles });
    }
    var V = rootName(r + 7, ref);
    add(7, '7', 'Dominante (V7)', V + '7 empuja directo a ' + T + '. Lo más clásico en corridos y regional.', ['tumbado', 'belico', 'regional', 'normal']);
    add(7, '7b9', 'Dominante b9 (V7b9)', minor ? 'Más tensión oscura hacia el menor: sonido bélico/flamenco.' : 'Tensión con color jazz/R&B antes de resolver (Keshi: C7b9 → Fmaj7).', minor ? ['belico', 'jazz', 'rnb'] : ['jazz', 'rnb']);
    add(7, '7b13', 'Dominante b13', V + '7b13 → ' + T + ': tensión dulce, como G7b13 → Cmaj9.', ['jazz', 'rnb', 'indie']);
    add(7, '9', 'Dominante con 9', V + '9: el dominante "bonito", como el F9 → A#maj7 de "Gracias a ti".', ['indie', 'jazz']);
    add(7, '13', 'Dominante 13', 'Dominante con color jazz, muy Laufey y DannyLux.', ['indie', 'jazz']);
    add(7, '7sus4', 'Dominante suspendido', 'V7sus4 suaviza la llegada: flota y luego cae a ' + T + '.', ['indie', 'jazz', 'regional', 'rnb']);
    add(7, '7sus2', 'Dominante sus2', V + '7sus2 → ' + T + ': color abierto tipo Keshi ("Understand": C7sus2 → C7b9 → Fmaj7).', ['rnb', 'jazz', 'indie']);
    add(1, minor ? 'maj7' : to.quality, 'Aproximación cromática desde arriba', 'Medio tono arriba y cae a ' + T + ' (DannyLux: C#maj7 → Dm7).', ['indie', 'jazz', 'tumbado']);
    add(-1, to.quality, 'Aproximación cromática desde abajo', 'Deslizas la misma forma medio tono hacia ' + T + '.', ['indie', 'tumbado', 'regional']);
    add(1, '7', 'Sustituto tritonal (bII7)', 'Reemplaza al V7 y baja por semitono a ' + T + '. Muy jazz.', ['jazz', 'indie']);
    add(-1, 'dim7', 'Disminuido de paso', 'dim7 medio tono abajo: sube por semitono a ' + T + '. Típico del regional, el jazz y Keshi.', ['regional', 'jazz', 'rnb']);
    if (minor) add(2, 'm7b5', 'Semidisminuido (iiø)', 'El ii del menor; prepara ' + T + ' con color triste.', ['jazz', 'belico', 'indie']);
    else {
      add(5, 'm6', 'iv menor (préstamo modal)', 'El IV vuelto menor antes de ' + T + ': el final más melancólico.', ['indie', 'jazz', 'rnb']);
      add(5, 'm7', 'iv menor m7', 'IVm7 antes de ' + T + ' (Keshi: Bbmaj7 → Bbm7 → ...).', ['rnb', 'indie', 'jazz']);
      add(10, '9', 'Backdoor (bVII9)', 'Llegar a ' + T + ' desde un tono abajo; muy usado en jazz-pop.', ['jazz', 'indie']);
      add(0, 'sus4', 'Suspensión (sus4 → mayor)', T + 'sus4 resolviendo a ' + T + ': adorno típico de rasgueo.', ['tumbado', 'regional', 'normal']);
    }
    var prevName = opts.prev ? opts.prev.chord : null;
    ideas = ideas.filter(function (i) { return i.chord !== prevName && i.chord !== T; });
    var fst = filtersOf(opts).styles;
    if (fst.length) {
      var f = ideas.filter(function (i) { return fst.some(function (x) { return i.styles.indexOf(x) >= 0; }); });
      if (f.length) ideas = f;
    }
    var prev = opts.prev || null, next = opts.next || null;
    ideas.forEach(function (it) {
      var ranked = rankByTransition(it.chord, prev, next, opts);
      it.voicing = ranked[0] || null;
      it.score = it.voicing ? it.voicing.tscore : 99;
    });
    ideas = ideas.filter(function (i) { return i.voicing; });
    if (prev || next) ideas.sort(function (a, b) { return a.score - b.score; });
    return ideas;
  }

  // ---------------------------------------------------------------- sonido de progresión
  function playSequence(voicings, beat) {
    var Tone = global.Tone;
    if (!Tone) return;
    beat = beat || 1.1;
    try { if (Tone.start) Tone.start(); } catch (e) {}
    voicings.forEach(function (v, i) { if (v) setTimeout(function () { play(v); }, i * beat * 1000); });
  }

  function badgeHtml(info) {
    if (!info) return '';
    return '<div class="cs-badge l-' + info.level + '">' + esc(info.text) + '</div>';
  }

  // ---------------------------------------------------------------- Selector para acordes de canción
  /**
   * mountPicker(el, "Dmaj7", { selected, octave, prev, next, onSelect(voicing) })
   * Con prev (forma del acorde anterior) ordena por transición y muestra qué dedos quedan.
   */
  function mountPicker(el, chordName, opts) {
    injectCSS();
    opts = opts || {};
    var hasCtx = !!(opts.prev || opts.next);
    var state = {
      styles: filtersOf(opts).styles.slice(), artists: filtersOf(opts).artists.slice(), selected: opts.selected || null, selOct: opts.octave || 0,
      labels: opts.labels || 'intervals', minFret: opts.minFret == null ? 3 : opts.minFret,
      sort: hasCtx ? 'transicion' : 'posicion'
    };
    el.classList.add('cs-wrap');
    var parsed = parseChord(chordName);

    function list() {
      var all = state.sort === 'transicion' && hasCtx
        ? rankByTransition(parsed, opts.prev, opts.next, { minFret: state.minFret })
        : getVoicings(parsed, { minFret: state.minFret });
      return all;
    }
    function render() {
      if (!parsed) { el.innerHTML = '<div class="cs-empty">No reconozco el acorde "' + esc(chordName) + '".</div>'; return; }
      var all = list();
      var counts = { todas: all.length };
      STYLES.forEach(function (st) { if (st.id !== 'todas') counts[st.id] = all.filter(function (v) { return v.styles.indexOf(st.id) >= 0; }).length; });
      var fl = { styles: state.styles, artists: state.artists };
      var shown = all.filter(function (v) { return matchShape(v, fl); });
      var html = styleTabsHtml(state.styles, counts);
      var artistsHere = {};
      all.forEach(function (v) { v.artists.forEach(function (a) { artistsHere[a] = 1; }); });
      html += artistChipsHtml(state.artists, artistsHere);
      if (hasCtx) {
        html += '<div class="cs-row"><span class="cs-label">Ordenar</span>' +
          '<button type="button" class="cs-chip' + (state.sort === 'transicion' ? ' on' : '') + '" data-k="sort" data-v="transicion">Mejor transición</button>' +
          '<button type="button" class="cs-chip' + (state.sort === 'posicion' ? ' on' : '') + '" data-k="sort" data-v="posicion">Por posición</button>' +
          (opts.prev ? '<span class="cs-desc" style="margin:0 0 0 8px">desde ' + esc(opts.prev.chord) + ' (' + esc(opts.prev.frets.map(function (f) { return f == null ? 'x' : f; }).join(' ')) + ')</span>' : '') +
          '</div>';
      }
      if (parsed.approx) html += '<div class="cs-desc">Mostrando formas de ' + esc(parsed.name) + ' (aproximación de "' + esc(chordName) + '").</div>';
      var g = { voicings: shown };
      if (!shown.length) { html += '<div class="cs-empty">Ninguna forma de ' + esc(parsed.name) + ' tiene ' + esc(filterLabel(fl)) + '. Quita algún filtro o marca "Todas".</div>'; el.innerHTML = html; el._voicings = []; return; }
      html += '<div class="cs-grid">' + g.voicings.map(function (v, i) {
        var keep = v.transition ? v.transition.kept : null;
        var badge = state.sort === 'transicion' && v.transition ? (i === 0 ? '<div class="cs-best">★ Recomendada</div>' : '') + badgeHtml(v.transition) : '';
        return card(v, { labels: state.labels, keep: keep }, state.selected === v.shapeId && state.selOct === (v.octave || 0), badge);
      }).join('') + '</div>';
      el.innerHTML = html;
      el._voicings = g.voicings;
    }
    el.addEventListener('click', function (e) {
      var ms = e.target.closest('[data-ms]');
      if (ms && el.contains(ms)) { applyMulti(state, ms); render(); return; }
      var t = e.target.closest('[data-k],[data-shape]');
      if (!t || !el.contains(t)) return;
      if (t.hasAttribute('data-shape')) {
        var o = Number(t.getAttribute('data-o') || 0);
        var v = (el._voicings || []).filter(function (vv) { return vv.shapeId === t.getAttribute('data-shape') && (vv.octave || 0) === o; })[0];
        state.selected = v && v.shapeId; state.selOct = o;
        if (opts.prev && v) playSequence([opts.prev, v], 0.9); else play(v);
        render();
        if (opts.onSelect) opts.onSelect(v);
        return;
      }
      state[t.getAttribute('data-k')] = t.getAttribute('data-v');
      render();
    });
    render();
    return { refresh: render, getSelected: function () { return state.selected; } };
  }

  /** Modal con el selector. Devuelve una Promise con el voicing elegido (o null). Acepta prev/next. */
  function openPicker(chordName, opts) {
    injectCSS();
    opts = opts || {};
    return new Promise(function (resolve) {
      var overlay = document.createElement('div');
      overlay.className = 'cs-modal';
      overlay.innerHTML = '<div class="cs-modal-box cs-wrap"><div class="cs-modal-head"><strong>Formas para ' + esc(chordName) + '</strong><button type="button" class="cs-x" aria-label="Cerrar">×</button></div><div class="cs-body"></div></div>';
      document.body.appendChild(overlay);
      function close(v) { overlay.remove(); resolve(v || null); }
      overlay.addEventListener('click', function (e) { if (e.target === overlay || e.target.classList.contains('cs-x')) close(null); });
      mountPicker(overlay.querySelector('.cs-body'), chordName, {
        selected: opts.selected, octave: opts.octave, labels: opts.labels, minFret: opts.minFret, prev: opts.prev, next: opts.next,
        onSelect: function (v) { if (opts.onSelect) opts.onSelect(v); if (opts.closeOnSelect !== false) setTimeout(function () { close(v); }, 450); }
      });
    });
  }

  /** Modal con sugerencias de acordes de transición. Promise con la sugerencia elegida (o null). */
  function openTransitionPicker(toChord, opts) {
    injectCSS();
    opts = opts || {};
    return new Promise(function (resolve) {
      var overlay = document.createElement('div');
      overlay.className = 'cs-modal';
      document.body.appendChild(overlay);
      var fst = { styles: filtersOf(opts).styles.slice(), artists: [] };
      function close(v) { overlay.remove(); resolve(v || null); }
      function render() {
        var ideas = suggestTransitions(toChord, { prev: opts.prev, next: opts.next, styles: fst.styles, minFret: opts.minFret });
        overlay.innerHTML = '<div class="cs-modal-box cs-wrap"><div class="cs-modal-head"><strong>Acorde de transición hacia ' + esc(toChord) +
          (opts.prev ? ' <span style="opacity:.6;font-weight:400">(desde ' + esc(opts.prev.chord) + ')</span>' : '') +
          '</strong><button type="button" class="cs-x" aria-label="Cerrar">×</button></div>' +
          '<div class="cs-desc">Se toca en la segunda mitad del compás y lleva al acorde del compás siguiente. Click para escuchar la secuencia completa; doble click (o "Usar") para agregarlo.</div>' +
          styleTabsHtml(fst.styles) +
          '<div class="cs-grid cs-grid-wide">' + ideas.map(function (it, i) {
            var tags = it.styles.map(function (s) { return '<span class="cs-tag t-' + s + '">' + shortStyle(s) + '</span>'; }).join('');
            return '<div class="cs-card cs-idea" data-i="' + i + '">' +
              (i === 0 && (opts.prev || opts.next) ? '<div class="cs-best">★ Mejor conexión</div>' : '') +
              renderDiagram(it.voicing, { keep: it.voicing.transition ? it.voicing.transition.kept : null }) +
              '<div class="cs-name"><b>' + esc(it.title) + '</b></div>' +
              '<div class="cs-why">' + esc(it.why) + '</div>' +
              '<div class="cs-tags">' + tags + '</div>' +
              (it.voicing.transition ? badgeHtml(it.voicing.transition) : '') +
              '<button type="button" class="cs-chip cs-use" data-use="' + i + '">Usar ' + esc(it.chord) + '</button></div>';
          }).join('') + '</div></div>';
        overlay._ideas = ideas;
      }
      overlay.addEventListener('click', function (e) {
        if (e.target === overlay || e.target.classList.contains('cs-x')) return close(null);
        var st = e.target.closest('[data-ms]');
        if (st) { applyMulti(fst, st); return render(); }
        var use = e.target.closest('[data-use]');
        if (use) return close(overlay._ideas[Number(use.getAttribute('data-use'))]);
        var c = e.target.closest('.cs-idea');
        if (c) {
          var it = overlay._ideas[Number(c.getAttribute('data-i'))];
          playSequence([opts.prev, it.voicing, opts.next].filter(Boolean), 0.8);
        }
      });
      overlay.addEventListener('dblclick', function (e) {
        var c = e.target.closest('.cs-idea');
        if (c) close(overlay._ideas[Number(c.getAttribute('data-i'))]);
      });
      render();
    });
  }

  // ---------------------------------------------------------------- Pestaña "Conectar acordes" (con compás y tiempos)
  var METERS = {
    '4/4':  { beats: 4,  accents: [0],          strong: [0, 2],       compound: false, label: '4/4', pass: 2 },
    '3/4':  { beats: 3,  accents: [0],          strong: [0],          compound: false, label: '3/4', pass: 2 },
    '2/4':  { beats: 2,  accents: [0],          strong: [0],          compound: false, label: '2/4', pass: 1 },
    '6/8':  { beats: 6,  accents: [0, 3],       strong: [0, 3],       compound: true,  label: '6/8', pass: 3 },
    '12/8': { beats: 12, accents: [0, 3, 6, 9], strong: [0, 6],       compound: true,  label: '12/8', pass: 9 }
  };
  function meterOf(m) { return METERS[m] || METERS['4/4']; }
  function isSustain(t) { return /^(\/|\.|-|%)$/.test(t); }

  /**
   * Lee una progresión por compases. Dentro del compás:
   *  - "Am"            → todo el compás
   *  - "Am G7"         → se reparten parejo (mitad y mitad)
   *  - "Am / G7 /"     → un símbolo por tiempo: "/" (o ".") mantiene el acorde anterior
   *  - "/ / Dm /"      → el compás empieza con el acorde del compás anterior y cambia en el tiempo 3
   * Devuelve [[{ chord, start, len, cont? }, ...], ...]
   */
  function parseProgression(text, beats) {
    beats = beats || 4;
    var raw = String(text || '').split('|');
    var single = raw.length === 1;
    var bars = [];
    var lastChord = null;
    raw.forEach(function (b) {
      var toks = b.trim().split(/\s+/).filter(Boolean).filter(function (t) { return isSustain(t) || parseChord(t); });
      if (!toks.length) return;
      if (single && toks.length > 1 && !toks.some(isSustain)) { // "Am F C G" sin | = un compás por acorde
        toks.forEach(function (t) { bars.push([{ chord: t, start: 0 }]); lastChord = t; });
        return;
      }
      var items = [];
      if (toks.some(isSustain) || toks.length === beats) {
        var pos = 0;
        toks.forEach(function (t) {
          if (pos >= beats) return;
          if (isSustain(t)) {
            if (!items.length && lastChord) items.push({ chord: lastChord, start: 0, cont: true });
          } else { items.push({ chord: t, start: pos }); lastChord = t; }
          pos++;
        });
      } else {
        var n = toks.length;
        toks.forEach(function (t, i) { items.push({ chord: t, start: Math.floor(i * beats / n) }); lastChord = t; });
      }
      if (items.length) bars.push(items);
    });
    bars.forEach(function (bar) { fixLens(bar, beats); });
    return bars;
  }
  function fixLens(bar, beats) {
    bar.sort(function (a, b) { return a.start - b.start; });
    bar.forEach(function (it, i) { it.len = (i < bar.length - 1 ? bar[i + 1].start : beats) - it.start; });
  }
  /** Escribe la progresión en texto, usando "/" solo cuando hace falta. */
  function serializeProgression(bars, beats) {
    beats = beats || 4;
    return bars.map(function (bar) {
      var n = bar.length;
      var even = !bar.some(function (c) { return c.cont; }) && bar.every(function (c, i) { return c.start === Math.floor(i * beats / n); });
      if (even) return bar.map(function (c) { return c.chord; }).join(' ');
      var arr = [];
      for (var i = 0; i < beats; i++) arr.push('/');
      bar.forEach(function (c) { if (!c.cont) arr[c.start] = c.chord; });
      return arr.join(' ');
    }).join(' | ');
  }

  var PRESETS = [
    { name: 'DannyLux · Gracias a ti', text: 'Dm7 | Gm9 | Cm7 | F9 | A#M7', meter: '4/4', bpm: 78 },
    { name: 'Sad indie ii–V–I', text: 'Am7 | D7 | Gmaj7 | Cmaj7', meter: '4/4', bpm: 80 },
    { name: 'Bélico menor (6/8)', text: 'Bbm | C7 | Fm | Fm / / / C7 /', meter: '6/8', bpm: 72 },
    { name: 'Tumbado · Amor tumbado (6/8)', text: 'Bm | C#m | F#m7 | F#M7', meter: '6/8', bpm: 66 },
    { name: 'Laufey jazz-pop', text: 'Cmaj7 | Am7 | Dm7 | G13', meter: '4/4', bpm: 84 },
    { name: 'Cromático m7 → Cmaj9', text: 'Fmaj7 | Em7 Ebm7 | Dm7 G7b13 | Cmaj9', meter: '4/4', bpm: 76 },
    { name: 'Keshi · Understand (acordes)', text: 'Gm7 | C7sus2 / / C7b9 | Fmaj7 | Bbmaj7 | Bbm7 | Am7 | D7 | Gm7 / / C7b9', meter: '4/4', bpm: 82 },
    { name: 'Vals 3/4 regional', text: 'G | D7 | D7 | G / D7', meter: '3/4', bpm: 120 }
  ];

  function diatonicChords(key) {
    var t = key.tonic, ref = key.mode === 'minor' ? (FLAT_KEYS.indexOf((t + 3) % 12) >= 0 ? 'Bb' : 'G') : (FLAT_KEYS.indexOf(t) >= 0 ? 'Bb' : 'G');
    var deg = key.mode === 'minor'
      ? [[0, 'm7', 'i'], [2, 'm7b5', 'iiø'], [3, 'maj7', 'III'], [5, 'm7', 'iv'], [7, '7', 'V7'], [8, 'maj7', 'VI'], [10, '7', 'VII']]
      : [[0, 'maj7', 'I'], [2, 'm7', 'ii'], [4, 'm7', 'iii'], [5, 'maj7', 'IV'], [7, '7', 'V7'], [9, 'm7', 'vi'], [11, 'm7b5', 'viiø']];
    return deg.map(function (d) { return { chord: rootName(t + d[0], ref) + QUALITIES[d[1]].sym, degree: d[2] }; });
  }

  // ---- almacenamiento de progresiones (por defecto en el navegador; la app puede pasar el suyo)
  var STORE_KEY = 'musihacks.progresiones';
  var localStore = {
    list: function () {
      try { return Promise.resolve(JSON.parse(global.localStorage.getItem(STORE_KEY) || '[]')); } catch (e) { return Promise.resolve([]); }
    },
    save: function (item) {
      return localStore.list().then(function (all) {
        var i = all.findIndex(function (x) { return x.id === item.id; });
        if (i >= 0) all[i] = item; else all.unshift(item);
        try { global.localStorage.setItem(STORE_KEY, JSON.stringify(all)); } catch (e) {}
        return item;
      });
    },
    remove: function (id) {
      return localStore.list().then(function (all) {
        all = all.filter(function (x) { return x.id !== id; });
        try { global.localStorage.setItem(STORE_KEY, JSON.stringify(all)); } catch (e) {}
        return true;
      });
    }
  };

  // ---- reproducción con tiempos
  var clickSynth = null, playTimers = [];
  function stopPlayback(el) {
    playTimers.forEach(clearTimeout); playTimers = [];
    try { if (synth) synth.releaseAll(); } catch (e) {}
    if (el) el.querySelectorAll('.cs-now').forEach(function (n) { n.classList.remove('cs-now'); });
  }
  function strumNotes(v, light) {
    var ns = [];
    v.frets.forEach(function (f, s) { if (f != null) ns.push(OPEN_MIDI[s] + f); });
    return light ? ns.slice(-3) : ns;
  }
  /**
   * Toca la progresión respetando el compás. opts: { meter, bpm, metronome, mode:'tiempos'|'cambios', loop, el (para resaltar), onEnd }
   */
  function playProgression(bars, opts) {
    var Tone = ensureSynth();
    opts = opts || {};
    var M = meterOf(opts.meter);
    var bpm = opts.bpm || 80;
    var beat = M.compound ? 60 / bpm / 3 : 60 / bpm;
    var el = opts.el;
    stopPlayback(el);
    if (!clickSynth && Tone) {
      clickSynth = new Tone.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 } }).toDestination();
      clickSynth.volume.value = -22;
    }
    var total = bars.length * M.beats;
    var t0 = Tone ? Tone.now() + 0.08 : 0;
    for (var bi = 0; bi < bars.length; bi++) {
      for (var b = 0; b < M.beats; b++) {
        var item = null;
        bars[bi].forEach(function (c) { if (c.start <= b) item = c; });
        var at = (bi * M.beats + b) * beat;
        var accent = M.accents.indexOf(b) >= 0;
        if (Tone && item && item.v) {
          var isStart = item.start === b && !item.cont;
          if (isStart || opts.mode !== 'cambios' || (item.cont && b === 0)) {
            var ns = strumNotes(item.v, !isStart && !accent);
            var vel = isStart ? 0.9 : (accent ? 0.7 : 0.4);
            ns.forEach(function (m, k) {
              synth.triggerAttackRelease(Tone.Frequency(m, 'midi').toNote(), Math.max(beat * 1.6, 0.25), t0 + at + k * 0.018, vel);
            });
          }
        }
        if (Tone && opts.metronome) clickSynth.triggerAttackRelease(accent && b === 0 ? 'G6' : (accent ? 'D6' : 'C6'), 0.03, t0 + at);
        if (el) (function (bi, b, at) {
          playTimers.push(setTimeout(function () {
            el.querySelectorAll('.cs-now').forEach(function (n) { n.classList.remove('cs-now'); });
            var cell = el.querySelector('[data-beat="' + bi + ',' + b + '"]');
            if (cell) cell.classList.add('cs-now');
            var it = null, ci = -1;
            bars[bi].forEach(function (c, k) { if (c.start <= b) { it = c; ci = k; } });
            var card = el.querySelector('[data-pick="' + bi + ',' + ci + '"]');
            if (card) card.classList.add('cs-now');
          }, (at + 0.08) * 1000));
        })(bi, b, at);
      }
    }
    playTimers.push(setTimeout(function () {
      if (el) el.querySelectorAll('.cs-now').forEach(function (n) { n.classList.remove('cs-now'); });
      if (opts.loop) playProgression(bars, opts); else if (opts.onEnd) opts.onEnd();
    }, (total * beat + 0.1) * 1000));
  }

  /**
   * mountConnector(el, { progression, meter:'4/4'|'3/4'|'6/8'|..., bpm, styles, artists, storage, onChange })
   * storage (opcional): { list():Promise<[]>, save(item):Promise, remove(id):Promise } — por defecto, el navegador.
   */
  function mountConnector(el, opts) {
    injectCSS();
    opts = opts || {};
    el.classList.add('cs-wrap');
    var store = opts.storage || localStore;
    var state = {
      text: opts.progression || PRESETS[0].text,
      meter: opts.meter || PRESETS[0].meter,
      bpm: opts.bpm || PRESETS[0].bpm,
      metronome: true, loop: false, playMode: 'tiempos', playing: false,
      styles: filtersOf(opts).styles.slice(),
      artists: filtersOf(opts).artists.slice(),
      labels: opts.labels || 'intervals',
      minFret: opts.minFret == null ? 3 : opts.minFret,
      bars: [], edit: null, msg: '',
      tryChord: '', tryV: null,
      saved: [], savedId: null, name: '', confirmDel: null
    };
    function beats() { return meterOf(state.meter).beats; }
    function flat() { var o = []; state.bars.forEach(function (b, bi) { b.forEach(function (c, ci) { o.push({ c: c, bi: bi, ci: ci }); }); }); return o; }
    function serialize() { return serializeProgression(state.bars, beats()); }
    function syncCont() {
      state.bars.forEach(function (bar, bi) {
        fixLens(bar, beats());
        var first = bar[0];
        if (first && first.cont) {
          var pb = state.bars[bi - 1];
          if (!pb) { first.cont = false; return; }
          var lastC = pb[pb.length - 1];
          first.chord = lastC.chord;
        }
      });
    }
    function optimize() {
      syncCont();
      var f = flat().filter(function (x) { return !x.c.cont; });
      var chosen = optimizeProgression(f.map(function (x) { return x.c; }), { styles: state.styles, artists: state.artists, minFret: state.minFret });
      f.forEach(function (x, i) { if (chosen[i]) { x.c.v = chosen[i]; x.c.shapeId = chosen[i].shapeId; x.c.octave = chosen[i].octave; } });
      state.bars.forEach(function (bar, bi) {
        if (bar[0] && bar[0].cont) { var pb = state.bars[bi - 1], lc = pb[pb.length - 1]; bar[0].v = lc.v; bar[0].shapeId = lc.shapeId; bar[0].octave = lc.octave; }
      });
    }
    function load(text) {
      state.text = text;
      state.bars = parseProgression(text, beats());
      state.edit = null;
      optimize();
      render();
    }
    function exportBars() {
      return JSON.parse(JSON.stringify(state.bars, function (k, v) { return k === 'v' ? undefined : v; }));
    }
    function changed() {
      if (opts.onChange) opts.onChange({ meter: state.meter, bpm: state.bpm, text: serialize(), bars: exportBars() });
    }
    function refreshSaved() { return store.list().then(function (l) { state.saved = l || []; render(); }); }

    function beatGrid(bar, bi) {
      var M = meterOf(state.meter), cells = '';
      for (var b = 0; b < M.beats; b++) {
        var at = null, idx = -1;
        bar.forEach(function (c, k) { if (c.start <= b) { at = c; idx = k; } });
        var starts = at && at.start === b && !at.cont;
        var editing = state.edit && state.edit.bi === bi && state.edit.beat === b;
        cells += '<button type="button" class="cs-beat c' + (idx % 4) + (M.accents.indexOf(b) >= 0 ? ' acc' : '') + (starts ? ' st' : '') + (editing ? ' ed' : '') +
          '" data-beat="' + bi + ',' + b + '" title="Tiempo ' + (b + 1) + ': click para poner o cambiar un acorde aquí">' +
          '<span class="n">' + (b + 1) + '</span><span class="c">' + (starts ? esc(at.chord) : (at ? '·' : '')) + '</span></button>';
      }
      return '<div class="cs-beats" style="grid-template-columns:repeat(' + M.beats + ',minmax(30px,1fr))">' + cells + '</div>';
    }
    function editorHtml() {
      var e = state.edit;
      if (!e) return '';
      var bar = state.bars[e.bi], at = null;
      bar.forEach(function (c) { if (c.start <= e.beat) at = c; });
      var starts = at && at.start === e.beat && !at.cont;
      return '<div class="cs-editor"><b>Compás ' + (e.bi + 1) + ', tiempo ' + (e.beat + 1) + '</b>' +
        (at ? ' <span class="cs-dim">ahora suena ' + esc(at.chord) + (starts ? ' (empieza aquí)' : '') + '</span>' : '') +
        '<input class="cs-input cs-ed-in" placeholder="Acorde, ej: G7b9" value="' + esc(starts ? at.chord : '') + '">' +
        '<button type="button" class="cs-chip on" data-ed="put">' + (starts ? 'Cambiar' : 'Poner aquí') + '</button>' +
        (starts && !(e.bi === 0 && e.beat === 0) ? '<button type="button" class="cs-chip" data-ed="del">' + (e.beat === 0 ? 'Que siga el acorde anterior' : 'Quitar este cambio') + '</button>' : '') +
        '<button type="button" class="cs-chip" data-ed="cancel">Cerrar</button>' +
        (state.msg ? '<span class="cs-err">' + esc(state.msg) + '</span>' : '') + '</div>';
    }

    function render() {
      var f = flat();
      var M = meterOf(state.meter);
      var keyNow = detectKey(f.map(function (x) { return x.c.chord; }));
      var html = '';
      // fila 1: progresión
      html += '<div class="cs-row"><span class="cs-label">Progresión</span>' +
        '<input class="cs-input cs-prog-in" value="' + esc(serialize() || state.text) + '" placeholder="Am | Dm / G7 / | C (compases con |, / mantiene el acorde)">' +
        '<button type="button" class="cs-chip on" data-act="load">Conectar</button></div>';
      // fila 2: compás, tempo, reproducción
      html += '<div class="cs-row"><span class="cs-label">Compás</span>' + Object.keys(METERS).map(function (m) {
        return '<button type="button" class="cs-chip' + (state.meter === m ? ' on' : '') + '" data-meter="' + m + '">' + m + '</button>';
      }).join('') +
        '<span class="cs-label" style="margin-left:10px">Tempo</span><input type="number" class="cs-num" min="30" max="240" value="' + state.bpm + '" data-bpm>' +
        '<span class="cs-dim">BPM' + (M.compound ? ' (pulso de 3 corcheas)' : '') + '</span>' +
        '<button type="button" class="cs-chip' + (state.playing ? ' on' : '') + '" data-act="' + (state.playing ? 'stop' : 'play') + '">' + (state.playing ? '■ Detener' : '▶ Tocar') + '</button>' +
        '<button type="button" class="cs-chip' + (state.metronome ? ' on' : '') + '" data-tog="metronome">Metrónomo</button>' +
        '<button type="button" class="cs-chip' + (state.loop ? ' on' : '') + '" data-tog="loop">Repetir</button>' +
        '<button type="button" class="cs-chip' + (state.playMode === 'tiempos' ? ' on' : '') + '" data-tog="playMode">' + (state.playMode === 'tiempos' ? 'Rasgueo en cada tiempo' : 'Solo en los cambios') + '</button></div>';
      if (M.compound) html += '<div class="cs-desc">En ' + M.label + ' se cuenta 1-2-3 4-5-6: los acentos van en el 1 y el 4 (los bajos), y el rasgueo rellena el resto.</div>';
      // fila 3: ejemplos
      html += '<div class="cs-row"><span class="cs-label">Ejemplos</span>' + PRESETS.map(function (p, i) {
        return '<button type="button" class="cs-chip" data-preset="' + i + '">' + esc(p.name) + '</button>';
      }).join('') + '</div>';
      // probar acordes
      html += '<div class="cs-try"><div class="cs-row"><span class="cs-label">Probar</span>' +
        '<input class="cs-input cs-try-in" style="max-width:180px" placeholder="ej: Cmaj9" value="' + esc(state.tryChord) + '">' +
        '<button type="button" class="cs-chip" data-act="try">▶ Escuchar</button>' +
        '<button type="button" class="cs-chip" data-act="tryadd">+ Agregar como compás</button>' +
        (state.tryV ? '<span class="cs-trymini">' + renderDiagram(state.tryV, { width: 92, labels: 'none' }) + '</span>' : '') +
        '</div><div class="cs-row"><span class="cs-label">De ' + esc(keyNow.name) + '</span>' +
        diatonicChords(keyNow).map(function (d) {
          return '<button type="button" class="cs-chip" data-try="' + esc(d.chord) + '"><small class="cs-dim">' + d.degree + '</small> ' + esc(d.chord) + '</button>';
        }).join('') + '<span class="cs-hint">click = escuchar (queda listo para agregar)</span></div></div>';
      html += styleTabsHtml(state.styles);
      html += artistChipsHtml(state.artists);
      html += '<div class="cs-row"><button type="button" class="cs-chip" data-act="opt">✦ Optimizar formas (menos movimiento)</button>' +
        '<button type="button" class="cs-chip" data-act="auto">✦ Auto-transiciones (1 por compás)</button>' +
        '<button type="button" class="cs-chip" data-act="clear">Quitar transiciones</button>' +
        '<span class="cs-desc" style="margin:0 0 0 6px">Toca una casilla de tiempo para poner un acorde justo ahí. Anillo = dedo que no se mueve.</span></div>';
      // cadena
      html += '<div class="cs-chain">';
      state.bars.forEach(function (bar, bi) {
        html += '<div class="cs-bar"><div class="cs-bar-n">Compás ' + (bi + 1) + ' <button type="button" class="cs-mini" data-delbar="' + bi + '" title="Borrar compás">×</button></div>' +
          beatGrid(bar, bi) + '<div class="cs-bar-inner">';
        bar.forEach(function (c, ci) {
          var idx = f.findIndex(function (x) { return x.bi === bi && x.ci === ci; });
          var span = c.len === 1 ? 'tiempo ' + (c.start + 1) : 'tiempos ' + (c.start + 1) + '–' + (c.start + c.len);
          if (c.cont) {
            html += '<div class="cs-step cs-contstep"><div class="cs-pass-label">' + span + '</div><div class="cs-card cs-cont">↳ sigue<br><b>' + esc(c.chord) + '</b></div></div>';
            return;
          }
          var prevItem = null;
          for (var k = idx - 1; k >= 0; k--) { if (!f[k].c.cont) { prevItem = f[k].c; break; } }
          var info = prevItem && prevItem.v && c.v ? transitionInfo(prevItem.v, c.v) : null;
          html += '<div class="cs-step' + (c.passing ? ' cs-passing' : '') + '">' +
            '<div class="cs-pass-label">' + span + (c.passing ? ' · transición <button type="button" class="cs-mini" data-del="' + bi + ',' + ci + '" title="Quitar">×</button>' : '') + '</div>' +
            '<div class="cs-card cs-chord" data-pick="' + bi + ',' + ci + '">' +
            (c.v ? renderDiagram(c.v, { labels: state.labels, keep: info ? info.kept : null, width: 128 }) + '<div class="cs-name">' + esc(c.v.name) + '</div>' : '<div class="cs-empty">' + esc(c.chord) + ': sin forma</div>') +
            '</div>' + (info ? badgeHtml(info) : '<div class="cs-badge l-none">inicio</div>') + '</div>';
        });
        var nextBar = state.bars[bi + 1];
        if (nextBar && bar.length < M.beats && bar[bar.length - 1].start < M.beats - 1) {
          html += '<button type="button" class="cs-addpass" data-addpass="' + bi + '" title="Agregar acorde de transición hacia ' + esc(nextBar[0].chord) + '">+ transición<br><small>→ ' + esc(nextBar[0].chord) + '</small></button>';
        }
        html += '</div>' + (state.edit && state.edit.bi === bi ? editorHtml() : '') + '</div>';
      });
      html += '<button type="button" class="cs-addbar" data-act="addbar">+ compás</button></div>';
      // guardar
      html += '<div class="cs-save"><div class="cs-row"><span class="cs-label">Guardar</span>' +
        '<input class="cs-input cs-name-in" style="max-width:260px" placeholder="Nombre, ej: intro sad en Dm" value="' + esc(state.name) + '">' +
        '<button type="button" class="cs-chip on" data-act="save">' + (state.savedId ? 'Guardar cambios' : 'Guardar progresión') + '</button>' +
        (state.savedId ? '<button type="button" class="cs-chip" data-act="saveas">Guardar como nueva</button>' : '') +
        '<span class="cs-dim cs-savemsg"></span></div>';
      if (state.saved.length) {
        html += '<div class="cs-savedlist">' + state.saved.map(function (p) {
          var nb = (p.bars || []).length;
          return '<div class="cs-saveditem' + (p.id === state.savedId ? ' on' : '') + '"><div><b>' + esc(p.name) + '</b><div class="cs-dim">' + esc(p.meter) + ' · ' + p.bpm + ' BPM · ' + nb + ' compás' + (nb === 1 ? '' : 'es') + ' · ' + esc((p.text || '').slice(0, 60)) + '</div></div>' +
            '<div><button type="button" class="cs-chip" data-loadsaved="' + esc(p.id) + '">Abrir</button>' +
            (state.confirmDel === p.id
              ? '<span class="cs-dim"> ¿Borrar? </span><button type="button" class="cs-chip" data-delsaved="' + esc(p.id) + '">Sí, borrar</button><button type="button" class="cs-chip" data-act="nodel">No</button>'
              : '<button type="button" class="cs-chip" data-askdel="' + esc(p.id) + '">Borrar</button>') + '</div></div>';
        }).join('') + '</div>';
      } else html += '<div class="cs-dim" style="margin:4px 0 0 2px">Aún no tienes progresiones guardadas.</div>';
      html += '</div>';
      el.innerHTML = html;
      var ei = el.querySelector('.cs-ed-in'); if (ei) ei.focus();
    }

    function putChord(bi, beat, name) {
      var p = parseChord(name);
      if (!p) { state.msg = 'No reconozco "' + name + '"'; return render(); }
      state.msg = '';
      var bar = state.bars[bi];
      var ex = bar.filter(function (c) { return c.start === beat; })[0];
      if (ex) { ex.chord = name; ex.cont = false; ex.locked = false; ex.v = null; }
      else bar.push({ chord: name, start: beat });
      fixLens(bar, beats());
      state.edit = null;
      optimize(); render(); changed();
    }
    function delChange(bi, beat) {
      var bar = state.bars[bi];
      var i = bar.findIndex(function (c) { return c.start === beat; });
      if (i < 0) return;
      if (beat === 0) { if (bi === 0) return; bar[0].cont = true; bar[0].passing = false; }
      else bar.splice(i, 1);
      state.edit = null;
      optimize(); render(); changed();
    }
    function passStart(bar) {
      var M = meterOf(state.meter);
      var s = Math.max(M.pass, bar[bar.length - 1].start + 1);
      return s < M.beats ? s : -1;
    }
    function snapshot() {
      return {
        id: state.savedId || ('p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
        name: state.name || ('Progresión ' + new Date().toLocaleDateString()),
        meter: state.meter, bpm: state.bpm, styles: state.styles, artists: state.artists,
        text: serialize(), bars: exportBars(), updatedAt: new Date().toISOString()
      };
    }
    function openSaved(p) {
      state.meter = p.meter || '4/4'; state.bpm = p.bpm || 80;
      state.styles = (p.styles || []).slice(); state.artists = (p.artists || []).slice();
      state.bars = (p.bars || []).map(function (bar) { return bar.map(function (c) { return JSON.parse(JSON.stringify(c)); }); });
      if (!state.bars.length) state.bars = parseProgression(p.text || '', beats());
      state.bars.forEach(function (bar) { bar.forEach(function (c) {
        if (c.locked && c.shapeId) c.v = findVoicing(c.shapeId, c.chord, { octave: c.octave || 0, minFret: state.minFret });
      }); });
      state.savedId = p.id; state.name = p.name; state.edit = null;
      optimize(); render(); changed();
    }

    el.addEventListener('click', function (e) {
      var t;
      if ((t = e.target.closest('[data-preset]'))) {
        var pr = PRESETS[Number(t.getAttribute('data-preset'))];
        state.meter = pr.meter || state.meter; state.bpm = pr.bpm || state.bpm; state.savedId = null; state.name = pr.name;
        stopPlayback(el); state.playing = false;
        load(pr.text); return changed();
      }
      if ((t = e.target.closest('[data-meter]'))) {
        var oldB = beats(); state.meter = t.getAttribute('data-meter'); var nb = beats();
        state.bars.forEach(function (bar) {
          var seen = {};
          bar.forEach(function (c) { c.start = Math.min(nb - 1, Math.round(c.start * nb / oldB)); });
          for (var i = bar.length - 1; i >= 0; i--) { if (seen[bar[i].start]) bar.splice(i, 1); else seen[bar[i].start] = 1; }
        });
        state.edit = null; optimize(); render(); return changed();
      }
      if ((t = e.target.closest('[data-tog]'))) {
        var k = t.getAttribute('data-tog');
        if (k === 'playMode') state.playMode = state.playMode === 'tiempos' ? 'cambios' : 'tiempos'; else state[k] = !state[k];
        return render();
      }
      if ((t = e.target.closest('[data-beat]'))) {
        var pb = t.getAttribute('data-beat').split(',').map(Number);
        state.edit = (state.edit && state.edit.bi === pb[0] && state.edit.beat === pb[1]) ? null : { bi: pb[0], beat: pb[1] };
        state.msg = ''; return render();
      }
      if ((t = e.target.closest('[data-ed]'))) {
        var a = t.getAttribute('data-ed');
        if (a === 'cancel') { state.edit = null; return render(); }
        if (a === 'put') return putChord(state.edit.bi, state.edit.beat, el.querySelector('.cs-ed-in').value.trim());
        if (a === 'del') return delChange(state.edit.bi, state.edit.beat);
      }
      if ((t = e.target.closest('[data-try]'))) {
        state.tryChord = t.getAttribute('data-try');
        var lastV = (flat().slice(-1)[0] || {}).c; lastV = lastV && lastV.v;
        state.tryV = (rankByTransition(state.tryChord, lastV, null, { minFret: state.minFret })[0]) || null;
        if (state.tryV) { if (lastV) playSequence([lastV, state.tryV], 0.8); else play(state.tryV); }
        return render();
      }
      if ((t = e.target.closest('[data-ms]'))) { applyMulti(state, t); flat().forEach(function (x) { if (!x.c.passing) x.c.locked = false; }); optimize(); render(); return changed(); }
      if ((t = e.target.closest('[data-delbar]'))) {
        state.bars.splice(Number(t.getAttribute('data-delbar')), 1); state.edit = null; optimize(); render(); return changed();
      }
      if ((t = e.target.closest('[data-loadsaved]'))) {
        var id = t.getAttribute('data-loadsaved');
        var p = state.saved.filter(function (x) { return x.id === id; })[0]; if (p) openSaved(p); return;
      }
      if ((t = e.target.closest('[data-askdel]'))) { state.confirmDel = t.getAttribute('data-askdel'); return render(); }
      if ((t = e.target.closest('[data-delsaved]'))) {
        var did = t.getAttribute('data-delsaved');
        store.remove(did).then(function () { if (state.savedId === did) state.savedId = null; state.confirmDel = null; return refreshSaved(); });
        return;
      }
      if ((t = e.target.closest('[data-act]'))) {
        var act = t.getAttribute('data-act');
        if (act === 'load') { state.savedId = null; load(el.querySelector('.cs-prog-in').value); return changed(); }
        if (act === 'play') {
          state.playing = true; render();
          playProgression(state.bars, { meter: state.meter, bpm: state.bpm, metronome: state.metronome, loop: state.loop, mode: state.playMode, el: el,
            onEnd: function () { state.playing = false; render(); } });
          return;
        }
        if (act === 'stop') { stopPlayback(el); state.playing = false; return render(); }
        if (act === 'opt') { flat().forEach(function (x) { x.c.locked = false; }); optimize(); render(); return changed(); }
        if (act === 'clear') { state.bars = state.bars.map(function (b) { var r = b.filter(function (c) { return !c.passing; }); return r.length ? r : b.slice(0, 1); }); optimize(); render(); return changed(); }
        if (act === 'auto') {
          state.bars.forEach(function (bar, bi) {
            var nb2 = state.bars[bi + 1];
            if (!nb2 || bar.length >= 2) return; // el compás ya tiene su acorde de paso
            var st = passStart(bar); if (st < 0) return;
            var last = bar[bar.length - 1];
            var ideas = suggestTransitions(nb2[0].chord, { prev: last.v, next: nb2[0].v, styles: state.styles, minFret: state.minFret });
            if (ideas[0]) bar.push({ chord: ideas[0].chord, start: st, passing: true, title: ideas[0].title, shapeId: ideas[0].voicing.shapeId, octave: ideas[0].voicing.octave, v: ideas[0].voicing });
          });
          optimize(); render(); return changed();
        }
        if (act === 'addbar') {
          var lb = state.bars[state.bars.length - 1];
          state.bars.push([{ chord: lb ? lb[lb.length - 1].chord : 'C', start: 0 }]);
          state.edit = { bi: state.bars.length - 1, beat: 0 };
          optimize(); render(); return changed();
        }
        if (act === 'try') {
          var nm = el.querySelector('.cs-try-in').value.trim();
          if (!parseChord(nm)) return;
          var last2 = (flat().slice(-1)[0] || {}).c; last2 = last2 && last2.v;
          state.tryChord = nm; state.tryV = rankByTransition(nm, last2, null, { minFret: state.minFret })[0] || null;
          if (state.tryV) { if (last2) playSequence([last2, state.tryV], 0.8); else play(state.tryV); }
          return render();
        }
        if (act === 'tryadd') {
          var nm2 = el.querySelector('.cs-try-in').value.trim() || state.tryChord;
          if (!parseChord(nm2)) return;
          var item = { chord: nm2, start: 0 };
          if (state.tryV && state.tryV.chord && parseChord(nm2).name === parseChord(state.tryV.chord).name) { item.v = state.tryV; item.shapeId = state.tryV.shapeId; item.octave = state.tryV.octave; item.locked = true; }
          state.bars.push([item]);
          optimize(); render(); return changed();
        }
        if (act === 'save' || act === 'saveas') {
          state.name = el.querySelector('.cs-name-in').value.trim() || state.name;
          if (act === 'saveas') state.savedId = null;
          var snap = snapshot();
          store.save(snap).then(function () {
            state.savedId = snap.id; state.name = snap.name;
            return refreshSaved();
          }).then(function () { var m = el.querySelector('.cs-savemsg'); if (m) m.textContent = 'Guardada ✓'; });
          return;
        }
        if (act === 'nodel') { state.confirmDel = null; return render(); }
      }
      if ((t = e.target.closest('[data-del]'))) {
        var p2 = t.getAttribute('data-del').split(',').map(Number);
        state.bars[p2[0]].splice(p2[1], 1); optimize(); render(); return changed();
      }
      if ((t = e.target.closest('[data-addpass]'))) {
        var bi = Number(t.getAttribute('data-addpass'));
        var bar = state.bars[bi], nb3 = state.bars[bi + 1];
        var st2 = passStart(bar); if (st2 < 0) return;
        openTransitionPicker(nb3[0].chord, { prev: bar[bar.length - 1].v, next: nb3[0].v, styles: state.styles, minFret: state.minFret }).then(function (it) {
          if (!it) return;
          bar.push({ chord: it.chord, start: st2, passing: true, title: it.title, shapeId: it.voicing.shapeId, octave: it.voicing.octave, v: it.voicing, locked: true });
          optimize(); render(); changed();
        });
        return;
      }
      if ((t = e.target.closest('[data-pick]'))) {
        var q = t.getAttribute('data-pick').split(',').map(Number);
        var ff = flat().filter(function (x) { return !x.c.cont; });
        var idx = ff.findIndex(function (x) { return x.bi === q[0] && x.ci === q[1]; });
        if (idx < 0) return;
        var c = ff[idx].c;
        openPicker(c.chord, {
          selected: c.shapeId, octave: c.octave, minFret: state.minFret,
          prev: idx > 0 ? ff[idx - 1].c.v : null, next: idx < ff.length - 1 ? ff[idx + 1].c.v : null
        }).then(function (v) {
          if (!v) return;
          c.v = v; c.shapeId = v.shapeId; c.octave = v.octave; c.locked = true;
          optimize(); render(); changed();
        });
      }
    });
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      if (e.target.classList.contains('cs-prog-in')) { state.savedId = null; load(e.target.value); changed(); }
      if (e.target.classList.contains('cs-ed-in')) putChord(state.edit.bi, state.edit.beat, e.target.value.trim());
      if (e.target.classList.contains('cs-try-in')) { var b2 = el.querySelector('[data-act="try"]'); if (b2) b2.click(); }
    });
    el.addEventListener('change', function (e) {
      if (e.target.hasAttribute('data-bpm')) { state.bpm = Math.max(30, Math.min(240, Number(e.target.value) || 80)); changed(); }
    });
    el.addEventListener('input', function (e) {
      if (e.target.classList.contains('cs-name-in')) state.name = e.target.value;
      if (e.target.classList.contains('cs-try-in')) state.tryChord = e.target.value;
    });
    load(state.text);
    refreshSaved();
    return {
      load: load,
      setMeter: function (m) { if (METERS[m]) { state.meter = m; load(serialize()); } },
      getBars: exportBars,
      getProgression: function () { return { meter: state.meter, bpm: state.bpm, text: serialize(), bars: exportBars() }; },
      openSaved: openSaved,
      refreshSaved: refreshSaved
    };
  }

  // ---------------------------------------------------------------- Requinto: melodía → terceras / sextas
  var STR_NAMES = ['6ª (E)', '5ª (A)', '4ª (D)', '3ª (G)', '2ª (B)', '1ª (e)'];
  var STR_LETTERS = { E: 0, A: 1, D: 2, G: 3, B: 4, e: 5 };
  var TAB_LETTERS = ['E', 'A', 'D', 'G', 'B', 'e'];
  var INTERVAL_NAMES = { 3: '3ra menor', 4: '3ra mayor', 8: '6ta menor', 9: '6ta mayor' };
  var MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];

  function chordPcs(parsed) {
    if (!parsed) return [];
    var q = QUALITIES[parsed.quality], r = pc(parsed.root);
    return q.req.concat(q.opt).map(function (i) { return (r + i) % 12; });
  }

  /** Detecta la tonalidad más probable a partir de los acordes (no hace falta saberla). */
  function detectKey(chords) {
    var parsed = chords.map(function (c) { return typeof c === 'string' ? parseChord(c) : c; }).filter(Boolean);
    if (!parsed.length) return { tonic: 0, mode: 'major', name: 'C', scale: MAJOR_SCALE.slice() };
    var best = null;
    for (var t = 0; t < 12; t++) {
      var sc = MAJOR_SCALE.map(function (i) { return (t + i) % 12; });
      var score = 0;
      parsed.forEach(function (p) {
        var q = QUALITIES[p.quality];
        [0].concat(q.req).forEach(function (i) { score += sc.indexOf((pc(p.root) + i) % 12) >= 0 ? 1 : -1.2; });
      });
      [parsed[0], parsed[parsed.length - 1]].forEach(function (p, k) {
        var w = k === 0 ? 2 : 1;
        if (pc(p.root) === t && !MINORISH[p.quality]) score += w;
        if (pc(p.root) === (t + 9) % 12 && MINORISH[p.quality]) score += w;
      });
      if (!best || score > best.score) best = { t: t, score: score };
    }
    var first = parsed[0];
    var minor = MINORISH[first.quality] && pc(first.root) === (best.t + 9) % 12;
    var tonic = minor ? (best.t + 9) % 12 : best.t;
    return makeKey(tonic, minor);
  }
  // tonalidades que se escriben con bemoles (relativa mayor): F Bb Eb Ab Db Gb
  var FLAT_KEYS = [5, 10, 3, 8, 1, 6];
  function makeKey(tonic, minor) {
    var rel = minor ? (tonic + 3) % 12 : tonic;
    var flats = FLAT_KEYS.indexOf(rel) >= 0;
    var names = flats ? FLATS : SHARPS;
    return {
      tonic: tonic, mode: minor ? 'minor' : 'major',
      name: names[tonic] + (minor ? 'm' : ''),
      scale: MAJOR_SCALE.map(function (i) { return (rel + i) % 12; }),
      ref: flats ? 'Bb' : 'G'
    };
  }
  function keyFromId(id) { // "M:7" (Sol mayor) o "m:9" (La menor)
    var m = /^([Mm]):(\d+)$/.exec(id || '');
    if (!m) return null;
    return makeKey(Number(m[2]), m[1] === 'm');
  }

  /** Lee la melodía escrita como trastes: "8 10 12 | 10 8" (cuerda por defecto), "B8", "2:8", "5h7", "[Cm7]" cambia el acorde, "-" silencio. */
  function parseMelodyText(text, defaultString) {
    var bars = [[]];
    var tokens = String(text || '').replace(/\|/g, ' | ').split(/\s+/).filter(Boolean);
    tokens.forEach(function (tk) {
      if (tk === '|') { if (bars[bars.length - 1].length) bars.push([]); return; }
      var cm = /^\[(.+)\]$/.exec(tk);
      if (cm) { if (parseChord(cm[1])) bars[bars.length - 1].push({ type: 'chord', name: cm[1] }); return; }
      if (tk === '-' || tk === '.') { bars[bars.length - 1].push({ type: 'rest' }); return; }
      var s = defaultString, body = tk;
      var m1 = /^([eBGDAE])(.+)$/.exec(tk), m2 = /^([1-6]):(.+)$/.exec(tk);
      if (m1) { s = STR_LETTERS[m1[1]]; body = m1[2]; }
      else if (m2) { s = 6 - Number(m2[1]); body = m2[2]; }
      body.split(/[hp\/\\~b]/).filter(Boolean).forEach(function (n) {
        if (/^\d+$/.test(n)) bars[bars.length - 1].push({ type: 'note', s: s, f: Number(n) });
      });
    });
    return bars.filter(function (b) { return b.length; });
  }

  /** Lee un tab ASCII de 6 líneas (e B G D A E). Acepta una línea de acordes encima, alineada por columnas. */
  function parseAsciiTab(text) {
    var lines = String(text || '').split('\n');
    var bars = [[]], warnings = [];
    var i = 0;
    while (i < lines.length) {
      var block = [];
      var chordLine = null;
      while (i < lines.length && !/^\s*[eBGDAE]?\s*[|:]?[-0-9|hpb\/\\~x ]*-[-0-9|hpb\/\\~x ]*$/.test(lines[i])) {
        if (lines[i].trim()) chordLine = lines[i];
        i++;
      }
      while (i < lines.length && block.length < 6 && /-/.test(lines[i]) && /^\s*[eBGDAE]?\s*[|:]?[-0-9|hpb\/\\~x ]*$/.test(lines[i])) { block.push(lines[i]); i++; }
      if (block.length < 6) { if (block.length) warnings.push('Un bloque del tab no tiene 6 líneas: lo ignoré.'); continue; }
      // índice de cuerda por línea (arriba = 1ª)
      var strOf = block.map(function (ln, k) {
        var m = /^\s*([eBGDAE])/.exec(ln);
        if (m) return m[1] === 'E' && k === 0 ? 5 : STR_LETTERS[m[1]];
        return 5 - k;
      });
      var chords = [];
      if (chordLine) {
        var re = /\S+/g, mm;
        while ((mm = re.exec(chordLine))) if (parseChord(mm[0])) chords.push({ col: mm.index, name: mm[0] });
      }
      var width = Math.max.apply(null, block.map(function (l) { return l.length; }));
      var started = false, ci = 0;
      for (var col = 0; col < width; col++) {
        while (ci < chords.length && chords[ci].col <= col) { bars[bars.length - 1].push({ type: 'chord', name: chords[ci].name }); ci++; }
        var isBar = block.filter(function (l) { return l.charAt(col) === '|'; }).length >= 4;
        if (isBar) { if (started && bars[bars.length - 1].some(function (t) { return t.type === 'note'; })) bars.push([]); continue; }
        var here = [];
        block.forEach(function (l, k) {
          var c = l.charAt(col), prev = l.charAt(col - 1);
          if (/\d/.test(c) && !/\d/.test(prev)) {
            var num = /^\d+/.exec(l.slice(col))[0];
            here.push({ s: strOf[k], f: Number(num) });
          }
        });
        if (here.length) {
          started = true;
          here.sort(function (a, b) { return (OPEN_MIDI[b.s] + b.f) - (OPEN_MIDI[a.s] + a.f); });
          if (here.length > 1) warnings.push('Hay notas simultáneas: tomé la más aguda como melodía.');
          bars[bars.length - 1].push({ type: 'note', s: here[0].s, f: here[0].f });
        }
      }
      if (bars[bars.length - 1].length) bars.push([]);
    }
    return { bars: bars.filter(function (b) { return b.length; }), warnings: warnings.filter(function (w, k, a) { return a.indexOf(w) === k; }) };
  }

  /** Une melodía y progresión: a cada nota le asigna el acorde que suena en ese momento. */
  function assignChords(melBars, progBars) {
    var notes = [];
    var current = null;
    melBars.forEach(function (bar, bi) {
      var hasInline = bar.some(function (t) { return t.type === 'chord'; });
      var pb = progBars.length ? progBars[bi % progBars.length] : [];
      var nNotes = bar.filter(function (t) { return t.type !== 'chord'; }).length;
      var k = 0;
      if (hasInline && pb.length && bar[0].type !== 'chord') current = pb[0]; // antes del primer [acorde] suena el del compás
      bar.forEach(function (t) {
        if (t.type === 'chord') { current = t.name; return; }
        if (!hasInline && pb.length) current = pb[Math.min(pb.length - 1, Math.floor(k * pb.length / Math.max(1, nNotes)))];
        notes.push({ type: t.type, s: t.s, f: t.f, bar: bi, chord: current });
        k++;
      });
    });
    return notes;
  }

  function harmonyOption(n, type, key) {
    var hs = type === 3 ? n.s - 1 : n.s - 2;
    if (hs < 0) return null;
    var m = OPEN_MIDI[n.s] + n.f;
    var parsed = parseChord(n.chord);
    var cps = chordPcs(parsed);
    var cands = type === 3 ? [3, 4] : [8, 9];
    var best = null;
    cands.forEach(function (sem) {
      var p = ((m - sem) % 12 + 12) % 12;
      var score = (cps.indexOf(p) >= 0 ? 2 : 0) + (key.scale.indexOf(p) >= 0 ? 1 : 0);
      if (!best || score > best.score) best = { sem: sem, p: p, score: score };
    });
    var f = m - best.sem - OPEN_MIDI[hs];
    if (f < 0 || f > 22) return null;
    return {
      type: type, s: hs, f: f, semis: best.sem, pc: best.p,
      label: INTERVAL_NAMES[best.sem], chordTone: cps.indexOf(best.p) >= 0, inKey: key.scale.indexOf(best.p) >= 0,
      delta: f - n.f
    };
  }

  /**
   * Armoniza una melodía. mode: 'auto' | '3' | '6' | 'mel'. choices: { índice: '3'|'6'|'none' } para forzar notas.
   * Devuelve { key, notes:[{...nota, h:{...}|null, opts:{3,6}}] }
   */
  function harmonizeMelody(melBars, progBars, opts) {
    opts = opts || {};
    var notes = assignChords(melBars, progBars);
    var allChords = [];
    progBars.forEach(function (b) { b.forEach(function (c) { allChords.push(c); }); });
    notes.forEach(function (n) { if (n.chord && allChords.indexOf(n.chord) < 0) allChords.push(n.chord); });
    var key = (opts.key && opts.key !== 'auto' && keyFromId(opts.key)) || detectKey(allChords);
    function degreeOf(midi, parsed) {
      var iv = ((midi - pc(parsed.root)) % 12 + 12) % 12;
      var q = QUALITIES[parsed.quality], tones = q.req.concat(q.opt);
      if (iv === 8) return tones.indexOf(8) >= 0 && tones.indexOf(7) < 0 ? '#5' : 'b6';
      if (iv === 6) return tones.indexOf(6) >= 0 && /dim|b5/.test(parsed.quality) ? 'b5' : '#11';
      if (iv === 3 && tones.indexOf(4) >= 0) return '#9';
      return IV[iv];
    }
    var prevType = null;
    notes.forEach(function (n, i) {
      if (n.type !== 'note') return;
      var midi = OPEN_MIDI[n.s] + n.f, parsed = parseChord(n.chord);
      n.midi = midi;
      n.name = noteName(midi % 12, key.ref || 'C');
      n.degree = parsed ? degreeOf(midi, parsed) : '';
      n.opts = { 3: n.chord ? harmonyOption(n, 3, key) : null, 6: n.chord ? harmonyOption(n, 6, key) : null };
      var forced = opts.choices && opts.choices[i];
      var mode = forced || opts.mode || 'auto';
      if (mode === 'none' || mode === 'mel') n.h = null;
      else if (mode === '3' || mode === '6') n.h = n.opts[mode] || n.opts[mode === '3' ? '6' : '3'] || null;
      else {
        var cands = [n.opts[3], n.opts[6]].filter(Boolean);
        cands.forEach(function (o) {
          o.cost = Math.abs(o.delta) + (o.chordTone ? 0 : 0.6) + (prevType && prevType !== o.type ? 0.8 : 0) + (o.f > 15 ? 2 : 0);
        });
        cands.sort(function (a, b) { return a.cost - b.cost; });
        n.h = cands[0] || null;
      }
      if (n.h) { n.h.name = noteName(n.h.pc, key.ref || 'C'); prevType = n.h.type; }
      n.forced = !!forced;
    });
    return { key: key, notes: notes };
  }

  /** Arma el tab de texto (6 líneas) con la melodía y la armonía, y una línea de acordes encima. */
  function buildTab(result, opts) {
    opts = opts || {};
    var cols = [];
    var lastChord = null, lastBar = 0;
    result.notes.forEach(function (n, i) {
      if (n.bar !== lastBar) { cols.push({ bar: true }); lastBar = n.bar; }
      var cell = { idx: i, chord: n.chord !== lastChord ? n.chord : '', vals: {} };
      lastChord = n.chord;
      if (n.type === 'note') {
        cell.vals[n.s] = { t: String(n.f), m: true };
        if (n.h && opts.mode !== 'mel') cell.vals[n.h.s] = { t: String(n.h.f), m: false };
      }
      var w = 1;
      Object.keys(cell.vals).forEach(function (k) { w = Math.max(w, cell.vals[k].t.length); });
      cell.w = Math.max(w, cell.chord ? cell.chord.length - 1 : 0);
      cols.push(cell);
    });
    var html = [], plain = [];
    var chordRow = '  ';
    cols.forEach(function (c) {
      if (c.bar) { chordRow += ' '; return; }
      var seg = '-' + new Array(c.w + 2).join('-');
      chordRow += c.chord ? (c.chord + new Array(Math.max(0, seg.length - c.chord.length) + 1).join(' ')) : new Array(seg.length + 1).join(' ');
    });
    html.push('<span class="cs-tchord">' + esc(chordRow) + '</span>'); plain.push(chordRow);
    for (var s = 5; s >= 0; s--) {
      var h = TAB_LETTERS[s] + '|', p = TAB_LETTERS[s] + '|';
      cols.forEach(function (c) {
        if (c.bar) { h += '|'; p += '|'; return; }
        var v = c.vals[s];
        var txt = v ? v.t : '';
        var pad = new Array(c.w - txt.length + 1).join('-');
        var cell = '-' + (v ? (v.m ? '<b class="cs-tm" data-n="' + c.idx + '">' + txt + '</b>' : '<b class="cs-th" data-n="' + c.idx + '">' + txt + '</b>') : '') + pad + '-';
        h += cell; p += '-' + txt + pad + '-';
      });
      h += '|'; p += '|';
      html.push(h); plain.push(p);
    }
    return { html: html.join('\n'), text: plain.join('\n') };
  }

  /** Guía de formas: para cada par de cuerdas, dónde va la 3ra o la 6ta respecto de la melodía. */
  function intervalGuide() {
    var rows = [];
    function rel(d) { return d === 0 ? 'mismo traste' : (d > 0 ? '+' : '−') + Math.abs(d) + ' traste' + (Math.abs(d) === 1 ? '' : 's'); }
    for (var s = 5; s >= 1; s--) {
      var gap = OPEN_MIDI[s] - OPEN_MIDI[s - 1];
      rows.push({ kind: '3ras', mel: STR_NAMES[s], harm: STR_NAMES[s - 1], maj: gap - 4, min: gap - 3, ex: 8, s: s, hs: s - 1, relMaj: rel(gap - 4), relMin: rel(gap - 3) });
    }
    for (var t = 5; t >= 2; t--) {
      var gap2 = OPEN_MIDI[t] - OPEN_MIDI[t - 2];
      rows.push({ kind: '6tas', mel: STR_NAMES[t], harm: STR_NAMES[t - 2], maj: gap2 - 9, min: gap2 - 8, ex: 8, s: t, hs: t - 2, relMaj: rel(gap2 - 9), relMin: rel(gap2 - 8) });
    }
    return rows;
  }

  function ensureSynth() {
    var Tone = global.Tone;
    if (!Tone) return null;
    try { if (Tone.start) Tone.start(); } catch (e) {}
    if (!synth) {
      synth = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.005, decay: 1.2, sustain: 0.15, release: 1.4 } }).toDestination();
      synth.volume.value = -10;
    }
    return Tone;
  }
  function playMelody(result, beat) {
    var Tone = ensureSynth();
    if (!Tone) return;
    beat = beat || 0.32;
    var now = Tone.now(), k = 0;
    result.notes.forEach(function (n) {
      if (n.type === 'note') {
        var ns = [Tone.Frequency(n.midi, 'midi').toNote()];
        if (n.h) ns.push(Tone.Frequency(OPEN_MIDI[n.h.s] + n.h.f, 'midi').toNote());
        synth.triggerAttackRelease(ns, beat * 1.6, now + k * beat);
      }
      k++;
    });
  }

  var REQ_EXAMPLES = [
    { name: 'Menor tumbado (cuerda 2)', prog: 'Am | Dm | E7 | Am', mode: 'cuerda', string: 4, mel: '5 6 8 6 | 6 8 10 8 | 9 7 5 4 | 5 - 5' },
    { name: 'Sad indie (cuerda 1)', prog: 'Dm7 | Gm9 | Cm7 F9 | A#M7', mode: 'cuerda', string: 5, mel: '13 12 10 8 | 10 8 6 5 | 8 6 5 3 5 | 6 - 6' },
    { name: 'Tab pegado con acordes', prog: '', mode: 'tab', tab:
      '  Abm              Db               Gb           Eb7\n' +
      'e|-7---6---4------|-6---8---9---8--|-6---4---2---|-3---4---6---|\n' +
      'B|----------------|----------------|-------------|-------------|\n' +
      'G|----------------|----------------|-------------|-------------|\n' +
      'D|----------------|----------------|-------------|-------------|\n' +
      'A|----------------|----------------|-------------|-------------|\n' +
      'E|----------------|----------------|-------------|-------------|' }
  ];

  /**
   * mountRequinto(el, { progression, melody, string, mode:'cuerda'|'tab', onChange(state) })
   * Escribes la melodía (1 cuerda o tab) + los acordes por compás, y arma la segunda voz en 3ras / 6tas.
   */
  function mountRequinto(el, opts) {
    injectCSS();
    opts = opts || {};
    el.classList.add('cs-wrap');
    var ex = REQ_EXAMPLES[0];
    var state = {
      prog: opts.progression != null ? opts.progression : ex.prog,
      mode: opts.mode || ex.mode,
      string: opts.string != null ? opts.string : ex.string,
      mel: opts.melody != null ? opts.melody : ex.mel,
      tab: opts.tab || REQ_EXAMPLES[2].tab,
      key: 'auto', view: 'auto', choices: {}
    };
    var last = null;
    var keyOpts = '<option value="auto">Automática</option>' +
      SHARPS.map(function (n, i) { return '<option value="M:' + i + '">' + n + ' mayor</option>'; }).join('') +
      SHARPS.map(function (n, i) { return '<option value="m:' + i + '">' + n + ' menor</option>'; }).join('');
    el.innerHTML =
      '<div class="cs-desc">Escribe la melodía del requinto en <b>una sola cuerda</b> (o pega un tab) y los acordes de cada compás. Te armo la segunda voz en <b>terceras o sextas</b>, la que suena junto a la melodía, y te digo qué forma usar en cada par de cuerdas. No necesitas saber la tonalidad: la detecto con los acordes.</div>' +
      '<div class="cs-row"><span class="cs-label">Ejemplos</span>' + REQ_EXAMPLES.map(function (e, i) { return '<button type="button" class="cs-chip" data-rex="' + i + '">' + esc(e.name) + '</button>'; }).join('') + '</div>' +
      '<div class="cs-row"><span class="cs-label">Acordes</span><input class="cs-input" data-r="prog" placeholder="Am | Dm | E7 | Am   (compases con |; 2 acordes = mitad y mitad)"></div>' +
      '<div class="cs-row"><span class="cs-label">Tonalidad</span><select class="cs-select" data-r="key">' + keyOpts + '</select><span class="cs-keyinfo"></span></div>' +
      '<div class="cs-row"><span class="cs-label">Melodía</span>' +
        '<button type="button" class="cs-chip" data-rmode="cuerda">En 1 cuerda</button><button type="button" class="cs-chip" data-rmode="tab">Pegar tab</button>' +
        '<span class="cs-rstring"><span class="cs-label" style="margin-left:10px">Cuerda</span><select class="cs-select" data-r="string">' +
        [5, 4, 3, 2, 1].map(function (s) { return '<option value="' + s + '">' + STR_NAMES[s] + '</option>'; }).join('') + '</select></span></div>' +
      '<div class="cs-rin-cuerda"><textarea class="cs-ta" data-r="mel" rows="2" placeholder="5 6 8 6 | 6 8 10 8 | 9 7 5 4"></textarea>' +
        '<div class="cs-hint2">Solo trastes, separados por espacio; compases con <code>|</code>. Otra cuerda en una nota: <code>B8</code> o <code>2:8</code>. Ligados: <code>5h7</code>. Cambiar acorde justo ahí: <code>[Cm7]</code>. Silencio: <code>-</code>.</div></div>' +
      '<div class="cs-rin-tab"><textarea class="cs-ta cs-mono" data-r="tab" rows="8"></textarea>' +
        '<div class="cs-hint2">Pega 6 líneas (e B G D A E). Si escribes los acordes en la línea de arriba, alineados con las notas, uso esos acordes; si no, uso los de "Acordes" por compás. Si hay notas simultáneas, tomo la más aguda como melodía.</div></div>' +
      '<div class="cs-row"><span class="cs-label">Armonía</span>' +
        [['auto', 'Auto (mezcla 3ras y 6tas)'], ['3', 'Terceras abajo'], ['6', 'Sextas abajo'], ['mel', 'Solo melodía']].map(function (v) {
          return '<button type="button" class="cs-chip" data-rview="' + v[0] + '">' + v[1] + '</button>';
        }).join('') +
        '<button type="button" class="cs-chip" data-ract="play">▶ Tocar</button><button type="button" class="cs-chip" data-ract="copy">Copiar tab</button>' +
        '<button type="button" class="cs-chip" data-ract="reset">Quitar cambios manuales</button></div>' +
      '<div class="cs-rout"></div>';

    var $ = function (sel) { return el.querySelector(sel); };
    $('[data-r="prog"]').value = state.prog;
    $('[data-r="mel"]').value = state.mel;
    $('[data-r="tab"]').value = state.tab;
    $('[data-r="string"]').value = String(state.string);

    function syncControls() {
      el.querySelectorAll('[data-rmode]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rmode') === state.mode); });
      el.querySelectorAll('[data-rview]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-rview') === state.view); });
      $('.cs-rin-cuerda').style.display = state.mode === 'cuerda' ? '' : 'none';
      $('.cs-rin-tab').style.display = state.mode === 'tab' ? '' : 'none';
      $('.cs-rstring').style.display = state.mode === 'cuerda' ? '' : 'none';
    }

    function compute() {
      var progBars = parseProgression(state.prog).map(function (b) { return b.map(function (c) { return c.chord; }); });
      var warnings = [];
      var melBars;
      if (state.mode === 'tab') { var pt = parseAsciiTab(state.tab); melBars = pt.bars; warnings = pt.warnings; }
      else melBars = parseMelodyText(state.mel, Number(state.string));
      var res = harmonizeMelody(melBars, progBars, { key: state.key, mode: state.view, choices: state.choices });
      res.warnings = warnings;
      res.progBars = progBars;
      return res;
    }

    function render() {
      syncControls();
      var res = compute();
      last = res;
      var out = $('.cs-rout');
      var notes = res.notes.filter(function (n) { return n.type === 'note'; });
      $('.cs-keyinfo').textContent = state.key === 'auto' ? '  detectada: ' + res.key.name + (res.key.mode === 'minor' ? ' (menor)' : ' (mayor)') : '';
      if (!notes.length) { out.innerHTML = '<div class="cs-empty">Escribe la melodía para ver la armonización.</div>'; return; }
      var missing = notes.filter(function (n) { return !n.chord; }).length;
      var tab = buildTab(res, { mode: state.view });
      var html = '';
      res.warnings.forEach(function (w) { html += '<div class="cs-desc">⚠ ' + esc(w) + '</div>'; });
      if (missing) html += '<div class="cs-desc">⚠ ' + missing + ' nota(s) no tienen acorde: escribe los acordes por compás para que la armonía sea más precisa.</div>';
      html += '<pre class="cs-tabpre">' + tab.html + '</pre>';
      html += '<div class="cs-legend"><b class="cs-tm">8</b> melodía (la que sacaste a oído) · <b class="cs-th">8</b> segunda voz sugerida. Click en un número de la segunda voz para alternar entre 3ra y 6ta.</div>';
      // detalle por nota
      html += '<details class="cs-details" open><summary>Detalle nota por nota (por qué esa nota y qué forma usar)</summary><div class="cs-tablewrap"><table class="cs-rtable"><thead><tr>' +
        '<th>#</th><th>Comp.</th><th>Acorde</th><th>Melodía</th><th>2ª voz</th><th>Intervalo</th><th>Forma (+ = hacia el cuerpo)</th><th>Cambiar</th></tr></thead><tbody>';
      var nIdx = 0;
      res.notes.forEach(function (n, i) {
        if (n.type !== 'note') return;
        nIdx++;
        var h = n.h;
        var why = h ? (h.chordTone ? 'nota del acorde' : (h.inKey ? 'nota de la escala' : 'cromática')) : '';
        html += '<tr' + (n.forced ? ' class="cs-forced"' : '') + '><td>' + nIdx + '</td><td>' + (n.bar + 1) + '</td><td>' + esc(n.chord || '—') + '</td>' +
          '<td>' + TAB_LETTERS[n.s] + n.f + ' <span class="cs-dim">' + esc(n.name) + (n.degree ? ' · ' + esc(n.degree) + ' del acorde' : '') + '</span></td>' +
          '<td>' + (h ? '<b class="cs-th">' + TAB_LETTERS[h.s] + h.f + '</b> <span class="cs-dim">' + esc(h.name) + ' · ' + why + '</span>' : '<span class="cs-dim">—</span>') + '</td>' +
          '<td>' + (h ? esc(h.label) : '') + '</td>' +
          '<td>' + (h ? 'cuerdas ' + STR_NAMES[n.s].split(' ')[0] + '–' + STR_NAMES[h.s].split(' ')[0] + ': ' + (h.delta === 0 ? 'mismo traste' : (h.delta > 0 ? '+' : '−') + Math.abs(h.delta) + ' traste' + (Math.abs(h.delta) === 1 ? '' : 's')) : '') + '</td>' +
          '<td>' + ['3', '6', 'none'].map(function (c) {
            var ok = c === 'none' || n.opts[c];
            var on = (state.choices[i] || '') === c;
            return ok ? '<button type="button" class="cs-mini cs-pick' + (on ? ' on' : '') + '" data-ch="' + i + ':' + c + '">' + (c === 'none' ? 'sola' : c + 'ra/ta').replace('3ra/ta', '3ra').replace('6ra/ta', '6ta') + '</button>' : '';
          }).join('') + (state.choices[i] ? '<button type="button" class="cs-mini cs-pick" data-ch="' + i + ':">auto</button>' : '') + '</td></tr>';
      });
      html += '</tbody></table></div></details>';
      // guía de formas
      html += '<details class="cs-details"><summary>Guía: cómo se arman las 3ras y 6tas en cada par de cuerdas</summary>' +
        '<div class="cs-desc">La 2ª voz va <b>debajo</b> de la melodía: la 3ra en la cuerda de al lado (más grave) y la 6ta saltándose una cuerda. Si es mayor o menor depende de la escala; por eso la forma cambia según la nota (eso hace el detalle de arriba). <b>+1</b> = un traste más hacia el cuerpo de la guitarra que la nota de la melodía. Ojo con la 2ª cuerda (B): por su afinación, las formas que la usan se corren un traste.</div>' +
        '<div class="cs-tablewrap"><table class="cs-rtable"><thead><tr><th>Intervalo</th><th>Melodía en</th><th>2ª voz en</th><th>3ra/6ta mayor</th><th>3ra/6ta menor</th><th>Ejemplo (mayor)</th></tr></thead><tbody>' +
        intervalGuide().map(function (r) {
          return '<tr><td>' + r.kind + '</td><td>' + r.mel + '</td><td>' + r.harm + '</td><td>' + r.relMaj + '</td><td>' + r.relMin + '</td><td><code>' +
            TAB_LETTERS[r.s] + r.ex + ' + ' + TAB_LETTERS[r.hs] + (r.ex + r.maj) + '</code></td></tr>';
        }).join('') + '</tbody></table></div></details>';
      out.innerHTML = html;
      out._text = tab.text;
      if (opts.onChange) opts.onChange({ progression: state.prog, mode: state.mode, string: state.string, melody: state.mel, tab: state.tab, key: state.key, view: state.view, choices: state.choices, result: tab.text });
    }

    el.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-r');
      if (!k) return;
      state[k] = k === 'string' ? Number(e.target.value) : e.target.value;
      if (k !== 'key') state.choices = {};
      render();
    });
    el.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-r');
      if (k === 'key' || k === 'string') { state[k] = k === 'string' ? Number(e.target.value) : e.target.value; state.choices = {}; render(); }
    });
    el.addEventListener('click', function (e) {
      var t;
      if ((t = e.target.closest('[data-rex]'))) {
        var x = REQ_EXAMPLES[Number(t.getAttribute('data-rex'))];
        state.prog = x.prog; state.mode = x.mode; state.choices = {};
        if (x.mel != null) { state.mel = x.mel; $('[data-r="mel"]').value = x.mel; }
        if (x.tab != null) { state.tab = x.tab; $('[data-r="tab"]').value = x.tab; }
        if (x.string != null) { state.string = x.string; $('[data-r="string"]').value = String(x.string); }
        $('[data-r="prog"]').value = x.prog;
        return render();
      }
      if ((t = e.target.closest('[data-rmode]'))) { state.mode = t.getAttribute('data-rmode'); state.choices = {}; return render(); }
      if ((t = e.target.closest('[data-rview]'))) { state.view = t.getAttribute('data-rview'); state.choices = {}; return render(); }
      if ((t = e.target.closest('[data-ch]'))) {
        var pr = t.getAttribute('data-ch').split(':');
        if (pr[1]) state.choices[pr[0]] = pr[1]; else delete state.choices[pr[0]];
        return render();
      }
      if ((t = e.target.closest('.cs-th[data-n]'))) {
        var i = t.getAttribute('data-n'), n = last && last.notes[i];
        if (n && n.h) { var other = n.h.type === 3 ? '6' : '3'; if (n.opts[other]) { state.choices[i] = other; render(); } }
        return;
      }
      if ((t = e.target.closest('[data-ract]'))) {
        var a = t.getAttribute('data-ract');
        if (a === 'play' && last) playMelody(last);
        if (a === 'reset') { state.choices = {}; render(); }
        if (a === 'copy') {
          var txt = $('.cs-rout')._text || '';
          try { navigator.clipboard.writeText(txt); t.textContent = 'Copiado ✓'; setTimeout(function () { t.textContent = 'Copiar tab'; }, 1200); } catch (err) {}
        }
      }
    });
    render();
    return { getState: function () { return JSON.parse(JSON.stringify(state)); }, refresh: render };
  }

  var api = {
    FAMILIES: FAMILIES, STYLES: STYLES, STYLE_IDS: STYLE_IDS, ARTISTS: ARTISTS, QUALITIES: QUALITIES, SHAPES: SHAPES,
    parseChord: parseChord, getVoicings: getVoicings, groupByStyle: groupByStyle, findVoicing: findVoicing,
    transpose: transpose, describe: describe, renderDiagram: renderDiagram,
    mountLibrary: mountLibrary, mountPicker: mountPicker, openPicker: openPicker, play: play,
    transitionInfo: transitionInfo, candidates: candidates, rankByTransition: rankByTransition,
    optimizeProgression: optimizeProgression, suggestTransitions: suggestTransitions, openTransitionPicker: openTransitionPicker,
    mountConnector: mountConnector, parseProgression: parseProgression, playSequence: playSequence, PRESETS: PRESETS,
    METERS: METERS, serializeProgression: serializeProgression, playProgression: playProgression, stopPlayback: stopPlayback,
    diatonicChords: diatonicChords, progressionStore: localStore,
    mountRequinto: mountRequinto, harmonizeMelody: harmonizeMelody, parseMelodyText: parseMelodyText, parseAsciiTab: parseAsciiTab,
    detectKey: detectKey, buildTab: buildTab, intervalGuide: intervalGuide, filtersOf: filtersOf,
    styleLabel: styleLabel, _OPEN_PC: OPEN_PC, _pc: pc
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.ChordShapes = api;
})(typeof window !== 'undefined' ? window : globalThis);
