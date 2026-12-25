import { detectPitch } from './pitch.js';
import { PitchTracker } from './tracker.js';
import { Microphone } from './audio.js';
import { keepAwake } from './awake.js';
import { wavePath, barsPath, strobeRow } from './scope.js';
import { StrobeMeter, BANDS } from './strobe.js';
import { loadSettings, saveSettings } from './settings.js';
import {
  TUNINGS, A4_MIN, A4_MAX,
  targetFrequency, centsBetween, nearestString, nearestSemitone, noteName, isTuned,
} from './tunings.js';

const MEASURE_MS = 50;
/** So lange nach dem letzten Ton bleibt der Bildschirm an. */
const AWAKE_MS = 5 * 60 * 1000;
const CALM_SCOPE_MS = 250;
/** So lange muss der Ton sitzen, bevor der Treffer gefeiert wird. */
const HIT_MS = 300;
/** Erst nach dieser Abweichung in Cent darf derselbe Ton erneut gefeiert werden. */
const HIT_RESET_CENTS = 10;
/** Etwas länger als die Animation in app.css. */
const HIT_SHOW_MS = 1200;

const ICONS = {
  ok: 'M4 15l7 7L24 7',
  up: 'M14 25V5M5 14l9-9 9 9',
  down: 'M14 3v20M5 14l9 9 9-9',
};

const ERRORS = {
  insecure: 'Das Mikrofon funktioniert nur über eine sichere Verbindung. Öffne die Seite mit https://.',
  denied: 'Der Zugriff auf das Mikrofon wurde abgelehnt. Tippe neben der Adresse auf das Symbol, erlaube unter „Berechtigungen“ das Mikrofon und versuch es noch einmal.',
  missing: 'Es wurde kein Mikrofon gefunden.',
  busy: 'Das Mikrofon lässt sich nicht öffnen. Vielleicht benutzt es gerade eine andere App.',
  lost: 'Die Verbindung zum Mikrofon wurde unterbrochen.',
  unknown: 'Das Mikrofon konnte nicht gestartet werden.',
};

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let storage = null;
try { storage = localStorage; } catch { /* gesperrt, loadSettings kommt damit klar */ }

const settings = loadSettings(storage);
const tracker = new PitchTracker();
const mic = new Microphone(() => showStart('lost'));

let strobe = null; // Phasenmessung, sobald das Mikrofon läuft
let auto = true;
let active = null; // Index der Saite, null = noch keine erkannt
let reading = { state: 'leer', frequency: null };
let played = null; // gespielter Halbton, Abstand zum Kammerton
let tuned = { string: null, now: false }; // letzter Stand, für den Spielraum an der Grenze
let hit = { string: null, since: 0, done: false };
let hitTimer = 0;
let starting = false;
let paused = false; // im Hintergrund angehalten
let frame = 0;
let lastMeasure = 0;
let lastTone = 0;
let lastScope = 0;

const tuning = () => TUNINGS.find((t) => t.id === settings.tuning);
/** Deutsche Schreibweise mit Vorzeichen. `text` ist eine Zahl aus toFixed(). */
const signed = (text) => (Number(text) === 0 ? text.replace('-', '') : text.replace('-', '−').replace(/^(?=\d)/, '+')).replace('.', ',');
const hz = (value) => value.toFixed(1).replace('.', ',');

// ---------- Aufbau ----------

for (let i = 0; i <= 20; i++) {
  const tick = document.createElement('div');
  tick.className = `tick${i % 5 === 0 ? ' major' : ''}${i === 10 ? ' center' : ''}`;
  $('gauge').insertBefore(tick, $('marker'));
}

