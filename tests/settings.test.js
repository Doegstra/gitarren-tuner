import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSettings, saveSettings } from '../js/settings.js';

const DEFAULTS = { theme: 'synthwave', tuning: 'standard', a4: 440, scope: 'wave' };

function storage(value = null) {
  return { getItem: () => value, setItem: (_, v) => { value = v; } };
}

test('Standardwerte ohne gespeicherten Inhalt', () => {
  assert.deepEqual(loadSettings(storage()), DEFAULTS);
});

test('Gespeichertes kommt zurück', () => {
  const s = storage();
  const settings = { theme: 'klassisch', tuning: 'dadgad', a4: 432, scope: 'bars' };
  saveSettings(s, settings);
  assert.deepEqual(loadSettings(s), settings);
});

test('Ungültiges fällt auf den Standard zurück', () => {
  for (const bad of ['kaputt', 'null', '7', '{"theme":"x","tuning":1,"a4":900,"scope":null}', '{"a4":"440"}']) {
    assert.deepEqual(loadSettings(storage(bad)), DEFAULTS, bad);
  }
});

test('gesperrter Speicher stört nicht', () => {
  const locked = { getItem() { throw new Error(); }, setItem() { throw new Error(); } };
  assert.deepEqual(loadSettings(locked), DEFAULTS);
  saveSettings(locked, DEFAULTS);
});
