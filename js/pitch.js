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
 * Misst die Periode an Vielfachen nach. Der Interpolationsfehler verteilt sich
 * dabei auf mehrere Perioden, was vor allem bei hohen Saiten zählt.
 */
function refine(x, period, clarity) {
  const maxLag = x.length / 2;
  let best = period;
  for (let k = 2; k * best + 2 < maxLag; k *= 2) {
    let lag = Math.round(k * best);
    let left = nsdf(x, lag - 1);
    let mid = nsdf(x, lag);
    let right = nsdf(x, lag + 1);
    for (let step = 0; step < 3 && (left > mid || right > mid); step++) {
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
    if (peak.value < clarity * 0.95) break;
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
  const frequency = sampleRate / refine(x, summit.lag, summit.value);
  if (frequency < MIN_FREQUENCY || frequency > MAX_FREQUENCY) return { frequency: null, clarity, rms };
  return { frequency, clarity, rms };
}
