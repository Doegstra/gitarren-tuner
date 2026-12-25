// Pfade für die Live-Anzeige, Zeichenfläche 346 × 98. Ohne DOM-Zugriff.

const WIDTH = 346;
const MIDDLE = 49;
const SWING = 42;

const WAVE_SECONDS = 0.025;
/** Leise Töne werden verstärkt, aber nur begrenzt, damit Stille flach bleibt. */
const MAX_GAIN = 12;

const BARS = 28;
const SEGMENTS = 14;
const LOWEST = 60;
const HIGHEST = 4000;

/** Beginnt beim Nulldurchgang vor der höchsten Spitze, damit die Welle ruhig steht. */
function trigger(samples, limit) {
  let top = 0;
  for (let i = 1; i < limit; i++) if (samples[i] > samples[top]) top = i;
  while (top > 0 && samples[top] > 0) top--;
  return top;
}

export function wavePath(samples, sampleRate) {
  const span = Math.round(sampleRate * WAVE_SECONDS);
  const start = trigger(samples, samples.length - span);
  let peak = 0;
  for (let i = start; i < start + span; i++) peak = Math.max(peak, Math.abs(samples[i]));
  const scale = SWING * Math.min(MAX_GAIN, peak > 0 ? 1 / peak : 0);
  let d = '';
  for (let x = 0; x <= WIDTH; x += 2) {
    const v = samples[start + Math.floor((x / WIDTH) * (span - 1))];
    d += `${x ? 'L' : 'M'}${x} ${(MIDDLE - v * scale).toFixed(1)}`;
  }
  return d;
}

/** Streifen einer Strobe-Reihe. Je höher das Band, desto feiner das Muster. */
export function strobeRow(row, multiple) {
  const period = WIDTH / (4 * multiple);
  let d = '';
  for (let i = -1; i < 4 * multiple; i++) d += `M${(i * period).toFixed(2)} ${5 + row * 31}h${(period / 2).toFixed(2)}v26h-${(period / 2).toFixed(2)}z`;
  return { d, period };
}

export function barsPath(spectrum, sampleRate) {
  const binWidth = sampleRate / 2 / spectrum.length;
  const edge = (b) => LOWEST * (HIGHEST / LOWEST) ** (b / BARS);
  let d = '';
  for (let b = 0; b < BARS; b++) {
    const from = Math.floor(edge(b) / binWidth);
    const to = Math.max(from + 1, Math.floor(edge(b + 1) / binWidth));
    let value = 0;
    for (let i = from; i < to; i++) value = Math.max(value, spectrum[i]);
    const n = Math.max(1, Math.round((value / 255) * SEGMENTS));
    for (let s = 0; s < n; s++) d += `M${6 + b * 12} ${88 - s * 6}h9v4h-9z`;
  }
  return d;
}
