// Stellt MPM (js/pitch.js) und YIN gegenüber. Die Tabelle steht in der Testausgabe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPitch } from '../js/pitch.js';
import { TUNINGS, targetFrequency, centsBetween } from '../js/tunings.js';
import { detectYin } from './yin.js';
import { tone } from './signals.js';

const RATE = 48000;
const RICH = [1, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08];
const SOUNDS = {
  'saubere Obertöne': { partials: RICH },
  'schwacher Grundton': { partials: [0.05, 1, 0.7, 0.5, 0.3, 0.2] },
  'schnelles Ausklingen': { partials: RICH, decay: 6 },
  'steife Saite': { partials: RICH, stiffness: 0.0001 },
  'leichtes Rauschen': { partials: RICH, noise: 0.1 },
  'starkes Rauschen': { partials: RICH, noise: 0.5 },
};
const METHODS = {
  MPM: (x) => detectPitch(x, RATE).frequency,
  YIN: (x) => detectYin(x, RATE),
};

test('MPM und YIN im Vergleich', (t) => {
  for (const [name, sound] of Object.entries(SOUNDS)) {
    const cells = [];
    for (const [method, detect] of Object.entries(METHODS)) {
      const errors = [];
      let missed = 0;
      let wrong = 0;
      let ms = 0;
      let seed = 0;
      for (const tuning of TUNINGS) {
        for (let string = 0; string < 6; string++) {
          for (const detune of [-30, 0, 30]) {
            const f = targetFrequency(tuning, string) * 2 ** (detune / 1200);
            const x = tone(f, RATE, sound, { seed: ++seed });
            const start = performance.now();
            const found = detect(x);
            ms += performance.now() - start;
            if (found === null) { missed++; continue; }
            const error = Math.abs(centsBetween(found, f));
            if (error > 50) wrong++; else errors.push(error);
          }
        }
      }
      errors.sort((a, b) => a - b);
      const mid = errors[errors.length >> 1] ?? NaN;
      cells.push(`${method}: Median ${mid.toFixed(2)}, max ${(errors.at(-1) ?? NaN).toFixed(2)} Cent, ` +
        `nicht erkannt ${missed}, falscher Ton ${wrong}, ${(ms / seed).toFixed(1)} ms`);
      if (method === 'MPM') {
        assert.equal(wrong, 0, `${name}: MPM erkennt einen falschen Ton`);
        assert.ok(errors.at(-1) < 15, `${name}: Ausreißer von ${errors.at(-1)} Cent`);
      }
    }
    t.diagnostic(`${name.padEnd(20)} | ${cells.join(' | ')}`);
  }
});
