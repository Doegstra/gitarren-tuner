import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNINGS, targetFrequency, centsBetween, nearestString, nearestSemitone, noteName, isTuned } from '../js/tunings.js';

test('Zielfrequenzen stimmen', () => {
  const expected = {
    standard: [82.41, 110, 146.83, 196, 246.94, 329.63],
    'drop-d': [73.42, 110, 146.83, 196, 246.94, 329.63],
    'halbton-tiefer': [77.78, 103.83, 138.59, 185, 233.08, 311.13],
    dadgad: [73.42, 110, 146.83, 196, 220, 293.66],
    'open-g': [73.42, 98, 146.83, 196, 246.94, 293.66],
  };
  for (const tuning of TUNINGS) {
    tuning.semitones.forEach((_, i) =>
      assert.ok(Math.abs(targetFrequency(tuning, i) - expected[tuning.id][i]) < 0.01, `${tuning.name} ${i}`));
  }
  assert.equal(targetFrequency(TUNINGS[0], 1, 432), 108);
});

test('Cent haben das richtige Vorzeichen', () => {
  assert.equal(centsBetween(220, 110), 1200);
  assert.ok(centsBetween(109, 110) < 0);
});

test('„Stimmt“ ab 3 Cent, mit Spielraum bis 4', () => {
  assert.ok(isTuned(3) && isTuned(-3));
  assert.ok(!isTuned(4) && !isTuned(-4));
  assert.ok(isTuned(4, true) && isTuned(-4, true));
  assert.ok(!isTuned(5, true));
});

test('Automatik findet jede Saite, auch verstimmt', () => {
  for (const tuning of TUNINGS) {
    for (let i = 0; i < 6; i++) {
      for (const cents of [-90, 0, 90]) {
        assert.equal(nearestString(tuning, targetFrequency(tuning, i) * 2 ** (cents / 1200)), i);
      }
    }
  }
});

test('Automatik springt an der Grenze zwischen zwei Saiten nicht', () => {
  const dadgad = TUNINGS[3];
  const at = (cents) => targetFrequency(dadgad, 3) * 2 ** (cents / 1200); // G, A liegt 200 Cent höher
  assert.equal(nearestString(dadgad, at(110), 440, null), 4);
  assert.equal(nearestString(dadgad, at(110), 440, 3), 3);
  assert.equal(nearestString(dadgad, at(90), 440, 4), 4);
  assert.equal(nearestString(dadgad, at(130), 440, 3), 4);
});

test('Tonnamen mit Oktave', () => {
  const label = (semitone, flats) => { const n = noteName(semitone, flats); return n.name + n.octave; };
  assert.equal(label(0), 'A4');
  assert.equal(label(-9), 'C4');
  assert.equal(label(-10), 'H3');
  assert.equal(label(-29), 'E2');
  assert.equal(label(-20), 'Cis3');
  assert.equal(label(-20, true), 'Des3');
  assert.equal(label(-11), 'B3');
});

test('Tonnamen passen zu den Saiten jeder Stimmung', () => {
  for (const tuning of TUNINGS) {
    assert.deepEqual(tuning.semitones.map((s) => noteName(s, tuning.flats).name), tuning.notes);
  }
});

test('gespielter Ton folgt dem Kammerton und flackert nicht an der Grenze', () => {
  const at = (cents, a4 = 440) => a4 * 2 ** (cents / 1200);
  assert.equal(nearestSemitone(at(-2000)), -20);
  assert.equal(nearestSemitone(at(-1200, 432), 432), -12);
  assert.equal(nearestSemitone(at(-1945)), -19);
  assert.equal(nearestSemitone(at(-1945), 440, -20), -20);
  assert.equal(nearestSemitone(at(-1935), 440, -20), -19);
});
