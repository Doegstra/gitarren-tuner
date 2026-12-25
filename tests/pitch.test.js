import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPitch, windowSize } from '../js/pitch.js';
import { TUNINGS, targetFrequency, centsBetween } from '../js/tunings.js';
import { tone as synth, pluck } from './signals.js';

const MAX_ERROR = 0.3; // Cent

const SOUNDS = {
  Sinus: { partials: [1] },
  Obertöne: { partials: [1, 0.6, 0.45, 0.3, 0.2, 0.12, 0.08] },
  'schwacher Grundton': { partials: [0.12, 1, 0.7, 0.5, 0.3, 0.2] },
  Rauschen: { partials: [1, 0.6, 0.45, 0.3, 0.2], noise: 0.02 },
  Ausklingen: { partials: [1, 0.6, 0.45, 0.3], decay: 6 },
};

const tone = (f, sampleRate, sound, seed = 1, level = 0.2) =>
  synth(f, sampleRate, sound, { length: windowSize(sampleRate), seed, level });

function check(frequency, sampleRate, sound, seed, label) {
  const result = detectPitch(tone(frequency, sampleRate, sound, seed), sampleRate);
  assert.ok(result.frequency, `${label}: kein Ton erkannt (Klarheit ${result.clarity})`);
  const error = centsBetween(result.frequency, frequency);
  assert.ok(Math.abs(error) <= MAX_ERROR, `${label}: ${error.toFixed(2)} Cent daneben`);
  return Math.abs(error);
}

for (const [name, sound] of Object.entries(SOUNDS)) {
  test(`${name}: alle Saiten, Kammertöne und Verstimmungen auf ±0,3 Cent`, (t) => {
    let worst = 0;
    let count = 0;
    for (const sampleRate of [44100, 48000, 96000]) {
      for (const tuning of TUNINGS) {
        for (const a4 of sampleRate === 48000 ? [430, 440, 450] : [440]) {
          for (let string = 0; string < 6; string++) {
            for (const detune of sampleRate > 48000 ? [0] : [-50, -30, -10, 0, 10, 30, 50]) {
              const f = targetFrequency(tuning, string, a4) * 2 ** (detune / 1200);
              const label = `${tuning.name}, Saite ${6 - string}, A=${a4}, ${detune} Cent, ${sampleRate} Hz`;
              worst = Math.max(worst, check(f, sampleRate, sound, ++count, label));
            }
          }
        }
      }
    }
    t.diagnostic(`${count} Töne, größte Abweichung ${worst.toFixed(3)} Cent`);
  });
}

test('steife tiefe Saiten: Obertöne ziehen den Messwert nicht nach oben', (t) => {
  let worst = 0;
  for (const f of [73.42, 82.41, 110]) {
    for (let seed = 1; seed <= 10; seed++) {
      const signal = pluck(f, 48000, { length: 48000 * 2, seed });
      for (let end = 12000; end <= signal.length; end += 6000) {
        const { frequency } = detectPitch(signal.subarray(end - 4096, end), 48000);
        assert.ok(frequency, `${f} Hz: kein Ton`);
        worst = Math.max(worst, Math.abs(centsBetween(frequency, f)));
      }
    }
  }
  t.diagnostic(`größte Abweichung ${worst.toFixed(2)} Cent`);
  assert.ok(worst < 2.5);
});

test('wechselnde Phasenlage ändert das Ergebnis nicht', () => {
  for (let seed = 1; seed <= 100; seed++) {
    for (const f of [73.42, 82.41, 329.63]) check(f, 48000, SOUNDS['Obertöne'], seed, `${f} Hz, Phase ${seed}`);
  }
});

test('Stille, Rauschen und Netzbrummen ergeben keinen Ton', () => {
  const silence = new Float32Array(4096);
  assert.equal(detectPitch(silence, 48000).frequency, null);
  assert.equal(detectPitch(silence.fill(0.3), 48000).frequency, null, 'Gleichanteil');
  for (let seed = 1; seed <= 50; seed++) {
    const noise = tone(100, 48000, { partials: [0], noise: 1 }, seed);
    assert.equal(detectPitch(noise, 48000).frequency, null, `Rauschen ${seed}`);
  }
  assert.equal(detectPitch(tone(50, 48000, { partials: [1] }), 48000).frequency, null, '50 Hz');
  assert.equal(detectPitch(tone(110, 48000, { partials: [1] }, 1, 0.001), 48000).frequency, null, 'zu leise');
});

test('Rechenzeit', (t) => {
  const samples = tone(82.41, 48000, SOUNDS['Obertöne']);
  const start = performance.now();
  for (let i = 0; i < 50; i++) detectPitch(samples, 48000);
  const ms = (performance.now() - start) / 50;
  t.diagnostic(`${ms.toFixed(2)} ms je Messung`);
  assert.ok(ms < 25);
});