const GAUGES = [8, 6.5, 5, 4, 3, 2];
const strings = GAUGES.map((gauge, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'string';
  const key = document.createElement('span');
  key.className = 'key';
  const line = document.createElement('span');
  line.className = 'line';
  line.style.width = `${gauge}px`;
  button.append(key, line);
  button.addEventListener('click', () => { auto = false; active = i; render(); });
  $('strings').append(button);

  // Fluchtpunkt wie im Entwurf: Am Horizont liegen die Saiten enger zusammen.
  const x = 26.67 + i * 59.33;
  const far = 175 + (x - 175) * 0.35;
  const half = gauge / 2;
  const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
  polygon.setAttribute('points', `${far - half * 0.35},0 ${far + half * 0.35},0 ${x + half},162 ${x - half},162`);
  $('string-lines').append(polygon);
  return { button, key, polygon };
});

const choices = TUNINGS.map((t) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'choice';
  const name = document.createElement('span');
  name.textContent = t.name;
  const notes = document.createElement('small');
  notes.textContent = t.notes.join(' ');
  button.append(name, notes);
  button.addEventListener('click', () => {
    if (auto) active = null;
    change({ tuning: t.id });
  });
  $('tunings').append(button);
  return { id: t.id, button };
});

const stripes = BANDS.map((multiple, row) => {
  const { d, period } = strobeRow(row, multiple);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  $('scope-strobe').append(path);
  return { path, period };
});

// ---------- Darstellung ----------

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function change(values) {
  Object.assign(settings, values);
  saveSettings(storage, settings);
  render();
}

function renderSettings() {
  root.dataset.theme = settings.theme;
  setText($('tuning-name'), tuning().name);
  document.querySelectorAll('[data-a4]').forEach((el) => setText(el, `${settings.a4} Hz`));
  $('a4-down').disabled = settings.a4 <= A4_MIN;
  $('a4-up').disabled = settings.a4 >= A4_MAX;
  $('auto').setAttribute('aria-pressed', auto);
  $('scope').dataset.mode = settings.scope;
  document.querySelectorAll('[data-scope]').forEach((el) =>
    el.setAttribute('aria-pressed', el.dataset.scope === settings.scope));
  document.querySelectorAll('[data-theme-choice]').forEach((el) =>
    el.setAttribute('aria-pressed', el.dataset.themeChoice === settings.theme));
  choices.forEach(({ id, button }) => button.setAttribute('aria-pressed', id === settings.tuning));
}

/** Spielt die Treffer-Animation einmal ab, sobald der Ton kurz ruhig im Ziel liegt. */
function celebrate(onTarget, cents) {
  if (reading.frequency === null || hit.string !== active || Math.abs(cents) > HIT_RESET_CENTS) {
    hit = { string: active, since: 0, done: false };
  }
  if (hit.done) return;
  if (!onTarget || reading.state !== 'aktiv') {
    hit.since = 0;
  } else if (!hit.since) {
    hit.since = performance.now();
  } else if (performance.now() - hit.since >= HIT_MS) {
    hit.done = true;
    root.setAttribute('data-hit', '');
    clearTimeout(hitTimer);
    hitTimer = setTimeout(() => root.removeAttribute('data-hit'), HIT_SHOW_MS);
  }
}

