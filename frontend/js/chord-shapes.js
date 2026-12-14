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
  var IV_OVERRIDE = { 'maj7#11': { 6: '#11' }, '7#9': { 3: '#9' }, 'sus4': { 5: '4' }, '7sus4': { 5: '4' }, 'dim7': { 9: 'bb7' }, 'm6': {}, '13': { 9: '13' } };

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
    'maj7#11': { label: 'maj7#11',        sym: 'maj7#11', req: [0, 4, 11, 6],    opt: [7] }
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
    'maj7#11': 'maj7#11', 'M7#11': 'maj7#11', '7M(#11)': 'maj7#11', 'maj7(#11)': 'maj7#11'
  };

  // ---------------------------------------------------------------- estilos y artistas
  var STYLES = [
    { id: 'todas',    label: 'Todas',                        desc: 'Todas las formas de cada acorde, ordenadas por tipo y posición.' },
    { id: 'indie',    label: 'Corrido tumbado indie / sad',  desc: 'Voicings con color jazz (maj7, m9, add9, 13) en cejillas medias, estilo DannyLux, Eslabón Armado, Dariell Cano, YNG Naz.' },
    { id: 'tumbado',  label: 'Corrido tumbado',              desc: 'Cejillas y tríadas en cuerdas agudas que se usan en armonía y adornos: Natanael Cano, Junior H, Jasiel Nuñez, Peso Pluma.' },
    { id: 'belico',   label: 'Corrido bélico',               desc: 'Menores con cejilla, dominantes (V7) duros, power y tríadas para rasgueo marcado y "chicharra".' },
    { id: 'regional', label: 'Regional mexicano',            desc: 'Sierreño / norteño / ranchero: tríadas, 7 dominantes, 6tas y disminuidos de paso.' },
    { id: 'normal',   label: 'Normales (CAGED)',             desc: 'Las cejillas y formas clásicas, movibles, para cualquier género.' },
    { id: 'jazz',     label: 'Jazz / Laufey',                desc: 'Drop 2, drop 3, shells, 6/9, m6, dim7, m(maj7), aug y alterados: el lenguaje de Laufey y el jazz-pop.' }
  ];
  var STYLE_IDS = STYLES.map(function (s) { return s.id; });

  var A_IND = ['DannyLux', 'Eslabón Armado', 'Dariell Cano', 'YNG Naz'];
  var A_TUM = ['Natanael Cano', 'Junior H', 'Jasiel Nuñez', 'Peso Pluma'];
  var A_LAU = ['Laufey'];
  var ARTISTS = A_IND.concat(A_TUM, A_LAU);

  // ---------------------------------------------------------------- formas
  // ex = raíz del ejemplo; f = trastes de 6ª a 1ª (null = muteada). Se transportan a cualquier raíz.
  var x = null;
  function S(id, q, ex, f, name, styles, artists, tip) {
    return { id: id, q: q, ex: ex, f: f, name: name, styles: styles, artists: artists || [], tip: tip || '' };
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
    S('maj7-A', 'maj7', 'C', [x, 3, 5, 4, 5, 3], 'Forma Amaj7 (raíz 5ª)', ['normal', 'tumbado', 'indie'], A_TUM.concat(A_IND)),
    S('maj7-d3', 'maj7', 'G', [3, x, 4, 4, 3, x], 'Drop 3 (raíz 6ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux', 'Eslabón Armado', 'Junior H'])),
    S('maj7-r5s', 'maj7', 'C', [x, 3, x, 4, 5, 3], 'Raíz 5ª salteando la 4ª', ['indie', 'jazz'], A_IND.concat(A_LAU)),
    S('maj7-d2', 'maj7', 'F', [x, x, 3, 5, 5, 5], 'Drop 2 (raíz 4ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),
    S('maj7-C', 'maj7', 'E', [x, 7, 6, 4, 4, 4], 'Forma Cmaj7 movible (raíz 5ª)', ['indie'], A_IND, 'Muy "sad": el sonido de cuerdas al aire, pero transportable.'),
    S('maj7-sh6', 'maj7', 'G', [3, x, 4, 4, x, x], 'Shell R-7-3 (raíz 6ª)', ['jazz'], A_LAU),
    S('maj7-sh5', 'maj7', 'C', [x, 3, 2, 4, x, x], 'Shell R-3-7 (raíz 5ª)', ['jazz', 'indie'], A_LAU),
    S('maj7#11-r5', 'maj7#11', 'C', [x, 3, 4, 4, 5, x], 'maj7#11 (raíz 5ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),

    // ---- m7
    S('m7-E', 'm7', 'G', [3, 5, 3, 3, 3, 3], 'Cejilla forma Em7 (raíz 6ª)', ['normal', 'tumbado', 'belico'], A_TUM),
    S('m7-A', 'm7', 'C', [x, 3, 5, 3, 4, 3], 'Cejilla forma Am7 (raíz 5ª)', ['normal', 'tumbado', 'indie'], A_TUM.concat(A_IND)),
    S('m7-d3', 'm7', 'G', [3, x, 3, 3, 3, x], 'Drop 3 (raíz 6ª)', ['jazz', 'indie'], A_LAU.concat(A_IND)),
    S('m7-r5s', 'm7', 'C', [x, 3, x, 3, 4, 3], 'Raíz 5ª salteando la 4ª', ['indie', 'jazz'], A_IND.concat(A_LAU)),
    S('m7-d2', 'm7', 'F', [x, x, 3, 5, 4, 4], 'Drop 2 (raíz 4ª)', ['jazz'], A_LAU),
    S('m7-sh6', 'm7', 'G', [3, x, 3, 3, x, x], 'Shell R-b7-b3 (raíz 6ª)', ['jazz'], A_LAU),

    // ---- m9 / maj9 / 9 / 13 / m11
    S('m9-r5', 'm9', 'D', [x, 5, 3, 5, 5, x], 'm9 clásico indie (raíz 5ª)', ['indie', 'jazz'], A_IND.concat(['Junior H', 'Laufey']), 'DannyLux "Gracias a ti" usa Gm9 en esta familia.'),
    S('m9-r6', 'm9', 'A', [5, 3, 5, 4, x, x], 'm9 raíz 6ª (grave)', ['indie', 'jazz'], A_IND),
    S('m9-full', 'm9', 'G', [3, x, 3, 3, 3, 5], 'm9 con 9 arriba (raíz 6ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),
    S('maj9-r5', 'maj9', 'D', [x, 5, 4, 6, 5, x], 'maj9 (raíz 5ª)', ['indie', 'jazz'], A_IND.concat(A_LAU)),
    S('maj9-r6', 'maj9', 'A', [5, 4, 6, 4, 5, x], 'maj9 (raíz 6ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),
    S('9-r5', '9', 'D', [x, 5, 4, 5, 5, 5], '9 dominante (raíz 5ª)', ['indie', 'jazz', 'regional'], ['DannyLux', 'Laufey'], 'El F9 de "Gracias a ti".'),
    S('9-r6', '9', 'A', [5, 4, 5, 4, 5, x], '9 dominante (raíz 6ª)', ['jazz'], A_LAU),
    S('13-r6', '13', 'G', [3, x, 3, 4, 5, x], '13 (raíz 6ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),
    S('13-r5', '13', 'D', [x, 5, 4, 5, 7, 7], '13 (raíz 5ª)', ['jazz'], A_LAU),
    S('m11-r6', 'm11', 'A', [5, x, 5, 5, 3, x], 'm11 (raíz 6ª)', ['indie', 'jazz'], A_IND.concat(A_LAU)),
    S('m11-r5', 'm11', 'D', [x, 5, 3, 5, 5, 3], 'm11 (raíz 5ª)', ['indie', 'jazz'], A_IND),

    // ---- add9 / madd9 / sus
    S('add9-r5', 'add9', 'C', [x, 3, 5, 7, 5, 3], 'add9 estirado (raíz 5ª)', ['indie', 'tumbado'], A_IND.concat(['Junior H'])),
    S('add9-r6', 'add9', 'A', [5, 4, x, 4, 5, x], 'add9 (raíz 6ª)', ['indie'], A_IND),
    S('add9-r4', 'add9', 'G', [x, x, 5, 4, 3, 5], 'add9 forma C arriba (raíz 4ª)', ['indie', 'tumbado'], A_IND.concat(['Junior H'])),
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
    S('m6-r5', 'm6', 'D', [x, 5, 3, 4, 3, x], 'm6 (raíz 5ª)', ['jazz', 'regional'], A_LAU),
    S('69-r5', '69', 'D', [x, 5, 4, 4, 5, 5], '6/9 (raíz 5ª)', ['jazz', 'indie'], A_LAU.concat(['DannyLux'])),
    S('69-r6', '69', 'A', [5, 4, 4, 4, 5, 5], '6/9 (raíz 6ª)', ['jazz', 'indie'], A_LAU),

    // ---- m7b5, dim, dim7, aug
    S('m7b5-r5', 'm7b5', 'C', [x, 3, 4, 3, 4, x], 'm7b5 (raíz 5ª)', ['jazz', 'regional'], A_LAU),
    S('m7b5-r6', 'm7b5', 'A', [5, x, 5, 5, 4, x], 'm7b5 (raíz 6ª)', ['jazz'], A_LAU),
    S('m7b5-r4', 'm7b5', 'F', [x, x, 3, 4, 4, 4], 'm7b5 drop 2 (raíz 4ª)', ['jazz'], A_LAU),
    S('dim-r5', 'dim', 'C', [x, 3, 4, 5, 4, x], 'Disminuido (raíz 5ª)', ['regional', 'normal'], []),
    S('dim-t321', 'dim', 'A', [x, x, x, 5, 4, 5], 'Tríada disminuida 3-2-1', ['regional', 'tumbado', 'jazz'], []),
    S('dim7-r5', 'dim7', 'D', [x, 5, 6, 4, 6, x], 'dim7 (raíz 5ª)', ['regional', 'jazz'], A_LAU, 'Acorde de paso: se repite cada 3 trastes.'),
    S('dim7-r6', 'dim7', 'A', [5, x, 4, 5, 4, x], 'dim7 (raíz 6ª)', ['regional', 'jazz'], A_LAU),
    S('dim7-r4', 'dim7', 'F', [x, x, 3, 4, 3, 4], 'dim7 (raíz 4ª)', ['jazz', 'regional'], A_LAU),
    S('aug-r5', 'aug', 'E', [x, 7, 6, 5, 5, x], 'Aumentado (raíz 5ª)', ['jazz', 'normal'], A_LAU, 'Laufey "How I Get" usa Caug. Se repite cada 4 trastes.'),
    S('aug-r6', 'aug', 'G', [3, x, 5, 4, 4, x], 'Aumentado (raíz 6ª)', ['jazz'], A_LAU),
    S('aug-t321', 'aug', 'C', [x, x, x, 5, 5, 4], 'Tríada aumentada 3-2-1', ['jazz'], A_LAU),

    // ---- m(maj7), alterados
    S('mmaj7-r5', 'mmaj7', 'C', [x, 3, 5, 4, 4, 3], 'm(maj7) (raíz 5ª)', ['jazz'], A_LAU),
    S('mmaj7-r6', 'mmaj7', 'G', [3, x, 4, 3, 3, x], 'm(maj7) (raíz 6ª)', ['jazz'], A_LAU),
    S('7b9-r5', '7b9', 'D', [x, 5, 4, 5, 4, x], '7b9 (raíz 5ª)', ['jazz', 'belico'], A_LAU, 'V7b9 → menor: tensión bélica/flamenca.'),
    S('7b9-r6', '7b9', 'G', [3, x, 3, 4, 3, 4], '7b9 (raíz 6ª)', ['jazz'], A_LAU),
    S('7#9-r5', '7#9', 'D', [x, 5, 4, 5, 6, x], '7#9 (raíz 5ª)', ['jazz'], A_LAU),
    S('7#5-r5', '7#5', 'C', [x, 3, x, 3, 5, 4], '7#5 (raíz 5ª)', ['jazz'], A_LAU)
  ];

  // orden de presentación de calidades
  var Q_ORDER = ['maj', 'm', '5', '7', 'maj7', 'm7', '6', 'm6', '69', 'add9', 'madd9', 'sus2', 'sus4', '7sus4', '9sus4',
    'maj9', 'm9', '9', 'm11', '13', 'maj7#11', 'mmaj7', 'm7b5', 'dim', 'dim7', 'aug', '7b9', '7#9', '7#5'];
  // familias para la vista "todas las formas"
  var FAMILIES = [
    { id: 'all',   label: 'Todos los tipos', qs: null },
    { id: 'fam-mayor', label: 'Mayores', qs: ['maj', '5', '6', '69', 'add9', 'sus2', 'sus4', 'maj7', 'maj9', 'maj7#11'] },
    { id: 'fam-menor', label: 'Menores', qs: ['m', 'm6', 'madd9', 'm7', 'm9', 'm11', 'mmaj7'] },
    { id: 'fam-dom',   label: 'Dominantes', qs: ['7', '9', '13', '7sus4', '9sus4', '7b9', '7#9', '7#5'] },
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
  function getVoicings(chord, opts) {
    opts = opts || {};
    var parsed = typeof chord === 'string' ? parseChord(chord) : chord;
    if (!parsed) return [];
    var list = SHAPES.filter(function (s) { return s.q === parsed.quality; });
    if (opts.style && opts.style !== 'todas') list = list.filter(function (s) { return s.styles.indexOf(opts.style) >= 0; });
    if (opts.artist) list = list.filter(function (s) { return s.artists.indexOf(opts.artist) >= 0; });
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
    '.cs-tag.t-regional{background:rgba(46,204,113,.25)}.cs-tag.t-normal{background:rgba(149,165,166,.3)}.cs-tag.t-jazz{background:rgba(241,196,15,.3)}',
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
    '.cs-bar{border:1px dashed var(--cs-border);border-radius:12px;padding:6px 8px 8px}',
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
    return { indie: 'Indie', tumbado: 'Tumbado', belico: 'Bélico', regional: 'Regional', normal: 'Normal', jazz: 'Jazz/Laufey' }[id] || id;
  }

  function card(v, opts, selected, badge) {
    var tags = v.styles.map(function (s) { return '<span class="cs-tag t-' + s + '">' + shortStyle(s) + '</span>'; }).join('');
    return '<div class="cs-card' + (selected ? ' sel' : '') + '" data-shape="' + esc(v.shapeId) + '" data-o="' + (v.octave || 0) + '" title="' + esc((v.tip ? v.tip + ' · ' : '') + (v.artists.length ? 'Artistas: ' + v.artists.join(', ') : '')) + '">' +
      renderDiagram(v, opts) +
      '<div class="cs-name">' + esc(v.name) + '</div>' +
      '<div class="cs-tags">' + tags + '</div>' + (badge || '') + '</div>';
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
      style: opts.style || 'todas',
      artist: opts.artist || '',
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
      var groups = showQs.map(function (q) {
        return { q: q, voicings: getVoicings({ root: state.root, quality: q }, {
          style: state.style, artist: state.artist, minFret: state.minFret, octave: state.octave
        }) };
      }).filter(function (g) { return g.voicings.length || !multi; });
      var voicings = [].concat.apply([], groups.map(function (g) { return g.voicings; }));
      var styleObj = STYLES.filter(function (s) { return s.id === state.style; })[0];
      var html = '';
      html += '<div class="cs-tabs">' + STYLES.map(function (s) {
        return '<button type="button" class="cs-tab-btn' + (state.style === s.id ? ' on' : '') + '" data-k="style" data-v="' + s.id + '">' + esc(s.label) + '</button>';
      }).join('') + '</div>';
      html += '<div class="cs-desc">' + esc(styleObj.desc) + '</div>';
      html += '<div class="cs-row"><span class="cs-label">Raíz</span>' + chips(SHARPS, 'root') + '</div>';
      html += '<div class="cs-row"><span class="cs-label">Mostrar</span>' + FAMILIES.map(function (f) {
        return '<button type="button" class="cs-chip cs-fam' + (state.quality === f.id ? ' on' : '') + '" data-k="quality" data-v="' + f.id + '">' + esc(f.id === 'all' ? 'Todas las formas de ' + state.root : f.label) + '</button>';
      }).join('') + '</div>';
      html += '<div class="cs-row"><span class="cs-label">Tipo</span>' + qs.map(function (q) {
        return '<button type="button" class="cs-chip' + (state.quality === q ? ' on' : '') + '" data-k="quality" data-v="' + q + '">' + esc(state.root + QUALITIES[q].sym) + '</button>';
      }).join('') + '</div>';
      html += '<div class="cs-row"><span class="cs-label">Artista</span>' +
        '<button type="button" class="cs-chip' + (!state.artist ? ' on' : '') + '" data-k="artist" data-v="">Todos</button>' +
        chips(ARTISTS, 'artist') + '</div>';
      html += '<div class="cs-row"><span class="cs-label">Ver</span>' +
        chips([{ id: 'intervals', l: 'Intervalos' }, { id: 'notes', l: 'Notas' }, { id: 'none', l: 'Solo puntos' }], 'labels', function (o) { return o.l; }) +
        '<span class="cs-label" style="margin-left:10px">Desde traste</span>' +
        '<select class="cs-select" data-k="minFret">' + [1, 2, 3, 4, 5].map(function (n) { return '<option value="' + n + '"' + (state.minFret === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' +
        '<button type="button" class="cs-chip" data-oct="-1">− 8va</button><button type="button" class="cs-chip" data-oct="1">+ 8va</button>' +
        '</div>';
      var what = multi ? (fam.id === 'all' ? 'todos los tipos de ' + state.root : fam.label.toLowerCase() + ' de ' + state.root) : state.root + QUALITIES[state.quality].sym;
      html += '<div class="cs-desc">' + voicings.length + ' forma' + (voicings.length === 1 ? '' : 's') + ' · ' + esc(what) + (state.style !== 'todas' ? ' · ' + esc(styleObj.label) : '') + (state.artist ? ' · ' + esc(state.artist) : '') + '. Click para escuchar y seleccionar.</div>';
      if (multi && groups.length > 1) {
        html += '<div class="cs-row cs-index"><span class="cs-label">Ir a</span>' + groups.map(function (g) {
          return '<a class="cs-chip" href="#cs-g-' + g.q + '" data-jump="' + g.q + '">' + esc(state.root + QUALITIES[g.q].sym) + ' <small>' + g.voicings.length + '</small></a>';
        }).join('') + '</div>';
      }
      if (!voicings.length) {
        html += '<div class="cs-empty">No hay formas con ese filtro. Prueba "Todas" u otro artista.</div>';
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
      if (k === 'root' || k === 'quality' || k === 'style') state.octave = 0;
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
    if (opts.style && opts.style !== 'todas') {
      var f = list.filter(function (s) { return s.styles.indexOf(opts.style) >= 0; });
      if (f.length) list = f;
    }
    if (opts.artist) {
      var fa = list.filter(function (s) { return s.artists.indexOf(opts.artist) >= 0; });
      if (fa.length) list = fa;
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
    var layers = items.map(function (it) {
      if (it.locked && it.shapeId) {
        var v = findVoicing(it.shapeId, it.chord, { minFret: opts.minFret, octave: it.octave || 0 });
        return v ? [v] : candidates(it.chord, opts);
      }
      return candidates(it.chord, opts);
    });
    if (!layers.length || layers.some(function (l) { return !l.length; })) return items.map(function () { return null; });
    function pos(v) { return 0.22 * Math.max(0, centerOf(v) - 8); } // preferimos la zona media del mástil
    var cost = [layers[0].map(function (v) { return pos(v) + (opts.startNear != null ? Math.abs(centerOf(v) - opts.startNear) * 0.5 : 0); })];
    var back = [layers[0].map(function () { return -1; })];
    for (var i = 1; i < layers.length; i++) {
      cost.push([]); back.push([]);
      for (var j = 0; j < layers[i].length; j++) {
        var best = Infinity, arg = 0;
        for (var k = 0; k < layers[i - 1].length; k++) {
          var c = cost[i - 1][k] + transitionInfo(layers[i - 1][k], layers[i][j]).score + pos(layers[i][j]);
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
    if (minor) add(7, '7b9', 'Dominante b9 (V7b9)', 'Más tensión oscura hacia el menor: sonido bélico/flamenco.', ['belico', 'jazz']);
    add(7, '9', 'Dominante con 9', V + '9: el dominante "bonito", como el F9 → A#maj7 de "Gracias a ti".', ['indie', 'jazz']);
    add(7, '13', 'Dominante 13', 'Dominante con color jazz, muy Laufey y DannyLux.', ['indie', 'jazz']);
    add(7, '7sus4', 'Dominante suspendido', 'V7sus4 suaviza la llegada: flota y luego cae a ' + T + '.', ['indie', 'jazz', 'regional']);
    add(1, minor ? 'maj7' : to.quality, 'Aproximación cromática desde arriba', 'Medio tono arriba y cae a ' + T + ' (DannyLux: C#maj7 → Dm7).', ['indie', 'jazz', 'tumbado']);
    add(-1, to.quality, 'Aproximación cromática desde abajo', 'Deslizas la misma forma medio tono hacia ' + T + '.', ['indie', 'tumbado', 'regional']);
    add(1, '7', 'Sustituto tritonal (bII7)', 'Reemplaza al V7 y baja por semitono a ' + T + '. Muy jazz.', ['jazz', 'indie']);
    add(-1, 'dim7', 'Disminuido de paso', 'dim7 medio tono abajo: sube por semitono a ' + T + '. Típico del regional y el jazz.', ['regional', 'jazz']);
    if (minor) add(2, 'm7b5', 'Semidisminuido (iiø)', 'El ii del menor; prepara ' + T + ' con color triste.', ['jazz', 'belico', 'indie']);
    else {
      add(5, 'm6', 'iv menor (préstamo modal)', 'El IV vuelto menor antes de ' + T + ': el final más melancólico.', ['indie', 'jazz']);
      add(10, '9', 'Backdoor (bVII9)', 'Llegar a ' + T + ' desde un tono abajo; muy usado en jazz-pop.', ['jazz', 'indie']);
      add(0, 'sus4', 'Suspensión (sus4 → mayor)', T + 'sus4 resolviendo a ' + T + ': adorno típico de rasgueo.', ['tumbado', 'regional', 'normal']);
    }
    var prevName = opts.prev ? opts.prev.chord : null;
    ideas = ideas.filter(function (i) { return i.chord !== prevName && i.chord !== T; });
    if (opts.style && opts.style !== 'todas') {
      var f = ideas.filter(function (i) { return i.styles.indexOf(opts.style) >= 0; });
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
      style: opts.style || 'todas', artist: '', selected: opts.selected || null, selOct: opts.octave || 0,
      labels: opts.labels || 'intervals', minFret: opts.minFret == null ? 3 : opts.minFret,
      sort: hasCtx ? 'transicion' : 'posicion'
    };
    el.classList.add('cs-wrap');
    var parsed = parseChord(chordName);

    function list() {
      var all = state.sort === 'transicion' && hasCtx
        ? rankByTransition(parsed, opts.prev, opts.next, { minFret: state.minFret })
        : getVoicings(parsed, { minFret: state.minFret });
      if (state.artist) all = all.filter(function (v) { return v.artists.indexOf(state.artist) >= 0; });
      return all;
    }
    function render() {
      if (!parsed) { el.innerHTML = '<div class="cs-empty">No reconozco el acorde "' + esc(chordName) + '".</div>'; return; }
      var all = list();
      var groups = STYLES.map(function (st) {
        return { style: st, voicings: st.id === 'todas' ? all : all.filter(function (v) { return v.styles.indexOf(st.id) >= 0; }) };
      }).filter(function (g) { return g.voicings.length; });
      var html = '<div class="cs-tabs">' + groups.map(function (g) {
        return '<button type="button" class="cs-tab-btn' + (state.style === g.style.id ? ' on' : '') + '" data-k="style" data-v="' + g.style.id + '">' + esc(g.style.label) + ' (' + g.voicings.length + ')</button>';
      }).join('') + '</div>';
      var artistsHere = {};
      getVoicings(parsed, { minFret: state.minFret }).forEach(function (v) { v.artists.forEach(function (a) { artistsHere[a] = 1; }); });
      html += '<div class="cs-row"><span class="cs-label">Artista</span><button type="button" class="cs-chip' + (!state.artist ? ' on' : '') + '" data-k="artist" data-v="">Todos</button>' +
        ARTISTS.filter(function (a) { return artistsHere[a]; }).map(function (a) {
          return '<button type="button" class="cs-chip' + (state.artist === a ? ' on' : '') + '" data-k="artist" data-v="' + esc(a) + '">' + esc(a) + '</button>';
        }).join('') + '</div>';
      if (hasCtx) {
        html += '<div class="cs-row"><span class="cs-label">Ordenar</span>' +
          '<button type="button" class="cs-chip' + (state.sort === 'transicion' ? ' on' : '') + '" data-k="sort" data-v="transicion">Mejor transición</button>' +
          '<button type="button" class="cs-chip' + (state.sort === 'posicion' ? ' on' : '') + '" data-k="sort" data-v="posicion">Por posición</button>' +
          (opts.prev ? '<span class="cs-desc" style="margin:0 0 0 8px">desde ' + esc(opts.prev.chord) + ' (' + esc(opts.prev.frets.map(function (f) { return f == null ? 'x' : f; }).join(' ')) + ')</span>' : '') +
          '</div>';
      }
      if (parsed.approx) html += '<div class="cs-desc">Mostrando formas de ' + esc(parsed.name) + ' (aproximación de "' + esc(chordName) + '").</div>';
      var g = groups.filter(function (gg) { return gg.style.id === state.style; })[0] || groups[0];
      if (!g) { html += '<div class="cs-empty">Sin formas para este filtro.</div>'; el.innerHTML = html; return; }
      state.style = g.style.id;
      html += '<div class="cs-grid">' + g.voicings.map(function (v, i) {
        var keep = v.transition ? v.transition.kept : null;
        var badge = state.sort === 'transicion' && v.transition ? (i === 0 ? '<div class="cs-best">★ Recomendada</div>' : '') + badgeHtml(v.transition) : '';
        return card(v, { labels: state.labels, keep: keep }, state.selected === v.shapeId && state.selOct === (v.octave || 0), badge);
      }).join('') + '</div>';
      el.innerHTML = html;
      el._voicings = g.voicings;
    }
    el.addEventListener('click', function (e) {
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
      var style = opts.style || 'todas';
      function close(v) { overlay.remove(); resolve(v || null); }
      function render() {
        var ideas = suggestTransitions(toChord, { prev: opts.prev, next: opts.next, style: style, minFret: opts.minFret });
        overlay.innerHTML = '<div class="cs-modal-box cs-wrap"><div class="cs-modal-head"><strong>Acorde de transición hacia ' + esc(toChord) +
          (opts.prev ? ' <span style="opacity:.6;font-weight:400">(desde ' + esc(opts.prev.chord) + ')</span>' : '') +
          '</strong><button type="button" class="cs-x" aria-label="Cerrar">×</button></div>' +
          '<div class="cs-desc">Se toca en la segunda mitad del compás y lleva al acorde del compás siguiente. Click para escuchar la secuencia completa; doble click (o "Usar") para agregarlo.</div>' +
          '<div class="cs-tabs">' + STYLES.map(function (s) {
            return '<button type="button" class="cs-tab-btn' + (style === s.id ? ' on' : '') + '" data-style="' + s.id + '">' + esc(s.id === 'todas' ? 'Todas' : s.label) + '</button>';
          }).join('') + '</div>' +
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
        var st = e.target.closest('[data-style]');
        if (st) { style = st.getAttribute('data-style'); return render(); }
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

  // ---------------------------------------------------------------- Pestaña "Conectar acordes"
  function parseProgression(text) {
    var bars = String(text || '').split('|').map(function (b) {
      return b.trim().split(/\s+/).filter(Boolean).filter(function (c) { return parseChord(c); });
    }).filter(function (b) { return b.length; });
    if (bars.length === 1 && bars[0].length > 1 && String(text).indexOf('|') < 0) bars = bars[0].map(function (c) { return [c]; });
    return bars.map(function (b) { return b.map(function (c) { return { chord: c }; }); });
  }

  var PRESETS = [
    { name: 'DannyLux · Gracias a ti', text: 'Dm7 | Gm9 | Cm7 | F9 | A#M7' },
    { name: 'Sad indie ii–V–I', text: 'Am7 | D7 | Gmaj7 | Cmaj7' },
    { name: 'Bélico menor', text: 'Bbm | C7 | Fm | Fm' },
    { name: 'Tumbado · Amor tumbado', text: 'Bm | C#m | F#m7 | F#M7' },
    { name: 'Laufey jazz-pop', text: 'Cmaj7 | Am7 | Dm7 | G13' }
  ];

  /**
   * mountConnector(el, { progression:'Dm7 | Gm9 Cm7 | F9 | A#M7', style:'todas', onChange(bars) })
   * Compases separados por "|". Dos acordes en un compás = el 2º es de transición.
   */
  function mountConnector(el, opts) {
    injectCSS();
    opts = opts || {};
    el.classList.add('cs-wrap');
    var state = {
      text: opts.progression || PRESETS[0].text,
      style: opts.style || 'todas',
      labels: opts.labels || 'intervals',
      minFret: opts.minFret == null ? 3 : opts.minFret,
      bars: []
    };
    function flat() { var o = []; state.bars.forEach(function (b, bi) { b.forEach(function (c, ci) { o.push({ c: c, bi: bi, ci: ci }); }); }); return o; }
    function serialize() {
      return state.bars.map(function (b) { return b.map(function (c) { return c.chord; }).join(' '); }).join(' | ');
    }
    function optimize() {
      var f = flat();
      var chosen = optimizeProgression(f.map(function (x) { return x.c; }), { style: state.style, minFret: state.minFret });
      f.forEach(function (x, i) { if (chosen[i]) { x.c.v = chosen[i]; x.c.shapeId = chosen[i].shapeId; x.c.octave = chosen[i].octave; } });
    }
    function load(text) {
      state.text = text;
      state.bars = parseProgression(text);
      optimize();
      render();
    }
    function changed() { if (opts.onChange) opts.onChange(JSON.parse(JSON.stringify(state.bars, function (k, v) { return k === 'v' ? undefined : v; }))); }

    function render() {
      var f = flat();
      var html = '';
      html += '<div class="cs-row"><span class="cs-label">Progresión</span>' +
        '<input class="cs-input" value="' + esc(serialize() || state.text) + '" placeholder="Dm7 | Gm9 | Cm7 F9 | A#M7">' +
        '<button type="button" class="cs-chip on" data-act="load">Conectar</button>' +
        '<button type="button" class="cs-chip" data-act="play">▶ Tocar</button></div>';
      html += '<div class="cs-row"><span class="cs-label">Ejemplos</span>' + PRESETS.map(function (p, i) {
        return '<button type="button" class="cs-chip" data-preset="' + i + '">' + esc(p.name) + '</button>';
      }).join('') + '</div>';
      html += '<div class="cs-tabs">' + STYLES.map(function (s) {
        return '<button type="button" class="cs-tab-btn' + (state.style === s.id ? ' on' : '') + '" data-style="' + s.id + '">' + esc(s.label) + '</button>';
      }).join('') + '</div>';
      html += '<div class="cs-row"><button type="button" class="cs-chip" data-act="opt">✦ Optimizar formas (menos movimiento)</button>' +
        '<button type="button" class="cs-chip" data-act="auto">✦ Auto-transiciones (1 por compás)</button>' +
        '<button type="button" class="cs-chip" data-act="clear">Quitar transiciones</button>' +
        '<span class="cs-desc" style="margin:0 0 0 6px">Separa compases con |. Anillo = dedo que no se mueve. Click en un acorde para cambiar su forma.</span></div>';
      html += '<div class="cs-chain">';
      state.bars.forEach(function (bar, bi) {
        html += '<div class="cs-bar"><div class="cs-bar-n">Compás ' + (bi + 1) + '</div><div class="cs-bar-inner">';
        bar.forEach(function (c, ci) {
          var idx = f.findIndex(function (x) { return x.bi === bi && x.ci === ci; });
          var prevV = idx > 0 ? f[idx - 1].c.v : null;
          var info = prevV && c.v ? transitionInfo(prevV, c.v) : null;
          html += '<div class="cs-step' + (c.passing ? ' cs-passing' : '') + '">' +
            (c.passing ? '<div class="cs-pass-label">transición' + (c.title ? ' · ' + esc(c.title) : '') + ' <button type="button" class="cs-mini" data-del="' + bi + ',' + ci + '" title="Quitar">×</button></div>' : '<div class="cs-pass-label">&nbsp;</div>') +
            '<div class="cs-card cs-chord" data-pick="' + bi + ',' + ci + '">' +
            (c.v ? renderDiagram(c.v, { labels: state.labels, keep: info ? info.kept : null, width: 128 }) + '<div class="cs-name">' + esc(c.v.name) + '</div>' : '<div class="cs-empty">' + esc(c.chord) + ': sin forma</div>') +
            '</div>' + (info ? badgeHtml(info) : '<div class="cs-badge l-none">inicio</div>') + '</div>';
        });
        var nextBar = state.bars[bi + 1];
        if (nextBar && bar.length < 3) {
          html += '<button type="button" class="cs-addpass" data-addpass="' + bi + '" title="Agregar acorde de transición hacia ' + esc(nextBar[0].chord) + '">+ transición<br><small>→ ' + esc(nextBar[0].chord) + '</small></button>';
        }
        html += '</div></div>';
      });
      html += '</div>';
      el.innerHTML = html;
    }

    el.addEventListener('click', function (e) {
      var t;
      if ((t = e.target.closest('[data-preset]'))) return load(PRESETS[Number(t.getAttribute('data-preset'))].text);
      if ((t = e.target.closest('[data-style]'))) { state.style = t.getAttribute('data-style'); optimize(); render(); return changed(); }
      if ((t = e.target.closest('[data-act]'))) {
        var act = t.getAttribute('data-act');
        if (act === 'load') { load(el.querySelector('.cs-input').value); return changed(); }
        if (act === 'play') return playSequence(flat().map(function (x) { return x.c.v; }), 1.0);
        if (act === 'opt') { flat().forEach(function (x) { x.c.locked = false; }); optimize(); render(); return changed(); }
        if (act === 'clear') { state.bars = state.bars.map(function (b) { return b.filter(function (c) { return !c.passing; }); }); optimize(); render(); return changed(); }
        if (act === 'auto') {
          state.bars.forEach(function (bar, bi) {
            var nb = state.bars[bi + 1];
            if (!nb || bar.some(function (c) { return c.passing; })) return;
            var last = bar[bar.length - 1];
            var ideas = suggestTransitions(nb[0].chord, { prev: last.v, next: nb[0].v, style: state.style, minFret: state.minFret });
            if (ideas[0]) bar.push({ chord: ideas[0].chord, passing: true, title: ideas[0].title, shapeId: ideas[0].voicing.shapeId, octave: ideas[0].voicing.octave, v: ideas[0].voicing });
          });
          optimize(); render(); return changed();
        }
      }
      if ((t = e.target.closest('[data-del]'))) {
        var p = t.getAttribute('data-del').split(',').map(Number);
        state.bars[p[0]].splice(p[1], 1); optimize(); render(); return changed();
      }
      if ((t = e.target.closest('[data-addpass]'))) {
        var bi = Number(t.getAttribute('data-addpass'));
        var bar = state.bars[bi], nb = state.bars[bi + 1];
        openTransitionPicker(nb[0].chord, { prev: bar[bar.length - 1].v, next: nb[0].v, style: state.style, minFret: state.minFret }).then(function (it) {
          if (!it) return;
          bar.push({ chord: it.chord, passing: true, title: it.title, shapeId: it.voicing.shapeId, octave: it.voicing.octave, v: it.voicing, locked: true });
          optimize(); render(); changed();
        });
        return;
      }
      if ((t = e.target.closest('[data-pick]'))) {
        var q = t.getAttribute('data-pick').split(',').map(Number);
        var f = flat(), idx = f.findIndex(function (x) { return x.bi === q[0] && x.ci === q[1]; });
        var c = f[idx].c;
        openPicker(c.chord, {
          selected: c.shapeId, octave: c.octave, minFret: state.minFret,
          prev: idx > 0 ? f[idx - 1].c.v : null, next: idx < f.length - 1 ? f[idx + 1].c.v : null
        }).then(function (v) {
          if (!v) return;
          c.v = v; c.shapeId = v.shapeId; c.octave = v.octave; c.locked = true;
          optimize(); render(); changed();
        });
      }
    });
    el.addEventListener('keydown', function (e) {
      if (e.target.classList.contains('cs-input') && e.key === 'Enter') { load(e.target.value); changed(); }
    });
    load(state.text);
    return {
      load: load,
      getBars: function () { return JSON.parse(JSON.stringify(state.bars, function (k, v) { return k === 'v' ? undefined : v; })); }
    };
  }

  var api = {
    FAMILIES: FAMILIES, STYLES: STYLES, STYLE_IDS: STYLE_IDS, ARTISTS: ARTISTS, QUALITIES: QUALITIES, SHAPES: SHAPES,
    parseChord: parseChord, getVoicings: getVoicings, groupByStyle: groupByStyle, findVoicing: findVoicing,
    transpose: transpose, describe: describe, renderDiagram: renderDiagram,
    mountLibrary: mountLibrary, mountPicker: mountPicker, openPicker: openPicker, play: play,
    transitionInfo: transitionInfo, candidates: candidates, rankByTransition: rankByTransition,
    optimizeProgression: optimizeProgression, suggestTransitions: suggestTransitions, openTransitionPicker: openTransitionPicker,
    mountConnector: mountConnector, parseProgression: parseProgression, playSequence: playSequence, PRESETS: PRESETS,
    styleLabel: styleLabel, _OPEN_PC: OPEN_PC, _pc: pc
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.ChordShapes = api;
})(typeof window !== 'undefined' ? window : globalThis);
