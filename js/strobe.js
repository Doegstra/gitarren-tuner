// Phasenmessung für den Strobe-Modus. Ohne DOM-Zugriff.
//
// Das Signal wird mit der Zielfrequenz verglichen: Stimmt die Saite genau, bleibt
// die Phase stehen. Ist sie zu hoch oder zu tief, dreht sie sich vor oder zurück.
import { windowSize } from './pitch.js';

/** Gemessene Vielfache der Zielfrequenz: Grundton, Oktave, Doppeloktave. */
export const BANDS = [1, 2, 4];

/** So viele Messungen fließen in den Cent-Wert ein, bei 1024 Samples Abstand rund 0,5 s. */
const HISTORY = 24;
const MIN_HISTORY = 8;

/** Schwächer darf das stärkste Band nicht sein, absolut und im Verhältnis zum Gesamtsignal. */
const MIN_AMPLITUDE = 0.0005;
const MIN_SHARE = 0.15;

/** Größte Streuung der Phase um eine Gerade, in Umdrehungen. Darüber ist der Wert unbrauchbar. */
const MAX_SCATTER = 0.04;

/** Wird ein Abschnitt um diesen Faktor lauter, wurde die Saite neu angeschlagen. */
const ATTACK_RATIO = 1.6;

/** Bringt Umdrehungen in den Bereich −0,5 bis 0,5. */
const wrap = (turns) => turns - Math.round(turns);

/** Ausgleichsgerade durch die Phasenwerte: Steigung in Umdrehungen je Sekunde und Streuung. */
function slope(times, values) {
  const n = times.length;
  const meanT = times.reduce((a, b) => a + b, 0) / n;
  const meanV = values.reduce((a, b) => a + b, 0) / n;
  let tt = 0;
  let tv = 0;
  for (let i = 0; i < n; i++) {
    tt += (times[i] - meanT) ** 2;
    tv += (times[i] - meanT) * (values[i] - meanV);
  }
  const rate = tt > 0 ? tv / tt : 0;
  let error = 0;
  for (let i = 0; i < n; i++) error += (values[i] - meanV - rate * (times[i] - meanT)) ** 2;
  return { rate, scatter: Math.sqrt(error / n) };
}

export class StrobeMeter {
  constructor(sampleRate) {
    this.sampleRate = sampleRate;
    const n = windowSize(sampleRate);
    this.samples = new Float32Array(n);
    this.window = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / n));
    this.target = null;
    this.nextFrame = null;
    this.filled = 0;
    this.powers = [0, 0]; // Energie der letzten beiden Abschnitte
    this.#restart();
  }

  /** @param {number|null} frequency Zielfrequenz in Hz */
  setTarget(frequency) {
    if (frequency === this.target) return;
    this.target = frequency;
    this.#restart();
  }

  /**
   * Nimmt den nächsten Abschnitt des Signals auf.
   * @param {Float32Array} block
   * @param {number} firstFrame laufende Nummer des ersten Samples
   * @param {number} now Zeit in Millisekunden, nur für die flüssige Anzeige
   */
  push(block, firstFrame, now) {
    if (this.nextFrame !== null && firstFrame !== this.nextFrame) {
      this.filled = 0;
      this.#restart();
    }
    // Ein neuer Anschlag versetzt die Phase. Alte und neue Werte ergäben eine falsche Gerade.
    let power = 0;
    for (const v of block) power += v * v;
    if (power > ATTACK_RATIO ** 2 * Math.max(...this.powers)) {
      this.filled = 0;
      this.#pause();
    }
    this.powers = [this.powers[1], power];
    this.nextFrame = firstFrame + block.length;
    this.samples.copyWithin(0, block.length);
    this.samples.set(block, this.samples.length - block.length);
    this.filled = Math.min(this.samples.length, this.filled + block.length);
    if (this.target !== null && this.filled === this.samples.length) this.#measure(now);
  }

  #restart() {
    this.times = [];
    this.turns = BANDS.map(() => []);
    this.levels = BANDS.map(() => 0);
    this.rates = BANDS.map(() => 0);
    this.shown = BANDS.map(() => 0);
    this.cents = null;
    this.measuredAt = null;
    this.shownAt = null;
  }

  /** Beginnt neu, aber die Streifen bleiben stehen, statt zu springen. */
  #pause() {
    const { shown } = this;
    this.#restart();
    this.shown = shown;
  }

  /** Phase (in Umdrehungen) und Stärke des Signals bei einer Frequenz. */
  #demodulate(frequency) {
    const { samples, window } = this;
    const step = frequency / this.sampleRate;
    // Bezug ist die laufende Samplenummer, damit alle Messungen zusammenpassen.
    const start = (step * (this.nextFrame - samples.length)) % 1;
    let cos = Math.cos(2 * Math.PI * start);
    let sin = -Math.sin(2 * Math.PI * start);
    const stepCos = Math.cos(2 * Math.PI * step);
    const stepSin = -Math.sin(2 * Math.PI * step);
    let re = 0;
    let im = 0;
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i] * window[i];
      re += v * cos;
      im += v * sin;
      const next = cos * stepCos - sin * stepSin;
      sin = sin * stepCos + cos * stepSin;
      cos = next;
    }
    return { phase: Math.atan2(im, re) / (2 * Math.PI), amplitude: (4 * Math.hypot(re, im)) / samples.length };
  }

  #measure(now) {
    let power = 0;
    for (const v of this.samples) power += v * v;
    const total = Math.sqrt((2 * power) / this.samples.length);
    const bands = BANDS.map((h) => this.#demodulate(this.target * h));
    const strongest = Math.max(...bands.map((b) => b.amplitude));
    if (strongest < MIN_AMPLITUDE || strongest < MIN_SHARE * total) {
      this.#pause();
      return;
    }

    this.times.push(this.nextFrame / this.sampleRate);
    if (this.times.length > HISTORY) this.times.shift();
    this.measuredAt = now;

    let sum = 0;
    let weight = 0;
    bands.forEach(({ phase, amplitude }, i) => {
      const turns = this.turns[i];
      const last = turns.at(-1) ?? this.shown[i];
      turns.push(last + wrap(phase - last));
      if (turns.length > HISTORY) turns.shift();
      this.levels[i] = Math.sqrt(amplitude / strongest);

      const { rate, scatter } = slope(this.times, turns);
      this.rates[i] = rate;
      if (scatter <= MAX_SCATTER * BANDS[i]) {
        const frequency = this.target * BANDS[i];
        sum += amplitude ** 2 * 1200 * Math.log2((frequency + rate) / frequency);
        weight += amplitude ** 2;
      }
    });
    // Nur werten, wenn der größere Teil des Tons eine saubere Gerade ergibt.
    const energy = bands.reduce((acc, b) => acc + b.amplitude ** 2, 0);
    this.cents = this.times.length >= MIN_HISTORY && weight > energy / 2 ? sum / weight : null;
  }

  /**
   * Stellung der Streifen je Band in Umdrehungen, zwischen den Messungen fortgeschrieben.
   * @param {number} now Zeit in Millisekunden
   */
  positions(now) {
    const dt = this.shownAt === null ? 0 : Math.min(0.1, (now - this.shownAt) / 1000);
    this.shownAt = now;
    if (this.measuredAt !== null) {
      const age = Math.min(0.1, (now - this.measuredAt) / 1000);
      BANDS.forEach((_, i) => {
        this.shown[i] += this.rates[i] * dt;
        const error = wrap(this.turns[i].at(-1) + this.rates[i] * age - this.shown[i]);
        this.shown[i] += error * Math.min(1, dt * 10);
      });
    }
    return this.shown;
  }
}