function renderReading() {
  const { state, frequency } = reading;
  const heard = frequency !== null;
  if (auto) active = heard ? nearestString(tuning(), frequency, settings.a4, active) : null;

  const target = active === null ? null : targetFrequency(tuning(), active, settings.a4);
  const cents = heard ? Math.round(centsBetween(frequency, target)) : 0;
  const onTarget = heard && isTuned(cents, tuned.now && tuned.string === active);
  tuned = { string: active, now: onTarget };
  const running = $('start').hidden;

  root.dataset.state = running ? state : 'start';
  root.toggleAttribute('data-tuned', running && onTarget);

  // In der Mitte steht der gespielte Ton, nicht das Ziel.
  played = heard ? nearestSemitone(frequency, settings.a4, played) : null;
  const note = heard ? noteName(played, tuning().flats) : { name: '–', octave: '' };
  setText($('note-name'), note.name);
  setText($('note-octave'), String(note.octave));
  $('note').dataset.length = note.name.length;
  const near = onTarget || (heard && played === tuning().semitones[active]);
  if (running && heard) root.dataset.match = onTarget ? 'stimmt' : near ? 'nah' : 'fern';
  else delete root.dataset.match;
  celebrate(running && onTarget, cents);

  const direction = onTarget ? 'ok' : cents < 0 ? 'up' : 'down';
  const instruction = !heard ? 'Spiel eine Saite an'
    : { ok: 'Stimmt', up: 'Höher drehen', down: 'Tiefer drehen' }[direction];
  const centsText = !heard ? '– Cent'
    : `${cents > 0 ? '+' : cents < 0 ? '−' : ''}${Math.abs(cents)} Cent`;
  setText($('instruction'), instruction);
  setText($('cents'), centsText);
  $('icon-path').setAttribute('d', heard ? ICONS[direction] : '');
  strobe?.setTarget(target);
  const fine = state === 'aktiv' ? strobe?.cents ?? null : null;
  setText($('scope-hz'), settings.scope === 'strobe'
    ? (fine === null ? '– Cent' : `${signed(fine.toFixed(1))} Cent`)
    : heard ? `${hz(frequency)} Hz` : '– Hz');
  const goal = target === null ? null : noteName(tuning().semitones[active], tuning().flats);
  setText($('target'), goal ? `Ziel ${goal.name}${goal.octave}, ${hz(target)} Hz` : '');

  const shown = Math.max(-50, Math.min(50, cents));
  $('gauge').setAttribute('aria-label', heard ? `${note.name}${note.octave}, ${centsText}, ${instruction}` : 'Noch kein Ton');
  $('marker').style.left = `${50 + shown}%`;
  root.style.setProperty('--sink', !heard || onTarget ? 0 : near ? 8 + Math.abs(shown) * 0.8 : 70);

  strings.forEach(({ button, key, polygon }, i) => {
    const name = tuning().notes[i];
    setText(key, name);
    button.setAttribute('aria-label', `${6 - i}. Saite, ${name}`);
    button.setAttribute('aria-pressed', i === active);
    polygon.classList.toggle('on', i === active);
  });

  const background = getComputedStyle(root).getPropertyValue('--bg').trim();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta.content !== background) meta.content = background;
}

function render() {
  renderSettings();
  renderReading();
}

function drawStrobe(now) {
  const positions = strobe.positions(now);
  stripes.forEach(({ path, period }, i) => {
    // Zu hoch läuft nach rechts, zu tief nach links, wie auf der Skala.
    const shift = (((positions[i] % 1) + 1) % 1) * period;
    path.setAttribute('transform', `translate(${shift.toFixed(2)} 0)`);
    path.style.opacity = (0.12 + 0.88 * strobe.levels[i]).toFixed(2);
  });
}

function drawScope(wave, now) {
  if (settings.scope === 'strobe') {
    drawStrobe(now);
    return;
  }
  const bars = settings.scope === 'bars';
  const d = bars ? barsPath(mic.readSpectrum(), mic.sampleRate) : wavePath(wave, mic.sampleRate);
  $('scope-line').setAttribute('d', d);
  if (!bars) $('scope-glow').setAttribute('d', d);
}

// ---------- Ablauf ----------

function loop(now) {
  if (!mic.running) return;
  frame = requestAnimationFrame(loop);
  const measure = now - lastMeasure >= MEASURE_MS;
  // Der Strobe ist ohne Bewegung sinnlos und wird bewusst gewählt, er läuft deshalb immer.
  const draw = !calm.matches || settings.scope === 'strobe' || now - lastScope >= CALM_SCOPE_MS;
  if (!measure && !draw) return;

  const wave = mic.readWave();
  if (measure) {
    lastMeasure = now;
    const { frequency, rms } = mic.live ? detectPitch(wave, mic.sampleRate) : { frequency: null, rms: 0 };
    reading = tracker.update(frequency, now, rms);
    if (reading.state === 'aktiv') lastTone = now;
    keepAwake(now - lastTone < AWAKE_MS);
    renderReading();
  }
  if (draw) {
    lastScope = now;
    drawScope(wave, now);
  }
}

