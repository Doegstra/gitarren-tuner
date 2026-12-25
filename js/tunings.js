// Stimmungen und Tonrechnung. Ohne DOM-Zugriff.

/** Bis zu dieser Abweichung in Cent gilt eine Saite als gestimmt. */
export const IN_TUNE_CENTS = 3;
/** Erst über dieser Abweichung ist eine gestimmte Saite wieder verstimmt, sonst flackert die Anzeige an der Grenze. */
export const KEEP_TUNED_CENTS = 4;

export const A4_MIN = 430;
export const A4_MAX = 450;
export const A4_DEFAULT = 440;

/** So viel näher (in Cent) muss eine andere Saite liegen, bevor die Automatik wechselt. */
const SWITCH_MARGIN = 40;

/** So weit (in Cent) darf ein Ton abweichen, bevor die Anzeige zum Nachbarton wechselt. */
const NOTE_MARGIN = 60;

const SHARPS = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'B', 'H'];
const FLATS = ['C', 'Des', 'D', 'Es', 'E', 'F', 'Ges', 'G', 'As', 'A', 'B', 'H'];

/**
 * `semitones`: Abstand zum Kammerton A in Halbtönen, von der 6. zur 1. Saite.
 * `flats`: Zwischentöne mit b benennen (Des statt Cis).
 */
export const TUNINGS = [
  { id: 'standard', name: 'Standard', notes: ['E', 'A', 'D', 'G', 'H', 'E'], semitones: [-29, -24, -19, -14, -10, -5] },
  { id: 'drop-d', name: 'Drop D', notes: ['D', 'A', 'D', 'G', 'H', 'E'], semitones: [-31, -24, -19, -14, -10, -5] },
  { id: 'halbton-tiefer', name: 'Halbton tiefer', notes: ['Es', 'As', 'Des', 'Ges', 'B', 'Es'], semitones: [-30, -25, -20, -15, -11, -6], flats: true },
  { id: 'dadgad', name: 'DADGAD', notes: ['D', 'A', 'D', 'G', 'A', 'D'], semitones: [-31, -24, -19, -14, -12, -7] },
  { id: 'open-g', name: 'Open G', notes: ['D', 'G', 'D', 'G', 'H', 'D'], semitones: [-31, -26, -19, -14, -10, -7] },
];

export function targetFrequency(tuning, string, a4 = A4_DEFAULT) {
  return a4 * 2 ** (tuning.semitones[string] / 12);
}

/** Abweichung in Cent, negativ = zu tief. */
export function centsBetween(frequency, target) {
  return 1200 * Math.log2(frequency / target);
}

/** `before`: War die Saite bei der letzten Messung gestimmt? */
export function isTuned(cents, before = false) {
  return Math.abs(cents) <= (before ? KEEP_TUNED_CENTS : IN_TUNE_CENTS);
}

/** Nächster Halbton als Abstand zum Kammerton. `current` wird bevorzugt, damit die Anzeige nicht flackert. */
export function nearestSemitone(frequency, a4 = A4_DEFAULT, current = null) {
  const exact = 12 * Math.log2(frequency / a4);
  if (current !== null && Math.abs(exact - current) * 100 < NOTE_MARGIN) return current;
  return Math.round(exact);
}

/** Deutscher Tonname und Oktave, der Kammerton ist A4, die tiefe E-Saite E2. */
export function noteName(semitone, flats = false) {
  const steps = semitone + 57; // Halbtöne über C0
  return { name: (flats ? FLATS : SHARPS)[((steps % 12) + 12) % 12], octave: Math.floor(steps / 12) };
}

/** Index der passenden Saite. `current` wird bevorzugt, damit die Anzeige nicht springt. */
export function nearestString(tuning, frequency, a4 = A4_DEFAULT, current = null) {
  const distance = tuning.semitones.map((_, i) =>
    Math.abs(centsBetween(frequency, targetFrequency(tuning, i, a4))));
  const best = distance.indexOf(Math.min(...distance));
  if (current !== null && distance[current] < distance[best] + SWITCH_MARGIN) return current;
  return best;
}
