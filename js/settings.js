// Gemerkte Einstellungen. Ungültige Werte fallen auf den Standard zurück.
import { TUNINGS, A4_MIN, A4_MAX, A4_DEFAULT } from './tunings.js';

/** Denselben Schlüssel liest auch das kleine Skript im Kopf von index.html. */
const KEY = 'gitarren-tuner';

export const THEMES = ['synthwave', 'klassisch'];
export const SCOPES = ['wave', 'bars', 'strobe'];

export function loadSettings(storage) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(KEY)) ?? {};
  } catch {
    // Kein Zugriff auf den Speicher oder kaputter Inhalt: Standardwerte.
  }
  const { theme, tuning, a4, scope } = saved;
  return {
    theme: THEMES.includes(theme) ? theme : THEMES[0],
    tuning: TUNINGS.some((t) => t.id === tuning) ? tuning : TUNINGS[0].id,
    a4: Number.isInteger(a4) && a4 >= A4_MIN && a4 <= A4_MAX ? a4 : A4_DEFAULT,
    scope: SCOPES.includes(scope) ? scope : SCOPES[0],
  };
}

export function saveSettings(storage, { theme, tuning, a4, scope }) {
  try {
    storage.setItem(KEY, JSON.stringify({ theme, tuning, a4, scope }));
  } catch {
    // Ohne Speicher läuft die App trotzdem, nur ohne Gedächtnis.
  }
}
