import test from 'node:test';
import assert from 'node:assert/strict';
import { PitchTracker } from '../js/tracker.js';

function feed(tracker, values, start = 0) {
  let result;
  values.forEach((v, i) => { result = tracker.update(v, start + i * 50); });
  return result;
}

test('anfangs leer', () => {
  assert.deepEqual(new PitchTracker().update(null, 0), { state: 'leer', frequency: null });
});

test('eine einzelne Messung reicht nicht, zwei passende schon', () => {
  const tracker = new PitchTracker();
  assert.equal(tracker.update(110, 0).state, 'leer');
  assert.deepEqual(tracker.update(110, 50), { state: 'aktiv', frequency: 110 });
});

test('Median glättet, einzelne Ausreißer fallen weg', () => {
  assert.equal(feed(new PitchTracker(), [110, 110.2, 109.9, 110.1, 110]).frequency, 110);
  assert.equal(feed(new PitchTracker(), [110, 110, 110, 220]).frequency, 110);
});

test('neuer Ton wird nach zwei Messungen übernommen', () => {
  assert.equal(feed(new PitchTracker(), [110, 110, 110, 146.8, 146.8]).frequency, 146.8);
});

test('kurzer Aussetzer bleibt aktiv, danach halten, danach leer', () => {
  const tracker = new PitchTracker();
  feed(tracker, [110, 110]); // zuletzt gehört bei 50 ms
  assert.equal(tracker.update(null, 200).state, 'aktiv');
  assert.deepEqual(tracker.update(null, 400), { state: 'gehalten', frequency: 110 });
  assert.deepEqual(tracker.update(null, 3000), { state: 'gehalten', frequency: 110 });
  assert.deepEqual(tracker.update(null, 3100), { state: 'leer', frequency: null });
});

test('nach dem Halten zählt nur der neue Ton', () => {
  const tracker = new PitchTracker();
  feed(tracker, [110, 110]);
  tracker.update(null, 1000);
  tracker.update(111, 1050);
  assert.deepEqual(tracker.update(111, 1100), { state: 'aktiv', frequency: 111 });
});

test('reset vergisst alles', () => {
  const tracker = new PitchTracker();
  feed(tracker, [110, 110]);
  tracker.reset();
  assert.equal(tracker.update(null, 100).state, 'leer');
});

test('leiser mitschwingende Saite übernimmt nicht, ein neuer Anschlag schon', () => {
  const start = () => {
    const tracker = new PitchTracker();
    for (let i = 0; i < 10; i++) tracker.update(329.6, i * 50, 0.05 - i * 0.004);
    return tracker;
  };
  const fading = start();
  for (let i = 10; i < 30; i++) assert.equal(fading.update(82.4, i * 50, 0.012).frequency, 329.6);

  const plucked = start();
  plucked.update(82.4, 500, 0.03);
  assert.deepEqual(plucked.update(82.4, 550, 0.05), { state: 'aktiv', frequency: 82.4 });
});

test('nach dem Halten wird auch ein leiser neuer Ton erkannt', () => {
  const tracker = new PitchTracker();
  for (let i = 0; i < 10; i++) tracker.update(329.6, i * 50, 0.05);
  tracker.update(null, 4000, 0.002);
  tracker.update(82.4, 4050, 0.002);
  assert.deepEqual(tracker.update(82.4, 4100, 0.002), { state: 'aktiv', frequency: 82.4 });
});
