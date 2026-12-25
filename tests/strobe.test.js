import test from 'node:test';
import assert from 'node:assert/strict';
import { StrobeMeter, BANDS } from '../js/strobe.js';
import { TUNINGS, targetFrequency } from '../js/tunings.js';
import { tone } from './signals.js';

const RICH = [1, 0.6, 0.45, 0.3, 0.2];
const BLOCK = 1024;

/** Spielt ein Signal ein und liest die Anzeige wie die App mit 60 Bildern je Sekunde ab. */
function play(meter, signal, sampleRate, firstFrame = 0) {
  const ms = (frame) => (frame / sampleRate) * 1000;
  let shownUntil = ms(firstFrame);
  for (let i = 0; i + BLOCK <= signal.length; i += BLOCK) {
    const now = ms(firstFrame + i + BLOCK);
    while (shownUntil + 16 < now) meter.positions(shownUntil += 16);
    meter.push(signal.subarray(i, i + BLOCK), firstFrame + i, now);
  }
}

test('Feinwert auf 0,05 Cent genau, alle Saiten aller Stimmungen', (t) => {
  let worst = 0;
  for (const sampleRate of [44100, 48000]) {
    for (const tuning of TUNINGS) {
      for (let string = 0; string < 6; string++) {
        for (const cents of [-30, -3, -0.5, 0, 0.2, 5, 30]) {
          const target = targetFrequency(tuning, string);
          const meter = new StrobeMeter(sampleRate);
          meter.setTarget(target);
          play(meter, tone(target * 2 ** (cents / 1200), sampleRate, { partials: RICH, noise: 0.02, decay: 1 }, { length: sampleRate }), sampleRate, 1e8);
          assert.notEqual(meter.cents, null, `${tuning.name} ${string} ${cents}`);
          worst = Math.max(worst, Math.abs(meter.cents - cents));
        }
      }
    }
  }
  t.diagnostic(`größte Abweichung ${worst.toFixed(3)} Cent`);
  assert.ok(worst <= 0.05);
});

test('Streifen stehen beim Treffer still und laufen sonst in die richtige Richtung', () => {
  const run = (offset) => {
    const meter = new StrobeMeter(48000);
    meter.setTarget(110);
    const signal = tone(110 + offset, 48000, { partials: RICH }, { length: 48000 * 2 });
    play(meter, signal.subarray(0, 48000), 48000);
    const before = [...meter.shown];
    play(meter, signal.subarray(46 * BLOCK), 48000, 46 * BLOCK);
    return meter.shown.map((v, i) => v - before[i]);
  };
  const seconds = (Math.floor((96000 - 46 * BLOCK) / BLOCK) * BLOCK) / 48000;
  run(0).forEach((moved) => assert.ok(Math.abs(moved) < 0.01, `steht nicht: ${moved}`));
  for (const offset of [-1, 1]) {
    run(offset).forEach((moved, i) => {
      const expected = offset * BANDS[i] * seconds;
      assert.ok(Math.abs(moved - expected) < 0.15 * BANDS[i], `Band ${BANDS[i]}: ${moved} statt ${expected}`);
    });
  }
});

test('Stille, fremder Ton und fehlendes Ziel ergeben keinen Wert', () => {
  const meter = new StrobeMeter(48000);
  play(meter, tone(110, 48000, { partials: RICH }, { length: 48000 }), 48000);
  assert.equal(meter.cents, null, 'ohne Ziel');
  meter.setTarget(110);
  play(meter, new Float32Array(48000), 48000, 48000);
  assert.equal(meter.cents, null, 'Stille');
  play(meter, tone(155, 48000, { partials: RICH }, { length: 48000 }), 48000, 96000);
  assert.equal(meter.cents, null, 'fremder Ton');
  assert.ok(meter.levels.every((v) => v === 0));
});

test('neues Ziel und Lücken im Signal beginnen von vorn', () => {
  const meter = new StrobeMeter(48000);
  meter.setTarget(110);
  const signal = tone(110, 48000, { partials: RICH }, { length: 48000 });
  play(meter, signal, 48000);
  assert.notEqual(meter.cents, null);
  meter.setTarget(111);
  assert.equal(meter.cents, null);
  meter.setTarget(110);
  play(meter, signal, 48000, 46 * BLOCK);
  assert.notEqual(meter.cents, null);
  meter.push(signal.subarray(0, BLOCK), 1e6, 0);
  assert.equal(meter.cents, null);
});

test('Rechenzeit je Abschnitt', (t) => {
  const meter = new StrobeMeter(48000);
  meter.setTarget(110);
  const signal = tone(110, 48000, { partials: RICH }, { length: 48000 });
  const start = performance.now();
  play(meter, signal, 48000);
  const ms = (performance.now() - start) / 46;
  t.diagnostic(`${ms.toFixed(2)} ms`);
  assert.ok(ms < 5);
});

test('erneuter Anschlag verfälscht den Feinwert nicht', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const meter = new StrobeMeter(48000);
    meter.setTarget(82.41);
    const sound = { partials: RICH, decay: 1.5 };
    const signal = new Float32Array(48 * BLOCK * 2);
    signal.set(tone(82.41, 48000, sound, { length: 48 * BLOCK, seed }));
    signal.set(tone(82.41, 48000, sound, { length: 48 * BLOCK, seed: seed + 100 }), 48 * BLOCK);
    let seen = 0;
    for (let i = 0; i < signal.length; i += BLOCK) {
      meter.push(signal.subarray(i, i + BLOCK), i, i / 48);
      if (meter.cents === null) continue;
      seen++;
      assert.ok(Math.abs(meter.cents) < 0.5, `Phase ${seed}, ${i / 48000} s: ${meter.cents} Cent`);
    }
    assert.ok(seen > 50);
  }
});
