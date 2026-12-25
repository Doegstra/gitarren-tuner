// YIN nach de Cheveigné und Kawahara (2002). Nur zum Vergleich mit js/pitch.js, nicht Teil der App.

const THRESHOLD = 0.1;
const MIN_FREQUENCY = 60;
const MAX_FREQUENCY = 1000;

export function detectYin(x, sampleRate) {
  const maxLag = Math.ceil(sampleRate / MIN_FREQUENCY) + 1;
  const minLag = Math.floor(sampleRate / MAX_FREQUENCY);
  const width = x.length - maxLag;

  // Differenzfunktion, geteilt durch ihren bisherigen Mittelwert.
  const d = new Float64Array(maxLag + 1);
  d[0] = 1;
  let sum = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    let diff = 0;
    for (let i = 0; i < width; i++) diff += (x[i] - x[i + lag]) ** 2;
    sum += diff;
    d[lag] = sum > 0 ? (diff * lag) / sum : 1;
  }

  // Erstes Tal unter der Schwelle.
  let lag = minLag;
  while (lag < maxLag && d[lag] >= THRESHOLD) lag++;
  while (lag + 1 < maxLag && d[lag + 1] < d[lag]) lag++;
  if (lag >= maxLag) return null;

  const curve = d[lag - 1] - 2 * d[lag] + d[lag + 1];
  const offset = curve > 0 ? (0.5 * (d[lag - 1] - d[lag + 1])) / curve : 0;
  return sampleRate / (lag + offset);
}
