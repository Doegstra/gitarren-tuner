// Beruhigt die Messwerte und entscheidet, was angezeigt wird. Ohne DOM-Zugriff.
import { centsBetween } from './tunings.js';

const HISTORY = 5;
/** Ab diesem Sprung in Cent beginnt ein neuer Ton, sofern ihn die nächste Messung bestätigt. */
const JUMP_CENTS = 80;
/** Kurze Aussetzer überbrücken, damit die Anzeige nicht flackert. */
const GRACE_MS = 250;
/** So lange bleibt der letzte Wert nach dem Ausklingen stehen. */
export const HOLD_MS = 3000;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export class PitchTracker {
  constructor() {
    this.reset();
  }

  reset() {
    this.history = [];
    this.pending = null;
    this.frequency = null;
    this.lastHeard = -Infinity;
  }

  /**
   * @param {number|null} frequency Messwert in Hz oder null, wenn kein Ton erkannt wurde
   * @param {number} now Zeit in Millisekunden
   * @returns {{state: 'aktiv'|'gehalten'|'leer', frequency: number|null}}
   */
  update(frequency, now) {
    if (frequency === null) {
      this.pending = null;
    } else if (this.history.length && this.#near(frequency, median(this.history))) {
      this.pending = null;
      this.history.push(frequency);
      if (this.history.length > HISTORY) this.history.shift();
      this.#heard(now);
    } else if (this.pending !== null && this.#near(frequency, this.pending)) {
      this.history = [this.pending, frequency];
      this.pending = null;
      this.#heard(now);
    } else {
      this.pending = frequency;
    }

    const silence = now - this.lastHeard;
    if (silence <= GRACE_MS) return { state: 'aktiv', frequency: this.frequency };
    this.history = [];
    if (silence <= HOLD_MS) return { state: 'gehalten', frequency: this.frequency };
    this.frequency = null;
    return { state: 'leer', frequency: null };
  }

  #near(a, b) {
    return Math.abs(centsBetween(a, b)) < JUMP_CENTS;
  }

  #heard(now) {
    this.frequency = median(this.history);
    this.lastHeard = now;
  }
}