function showStart(errorCode) {
  cancelAnimationFrame(frame);
  keepAwake(false);
  $('sheet').close();
  $('tuner').hidden = true;
  $('start').hidden = false;
  $('mic-info').hidden = Boolean(errorCode);
  $('mic-error').hidden = !errorCode;
  $('mic-error').textContent = errorCode ? ERRORS[errorCode] : '';
  $('begin').textContent = errorCode ? 'Erneut versuchen' : 'Mikrofon freigeben';
  tracker.reset();
  reading = { state: 'leer', frequency: null };
  render();
}

async function begin() {
  if (starting) return;
  starting = true;
  $('begin').disabled = true;
  try {
    await mic.start();
    strobe = new StrobeMeter(mic.sampleRate);
    tracker.reset();
    reading = { state: 'leer', frequency: null };
    $('start').hidden = true;
    $('tuner').hidden = false;
    render();
    cancelAnimationFrame(frame);
    lastTone = performance.now();
    frame = requestAnimationFrame(loop);
  } catch (error) {
    console.error(error);
    showStart(error.code in ERRORS ? error.code : 'unknown');
  } finally {
    starting = false;
    $('begin').disabled = false;
  }
  onVisibility();
}

// Im Hintergrund das Mikrofon freigeben, bei der Rückkehr weitermachen.
function onVisibility() {
  if (starting) return;
  if (document.hidden && mic.running) {
    paused = true;
    cancelAnimationFrame(frame);
    mic.stop();
    keepAwake(false);
  } else if (!document.hidden && paused) {
    paused = false;
    begin();
  }
}

mic.onBlock = (block, firstFrame) => {
  if (settings.scope === 'strobe') strobe?.push(block, firstFrame, performance.now());
};

// ---------- Bedienung ----------

const sheet = $('sheet');
const openSheet = () => sheet.showModal();
$('begin').addEventListener('click', begin);
$('open-tuning').addEventListener('click', openSheet);
$('open-a4').addEventListener('click', openSheet);
$('close-sheet').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', (event) => { if (event.target === sheet) sheet.close(); });
$('a4-down').addEventListener('click', () => change({ a4: Math.max(A4_MIN, settings.a4 - 1) }));
$('a4-up').addEventListener('click', () => change({ a4: Math.min(A4_MAX, settings.a4 + 1) }));
$('auto').addEventListener('click', () => {
  auto = !auto;
  if (!auto) active ??= 0;
  render();
});
document.querySelectorAll('[data-scope]').forEach((el) =>
  el.addEventListener('click', () => change({ scope: el.dataset.scope })));
document.querySelectorAll('[data-theme-choice]').forEach((el) =>
  el.addEventListener('click', () => change({ theme: el.dataset.themeChoice })));
document.addEventListener('visibilitychange', onVisibility);

render();

// Eine neue Version liegt vollständig bereit: übernehmen und neu laden, aber nie mitten im Stimmen.
async function setUpOffline() {
  const { serviceWorker } = navigator;
  const registration = await serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const isIdle = () => !$('start').hidden && !starting && !paused;
  const update = () => {
    if (serviceWorker.controller && registration.waiting && isIdle()) registration.waiting.postMessage('übernehmen');
  };
  if (serviceWorker.controller) {
    serviceWorker.addEventListener('controllerchange', () => { if (isIdle()) location.reload(); });
  }
  registration.addEventListener('updatefound', () => {
    registration.installing?.addEventListener('statechange', update);
  });
  update();
}

if ('serviceWorker' in navigator) {
  setUpOffline().catch((error) => console.warn('Offline-Betrieb nicht verfügbar:', error));
}
