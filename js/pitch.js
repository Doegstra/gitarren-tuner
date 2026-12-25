// Tonerkennung nach der McLeod Pitch Method (MPM). Ohne DOM-Zugriff.

export const MIN_FREQUENCY = 60;
export const MAX_FREQUENCY = 1000;

/** Unterhalb dieses Effektivwerts gilt das Signal als Stille. */
export const MIN_RMS = 0.0015;

/** Mindestwert des Korrelationsgipfels (0 bis 1), damit ein Ton als klar gilt. */
export const MIN_CLARITY = 0.8;

/** Der erste Gipfel über diesem Anteil des höchsten Gipfels ist die Periode. */
const PEAK_RATIO = 0.93;

/** Zacken bis zu diesem Vielfachen der ersten Verschiebung gehören zum selben Gipfel. */
const SAME_PEAK = 1.1;

/** Für das Nachmessen zählen vor allem Teiltöne bis zu diesem Vielfachen des Grundtons. */
const SOFTEN_ABOVE = 3.5;
/** So lange braucht der Filter zum Einschwingen, dieser Teil wird verworfen. */
const SETTLE_SECONDS = 0.0053;
/** Suchweite in Samples und Mindestwert der Korrelation beim Nachmessen. */
const REFINE_STEPS = 8;
const REFINE_CLARITY = 0.76;

/** Fenstergröße: mindestens 4096 Samples, bei hohen Abtastraten entsprechend mehr. */
export function windowSize(sampleRate) {
  return sampleRate > 48000 ? 8192 : 4096;
}

/**
 * Gleicht das Ausklingen (oder Anschwellen) im Fenster aus. Sonst verschiebt die
 * fallende Lautstärke die Korrelationsgipfel um bis zu 1 Cent.
 */
function levelOut(x) {
  const half = x.length >> 1;
  let early = 0;
  let late = 0;
  for (let i = 0; i < half; i++) {
    early += x[i] * x[i];
    late += x[i + half] * x[i + half];
  }
  if (!(early > 0 && late > 0)) return;
  const slope = Math.max(-1.5, Math.min(1.5, Math.log(early / late) / 2)) / half;
  const step = Math.exp(slope);
  for (let i = 0, gain = 1; i < x.length; i++, gain *= step) x[i] *= gain;
}

/** Normierte Differenzfunktion an einer Verschiebung: 1 = perfekt periodisch. */
function nsdf(x, lag) {
  let product = 0;
  let energy = 0;
  for (let i = 0, j = lag; j < x.length; i++, j++) {
    const a = x[i];
    const b = x[j];
    product += a * b;
    energy += a * a + b * b;
  }
  return energy > 0 ? (2 * product) / energy : 0;
}

/** Scheitel der Parabel durch drei benachbarte Werte. */
function vertex(left, mid, right) {
  const curve = left - 2 * mid + right;
  if (curve >= 0) return { offset: 0, value: mid };
  const offset = (0.5 * (left - right)) / curve;
  return { offset, value: mid - 0.25 * (left - right) * offset };
}

/**
 * Dämpft hohe Obertöne (Butterworth, 2. Ordnung). Bei echten Saiten liegen sie etwas
 * zu hoch und würden den Messwert tiefer Saiten um mehrere Cent nach oben ziehen.
 */
function soften(x, cutoff, sampleRate) {
  const w = 1 / Math.tan((Math.PI * Math.min(cutoff, sampleRate / 6)) / sampleRate);
  const gain = 1 / (1 + Math.SQRT2 * w + w * w);
  const a1 = 2 * (1 - w * w) * gain;
  const a2 = (1 - Math.SQRT2 * w + w * w) * gain;
  const out = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = gain * (x[i] + 2 * x1 + x2) - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out.subarray(Math.round(sampleRate * SETTLE_SECONDS));
}

/**
 * Misst die Periode nach, zuerst einfach, dann an Vielfachen. So verteilt sich der
 * Fehler auf mehrere Perioden. Bei Rauschen wird der Wert dadurch deutlich genauer.
 */
function refine(x, period) {
  const maxLag = x.length / 2;
  let best = period;
  for (let k = 1; k * best + 2 < maxLag; k *= 2) {
    let lag = Math.round(k * best);
    let left = nsdf(x, lag - 1);
    let mid = nsdf(x, lag);
    let right = nsdf(x, lag + 1);
    for (let step = 0; step < REFINE_STEPS && (left > mid || right > mid); step++) {
      if (right > left) {
        lag++;
        [left, mid, right] = [mid, right, nsdf(x, lag + 1)];
      } else {
        lag--;
        [left, mid, right] = [nsdf(x, lag - 1), left, mid];
      }
    }
    if (left > mid || right > mid) break;
    const peak = vertex(left, mid, right);
    if (peak.value < REFINE_CLARITY) break;
    best = (lag + peak.offset) / k;
  }
  return best;
}

/**
 * Bestimmt die Grundfrequenz.
 * @param {Float32Array} samples
 * @param {number} sampleRate
 * @returns {{frequency: number|null, clarity: number, rms: number}}
 */
export function detectPitch(samples, sampleRate) {
  const n = samples.length;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += samples[i];
  mean /= n;

  const x = new Float32Array(n);
  let power = 0;
  for (let i = 0; i < n; i++) {
    x[i] = samples[i] - mean;
    power += x[i] * x[i];
  }
  const rms = Math.sqrt(power / n);
  if (!(rms >= MIN_RMS)) return { frequency: null, clarity: 0, rms };
  levelOut(x);

  const minLag = Math.floor(sampleRate / MAX_FREQUENCY);
  const maxLag = Math.min(Math.ceil(sampleRate / MIN_FREQUENCY) + 1, n >> 1);
  const values = new Float64Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag++) values[lag] = nsdf(x, lag);

  // Den Gipfel um die Verschiebung 0 überspringen, er sagt nichts über den Ton.
  let start = 1;
  while (start < maxLag && values[start] > 0) start++;

  const peaks = [];
  let highest = 0;
  for (let lag = Math.max(start, minLag, 2); lag < maxLag; lag++) {
    if (values[lag] <= 0 || values[lag] < values[lag - 1] || values[lag] <= values[lag + 1]) continue;
    const peak = vertex(values[lag - 1], values[lag], values[lag + 1]);
    peaks.push({ lag: lag + peak.offset, value: peak.value });
    highest = Math.max(highest, peak.value);
  }

  const clarity = Math.min(1, highest);
  if (clarity < MIN_CLARITY) return { frequency: null, clarity, rms };

  const first = peaks.find((peak) => peak.value >= PEAK_RATIO * highest);
  // Rauschen zerlegt einen breiten Gipfel in mehrere Zacken. Es zählt die höchste, nicht die erste.
  const summit = peaks.reduce((best, peak) =>
    peak.lag >= first.lag && peak.lag <= first.lag * SAME_PEAK && peak.value > best.value ? peak : best, first);
  const frequency = sampleRate / refine(soften(x, (SOFTEN_ABOVE * sampleRate) / summit.lag, sampleRate), summit.lag);
  if (frequency < MIN_FREQUENCY || frequency > MAX_FREQUENCY) return { frequency: null, clarity, rms };
  return { frequency, clarity, rms };
}
